# WAMEED Python Backend (FastAPI)

Email/password auth for WAMEED: register/login, PBKDF2-hashed passwords,
HS256 tokens, SQLite default, CORS for https://wameed-3ko.pages.dev.

## Run locally
```bash
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env   # set a real JWT_SECRET
uvicorn main:app --host 0.0.0.0 --port 8000
# test: curl localhost:8000/health
```

## Deploy (needs a Python host — cannot run inside Cloudflare Pages static)
Free-tier options: Render, Railway, Fly.io, Hugging Face Spaces, PythonAnywhere.
Start command: `uvicorn main:app --host 0.0.0.0 --port $PORT`
Set env `JWT_SECRET`. For durable data use Postgres (Neon/Supabase free tier)
instead of the SQLite file, which is ephemeral on most free hosts.

## Connect the frontend
Set `window.WAMEED_API_BASE = "https://your-api-host"` in index.html
(config constant near `wameed-improve-js`). Until then the app shows an
honest message and keeps a local on-device account fallback.
