"""Tarifa por bloques de 15 minutos

Se agrega `valor_bloque_15` a las versiones de tarifa. Las columnas de tope diario, domingo/festivo y
nocturna ya no se usan, pero se dejan para no tocar el historial (siguen con valores válidos).

Revision ID: m8c4e0b61d72
Revises: l7b3d9a50c61
"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "m8c4e0b61d72"
down_revision: Union[str, None] = "l7b3d9a50c61"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("tarifa_versiones", sa.Column("valor_bloque_15", sa.Numeric(12, 2), nullable=True))
    op.execute("UPDATE tarifa_versiones SET valor_bloque_15 = ROUND(valor_hora / 4)")
    op.alter_column("tarifa_versiones", "valor_bloque_15", nullable=False)
    op.create_check_constraint("ck_tarifa_versiones_bloque", "tarifa_versiones", "valor_bloque_15 > 0")

    # Horarios por defecto de las jornadas: solo se cambian los que siguen con el valor sembrado antes.
    for clave, antes, ahora in (
        ("jornada_manana_inicio", "06:00", "07:00"),
        ("jornada_tarde_inicio", "14:00", "12:00"),
        ("jornada_tarde_fin", "22:00", "19:00"),
    ):
        op.execute(
            f"UPDATE configuracion SET valor = '\"{ahora}\"'::jsonb, updated_at = now() "
            f"WHERE clave = '{clave}' AND valor = '\"{antes}\"'::jsonb"
        )


def downgrade() -> None:
    op.drop_constraint("ck_tarifa_versiones_bloque", "tarifa_versiones", type_="check")
    op.drop_column("tarifa_versiones", "valor_bloque_15")
