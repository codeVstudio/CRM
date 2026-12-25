"""Google Authenticator TOTP columns on users

Revision ID: c3d4e5f60004
Revises: b2c3d4e50003
Create Date: 2026-12-25 17:42:00.000000

"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa

revision: str = "c3d4e5f60004"
down_revision: Union[str, Sequence[str], None] = "b2c3d4e50003"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    with op.batch_alter_table("users") as batch_op:
        batch_op.add_column(sa.Column("totp_secret_encrypted", sa.String(), nullable=True))
        batch_op.add_column(sa.Column("totp_pending_secret_encrypted", sa.String(), nullable=True))
        batch_op.add_column(sa.Column("totp_verified_at", sa.DateTime(timezone=True), nullable=True))


def downgrade() -> None:
    with op.batch_alter_table("users") as batch_op:
        batch_op.drop_column("totp_verified_at")
        batch_op.drop_column("totp_pending_secret_encrypted")
        batch_op.drop_column("totp_secret_encrypted")
