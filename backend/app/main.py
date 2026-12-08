import time
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from fastapi import FastAPI, Depends, status
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from sqlalchemy import text

from app.core.config import settings
from app.core.database import engine, Base, SessionLocal, get_db
from app.models import user as user_models
from app.services.user_service import seed_default_roles_and_users
from app.services.container_service import seed_default_vessels_and_containers
from app.services.yard_service import seed_default_yard_slots
from app.services.gate_service import seed_default_trucks_and_gate_data
from app.api.v1 import api_router

@asynccontextmanager
async def lifespan(app: FastAPI):
    """
    Lifespan context: initialize tables and seed default roles and vessel/container/yard/gate data on startup.
    """
    try:
        # Create all tables defined in Base metadata
        Base.metadata.create_all(bind=engine)
        # Ensure existing PostgreSQL schema columns are up to date
        if engine.dialect.name == "postgresql":
            with engine.begin() as conn:
                conn.execute(text("ALTER TABLE yard_slots ALTER COLUMN yard_zone TYPE VARCHAR(60);"))
                conn.execute(text("ALTER TABLE users ADD COLUMN IF NOT EXISTS created_by VARCHAR(36) REFERENCES users(id) ON DELETE SET NULL;"))
                conn.execute(text("ALTER TABLE users ADD COLUMN IF NOT EXISTS employee_id VARCHAR(50);"))
                conn.execute(text("ALTER TABLE vessels ADD COLUMN IF NOT EXISTS owner_id VARCHAR(36) REFERENCES users(id) ON DELETE CASCADE;"))
                conn.execute(text("ALTER TABLE containers ADD COLUMN IF NOT EXISTS owner_id VARCHAR(36) REFERENCES users(id) ON DELETE CASCADE;"))
                conn.execute(text("ALTER TABLE yard_slots ADD COLUMN IF NOT EXISTS owner_id VARCHAR(36) REFERENCES users(id) ON DELETE CASCADE;"))
                conn.execute(text("ALTER TABLE trucks ADD COLUMN IF NOT EXISTS owner_id VARCHAR(36) REFERENCES users(id) ON DELETE CASCADE;"))
                # Convert global unique indexes to non-unique indexes so each admin workspace is independent
                conn.execute(text("DROP INDEX IF EXISTS ix_vessels_vessel_code; CREATE INDEX IF NOT EXISTS ix_vessels_vessel_code ON vessels (vessel_code);"))
                conn.execute(text("DROP INDEX IF EXISTS ix_containers_container_number; CREATE INDEX IF NOT EXISTS ix_containers_container_number ON containers (container_number);"))
                conn.execute(text("DROP INDEX IF EXISTS ix_yard_slots_slot_code; CREATE INDEX IF NOT EXISTS ix_yard_slots_slot_code ON yard_slots (slot_code);"))
                conn.execute(text("DROP INDEX IF EXISTS ix_trucks_truck_number; CREATE INDEX IF NOT EXISTS ix_trucks_truck_number ON trucks (truck_number);"))
        # Seed default roles and demo persona accounts
        db = SessionLocal()
        try:
            seed_default_roles_and_users(db)
            seed_default_vessels_and_containers(db)
            seed_default_yard_slots(db)
            seed_default_trucks_and_gate_data(db)
        finally:
            db.close()
    except Exception as e:
        print(f"[Startup Warning] Could not initialize database tables immediately: {e}")
    yield

app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.PROJECT_VERSION,
    description="Digital Harbor Operations Command Center - High-throughput Smart Port Logistics API",
    docs_url="/docs",
    redoc_url="/redoc",
    lifespan=lifespan,
)

# Configure CORS for React frontend integration
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount API v1 router
app.include_router(api_router, prefix="/api")

@app.get("/", tags=["Root"])
def root():
    return {
        "message": "Welcome to Smart Port Operations Command Center API",
        "version": settings.PROJECT_VERSION,
        "environment": settings.ENVIRONMENT,
        "docs": "/docs",
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }

@app.get("/api/health", tags=["System Health"])
def health_check(db: Session = Depends(get_db)):
    """
    Health check endpoint verifying:
    1. FastAPI Gateway responsiveness
    2. Active PostgreSQL connection pool and query execution latency
    """
    start_time = time.perf_counter()
    db_status = "unhealthy"
    db_error = None
    db_version = None

    try:
        result = db.execute(text("SELECT version();")).fetchone()
        db_version = result[0] if result else "Unknown"
        db_status = "healthy"
    except Exception as e:
        db_error = str(e)
        db_status = "disconnected"

    latency_ms = round((time.perf_counter() - start_time) * 1000, 2)

    return {
        "status": "online" if db_status == "healthy" else "degraded",
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "services": {
            "fastapi_backend": {
                "status": "healthy",
                "version": settings.PROJECT_VERSION,
            },
            "postgresql_database": {
                "status": db_status,
                "latency_ms": latency_ms if db_status == "healthy" else None,
                "version_info": db_version,
                "error": db_error,
            },
        },
    }
