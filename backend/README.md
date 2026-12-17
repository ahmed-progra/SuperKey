# Amperi Backend (FastAPI + SQLAlchemy + SQLite)

## Setup & Installation

```bash
cd backend
python -m pip install -r requirements.txt
```

Copy `.env.example` to `.env` and set a strong random `SECRET_KEY`:

```bash
cp .env.example .env
```

> **Security note:** If you are using a pre-existing `.env`, rotate `SECRET_KEY` before deploying or sharing.

## Database & Migrations

`amperi.db` is the canonical SQLite database. Backups of all original database files are stored in `backups/`.

Run migrations:

```bash
alembic upgrade head
```

## Running the Server

```bash
uvicorn app.main:app --reload
```

- Swagger UI: `http://127.0.0.1:8000/docs`
- Health check: `http://127.0.0.1:8000/health`

## Connecting the Frontend

In `frontend/.env` (or environment variables):

```env
VITE_API_URL=http://localhost:8000
VITE_USE_MOCK=false
```

Then run:

```bash
cd frontend
npm run dev
```

## Running Tests

Tests use an isolated temporary SQLite database per test:

```bash
cd backend
pytest -v
```

## Payment Provider Abstraction

- `MockPaymentProvider` (`services/payment_provider.py`) simulates `success`, `failure`, and `pending` payment outcomes for local development and testing. All mock transactions are prefixed with `MOCK-` and marked `is_mock=True`.
- `SuperQiPaymentProvider` defines the replaceable interface for live SuperQi merchant integration (raises `NotImplementedError` until merchant credentials are configured).
