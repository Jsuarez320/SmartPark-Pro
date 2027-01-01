"""Precios de mensualidad de media jornada

Tres columnas nuevas y opcionales en `tarifa_versiones`. NULL = «sin definir»: mientras no haya precio de
media jornada, una mensualidad de mañana o tarde se cobra con el precio de jornada completa (como hasta ahora).

Revision ID: o0e6a2d83f94
Revises: n9d5f1c72e83
"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "o0e6a2d83f94"
down_revision: Union[str, None] = "n9d5f1c72e83"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

COLUMNAS = ("mensualidad_media_1_dia", "mensualidad_media_15_dias", "mensualidad_media_1_mes")


def upgrade() -> None:
    for c in COLUMNAS:
        op.add_column("tarifa_versiones", sa.Column(c, sa.Numeric(12, 2), nullable=True))
    op.create_check_constraint(
        "ck_tarifa_versiones_media_jornada",
        "tarifa_versiones",
        " AND ".join(f"({c} IS NULL OR {c} > 0)" for c in COLUMNAS),
    )


def downgrade() -> None:
    op.drop_constraint("ck_tarifa_versiones_media_jornada", "tarifa_versiones", type_="check")
    for c in reversed(COLUMNAS):
        op.drop_column("tarifa_versiones", c)
