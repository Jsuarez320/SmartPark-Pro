"""Punto de entrada del backend empaquetado: `smartpark-backend migrate | serve`.

La configuración llega por variables de entorno (ver app/core/config.py).
Con LOG_DIR definida, los registros van además a LOG_DIR/backend.log.
"""

import argparse
import logging
import os
import sys
import threading
from logging.handlers import RotatingFileHandler
from pathlib import Path

# En el ejecutable de PyInstaller los archivos de datos quedan en sys._MEIPASS.
BASE_DIR = Path(getattr(sys, "_MEIPASS", Path(__file__).resolve().parent))


logger = logging.getLogger("smartpark")


def configure_logging() -> None:
    handlers: list[logging.Handler] = [logging.StreamHandler()]
    log_dir = os.environ.get("LOG_DIR")
    if log_dir:
        Path(log_dir).mkdir(parents=True, exist_ok=True)
        handlers.append(
            RotatingFileHandler(
                Path(log_dir) / "backend.log", maxBytes=2_000_000, backupCount=5, encoding="utf-8"
            )
        )
    logging.basicConfig(
        level=logging.INFO,
        format="%(asctime)s %(levelname)-7s [%(name)s] %(message)s",
        handlers=handlers,
    )


def migrate() -> None:
    from alembic import command
    from alembic.config import Config

    config = Config()
    config.set_main_option("script_location", str(BASE_DIR / "alembic"))
    command.upgrade(config, "head")


def serve(port: int, stop_on_stdin_close: bool) -> None:
    import uvicorn

    from app.main import app

    # Solo loopback: la API no debe verse desde la red.
    # log_config=None: uvicorn usa los manejadores de configure_logging().
    server = uvicorn.Server(uvicorn.Config(app, host="127.0.0.1", port=port, log_config=None))
    if stop_on_stdin_close:
        threading.Thread(target=_stop_when_stdin_closes, args=(server,), daemon=True).start()
    server.run()


def _stop_when_stdin_closes(server) -> None:
    """Apagado ordenado: quien inició el proceso cierra la entrada (o muere)."""
    try:
        # os.read y no sys.stdin: así el hilo no retiene ningún candado al salir.
        while os.read(0, 1024):
            pass
    except OSError:
        pass
    server.should_exit = True


def main() -> None:
    parser = argparse.ArgumentParser(prog="smartpark-backend")
    commands = parser.add_subparsers(dest="command", required=True)
    commands.add_parser("migrate", help="Aplica las migraciones pendientes")
    serve_parser = commands.add_parser("serve", help="Levanta la API")
    serve_parser.add_argument("--port", type=int, default=8000)
    serve_parser.add_argument("--stop-on-stdin-close", action="store_true")
    args = parser.parse_args()

    if getattr(sys, "frozen", False):
        os.environ.setdefault("CORS_ORIGINS", "app://smartpark")
    configure_logging()

    try:
        if args.command == "migrate":
            migrate()
        else:
            serve(args.port, args.stop_on_stdin_close)
    except Exception:
        logger.exception("Fallo al ejecutar '%s'", args.command)
        sys.exit(1)


if __name__ == "__main__":
    main()
