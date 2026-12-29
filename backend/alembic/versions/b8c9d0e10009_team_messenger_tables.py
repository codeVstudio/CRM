"""Add workspace_messages and message_read_states tables for team messenger

Revision ID: b8c9d0e10009
Revises: a7b8c9d00008
Create Date: 2026-12-29 23:44:00.000000

"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa

revision: str = "b8c9d0e10009"
down_revision: Union[str, Sequence[str], None] = "a7b8c9d00008"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "workspace_messages",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("thread_key", sa.String(), nullable=False),
        sa.Column("channel_id", sa.String(), nullable=False, server_default="general"),
        sa.Column("sender_id", sa.Integer(), nullable=False),
        sa.Column("recipient_id", sa.Integer(), nullable=True),
        sa.Column("content", sa.String(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=True),
        sa.ForeignKeyConstraint(["sender_id"], ["users.id"]),
        sa.ForeignKeyConstraint(["recipient_id"], ["users.id"]),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_workspace_messages_id"), "workspace_messages", ["id"], unique=False)
    op.create_index(op.f("ix_workspace_messages_thread_key"), "workspace_messages", ["thread_key"], unique=False)
    op.create_index(op.f("ix_workspace_messages_channel_id"), "workspace_messages", ["channel_id"], unique=False)
    op.create_index(op.f("ix_workspace_messages_sender_id"), "workspace_messages", ["sender_id"], unique=False)
    op.create_index(op.f("ix_workspace_messages_recipient_id"), "workspace_messages", ["recipient_id"], unique=False)

    op.create_table(
        "message_read_states",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("thread_key", sa.String(), nullable=False),
        sa.Column("last_read_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("is_favorite", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("user_id", "thread_key", name="uq_message_read_state_user_thread"),
    )
    op.create_index(op.f("ix_message_read_states_id"), "message_read_states", ["id"], unique=False)
    op.create_index(op.f("ix_message_read_states_user_id"), "message_read_states", ["user_id"], unique=False)
    op.create_index(op.f("ix_message_read_states_thread_key"), "message_read_states", ["thread_key"], unique=False)


def downgrade() -> None:
    op.drop_index(op.f("ix_message_read_states_thread_key"), table_name="message_read_states")
    op.drop_index(op.f("ix_message_read_states_user_id"), table_name="message_read_states")
    op.drop_index(op.f("ix_message_read_states_id"), table_name="message_read_states")
    op.drop_table("message_read_states")

    op.drop_index(op.f("ix_workspace_messages_recipient_id"), table_name="workspace_messages")
    op.drop_index(op.f("ix_workspace_messages_sender_id"), table_name="workspace_messages")
    op.drop_index(op.f("ix_workspace_messages_channel_id"), table_name="workspace_messages")
    op.drop_index(op.f("ix_workspace_messages_thread_key"), table_name="workspace_messages")
    op.drop_index(op.f("ix_workspace_messages_id"), table_name="workspace_messages")
    op.drop_table("workspace_messages")
