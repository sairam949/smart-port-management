from fastapi import APIRouter
from app.api.v1.auth import router as auth_router
from app.api.v1.users import router as users_router
from app.api.v1.vessels import router as vessels_router
from app.api.v1.containers import router as containers_router
from app.api.v1.yard import router as yard_router
from app.api.v1.gate import router as gate_router
from app.api.v1.models import router as models_router
from app.api.v1.analytics import router as analytics_router

api_router = APIRouter()
api_router.include_router(auth_router)
api_router.include_router(users_router)
api_router.include_router(vessels_router)
api_router.include_router(containers_router)
api_router.include_router(yard_router)
api_router.include_router(gate_router)
api_router.include_router(models_router)
api_router.include_router(analytics_router)
