"""El correo del usuario pasa a ser opcional

La app no envía correos y un empleado puede no tener uno. La restricción única se
mantiene: PostgreSQL admite varios NULL.

Revision ID: l7b3d9a50c61
Revises: k6a2c8f49b50
"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "l7b3d9a50c61"
down_revision: Union[str, None] = "k6a2c8f49b50"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.alter_column("usuarios", "email", existing_type=sa.String(150), nullable=True)


def downgrade() -> None:
    op.execute("UPDATE usuarios SET email = username || '@sin-correo.invalid' WHERE email IS NULL")
    op.alter_column("usuarios", "email", existing_type=sa.String(150), nullable=False)
