"""Add parent_task_id to tasks table for subtasks support

Revision ID: f2a3b4c50013
Revises: e1f2a3b40012
Create Date: 2027-01-02 14:00:00.000000

"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa

revision: str = "f2a3b4c50013"
down_revision: Union[str, Sequence[str], None] = "e1f2a3b40012"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    with op.batch_alter_table("tasks") as batch_op:
        batch_op.add_column(sa.Column("parent_task_id", sa.Integer(), nullable=True))
        batch_op.create_index(op.f("ix_tasks_parent_task_id"), ["parent_task_id"], unique=False)
        batch_op.create_foreign_key(
            "fk_tasks_parent_task_id_tasks",
            "tasks",
            ["parent_task_id"],
            ["id"],
            ondelete="CASCADE",
        )


def downgrade() -> None:
    with op.batch_alter_table("tasks") as batch_op:
        batch_op.drop_constraint("fk_tasks_parent_task_id_tasks", type_="foreignkey")
        batch_op.drop_index(op.f("ix_tasks_parent_task_id"))
        batch_op.drop_column("parent_task_id")
