import uuid

from sqlalchemy import func, select, text, update
from sqlalchemy.orm import Session

from app.models.refresh_token import RefreshToken
from app.models.usuario import Usuario

def obtener_username(db: Session, username: str) -> Usuario | None:
    return db.scalar(select(Usuario).where(Usuario.username == username))


def bloquear_usuarios(db: Session) -> None:
    """Serializa altas y cambios de estado hasta el fin de la transacción."""
    db.execute(text("SELECT pg_advisory_xact_lock(hashtext('smartpark.usuarios'))"))


def hay_usuarios(db: Session) -> bool:
    return db.scalar(select(Usuario.id).limit(1)) is not None


def existe_username(db: Session, username: str) -> bool:
    consulta = select(Usuario.id).where(func.lower(Usuario.username) == username.lower()).limit(1)
    return db.scalar(consulta) is not None


def listar(db: Session) -> list[Usuario]:
    return list(db.scalars(select(Usuario).order_by(Usuario.activo.desc(), Usuario.nombre, Usuario.apellido)))


def hay_otro_admin_activo(db: Session, excepto: uuid.UUID) -> bool:
    consulta = select(Usuario.id).where(Usuario.es_admin, Usuario.activo, Usuario.id != excepto).limit(1)
    return db.scalar(consulta) is not None


def revocar_sesiones(db: Session, user_id: uuid.UUID) -> None:
    db.execute(update(RefreshToken).where(RefreshToken.user_id == user_id).values(revoked=True))
