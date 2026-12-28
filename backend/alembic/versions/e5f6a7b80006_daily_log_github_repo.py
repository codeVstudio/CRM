"""Add github_repo column to daily_work_logs

Revision ID: e5f6a7b80006
Revises: d4e5f6a70005
Create Date: 2026-12-27 16:46:00.000000

"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa

revision: str = "e5f6a7b80006"
down_revision: Union[str, Sequence[str], None] = "d4e5f6a70005"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    with op.batch_alter_table("daily_work_logs") as batch_op:
        batch_op.add_column(sa.Column("github_repo", sa.String(), nullable=True))


def downgrade() -> None:
    with op.batch_alter_table("daily_work_logs") as batch_op:
        batch_op.drop_column("github_repo")
