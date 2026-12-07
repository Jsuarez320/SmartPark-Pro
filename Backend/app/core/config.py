import sys

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    # Base de datos
    DATABASE_HOST: str
    DATABASE_PORT: int
    DATABASE_NAME: str
    DATABASE_USER: str
    DATABASE_PASSWORD: str

    # JWT
    SECRET_KEY: str
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30
    REFRESH_TOKEN_EXPIRE_HOURS: int = 12

    # Orígenes que pueden llamar a la API desde un navegador, separados por coma
    CORS_ORIGINS: str = "http://127.0.0.1:5173,http://localhost:5173"

    # Debug
    DEBUG: bool = False

    model_config = SettingsConfigDict(
        # El ejecutable empaquetado solo lee variables de entorno: nunca un .env del disco.
        env_file=None if getattr(sys, "frozen", False) else ".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )


settings = Settings() 