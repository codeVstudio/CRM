"""Add hr_holidays, hr_learning_resources, and hr_offboarding_records tables

Revision ID: d0e1f2a30011
Revises: c9d0e1f20010
Create Date: 2026-12-30 12:00:00.000000

"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa

revision: str = "d0e1f2a30011"
down_revision: Union[str, Sequence[str], None] = "c9d0e1f20010"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "hr_holidays",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("name", sa.String(), nullable=False),
        sa.Column("holiday_date", sa.String(), nullable=False),
        sa.Column("holiday_type", sa.String(), nullable=False, server_default="company"),
        sa.Column("description", sa.String(), nullable=True),
        sa.Column("created_by", sa.Integer(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=True),
        sa.ForeignKeyConstraint(["created_by"], ["users.id"]),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_hr_holidays_id"), "hr_holidays", ["id"], unique=False)
    op.create_index(op.f("ix_hr_holidays_holiday_date"), "hr_holidays", ["holiday_date"], unique=False)

    op.create_table(
        "hr_learning_resources",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("title", sa.String(), nullable=False),
        sa.Column("category", sa.String(), nullable=False, server_default="onboarding"),
        sa.Column("url", sa.String(), nullable=True),
        sa.Column("description", sa.String(), nullable=True),
        sa.Column("audience", sa.String(), nullable=False, server_default="all"),
        sa.Column("is_published", sa.Boolean(), nullable=False, server_default=sa.text("true")),
        sa.Column("created_by", sa.Integer(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=True),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=True),
        sa.ForeignKeyConstraint(["created_by"], ["users.id"]),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_hr_learning_resources_id"), "hr_learning_resources", ["id"], unique=False)

    op.create_table(
        "hr_offboarding_records",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("profile_id", sa.Integer(), nullable=False),
        sa.Column("exit_date", sa.String(), nullable=True),
        sa.Column("reason", sa.String(), nullable=True),
        sa.Column("checklist_json", sa.JSON(), nullable=False),
        sa.Column("access_revoked", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("final_evaluation_signed", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("certificate_issued", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("certificate_issued_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("status", sa.String(), nullable=False, server_default="initiated"),
        sa.Column("notes", sa.String(), nullable=True),
        sa.Column("created_by", sa.Integer(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=True),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=True),
        sa.ForeignKeyConstraint(["profile_id"], ["hr_profiles.id"]),
        sa.ForeignKeyConstraint(["created_by"], ["users.id"]),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_hr_offboarding_records_id"), "hr_offboarding_records", ["id"], unique=False)
    op.create_index(op.f("ix_hr_offboarding_records_profile_id"), "hr_offboarding_records", ["profile_id"], unique=False)


def downgrade() -> None:
    op.drop_index(op.f("ix_hr_offboarding_records_profile_id"), table_name="hr_offboarding_records")
    op.drop_index(op.f("ix_hr_offboarding_records_id"), table_name="hr_offboarding_records")
    op.drop_table("hr_offboarding_records")

    op.drop_index(op.f("ix_hr_learning_resources_id"), table_name="hr_learning_resources")
    op.drop_table("hr_learning_resources")

    op.drop_index(op.f("ix_hr_holidays_holiday_date"), table_name="hr_holidays")
    op.drop_index(op.f("ix_hr_holidays_id"), table_name="hr_holidays")
    op.drop_table("hr_holidays")
