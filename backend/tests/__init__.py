from sqlalchemy import create_engine
from sqlalchemy.orm import declarative_base, sessionmaker

# رابط قاعدة البيانات
DATABASE_URL = "sqlite:///./amperi.db"

# إنشاء الاتصال بقاعدة البيانات
engine = create_engine(
    DATABASE_URL,
    connect_args={"check_same_thread": False}
)

# إنشاء جلسات التعامل مع قاعدة البيانات
SessionLocal = sessionmaker(
    autocommit=False,
    autoflush=False,
    bind=engine
)

# الأساس الذي ستُبنى عليه جميع الجداول
Base = declarative_base()