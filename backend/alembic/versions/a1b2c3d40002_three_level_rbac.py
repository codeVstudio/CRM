"""Migrate users.role to three-level RBAC (super_admin, hr, user)

Revision ID: a1b2c3d40002
Revises: f9a1c3d20001
Create Date: 2026-12-23 12:40:00.000000
"""
from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision = "a1b2c3d40002"
down_revision = "f9a1c3d20001"
branch_labels = None
depends_on = None

DESIGNATED_SUPER_ADMINS = (
    "mohamedaffan.ms@codevstudio.in",
    "mirzakareembaig.f@codevstudio.in",
)


def upgrade() -> None:
    bind = op.get_bind()

    # 1. Assign designated Super Admin accounts by existing email identity
    #    (preserves id, email, hashed_password, name, and all relationships)
    for email in DESIGNATED_SUPER_ADMINS:
        bind.execute(
            sa.text(
                "UPDATE users SET role = 'super_admin', is_admin = :is_admin "
                "WHERE LOWER(email) = :email"
            ),
            {"is_admin": True, "email": email},
        )

    # 2. Promote any other existing admin accounts safely to super_admin
    bind.execute(
        sa.text(
            "UPDATE users SET role = 'super_admin' "
            "WHERE role = 'admin' OR is_admin = :is_admin"
        ),
        {"is_admin": True},
    )

    # 3. Map all remaining legacy roles (sales, pm, developer, finance, client) to 'user'
    bind.execute(
        sa.text(
            "UPDATE users SET role = 'user' "
            "WHERE role NOT IN ('super_admin', 'hr', 'user') OR role IS NULL"
        )
    )

    # 4. Enforce valid three-level roles with a reversible CHECK constraint
    with op.batch_alter_table("users") as batch_op:
        batch_op.alter_column("role", server_default="user")
        batch_op.create_check_constraint(
            "ck_users_role_three_level",
            "role IN ('super_admin', 'hr', 'user')",
        )


def downgrade() -> None:
    with op.batch_alter_table("users") as batch_op:
        batch_op.drop_constraint("ck_users_role_three_level", type_="check")
        batch_op.alter_column("role", server_default="client")

    bind = op.get_bind()
    bind.execute(
        sa.text("UPDATE users SET role = 'admin' WHERE role = 'super_admin'")
    )
