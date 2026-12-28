from app.db.database import SessionLocal, Base, engine
from app.db.models import User, PipelineStage
from app.core.security import get_password_hash


def seed_all() -> None:
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        # Ensure default pipeline stages exist
        if db.query(PipelineStage).count() == 0:
            stages = [
                PipelineStage(name="Discovery", slug="discovery", order_index=1, probability=20, color="#0066FF", max_age_days=10),
                PipelineStage(name="Briefing", slug="briefing", order_index=2, probability=40, color="#00AAFF", max_age_days=10),
                PipelineStage(name="Proposal Sent", slug="proposal", order_index=3, probability=65, color="#3B82F6", max_age_days=7),
                PipelineStage(name="Negotiation", slug="negotiation", order_index=4, probability=85, color="#0050FF", max_age_days=7),
                PipelineStage(name="Won", slug="won", order_index=5, probability=100, color="#059669", max_age_days=30, is_won=True),
                PipelineStage(name="Lost", slug="lost", order_index=6, probability=0, color="#DC2626", max_age_days=30, is_lost=True),
            ]
            for s in stages:
                db.add(s)

        pwd = get_password_hash("codevstudio123")
        admins = [
            ("mohamedaffan.ms@codevstudio.in", "Mohamed Affan M S"),
            ("mirzakareembaig.f@codevstudio.in", "Mirza Kareem Baig F"),
        ]
        for email, name in admins:
            existing = db.query(User).filter(User.email == email).first()
            if not existing:
                db.add(
                    User(
                        email=email,
                        name=name,
                        hashed_password=pwd,
                        role="super_admin",
                        designation="Co-Founder",
                        is_admin=True,
                        status="active",
                    )
                )
            elif not existing.designation:
                existing.designation = "Co-Founder"

        db.commit()
        print("Seeded admin accounts and pipeline stages.")
    finally:
        db.close()


if __name__ == "__main__":
    seed_all()
