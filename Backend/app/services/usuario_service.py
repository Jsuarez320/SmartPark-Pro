from sqlalchemy.orm import Session

from app.core.errors import NegocioError, traducir_errores
from app.core.security import hash_password
from app.models.usuario import Usuario
from app.repositories import user_repository as repo
from app.schemas.usuario import AdministradorInicial


def requiere_administrador(db: Session) -> bool:
    return not repo.hay_usuarios(db)


def crear_primer_administrador(db: Session, datos: AdministradorInicial) -> Usuario:
    """Solo funciona con la tabla vacía. El candado evita dos "primeros" a la vez."""
    repo.bloquear_usuarios(db)
    if repo.hay_usuarios(db):
        db.rollback()
        raise NegocioError(409, "La aplicación ya tiene usuarios. Inicia sesión")
    return _guardar(db, datos, es_admin=True)


def _guardar(db: Session, datos: AdministradorInicial, *, es_admin: bool) -> Usuario:
    if repo.existe_username(db, datos.username):
        db.rollback()
        raise NegocioError(409, "Ya existe un usuario con ese nombre de usuario")
    usuario = Usuario(
        nombre=datos.nombre,
        apellido=datos.apellido,
        username=datos.username,
        password_hash=hash_password(datos.password),
        es_admin=es_admin,
        activo=True,
    )
    with traducir_errores(db):
        db.add(usuario)
        db.commit()
    return usuario


def crear_empleado(db: Session, datos: AdministradorInicial) -> Usuario:
    """Alta de una cuenta de empleado (la hace un administrador)."""
    repo.bloquear_usuarios(db)
    return _guardar(db, datos, es_admin=False)


def listar_empleados(db: Session) -> list[Usuario]:
    return repo.listar_empleados(db)
