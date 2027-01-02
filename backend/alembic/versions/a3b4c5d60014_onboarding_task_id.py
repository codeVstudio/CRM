"""Add task_id foreign key to hr_onboarding_items for Task Management sync

Revision ID: a3b4c5d60014
Revises: f2a3b4c50013
Create Date: 2027-01-02 14:35:00.000000

"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa

revision: str = "a3b4c5d60014"
down_revision: Union[str, Sequence[str], None] = "f2a3b4c50013"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    with op.batch_alter_table("hr_onboarding_items") as batch_op:
        batch_op.add_column(sa.Column("task_id", sa.Integer(), nullable=True))
        batch_op.create_index(op.f("ix_hr_onboarding_items_task_id"), ["task_id"], unique=False)
        batch_op.create_foreign_key(
            "fk_hr_onboarding_items_task_id_tasks",
            "tasks",
            ["task_id"],
            ["id"],
            ondelete="SET NULL",
        )


def downgrade() -> None:
    with op.batch_alter_table("hr_onboarding_items") as batch_op:
        batch_op.drop_constraint("fk_hr_onboarding_items_task_id_tasks", type_="foreignkey")
        batch_op.drop_index(op.f("ix_hr_onboarding_items_task_id"))
        batch_op.drop_column("task_id")
