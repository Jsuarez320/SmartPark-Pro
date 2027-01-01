from sqlalchemy import func, select, text
from sqlalchemy.orm import Session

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


def listar_empleados(db: Session) -> list[Usuario]:
    """Cuentas activas con rol de empleado (no administradores), por nombre."""
    consulta = (
        select(Usuario)
        .where(Usuario.es_admin.is_(False), Usuario.activo.is_(True))
        .order_by(Usuario.nombre, Usuario.apellido)
    )
    return list(db.scalars(consulta))
