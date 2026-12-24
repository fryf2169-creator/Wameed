"""WAMEED auth backend (Python / FastAPI).

Email + password register/login with PBKDF2-HMAC-SHA256 hashed passwords
(stdlib hashlib, no plaintext), signed JWT-like HS256 tokens (stdlib hmac),
SQLite by default, Postgres-ready via DATABASE_URL note in README.
Run: uvicorn main:app --host 0.0.0.0 --port 8000
"""
import base64
import hashlib
import hmac
import json
import os
import secrets
import sqlite3
import time

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, EmailStr

SECRET = os.environ.get("JWT_SECRET", "")
if not SECRET:
    # Dev only: set JWT_SECRET in production (.env.example). Ephemeral secret
    # means tokens invalidate on restart, which is safe but inconvenient.
    SECRET = secrets.token_hex(32)
DB_PATH = os.environ.get("DATABASE_PATH", "wameed.db")
TOKEN_TTL = 60 * 60 * 24 * 30  # 30 days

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


class AuthIn(BaseModel):
    email: EmailStr
    password: str


@app.get("/health")
def health():
    return {"ok": True, "service": "wameed-api"}


@app.post("/auth/register")
def register(body: AuthIn):
    if len(body.password) < 6:
        raise HTTPException(400, "كلمة السر 6 أحرف على الأقل")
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
def login(body: AuthIn):
    conn = db()
    row = conn.execute(
        "SELECT pass_hash FROM users WHERE email=?", (body.email.lower(),)
    ).fetchone()
    conn.close()
    if not row or not verify_password(body.password, row[0]):
        raise HTTPException(401, "البريد أو كلمة السر غير صحيحة")
    return {"ok": True, "access_token": make_token(body.email.lower())}
