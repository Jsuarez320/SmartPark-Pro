import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, Request, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import require_role
from app.core.rate_limit import LOGIN_RATE_LIMIT, limiter
from app.models.usuario import Usuario
from app.schemas.usuario import (
    AdministradorInicial,
    EstadoInstalacion,
    UsuarioCrear,
    UsuarioEstado,
    UsuarioOut,
    UsuarioPassword,
)
from app.services import usuario_service as svc

router = APIRouter(prefix="/usuarios", tags=["usuarios"])
setup_router = APIRouter(prefix="/setup", tags=["setup"])

Admin = Annotated[Usuario, Depends(require_role("admin"))]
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


# ---------------------------------------------------------------- gestión (solo admin)
@router.get("", response_model=list[UsuarioOut])
def listar(_: Admin, db: DB):
    return svc.listar(db)


@router.post("", response_model=UsuarioOut, status_code=status.HTTP_201_CREATED)
def crear(body: UsuarioCrear, _: Admin, db: DB):
    return svc.crear(db, body)


@router.put("/{user_id}/estado", response_model=UsuarioOut)
def cambiar_estado(user_id: uuid.UUID, body: UsuarioEstado, admin: Admin, db: DB):
    return svc.cambiar_estado(db, user_id, body.activo, admin)


@router.put("/{user_id}/password", status_code=status.HTTP_204_NO_CONTENT)
def cambiar_password(user_id: uuid.UUID, body: UsuarioPassword, _: Admin, db: DB):
    svc.cambiar_password(db, user_id, body.password)
