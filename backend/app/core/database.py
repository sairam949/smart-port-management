from sqlalchemy import create_engine
from sqlalchemy.orm import declarative_base, sessionmaker
from app.core.config import settings

# Create database engine with connection pooling and fast connect timeout
engine = create_engine(
    settings.SQLALCHEMY_DATABASE_URI,
    pool_pre_ping=True,  # Automatically detects disconnected connections
    pool_size=10,
    max_overflow=20,
    connect_args={"connect_timeout": 3},  # Fast 3s timeout when database is offline
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()

def get_db():
    """
    Dependency to yield a database session per request and cleanly close it afterwards.
    """
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
