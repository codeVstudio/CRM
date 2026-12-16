import random
import secrets
from datetime import datetime, timedelta, timezone
from app.db.database import SessionLocal, Base, engine
from app.db.models import (
    User,
    Company,
    Contact,
    Lead,
    Deal,
    Activity,
    Task,
    ProjectBrief,
    Proposal,
    Project,
    Milestone,
    Deliverable,
    TimeEntry,
    Invoice,
    Payment,
    Retainer,
    Expense,
    Contract,
    RetentionRecord,
    Message,
    FileItem,
    CalendarEvent,
    AutomationWorkflow,
    AutomationRun,
    EmailTemplate,
    EmailSequence,
    Notification,
    PipelineStage,
    LeadScoringRule,
    SystemSetting,
)
from app.core.security import get_password_hash


def seed_all() -> None:
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        if db.query(User).filter(User.email == "admin@codevstudio.in").first():
            print("Database already seeded for codeVstudio.")
            return

        now = datetime.now(timezone.utc)
        pwd = get_password_hash("codevstudio123")

        # 1. Pipeline Stages & Scoring Rules & System Settings
        stages = [
            PipelineStage(name="Discovery", slug="discovery", order_index=1, probability=20, color="#0066FF", max_age_days=10),
            PipelineStage(name="Briefing", slug="briefing", order_index=2, probability=40, color="#00AAFF", max_age_days=10),
            PipelineStage(name="Proposal Sent", slug="proposal", order_index=3, probability=65, color="#3B82F6", max_age_days=7),
            PipelineStage(name="Negotiation", slug="negotiation", order_index=4, probability=85, color="#0050FF", max_age_days=7),
            PipelineStage(name="Won", slug="won", order_index=5, probability=100, color="#059669", max_age_days=30, is_won=True),
            PipelineStage(name="Lost", slug="lost", order_index=6, probability=0, color="#DC2626", max_age_days=30, is_lost=True),
        ]
        for s in stages:
            if not db.query(PipelineStage).filter(PipelineStage.slug == s.slug).first():
                db.add(s)

        for r in [
            LeadScoringRule(name="Has Website", field="website_url", operator="exists", points=20),
            LeadScoringRule(name="Has Direct Email", field="email", operator="exists", points=20),
            LeadScoringRule(name="Deal >= ₹3L", field="estimated_value", operator="gte", value="300000", points=30),
            LeadScoringRule(name="Inbound Website", field="source", operator="contains", value="website", points=15),
        ]:
            db.add(r)

        for k, v, cat in [
            ("company_name", "codeVstudio", "appearance"),
            ("accent_color", "#0066FF", "appearance"),
            ("wallpaper_dim", 82, "appearance"),
            ("default_currency", "INR", "finance"),
            ("default_tax_rate", 18.0, "finance"),
            ("invoice_prefix", "INV-2026-", "finance"),
        ]:
            if not db.query(SystemSetting).filter(SystemSetting.key == k).first():
                db.add(SystemSetting(category=cat, key=k, value=v))

        # 2. 15 Companies
        company_specs = [
            ("Acme Corp India", "FinTech", "Enterprise", "27AABCA1234F1Z5", "https://acmecorp.in"),
            ("FinEdge Technologies", "Banking SaaS", "Enterprise", "29AABCF5678G1Z2", "https://finedge.in"),
            ("Veda Health Tech", "HealthTech", "Growth", "27AABCV9012H1Z8", "https://vedahealth.in"),
            ("Kala Studio", "D2C Commerce", "Mid-Market", "27AABCK3456J1Z1", "https://kalastudio.in"),
            ("ZestPay Labs", "Payments", "Enterprise", "29AABCZ7890K1Z4", "https://zestpay.in"),
            ("Navis Logistics", "Supply Chain", "Growth", "24AABCN1122L1Z7", "https://navislogistics.in"),
            ("Solstice AI", "Developer Tools", "Startup", "29AABCS3344M1Z9", "https://solstice.ai"),
            ("GreenGrid Energy", "CleanTech", "Enterprise", "27AABCG5566N1Z3", "https://greengrid.in"),
            ("UrbanCraft Retail", "E-Commerce", "Mid-Market", "07AABCU7788P1Z6", "https://urbancraft.in"),
            ("PulseMed Diagnostics", "MedTech", "Growth", "27AABCP9900Q1Z2", "https://pulsemed.in"),
            ("OrbitEd Learning", "EdTech", "Growth", "29AABCO2211R1Z5", "https://orbited.in"),
            ("Apex Finserv", "WealthTech", "Enterprise", "27AABCA4433S1Z8", "https://apexfinserv.in"),
            ("CloudMint SaaS", "B2B SaaS", "Startup", "29AABCC6655T1Z1", "https://cloudmint.io"),
            ("Breeze Mobility", "EV & Fleet", "Mid-Market", "29AABCB8877U1Z4", "https://breezemobility.in"),
            ("Nirmaan BuildTech", "PropTech", "Growth", "27AABCN0099V1Z7", "https://nirmaan.tech"),
        ]
        companies: list[Company] = []
        for idx, (name, ind, seg, gstin, web) in enumerate(company_specs):
            c = Company(
                name=name,
                industry=ind,
                segment=seg,
                gstin=gstin,
                website=web,
                contact_name=f"Founder {idx + 1}",
                contact_email=f"hello@{web.replace('https://', '')}",
                contact_phone=f"+91 98200 {10000 + idx:05d}",
                tags=[seg.lower(), ind.lower().replace(" ", "-")],
                status="active",
            )
            db.add(c)
            companies.append(c)
        db.flush()

        # 3. Demo Users (one per role)
        all_mods = [
            "Overview", "User Management", "Acquisition", "Clients",
            "Projects", "Messages", "Files", "Finance", "Team",
            "Analytics", "Settings", "Audit Logs",
        ]
        admin_u = User(email="admin@codevstudio.in", name="Aarav Mehta", hashed_password=pwd, status="active", is_admin=True, role="admin", modules=all_mods, capacity_hours_per_week=40, hourly_rate=4000)
        sales_u = User(email="sales@codevstudio.in", name="Priya Nair", hashed_password=pwd, status="active", is_admin=False, role="sales", modules=["Overview", "Acquisition", "Clients", "Messages"], capacity_hours_per_week=40, hourly_rate=3000)
        pm_u = User(email="pm@codevstudio.in", name="Kabir Sharma", hashed_password=pwd, status="active", is_admin=False, role="pm", modules=["Overview", "Clients", "Projects", "Team", "Messages", "Files"], capacity_hours_per_week=40, hourly_rate=3200)
        dev_u = User(email="dev@codevstudio.in", name="Vikram Rao", hashed_password=pwd, status="active", is_admin=False, role="developer", modules=["Overview", "Projects", "Messages", "Files", "Team"], capacity_hours_per_week=40, hourly_rate=2500)
        fin_u = User(email="finance@codevstudio.in", name="Meera Iyer", hashed_password=pwd, status="active", is_admin=False, role="finance", modules=["Overview", "Finance", "Clients", "Analytics"], capacity_hours_per_week=35, hourly_rate=2800)
        client_u = User(email="client@acmecorp.in", name="Rohan Kapoor", hashed_password=pwd, status="active", is_admin=False, role="client", company_id=companies[0].id, modules=["Overview", "Projects", "Messages", "Files", "Finance"], capacity_hours_per_week=0, hourly_rate=0)

        for u in [admin_u, sales_u, pm_u, dev_u, fin_u, client_u]:
            db.add(u)
        db.flush()

        # 4. 40 Contacts across 15 companies
        first_names = ["Rohan", "Ananya", "Siddharth", "Neha", "Arjun", "Kavya", "Dev", "Ishita", "Nikhil", "Pooja"]
        last_names = ["Kapoor", "Rao", "Verma", "Joshi", "Malhotra", "Kulkarni", "Menon", "Bhat", "Desai", "Bose"]
        titles = ["CTO", "VP Engineering", "Product Head", "Founder & CEO", "Finance Controller"]
        contacts: list[Contact] = []
        for i in range(40):
            comp = companies[i % len(companies)]
            fn = first_names[i % len(first_names)]
            ln = last_names[(i * 3) % len(last_names)]
            domain = (comp.website or "https://example.in").replace("https://", "")
            ct = Contact(
                company_id=comp.id,
                name=f"{fn} {ln}",
                email=f"{fn.lower()}.{ln.lower()}{i}@{domain}",
                phone=f"+91 98111 {20000 + i:05d}",
                title=titles[i % len(titles)],
                is_primary=(i < len(companies)),
                tags=["decision-maker" if i % 2 == 0 else "technical", comp.segment.lower()],
                segment=comp.segment,
                custom_fields={"linkedin": f"https://linkedin.com/in/{fn.lower()}{i}"},
            )
            db.add(ct)
            contacts.append(ct)
        db.flush()

        # 5. 40 Leads
        sources = ["website", "linkedin", "referral", "outbound_ai", "partner"]
        lead_stages = ["new", "contacted", "qualified", "converted"]
        for i in range(40):
            src = sources[i % len(sources)]
            val = random.choice([180000, 320000, 480000, 750000, 1200000])
            score = min(98, 45 + (i % 5) * 11)
            db.add(
                Lead(
                    business_name=f"{company_specs[i % 15][0]} Initiative #{i + 1}",
                    contact_name=f"{first_names[i % 10]} {last_names[(i + 2) % 10]}",
                    email=f"lead{i + 1}@prospect{i % 15}.in",
                    phone=f"+91 98765 {30000 + i:05d}",
                    website_url=f"https://prospect{i + 1}.in",
                    industry=company_specs[i % 15][1],
                    source=src,
                    utm_source="google" if src == "website" else src,
                    utm_medium="cpc" if src == "website" else "organic",
                    acquisition_stage=lead_stages[i % len(lead_stages)],
                    lead_score=score,
                    score_breakdown=[
                        {"rule": "Has Website", "points": 20, "matched": True},
                        {"rule": "Deal >= ₹3L", "points": 30, "matched": val >= 300000},
                    ],
                    estimated_value=val,
                    assigned_to=sales_u.id if i % 2 == 0 else pm_u.id,
                    notes="Interested in React + FastAPI custom product engineering.",
                )
            )

        # 6. 18 Deals across all pipeline stages
        stage_slugs = ["discovery", "briefing", "proposal", "negotiation", "won", "lost"]
        deals: list[Deal] = []
        for i in range(18):
            comp = companies[i % len(companies)]
            st = stage_slugs[i % len(stage_slugs)]
            age_days = 16 if i in (2, 7) else (i % 6) + 1
            d = Deal(
                title=f"{comp.name} — Platform Build v{(i % 3) + 1}",
                company_id=comp.id,
                contact_id=contacts[i].id,
                owner_id=sales_u.id if i % 2 == 0 else admin_u.id,
                stage=st,
                value=[350000, 550000, 850000, 1250000, 420000, 280000][i % 6],
                currency="INR",
                probability={"discovery": 20, "briefing": 40, "proposal": 65, "negotiation": 85, "won": 100, "lost": 0}[st],
                stage_entered_at=now - timedelta(days=age_days),
                last_activity_at=now - timedelta(days=1 if i % 3 != 0 else 8),
                expected_close_date=now + timedelta(days=14 + i * 3),
                win_loss_reason="Approved full milestone roadmap" if st == "won" else ("Budget deferred" if st == "lost" else None),
            )
            db.add(d)
            deals.append(d)
        db.flush()

        # 7. Briefs, Proposals, Projects, Milestones, TimeEntries, Invoices, Payments, Retainers, Expenses, Contracts
        for i in range(6):
            comp = companies[i]
            db.add(
                ProjectBrief(
                    company_id=comp.id,
                    user_id=admin_u.id,
                    title=f"{comp.name} Product Architecture Brief",
                    goals="Launch multi-tenant customer portal with automated GST billing.",
                    overview="Design system, RBAC, client thread, and analytics.",
                    tech_stack="React, TypeScript, FastAPI, PostgreSQL",
                    budget="₹6,50,000",
                    currency="INR",
                    deadline="8 weeks",
                    share_token=secrets.token_urlsafe(10),
                    status="approved" if i < 3 else "submitted",
                )
            )

            prop = Proposal(
                company_id=comp.id,
                deal_id=deals[i].id,
                title=f"{comp.name} Engineering Retainer & Build",
                content="Full-stack delivery in 3 milestones with dedicated squad.",
                status="accepted" if i < 3 else "sent",
                version=1,
                currency="INR",
                line_items=[
                    {"description": "UI/UX & Design System", "qty": 1, "unit_price": 200000, "total": 200000},
                    {"description": "Core Platform Engineering", "qty": 1, "unit_price": 450000, "total": 450000},
                ],
                milestones=[
                    {"title": "Design & Prototype", "amount": 200000},
                    {"title": "Beta Release", "amount": 250000},
                    {"title": "Production Launch", "amount": 200000},
                ],
                total_amount=650000,
                share_token=secrets.token_urlsafe(10),
                signed_by=contacts[i].name if i < 3 else None,
                signed_at=now - timedelta(days=5) if i < 3 else None,
            )
            db.add(prop)

            proj = Project(
                name=f"{comp.name} Portal & API",
                description="Production web app, admin console, and client portal.",
                status="active" if i < 4 else "planned",
                priority="high" if i < 2 else "medium",
                health="at_risk" if i == 1 else "on_track",
                budget=650000,
                actual_cost=240000 + i * 45000,
                currency="INR",
                start_date=now - timedelta(days=20),
                deadline=now + timedelta(days=25 + i * 7),
                company_id=comp.id,
                user_id=pm_u.id,
            )
            db.add(proj)
            db.flush()

            ms1 = Milestone(name="Design System & Auth", amount=200000, status="completed", approved_by_client=True, approved_at=now - timedelta(days=4), display_order=1, project_id=proj.id, company_id=comp.id)
            ms2 = Milestone(name="Core CRM Workflows", amount=250000, status="in_progress", display_order=2, project_id=proj.id, company_id=comp.id)
            db.add_all([ms1, ms2])

            db.add(Deliverable(title="Figma Tokens & Component Kit", version="v1.2", status="approved", project_id=proj.id, company_id=comp.id, reviewer_id=pm_u.id))
            db.add(TimeEntry(project_id=proj.id, user_id=dev_u.id, hours=18.5 + i * 4, billable=True, notes="Frontend architecture & API integration"))
            db.add(TimeEntry(project_id=proj.id, user_id=pm_u.id, hours=6.0 + i * 2, billable=True, notes="Sprint planning & client review"))

            inv_num = f"INV-2026-{1001 + i}"
            inv = Invoice(
                invoice_number=inv_num,
                status="paid" if i < 3 else ("overdue" if i == 3 else "sent"),
                due_date=now + timedelta(days=-5 if i == 3 else 10),
                subtotal=200000,
                tax_rate=18.0,
                tax_amount=36000,
                total_amount=236000,
                currency="INR",
                line_items=[{"description": "Milestone 1 Delivery", "qty": 1, "unit_price": 200000, "total": 200000}],
                company_id=comp.id,
                project_id=proj.id,
            )
            db.add(inv)
            db.flush()

            if i < 3:
                db.add(Payment(amount=236000, payment_method="NEFT", invoice_id=inv.id, company_id=comp.id, payment_date=now - timedelta(days=2)))

            db.add(Retainer(company_id=comp.id, title="Monthly SRE & Feature Retainer", amount=95000, currency="INR", billing_cycle="monthly", next_invoice_date=now + timedelta(days=12), status="active"))
            db.add(Expense(project_id=proj.id, company_id=comp.id, category="Cloud Hosting", description="AWS / Vercel production cluster", amount=18500, currency="INR"))
            db.add(Contract(title=f"{comp.name} Master Services Agreement", content="Standard MSA + IP assignment.", status="signed" if i < 4 else "sent", version=1, renewal_date=now + timedelta(days=90 + i * 30), signed_by=contacts[i].name if i < 4 else None, company_id=comp.id, project_id=proj.id))
            db.add(RetentionRecord(company_id=comp.id, kind="nps" if i % 2 == 0 else "renewal", title=f"{comp.name} Annual Support Renewal", renewal_date=now + timedelta(days=30 + i * 15), arr_value=1140000, nps_score=9 if i < 4 else 7, feedback="Very responsive engineering velocity!", status="active" if i < 4 else "upcoming"))

        # 8. Activities, Tasks, Messages, Files, Calendar, Automations, Emails, Notifications
        for i in range(10):
            comp = companies[i % 6]
            db.add(Activity(entity_type="company", entity_id=comp.id, company_id=comp.id, activity_type=["call", "email", "meeting", "note"][i % 4], subject=f"Sprint sync with {comp.name}", body="Reviewed milestone deliverables and next sprint priorities.", actor_id=pm_u.id))
            db.add(Task(title=f"Follow up with {comp.name} on Milestone sign-off", status="todo" if i % 2 == 0 else "in_progress", priority=["urgent", "high", "medium"][i % 3], due_date=now + timedelta(days=-1 if i < 2 else i), company_id=comp.id, creator_id=admin_u.id, assigned_user_id=sales_u.id if i % 2 == 0 else dev_u.id))
            db.add(CalendarEvent(title=f"{comp.name} Weekly Demo", event_type=["meeting", "deadline", "renewal"][i % 3], start_at=now + timedelta(days=i), company_id=comp.id, owner_id=pm_u.id))

        db.add(Message(content="Welcome to your codeVstudio Client Thread! Milestone 1 is ready for review.", sender_id=pm_u.id, company_id=companies[0].id))
        db.add(Message(content="Looks great! Approved the design tokens.", sender_id=client_u.id, company_id=companies[0].id))
        db.add(FileItem(filename="codeVstudio_Architecture_Spec.pdf", file_url="/brand/logo.png", size_bytes=248000, file_type="application/pdf", folder="Architecture", access_level="client", uploaded_by_id=pm_u.id, company_id=companies[0].id))

        wf = AutomationWorkflow(name="Website Lead -> Assign + Follow-up", trigger_event="lead.created", conditions=[{"field": "source", "equals": "website"}], actions=[{"type": "assign_round_robin"}, {"type": "create_task"}, {"type": "send_template"}], is_active=True, run_count=14)
        db.add(wf)
        db.flush()
        db.add(AutomationRun(workflow_id=wf.id, status="success", payload={"lead": "Acme Corp India"}))

        db.add(EmailTemplate(name="Discovery Call Follow-up", subject="Next steps for {{company_name}} — codeVstudio", body="Hi {{contact_name}}, attached is your Project Brief link.", category="sales"))
        db.add(EmailTemplate(name="Invoice Reminder (INR)", subject="Friendly reminder: Invoice {{invoice_number}}", body="Hi {{contact_name}}, your GST invoice is ready for NEFT/UPI settlement.", category="finance"))
        db.add(EmailSequence(name="Inbound Agency Nurture (3-step)", steps=[{"day": 1, "template": "Discovery Call Follow-up"}, {"day": 4, "template": "Case Study Deck"}], sent_count=42, open_count=29, is_active=True))

        db.add(Notification(user_id=admin_u.id, title="Proposal Accepted by Acme Corp India", body="Auto-created Project & 2 Milestones.", category="deal", link="/projects"))
        db.add(Notification(user_id=admin_u.id, title="Invoice INV-2026-1004 Overdue", body="Kala Studio invoice is 5 days past due.", category="finance", link="/finance"))

        db.commit()
        print("Successfully seeded realistic codeVstudio INR CRM demo data!")
    finally:
        db.close()


if __name__ == "__main__":
    seed_all()
