"""Add github_repo to projects/hr_profiles and task/time fields to daily_work_logs

Revision ID: a7b8c9d00008
Revises: f6a7b8c90007
Create Date: 2026-12-29 21:40:00.000000

"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa

revision: str = "a7b8c9d00008"
down_revision: Union[str, Sequence[str], None] = "f6a7b8c90007"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    with op.batch_alter_table("projects") as batch_op:
        batch_op.add_column(sa.Column("github_repo", sa.String(), nullable=True))

    with op.batch_alter_table("hr_profiles") as batch_op:
        batch_op.add_column(sa.Column("github_repo", sa.String(), nullable=True))

    with op.batch_alter_table("daily_work_logs") as batch_op:
        batch_op.add_column(sa.Column("task_id", sa.Integer(), nullable=True))
        batch_op.add_column(sa.Column("start_time", sa.String(), nullable=True))
        batch_op.add_column(sa.Column("end_time", sa.String(), nullable=True))
        batch_op.add_column(sa.Column("duration_hours", sa.Float(), nullable=True))
        batch_op.create_foreign_key("fk_daily_work_logs_task_id", "tasks", ["task_id"], ["id"])
        batch_op.create_index(op.f("ix_daily_work_logs_task_id"), ["task_id"], unique=False)


def downgrade() -> None:
    with op.batch_alter_table("daily_work_logs") as batch_op:
        batch_op.drop_index(op.f("ix_daily_work_logs_task_id"))
        batch_op.drop_constraint("fk_daily_work_logs_task_id", type_="foreignkey")
        batch_op.drop_column("duration_hours")
        batch_op.drop_column("end_time")
        batch_op.drop_column("start_time")
        batch_op.drop_column("task_id")

    with op.batch_alter_table("hr_profiles") as batch_op:
        batch_op.drop_column("github_repo")

    with op.batch_alter_table("projects") as batch_op:
        batch_op.drop_column("github_repo")
