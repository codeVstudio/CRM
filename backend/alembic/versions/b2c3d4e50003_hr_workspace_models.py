"""Add dedicated HR workspace tables

Revision ID: b2c3d4e50003
Revises: a1b2c3d40002
Create Date: 2026-12-23 13:00:00.000000
"""
from alembic import op
import sqlalchemy as sa


revision = "b2c3d4e50003"
down_revision = "a1b2c3d40002"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "hr_candidates",
        sa.Column("id", sa.Integer(), primary_key=True, nullable=False),
        sa.Column("name", sa.String(), nullable=False),
        sa.Column("email", sa.String(), nullable=False),
        sa.Column("phone", sa.String(), nullable=True),
        sa.Column("position", sa.String(), nullable=False),
        sa.Column("stage", sa.String(), nullable=False, server_default="applied"),
        sa.Column("interview_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("feedback", sa.String(), nullable=True),
        sa.Column("notes", sa.String(), nullable=True),
        sa.Column("created_by", sa.Integer(), sa.ForeignKey("users.id"), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.create_index("ix_hr_candidates_email", "hr_candidates", ["email"])

    op.create_table(
        "hr_profiles",
        sa.Column("id", sa.Integer(), primary_key=True, nullable=False),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id"), nullable=True),
        sa.Column("person_type", sa.String(), nullable=False, server_default="employee"),
        sa.Column("full_name", sa.String(), nullable=False),
        sa.Column("email", sa.String(), nullable=False),
        sa.Column("phone", sa.String(), nullable=True),
        sa.Column("department", sa.String(), nullable=True),
        sa.Column("designation", sa.String(), nullable=True),
        sa.Column("status", sa.String(), nullable=False, server_default="active"),
        sa.Column("mentor_name", sa.String(), nullable=True),
        sa.Column("assigned_project", sa.String(), nullable=True),
        sa.Column("start_date", sa.String(), nullable=True),
        sa.Column("end_date", sa.String(), nullable=True),
        sa.Column("history", sa.JSON(), nullable=True),
        sa.Column("notes", sa.String(), nullable=True),
        sa.Column("created_by", sa.Integer(), sa.ForeignKey("users.id"), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.create_index("ix_hr_profiles_email", "hr_profiles", ["email"])
    op.create_index("ix_hr_profiles_user_id", "hr_profiles", ["user_id"])

    op.create_table(
        "hr_onboarding_items",
        sa.Column("id", sa.Integer(), primary_key=True, nullable=False),
        sa.Column("profile_id", sa.Integer(), sa.ForeignKey("hr_profiles.id"), nullable=False),
        sa.Column("title", sa.String(), nullable=False),
        sa.Column("task_type", sa.String(), nullable=False, server_default="task"),
        sa.Column("status", sa.String(), nullable=False, server_default="pending"),
        sa.Column("document_submitted", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("due_date", sa.String(), nullable=True),
        sa.Column("notes", sa.String(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.create_index("ix_hr_onboarding_items_profile_id", "hr_onboarding_items", ["profile_id"])

    op.create_table(
        "hr_attendance",
        sa.Column("id", sa.Integer(), primary_key=True, nullable=False),
        sa.Column("profile_id", sa.Integer(), sa.ForeignKey("hr_profiles.id"), nullable=False),
        sa.Column("attendance_date", sa.String(), nullable=False),
        sa.Column("status", sa.String(), nullable=False, server_default="present"),
        sa.Column("check_in", sa.String(), nullable=True),
        sa.Column("check_out", sa.String(), nullable=True),
        sa.Column("notes", sa.String(), nullable=True),
        sa.Column("recorded_by", sa.Integer(), sa.ForeignKey("users.id"), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
    )
    op.create_index("ix_hr_attendance_profile_id", "hr_attendance", ["profile_id"])
    op.create_index("ix_hr_attendance_date", "hr_attendance", ["attendance_date"])

    op.create_table(
        "hr_leave_requests",
        sa.Column("id", sa.Integer(), primary_key=True, nullable=False),
        sa.Column("profile_id", sa.Integer(), sa.ForeignKey("hr_profiles.id"), nullable=False),
        sa.Column("leave_type", sa.String(), nullable=False, server_default="casual"),
        sa.Column("start_date", sa.String(), nullable=False),
        sa.Column("end_date", sa.String(), nullable=False),
        sa.Column("days", sa.Integer(), nullable=False, server_default="1"),
        sa.Column("reason", sa.String(), nullable=True),
        sa.Column("status", sa.String(), nullable=False, server_default="pending"),
        sa.Column("reviewed_by", sa.Integer(), sa.ForeignKey("users.id"), nullable=True),
        sa.Column("reviewed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
    )
    op.create_index("ix_hr_leave_requests_profile_id", "hr_leave_requests", ["profile_id"])

    op.create_table(
        "hr_evaluations",
        sa.Column("id", sa.Integer(), primary_key=True, nullable=False),
        sa.Column("profile_id", sa.Integer(), sa.ForeignKey("hr_profiles.id"), nullable=False),
        sa.Column("evaluation_type", sa.String(), nullable=False, server_default="employee"),
        sa.Column("period", sa.String(), nullable=False),
        sa.Column("rating", sa.Integer(), nullable=False, server_default="3"),
        sa.Column("feedback", sa.String(), nullable=True),
        sa.Column("status", sa.String(), nullable=False, server_default="draft"),
        sa.Column("evaluator_id", sa.Integer(), sa.ForeignKey("users.id"), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.create_index("ix_hr_evaluations_profile_id", "hr_evaluations", ["profile_id"])

    op.create_table(
        "hr_internship_progress",
        sa.Column("id", sa.Integer(), primary_key=True, nullable=False),
        sa.Column("profile_id", sa.Integer(), sa.ForeignKey("hr_profiles.id"), nullable=False),
        sa.Column("milestone_title", sa.String(), nullable=False),
        sa.Column("task_completion_pct", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("mentor_feedback", sa.String(), nullable=True),
        sa.Column("status", sa.String(), nullable=False, server_default="in_progress"),
        sa.Column("review_date", sa.String(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.create_index("ix_hr_internship_progress_profile_id", "hr_internship_progress", ["profile_id"])


def downgrade() -> None:
    op.drop_table("hr_internship_progress")
    op.drop_table("hr_evaluations")
    op.drop_table("hr_leave_requests")
    op.drop_table("hr_attendance")
    op.drop_table("hr_onboarding_items")
    op.drop_table("hr_profiles")
    op.drop_table("hr_candidates")
