def _admin_headers(client):
    tok = client.post(
        "/api/v1/auth/login",
        data={"username": "admin_test@test.com", "password": "password"},
    ).json()["access_token"]
    return {"Authorization": f"Bearer {tok}"}


def test_lead_scoring_dedupe_round_robin_and_convert(client):
    headers = _admin_headers(client)

    # Create lead 1
    r1 = client.post(
        "/api/v1/leads-v2",
        json={
            "business_name": "Kala Fintech Pvt Ltd",
            "contact_name": "Riya Sen",
            "email": "riya@kalafintech.in",
            "website_url": "https://kalafintech.in",
            "source": "website",
            "estimated_value": 450000,
        },
        headers=headers,
    )
    assert r1.status_code == 200
    lead1 = r1.json()
    assert lead1["score"] >= 60
    assert len(lead1["score_breakdown"]) >= 1

    # Duplicate check triggers 409
    r_dup = client.post(
        "/api/v1/leads-v2",
        json={"business_name": "Kala Fintech Pvt Ltd", "email": "riya@kalafintech.in"},
        headers=headers,
    )
    assert r_dup.status_code == 409

    # Allow duplicate & merge
    r2 = client.post(
        "/api/v1/leads-v2",
        json={"business_name": "Kala Fintech Duplicate", "email": "riya@kalafintech.in", "allow_duplicate": True},
        headers=headers,
    )
    assert r2.status_code == 200
    dups = client.get("/api/v1/leads-v2/duplicates", headers=headers).json()
    assert len(dups) >= 1

    merge_res = client.post(
        "/api/v1/leads-v2/merge",
        json={"primary_id": lead1["id"], "duplicate_id": r2.json()["id"]},
        headers=headers,
    )
    assert merge_res.status_code == 200

    # Convert lead -> Company + Contact + Deal
    conv = client.post(f"/api/v1/leads-v2/{lead1['id']}/convert", headers=headers)
    assert conv.status_code == 200
    data = conv.json()
    assert data["company_id"]
    assert data["deal_id"]

    # Move deal stage & check forecast
    mv = client.patch(
        f"/api/v1/deals/{data['deal_id']}/stage",
        json={"stage": "proposal"},
        headers=headers,
    )
    assert mv.status_code == 200
    assert mv.json()["stage"] == "proposal"

    fc = client.get("/api/v1/deals/forecast", headers=headers)
    assert fc.status_code == 200
    assert fc.json()["total_pipeline"] >= 450000

    # Client Thread aggregates company lifecycle
    thread = client.get(f"/api/v1/client-thread/{data['company_id']}", headers=headers)
    assert thread.status_code == 200
    assert len(thread.json()["timeline"]) >= 1


def test_proposal_accept_creates_project_and_invoice_gst_totals(client):
    headers = _admin_headers(client)
    comp = client.post(
        "/api/v1/crm/companies",
        json={"name": "Veda Health Tech", "industry": "HealthTech", "segment": "Enterprise"},
        headers=headers,
    ).json()

    # Create Proposal with line items & milestones
    prop = client.post(
        "/api/v1/proposals-v2",
        json={
            "company_id": comp["id"],
            "title": "Veda Patient App Build",
            "currency": "INR",
            "line_items": [{"description": "Full-stack build", "qty": 1, "unit_price": 500000}],
            "milestones": [
                {"title": "Design System", "amount": 200000},
                {"title": "API & Launch", "amount": 300000},
            ],
        },
        headers=headers,
    ).json()
    assert prop["total_amount"] == 500000

    # Accept & e-sign -> auto-creates Project
    acc = client.post(
        f"/api/v1/proposals-v2/{prop['id']}/accept",
        json={"signed_by": "Dr. Ananya Rao"},
        headers=headers,
    )
    assert acc.status_code == 200
    proj_id = acc.json()["project_id"]

    # Log time on project
    te = client.post(
        f"/api/v1/projects-v2/{proj_id}/time",
        json={"hours": 8.0, "billable": True, "notes": "Architecture sprint"},
        headers=headers,
    )
    assert te.status_code == 200

    # Create Invoice with 18% GST
    inv = client.post(
        "/api/v1/finance-v2/invoices",
        json={
            "company_id": comp["id"],
            "project_id": proj_id,
            "currency": "INR",
            "tax_rate": 18.0,
            "line_items": [{"description": "Milestone 1", "qty": 1, "unit_price": 200000}],
        },
        headers=headers,
    ).json()
    assert inv["subtotal"] == 200000
    assert inv["tax_amount"] == 36000
    assert inv["total_amount"] == 236000

    pay = client.post(f"/api/v1/finance-v2/invoices/{inv['id']}/pay", headers=headers)
    assert pay.status_code == 200


def test_csv_import_export_and_automations(client):
    headers = _admin_headers(client)
    csv_bytes = b"name,email,phone,segment\nKabir Das,kabir@acme.in,9876543210,SaaS\n"
    imp = client.post(
        "/api/v1/crm/contacts/import-csv",
        files={"file": ("contacts.csv", csv_bytes, "text/csv")},
        headers=headers,
    )
    assert imp.status_code == 200
    assert imp.json()["imported"] == 1

    exp = client.get("/api/v1/crm/contacts/export-csv", headers=headers)
    assert exp.status_code == 200
    assert "kabir@acme.in" in exp.text

    wf = client.post(
        "/api/v1/automations",
        json={
            "name": "Website Lead Welcome",
            "trigger_event": "lead.created",
            "conditions": [{"field": "source", "equals": "website"}],
            "actions": [{"type": "assign_owner"}, {"type": "send_email"}],
        },
        headers=headers,
    ).json()
    run = client.post(f"/api/v1/automations/{wf['id']}/run", headers=headers)
    assert run.status_code == 200
    assert run.json()["status"] == "success"
