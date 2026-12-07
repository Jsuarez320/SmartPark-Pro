import uuid
from typing import Annotated

from pydantic import AfterValidator, StringConstraints

from app.schemas.base import CamelModel

LARGO_MINIMO_PASSWORD = 8


def _validar_password(valor: str) -> str:
    if len(valor) < LARGO_MINIMO_PASSWORD:
        raise ValueError(f"La contraseña debe tener al menos {LARGO_MINIMO_PASSWORD} caracteres")
    # bcrypt ignora en silencio todo lo que pase de 72 bytes.
    if len(valor.encode("utf-8")) > 72:
        raise ValueError("La contraseña es demasiado larga")
    return valor


Password = Annotated[str, AfterValidator(_validar_password)]
Nombre = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)]
Username = Annotated[
    str,
    StringConstraints(strip_whitespace=True, to_lower=True, min_length=3, max_length=60, pattern=r"^[A-Za-z0-9._-]+$"),
]


class AdministradorInicial(CamelModel):
    nombre: Nombre
    apellido: Nombre
    username: Username
    password: Password


class UsuarioCrear(AdministradorInicial):
    es_admin: bool = False


class UsuarioEstado(CamelModel):
    activo: bool


class UsuarioPassword(CamelModel):
    password: Password


class UsuarioOut(CamelModel):
    id: uuid.UUID
    nombre: str
    apellido: str
    username: str
    es_admin: bool
    activo: bool


class EstadoInstalacion(CamelModel):
    requiere_administrador: bool
