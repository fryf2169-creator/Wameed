"""WAMEED auth backend (Python / FastAPI).

Email + password register/login with PBKDF2-HMAC-SHA256 hashed passwords
(stdlib hashlib, no plaintext), signed JWT-like HS256 tokens (stdlib hmac),
SQLite by default, Postgres-ready via DATABASE_URL note in README.
Run: uvicorn main:app --host 0.0.0.0 --port 8000

S79 hardening: per-IP+email rate limits on auth endpoints, password
length bounds, connection close in try/finally, JWT_SECRET required in
production, /auth/me token verification, constant-work login for
unknown emails (no timing enumeration), honest /auth/forgot (no mailer
configured -> says so, never fakes sending, same reply either way).
NOTE: this backend is not hosted yet; the app keeps device-local
accounts until WAMEED_API_BASE points here.
"""
import base64
import hashlib
import hmac
import json
import os
import secrets
import sqlite3
import time
from collections import defaultdict, deque

from fastapi import FastAPI, Header, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, EmailStr

SECRET = os.environ.get("JWT_SECRET", "")
if not SECRET:
    if os.environ.get("WAMEED_ENV", "").lower() == "production":
        raise RuntimeError(
            "JWT_SECRET must be set in production (WAMEED_ENV=production). "
            "Refusing to start with an ephemeral secret."
        )
    # Dev only: set JWT_SECRET in production (.env.example). Ephemeral secret
    # means tokens invalidate on restart, which is safe but inconvenient.
    print("WARNING: JWT_SECRET not set — using an ephemeral dev secret; "
          "tokens will invalidate on restart. Set JWT_SECRET + "
          "WAMEED_ENV=production when hosting.")
    SECRET = secrets.token_hex(32)
DB_PATH = os.environ.get("DATABASE_PATH", "wameed.db")
TOKEN_TTL = 60 * 60 * 24 * 30  # 30 days
PASSWORD_MIN = 6
PASSWORD_MAX_REGISTER = 128
PASSWORD_MAX_LOGIN = 1024  # bound PBKDF2 input; legacy passwords may be long

app = FastAPI(title="WAMEED API")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "https://wameed-3ko.pages.dev",
        "http://localhost:8000",
        "http://127.0.0.1:8000",
    ],
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type", "Authorization"],
)

# --- simple in-memory rate limit (per isolate; use a shared store if
# this ever runs multi-instance) ---
_RATE = defaultdict(deque)
RATE_LIMIT = 10          # attempts
RATE_WINDOW = 60 * 5     # per 5 minutes, per IP+email+endpoint


def rate_limit(request: Request, endpoint: str, email: str) -> None:
    ip = request.client.host if request.client else "unknown"
    key = f"{endpoint}:{ip}:{email.lower()}"
    now = time.time()
    hits = _RATE[key]
    while hits and now - hits[0] > RATE_WINDOW:
        hits.popleft()
    if len(hits) >= RATE_LIMIT:
        raise HTTPException(429, "محاولات كثيرة، حاول مرة أخرى بعد قليل")
    hits.append(now)
    if len(_RATE) > 5000:  # bound memory: drop expired buckets
        for k in [k for k, v in _RATE.items()
                  if not v or now - v[-1] > RATE_WINDOW]:
            del _RATE[k]


def db():
    conn = sqlite3.connect(DB_PATH)
    conn.execute(
        "CREATE TABLE IF NOT EXISTS users ("
        "id INTEGER PRIMARY KEY AUTOINCREMENT, "
        "email TEXT UNIQUE NOT NULL, pass_hash TEXT NOT NULL, created_at INTEGER NOT NULL)"
    )
    return conn


def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    dk = hashlib.pbkdf2_hmac("sha256", password.encode(), salt, 240_000)
    return base64.b64encode(salt).decode() + "$" + base64.b64encode(dk).decode()


def verify_password(password: str, stored: str) -> bool:
    try:
        salt_b64, dk_b64 = stored.split("$", 1)
        salt = base64.b64decode(salt_b64)
        expected = base64.b64decode(dk_b64)
    except Exception:
        return False
    dk = hashlib.pbkdf2_hmac("sha256", password.encode(), salt, 240_000)
    return hmac.compare_digest(dk, expected)


# Fixed dummy hash so login does the same PBKDF2 work whether or not
# the email exists (response timing must not reveal registered emails).
_DUMMY_HASH = hash_password(secrets.token_hex(16))


def _b64url(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode()


def make_token(email: str) -> str:
    header = _b64url(json.dumps({"alg": "HS256", "typ": "JWT"}).encode())
    payload = _b64url(
        json.dumps({"sub": email, "exp": int(time.time()) + TOKEN_TTL}).encode()
    )
    sig = _b64url(
        hmac.new(SECRET.encode(), f"{header}.{payload}".encode(), hashlib.sha256).digest()
    )
    return f"{header}.{payload}.{sig}"


def verify_token(token: str):
    """Return the token subject (email) or None if invalid/expired."""
    try:
        header, payload, sig = token.split(".")
        expected = _b64url(
            hmac.new(SECRET.encode(), f"{header}.{payload}".encode(),
                     hashlib.sha256).digest()
        )
        if not hmac.compare_digest(sig, expected):
            return None
        pad = "=" * (-len(payload) % 4)
        data = json.loads(base64.urlsafe_b64decode(payload + pad))
        if int(data.get("exp", 0)) < int(time.time()):
            return None
        return data.get("sub")
    except Exception:
        return None


class AuthIn(BaseModel):
    email: EmailStr
    password: str


class ForgotIn(BaseModel):
    email: EmailStr


@app.get("/health")
def health():
    return {"ok": True, "service": "wameed-api"}


@app.post("/auth/register")
def register(body: AuthIn, request: Request):
    rate_limit(request, "register", body.email)
    if len(body.password) < PASSWORD_MIN:
        raise HTTPException(400, "كلمة السر 6 أحرف على الأقل")
    if len(body.password) > PASSWORD_MAX_REGISTER:
        raise HTTPException(400, "كلمة السر طويلة جدًا (128 حرفًا كحد أقصى)")
    conn = db()
    try:
        conn.execute(
            "INSERT INTO users(email, pass_hash, created_at) VALUES(?,?,?)",
            (body.email.lower(), hash_password(body.password), int(time.time())),
        )
        conn.commit()
    except sqlite3.IntegrityError:
        raise HTTPException(409, "هذا البريد مسجل بالفعل، سجّل الدخول")
    finally:
        conn.close()
    return {"ok": True, "access_token": make_token(body.email.lower())}


@app.post("/auth/login")
def login(body: AuthIn, request: Request):
    rate_limit(request, "login", body.email)
    if len(body.password) > PASSWORD_MAX_LOGIN:
        raise HTTPException(401, "البريد أو كلمة السر غير صحيحة")
    conn = db()
    try:
        row = conn.execute(
            "SELECT pass_hash FROM users WHERE email=?", (body.email.lower(),)
        ).fetchone()
    finally:
        conn.close()
    # Always run PBKDF2 (dummy hash for unknown email): same work,
    # same message, no email-existence leak via timing or text.
    stored = row[0] if row else _DUMMY_HASH
    ok = verify_password(body.password, stored)
    if not row or not ok:
        raise HTTPException(401, "البريد أو كلمة السر غير صحيحة")
    return {"ok": True, "access_token": make_token(body.email.lower())}


@app.get("/auth/me")
def me(authorization: str = Header(default="")):
    token = authorization[7:].strip() if authorization.lower().startswith("bearer ") else ""
    email = verify_token(token) if token else None
    if not email:
        raise HTTPException(401, "جلسة غير صالحة أو منتهية، سجّل الدخول مرة أخرى")
    return {"ok": True, "email": email}


@app.post("/auth/forgot")
def forgot(body: ForgotIn, request: Request):
    """Password reset request.

    Honest state: no mailer is configured on this backend yet, so no
    email is sent and the reply says so plainly. The reply is identical
    whether or not the email is registered (no enumeration). When a
    mailer is added, generate a single-use reset token here and send
    it; keep this same generic response shape.
    """
    rate_limit(request, "forgot", body.email)
    return {
        "ok": True,
        "email_sent": False,
        "detail": "استعادة كلمة السر بالبريد غير مفعّلة بعد على الخادم، "
                  "فلم تُرسل أي رسالة. ادخل بـ Google أو تصفح كزائر، "
                  "وتقدمك على الجهاز لن يضيع.",
    }
