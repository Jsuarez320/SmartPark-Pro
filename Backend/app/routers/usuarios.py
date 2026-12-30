from typing import Annotated

from fastapi import APIRouter, Depends, Request, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.rate_limit import LOGIN_RATE_LIMIT, limiter
from app.schemas.usuario import AdministradorInicial, EstadoInstalacion, UsuarioOut
from app.services import usuario_service as svc

setup_router = APIRouter(prefix="/setup", tags=["setup"])

DB = Annotated[Session, Depends(get_db)]


# ---------------------------------------------------------------- primer uso (sin sesión)
@setup_router.get("", response_model=EstadoInstalacion)
def estado_instalacion(db: DB):
    return EstadoInstalacion(requiere_administrador=svc.requiere_administrador(db))


@setup_router.post("/administrador", response_model=UsuarioOut, status_code=status.HTTP_201_CREATED)
@limiter.limit(LOGIN_RATE_LIMIT)
def crear_primer_administrador(request: Request, body: AdministradorInicial, db: DB):
    """Crea el primer administrador. Responde 409 si ya existe cualquier usuario."""
    return svc.crear_primer_administrador(db, body)
