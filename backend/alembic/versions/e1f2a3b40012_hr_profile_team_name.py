"""Add team_name column to hr_profiles for explicit team/squad assignment

Revision ID: e1f2a3b40012
Revises: d0e1f2a30011
Create Date: 2026-12-30 13:30:00.000000

"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa

revision: str = "e1f2a3b40012"
down_revision: Union[str, Sequence[str], None] = "d0e1f2a30011"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    with op.batch_alter_table("hr_profiles") as batch_op:
        batch_op.add_column(sa.Column("team_name", sa.String(), nullable=True))
        batch_op.create_index(op.f("ix_hr_profiles_team_name"), ["team_name"], unique=False)


def downgrade() -> None:
    with op.batch_alter_table("hr_profiles") as batch_op:
        batch_op.drop_index(op.f("ix_hr_profiles_team_name"))
        batch_op.drop_column("team_name")
