import uuid

from sqlalchemy.orm import Session

from app.core.errors import NegocioError, traducir_errores
from app.core.security import hash_password
from app.models.usuario import Usuario
from app.repositories import user_repository as repo
from app.schemas.usuario import AdministradorInicial, UsuarioCrear


def requiere_administrador(db: Session) -> bool:
    return not repo.hay_usuarios(db)


def crear_primer_administrador(db: Session, datos: AdministradorInicial) -> Usuario:
    """Solo funciona con la tabla vacía. El candado evita dos "primeros" a la vez."""
    repo.bloquear_usuarios(db)
    if repo.hay_usuarios(db):
        db.rollback()
        raise NegocioError(409, "La aplicación ya tiene usuarios. Inicia sesión")
    return _guardar(db, datos, es_admin=True)


def listar(db: Session) -> list[Usuario]:
    return repo.listar(db)


def crear(db: Session, datos: UsuarioCrear) -> Usuario:
    repo.bloquear_usuarios(db)
    return _guardar(db, datos, es_admin=datos.es_admin)


def cambiar_estado(db: Session, user_id: uuid.UUID, activo: bool, actor: Usuario) -> Usuario:
    repo.bloquear_usuarios(db)
    usuario = _obtener(db, user_id)
    if not activo:
        if usuario.id == actor.id:
            db.rollback()
            raise NegocioError(409, "No puedes desactivar tu propio usuario")
        if usuario.es_admin and not repo.hay_otro_admin_activo(db, usuario.id):
            db.rollback()
            raise NegocioError(409, "Debe quedar al menos un administrador activo")
        repo.revocar_sesiones(db, usuario.id)
    usuario.activo = activo
    db.commit()
    return usuario


def cambiar_password(db: Session, user_id: uuid.UUID, password: str) -> None:
    """Cierra además las sesiones abiertas de ese usuario."""
    usuario = _obtener(db, user_id)
    usuario.password_hash = hash_password(password)
    repo.revocar_sesiones(db, usuario.id)
    db.commit()


def _obtener(db: Session, user_id: uuid.UUID) -> Usuario:
    usuario = db.get(Usuario, user_id)
    if usuario is None:
        db.rollback()
        raise NegocioError(404, "El usuario no existe")
    return usuario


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
