from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app import models  # noqa: F401
from app.config import APP_NAME, CORS_ORIGINS, DEBUG
from app.database import Base, engine
from app.routers import (
    api_compat,
    auth,
    bills,
    generators,
    payments,
    subscribers,
)
from services.common import ApiErrorException


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    yield


app = FastAPI(
    title=APP_NAME,
    description="""
    Amperi Backend System

    Features:
    - User Authentication (JWT + Multi-Subscription Customer Linking)
    - Generator & Monthly Pricing Management
    - Subscriber Management & Excel/CSV Import
    - Monthly Bills & QR Tokens
    - Payment Provider Abstraction (Mock & SuperQi Interface), Cash & Family Payments
    - Digital Receipts & Notifications
    - Frontend Integration API (/api/*)
    """,
    version="1.1.0",
    debug=DEBUG,
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(ApiErrorException)
async def api_error_handler(_request: Request, exc: ApiErrorException):
    return JSONResponse(
        status_code=exc.status_code,
        content={"error": {"code": exc.code, "message": exc.message}},
    )


@app.exception_handler(RequestValidationError)
async def validation_error_handler(request: Request, exc: RequestValidationError):
    if request.url.path.startswith("/api/"):
        first_err = exc.errors()[0] if exc.errors() else {}
        msg = first_err.get("msg", "البيانات المدخلة غير صالحة")
        return JSONResponse(
            status_code=400,
            content={"error": {"code": "VALIDATION_ERROR", "message": str(msg)}},
        )
    return JSONResponse(status_code=422, content={"detail": exc.errors()})


app.include_router(auth.router)
app.include_router(generators.router)
app.include_router(subscribers.router)
app.include_router(bills.router)
app.include_router(payments.router)
app.include_router(api_compat.router)


@app.get("/", tags=["System"])
def home():
    return {
        "message": "Welcome to Amperi API",
        "project": "Amperi",
        "version": "1.1.0",
        "status": "Running",
    }


@app.get("/health", tags=["System"])
def health_check():
    return {
        "status": "healthy",
        "message": "Amperi Backend is working",
    }
