"""Make file_items.company_id nullable and add Nextcloud WebDAV metadata columns

Revision ID: c9d0e1f20010
Revises: b8c9d0e10009
Create Date: 2026-12-30 00:30:00.000000

"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa

revision: str = "c9d0e1f20010"
down_revision: Union[str, Sequence[str], None] = "b8c9d0e10009"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    with op.batch_alter_table("file_items") as batch_op:
        batch_op.alter_column("company_id", existing_type=sa.Integer(), nullable=True)
        batch_op.add_column(sa.Column("folder_path", sa.String(), nullable=True))
        batch_op.add_column(sa.Column("file_size", sa.BigInteger(), nullable=True))
        batch_op.add_column(sa.Column("mime_type", sa.String(), nullable=True))
        batch_op.add_column(
            sa.Column(
                "storage_provider",
                sa.String(),
                nullable=False,
                server_default="nextcloud",
            )
        )


def downgrade() -> None:
    with op.batch_alter_table("file_items") as batch_op:
        batch_op.drop_column("storage_provider")
        batch_op.drop_column("mime_type")
        batch_op.drop_column("file_size")
        batch_op.drop_column("folder_path")
        batch_op.alter_column("company_id", existing_type=sa.Integer(), nullable=False)
