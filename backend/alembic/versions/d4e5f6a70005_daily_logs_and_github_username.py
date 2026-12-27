"""Add github_username columns and daily_work_logs table

Revision ID: d4e5f6a70005
Revises: c3d4e5f60004
Create Date: 2026-12-27 16:15:00.000000

"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa

revision: str = "d4e5f6a70005"
down_revision: Union[str, Sequence[str], None] = "c3d4e5f60004"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    with op.batch_alter_table("users") as batch_op:
        batch_op.add_column(sa.Column("github_username", sa.String(), nullable=True))

    with op.batch_alter_table("hr_profiles") as batch_op:
        batch_op.add_column(sa.Column("github_username", sa.String(), nullable=True))

    op.create_table(
        "daily_work_logs",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("log_date", sa.String(), nullable=False),
        sa.Column("summary_today", sa.String(), nullable=False),
        sa.Column("blockers", sa.String(), nullable=True),
        sa.Column("plan_tomorrow", sa.String(), nullable=True),
        sa.Column("github_commits_count", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("github_commits_json", sa.JSON(), nullable=False, server_default="[]"),
        sa.Column("is_commit_verified", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=True),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"]),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_daily_work_logs_id"), "daily_work_logs", ["id"], unique=False)
    op.create_index(op.f("ix_daily_work_logs_user_id"), "daily_work_logs", ["user_id"], unique=False)
    op.create_index(op.f("ix_daily_work_logs_log_date"), "daily_work_logs", ["log_date"], unique=False)


def downgrade() -> None:
    op.drop_index(op.f("ix_daily_work_logs_log_date"), table_name="daily_work_logs")
    op.drop_index(op.f("ix_daily_work_logs_user_id"), table_name="daily_work_logs")
    op.drop_index(op.f("ix_daily_work_logs_id"), table_name="daily_work_logs")
    op.drop_table("daily_work_logs")

    with op.batch_alter_table("hr_profiles") as batch_op:
        batch_op.drop_column("github_username")

    with op.batch_alter_table("users") as batch_op:
        batch_op.drop_column("github_username")
