"""Alta de empleados: la cuenta nace sin permisos de administrador."""
from unittest.mock import MagicMock

from app.schemas.usuario import AdministradorInicial
from app.services import usuario_service as svc


def test_crear_empleado_no_es_administrador(monkeypatch):
    monkeypatch.setattr(svc.repo, "bloquear_usuarios", lambda db: None)
    monkeypatch.setattr(svc.repo, "existe_username", lambda db, username: False)
    db = MagicMock()
    datos = AdministradorInicial(nombre="Laura", apellido="Gómez", username="Laura.G", password="clave-segura-1")

    usuario = svc.crear_empleado(db, datos)

    assert usuario.es_admin is False
    assert usuario.activo is True
    assert usuario.username == "laura.g"
    assert usuario.password_hash != "clave-segura-1"
