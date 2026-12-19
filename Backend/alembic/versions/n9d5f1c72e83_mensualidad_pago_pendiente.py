"""Mensualidad con pago pendiente

Una renovación con pago pendiente extiende el vencimiento por los días de gracia configurados, sin
cobrar ni generar recibo. `pendiente_pago` queda marcado hasta que se renueve con pago (nueva fila).
También siembra `dias_gracia_pendiente` (por defecto 3).

Revision ID: n9d5f1c72e83
Revises: m8c4e0b61d72
"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "n9d5f1c72e83"
down_revision: Union[str, None] = "m8c4e0b61d72"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("membresias", sa.Column("pendiente_pago", sa.Boolean(), server_default=sa.text("false"), nullable=False))
    op.add_column("membresias", sa.Column("gracia_dias", sa.Integer(), nullable=True))
    op.execute(
        "INSERT INTO configuracion (clave, valor, descripcion) VALUES "
        "('dias_gracia_pendiente', '3'::jsonb, 'Días extra que se otorgan al renovar con pago pendiente') "
        "ON CONFLICT (clave) DO NOTHING"
    )


def downgrade() -> None:
    op.execute("DELETE FROM configuracion WHERE clave = 'dias_gracia_pendiente'")
    op.drop_column("membresias", "gracia_dias")
    op.drop_column("membresias", "pendiente_pago")
