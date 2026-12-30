from datetime import date, datetime, timedelta
from decimal import Decimal
from unittest import mock

from django.db import IntegrityError, transaction
from django.utils import timezone
from rest_framework.test import APITestCase

from apps.accounts.models import User
from apps.cms.models import CaseStudy
from apps.crm.models import Client, Subscription
from apps.projects.models import Project

from .models import BankTransaction, BillingSettings, Expense, Invoice, Payment, Quotation, next_number

LINES = [{"description": "Website", "quantity": "1", "rate": "10000"}, {"description": "Support", "quantity": "2.5", "rate": "199.99"}]


class BillingTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.boss = User.objects.create_user("boss", "boss@test.local", "x", role="manager")
        cls.member = User.objects.create_user("mem", "mem@test.local", "x", role="member")
        cls.buyer = Client.objects.create(name="A", company="Acme")
        cls.other = Client.objects.create(name="B")

    def setUp(self):
        self.client.force_authenticate(self.boss)

    def call(self, method, url, body=None, code=200):
        r = getattr(self.client, method)(f"/api/admin/{url}/", body, format="json")
        self.assertEqual(r.status_code, code, (url, r.data))
        return r.data

    def invoice(self, **extra):
        return self.call("post", "invoices", {"client": self.buyer.pk, "items": LINES, "status": "sent", **extra}, 201)

    def pay(self, invoice, amount, code=201, **extra):
        return self.call("post", "payments", {"invoice": invoice["id"], "amount": amount, **extra}, code)

    def test_only_managers(self):
        self.client.force_authenticate(self.member)
        for url in ["accounting", "billing-settings", "quotations", "invoices", "payments", "expenses", "bank-accounts", "bank-transactions", "receivables", "outstanding"]:
            self.call("get", url, code=403)
        self.client.force_authenticate(None)
        self.call("get", "accounting", code=401)

    def test_server_works_out_the_total(self):
        d = self.invoice(discount="499.98", gst_rate="18", total="1", paid="999")
        self.assertEqual((d["subtotal"], d["gst_amount"], d["total"], d["paid"]), ("10499.98", "1800.00", "11800.00", "0.00"))
        self.assertEqual([(g["label"], g["rate"], g["amount"]) for g in d["gst_lines"]], [("CGST", Decimal(9), Decimal(900)), ("SGST", Decimal(9), Decimal(900))])
        d = self.call("patch", f"invoices/{d['id']}", {"gst_type": "interstate", "gst_rate": "5"})
        self.assertEqual((d["total"], [g["label"] for g in d["gst_lines"]]), ("10500.00", ["IGST"]))

    def test_the_bill_is_in_whole_rupees(self):
        line = {"description": "x", "quantity": "1", "hsn": "998314", "unit": "Nos"}
        d = self.invoice(items=[{**line, "rate": "100.40"}], vehicle_no="TN 37 AB 1", round_off="9")
        self.assertEqual((d["subtotal"], d["round_off"], d["total"], d["vehicle_no"]), ("100.40", "-0.40", "100.00", "TN 37 AB 1"))
        self.assertEqual(d["items"], [{**line, "quantity": "1.00", "rate": "100.40"}])
        d = self.call("patch", f"invoices/{d['id']}", {"items": [{**line, "rate": "100.50", "hsn": ""}]})
        self.assertEqual((d["round_off"], d["total"], "hsn" in d["items"][0]), ("0.50", "101.00", False))
        # one from before keeps its paise until its amounts change
        Invoice.objects.update(round_off=0, total="100.50")
        d = self.call("patch", f"invoices/{d['id']}", {"po_no": "7", "items": d["items"], "discount": "0"})
        self.assertEqual((d["round_off"], d["total"]), ("0.00", "100.50"))
        self.assertEqual(self.call("patch", f"invoices/{d['id']}", {"gst_rate": "18"})["total"], "119.00")

    def test_halves_of_gst_add_up(self):
        d = self.invoice(items=[{"description": "x", "quantity": "1", "rate": "0.50"}], gst_rate="18")
        self.assertEqual((d["gst_amount"], sum(g["amount"] for g in d["gst_lines"])), ("0.09", Decimal("0.09")))

    def test_bad_documents_are_explained(self):
        for extra, field in [
            ({"items": []}, "items"), ({"items": "x"}, "items"), ({"items": [None]}, "items"),
            ({"items": [{"description": "x", "quantity": "0", "rate": "1"}]}, "items"),
            ({"items": [{"description": "", "quantity": "1", "rate": "1"}]}, "items"),
            ({"items": [{"description": "x", "quantity": "900000", "rate": "900000000"}]}, "items"),
            ({"discount": "99999"}, "discount"), ({"gst_rate": "101"}, "gst_rate"), ({"client": None}, "client"),
            ({"issued_on": "2026-02-01", "due_on": "2026-01-01"}, "due_on"),
        ]:
            r = self.client.post("/api/admin/invoices/", {"client": self.buyer.pk, "items": LINES, **extra}, format="json")
            self.assertEqual((r.status_code, list(r.data)), (400, [field]), extra)
            self.assertIsInstance(r.data[field][0], str)

    def test_numbers_follow_the_financial_year(self):
        make = lambda **e: self.invoice(due_on=None, **e)["number"]  # noqa: E731
        self.assertEqual(make(issued_on="2026-03-31"), "INV-2526-001")
        self.assertEqual(make(issued_on="2026-04-01"), "INV-2627-001")
        self.assertEqual(make(issued_on="2026-05-01", number="INV-2627-041"), "INV-2627-041")
        self.assertEqual(make(issued_on="2026-05-01"), "INV-2627-042")
        self.call("post", "invoices", {"client": self.buyer.pk, "items": LINES, "number": "INV-2627-041"}, 400)
        self.assertEqual(next_number(Invoice, "INV", date(2099, 4, 1)), "INV-9900-001")

    def test_payments_decide_the_state(self):
        today = timezone.localdate()
        inv = self.invoice(items=[{"description": "x", "quantity": "1", "rate": "100"}])
        state = lambda: self.call("get", f"invoices/{inv['id']}")["state"]  # noqa: E731
        first = self.pay(inv, "40.10")
        self.assertEqual((first["client"], first["number"][:4], state()), (self.buyer.pk, "RCP-", "partly_paid"))
        Invoice.objects.update(issued_on=today - timedelta(days=9), due_on=today - timedelta(days=1))
        self.assertEqual(state(), "overdue")
        self.assertIn("59.90", self.pay(inv, "59.91", 400)["amount"][0])
        self.pay(inv, "59.90")
        self.assertEqual(state(), "paid")
        for name, count in [("paid", 1), ("open", 0), ("overdue", 0), ("draft", 0), ("nope", 0)]:
            self.assertEqual(self.client.get(f"/api/admin/invoices/?state={name}").data["count"], count, name)
        self.call("patch", f"payments/{first['id']}", {"amount": "40.11"}, 400)
        self.call("patch", f"payments/{first['id']}", {"amount": "10", "invoice": inv["id"], "client": self.buyer.pk})
        self.assertEqual(self.call("get", f"invoices/{inv['id']}")["balance"], "30.10")
        self.call("delete", f"payments/{first['id']}", code=204)
        self.assertEqual(self.call("get", f"invoices/{inv['id']}")["paid"], "59.90")

    def test_paid_invoices_are_protected(self):
        inv = self.invoice()
        self.call("delete", f"invoices/{inv['id']}", code=400)  # the client has it
        self.pay(inv, "5000")
        for body in [{"items": [{"description": "x", "quantity": "1", "rate": "4999"}]}, {"status": "cancelled"}, {"status": "draft"}, {"client": self.other.pk}]:
            self.call("patch", f"invoices/{inv['id']}", body, 400)
        self.call("delete", f"invoices/{inv['id']}", code=400)
        self.call("delete", f"clients/{self.buyer.pk}", code=400)
        self.call("delete", f"clients/{self.other.pk}", code=204)

    def test_payment_rules(self):
        draft = self.invoice(status="draft")
        self.pay(draft, "1")
        self.assertEqual(Invoice.objects.get(pk=draft["id"]).status, "sent")
        cancelled = self.invoice(status="cancelled")
        self.pay(cancelled, "1", 400)
        self.pay(draft, "0", 400)
        self.pay(draft, "1", 400, paid_on=str(timezone.localdate() + timedelta(days=1)))
        self.call("post", "payments", {"amount": "5"}, 400)
        advance = self.call("post", "payments", {"amount": "5", "client": self.other.pk}, 201)  # no invoice yet
        self.call("patch", f"payments/{advance['id']}", {"invoice": draft["id"]}, 400)
        self.assertEqual(self.pay(draft, "1", client=self.other.pk)["client"], self.buyer.pk)

    def test_database_refuses_bad_money(self):
        inv = self.invoice()
        for write in [
            lambda: Invoice.objects.update(paid=99999), lambda: Invoice.objects.update(status="paid"),
            lambda: Payment.objects.create(client=self.buyer, amount=0), lambda: Expense.objects.create(title="x", amount=-1),
            lambda: Payment.objects.create(client=self.buyer, invoice_id=inv["id"], amount=99999),
            lambda: BillingSettings.objects.bulk_create([BillingSettings(pk=2)]),
        ]:
            with self.assertRaises(IntegrityError), transaction.atomic():
                write()

    def test_quotation_becomes_one_invoice(self):
        BillingSettings(payment_days=10, invoice_terms="Pay soon").save()
        q = self.call("post", "quotations", {"client": self.buyer.pk, "items": LINES, "status": "sent", "gst_rate": "18", "valid_until": str(timezone.localdate())}, 201)
        self.assertEqual((q["number"][:5], q["state"], q["invoice_id"]), ("QTNE-", "sent", None))
        inv = self.call("post", f"quotations/{q['id']}/invoice")
        self.assertEqual(self.call("post", f"quotations/{q['id']}/invoice")["id"], inv["id"])
        self.assertEqual((inv["total"], inv["state"], inv["notes"], inv["quotation_number"]), ("12390.00", "draft", "Pay soon", q["number"]))
        self.assertEqual(inv["due_on"], str(timezone.localdate() + timedelta(days=10)))
        q = self.call("get", f"quotations/{q['id']}")
        self.assertEqual((q["state"], q["invoice_number"]), ("accepted", inv["number"]))
        self.call("delete", f"invoices/{inv['id']}", code=204)  # a draft may go
        old = Quotation.objects.create(client=self.buyer, items=LINES, status="sent", issued_on=date(2026, 1, 1), valid_until=date(2026, 1, 2))
        self.assertEqual(old.state, "expired")

    def test_quotation_holds_the_whole_offer(self):
        line = {"description": "Website", "quantity": "1", "rate": "30000", "details": "All pages", "points": ["Gallery", "Enquiry form"]}
        plan = [{"milestone": "Advance", "share": "20"}, {"milestone": "Handover", "share": "80"}]
        q = self.call("post", "quotations", {
            "client": self.buyer.pk, "kind": "complete", "items": [line], "gst_rate": "18", "payment_plan": plan,
            "optional_services": [{"name": "Monthly SEO", "amount": None}, {"name": "Support", "amount": "2000"}],
            "timeline": [{"period": "Week 1", "milestone": "Design"}],
        }, 201)
        self.assertEqual((q["total"], q["kind_label"], q["items"][0]["points"]), ("35400.00", "Website, SEO & digital marketing", ["Gallery", "Enquiry form"]))
        self.assertEqual(q["optional_services"], [{"name": "Monthly SEO"}, {"name": "Support", "amount": "2000.00"}])
        url = f"quotations/{q['id']}"
        self.assertIn("90%", str(self.call("patch", url, {"payment_plan": [{"milestone": "All", "share": "90"}]}, 400)))
        self.assertIn("Line 1, points", str(self.call("patch", url, {"items": [{**line, "points": ["x" * 301]}]}, 400)))
        # the invoice has the amounts only, and the wording can still change after it went out
        inv = self.call("post", f"{url}/invoice")
        self.assertEqual(inv["items"], [{"description": "Website", "quantity": "1.00", "rate": "30000.00"}])
        self.call("patch", f"invoices/{inv['id']}", {"status": "sent"})
        self.call("patch", url, {"items": [{**line, "details": "Every page"}]})
        self.call("patch", url, {"items": [{**line, "rate": "1"}]}, 400)

    def test_accounting_adds_up(self):
        today = date(2026, 12, 28)  # a Monday
        with mock.patch.object(timezone, "localdate", return_value=today):
            inv = self.invoice(items=[{"description": "x", "quantity": "1", "rate": "1000"}], issued_on="2026-12-01", due_on="2026-12-10")
            self.invoice(status="draft", items=[{"description": "x", "quantity": "1", "rate": "7"}])
            for day, amount in [("2026-12-28", "100"), ("2026-12-27", "50"), ("2026-12-01", "20"), ("2026-11-30", "5"), ("2026-03-31", "3"), ("2025-12-31", "1")]:
                self.call("post", "payments", {"client": self.buyer.pk, "amount": amount, "paid_on": day}, 201)
            self.pay(inv, "300", paid_on="2026-12-28")
            self.call("post", "expenses", {"title": "Rent", "amount": "80", "spent_on": "2026-12-05", "category": "rent"}, 201)
            self.call("post", "expenses", {"title": "Old", "amount": "9", "spent_on": "2026-11-05"}, 201)
            d = self.call("get", "accounting")
        self.assertEqual([(d[k]["amount"], d[k]["before"]) for k in ["today", "week", "month"]], [(400, 50), (400, 50), (470, 5)])
        self.assertEqual(d["year"]["amount"], 475)
        self.assertEqual([len(d[k]) for k in ["daily", "weekly", "monthly"]], [14, 12, 12])
        self.assertEqual((d["daily"][-1]["amount"], d["weekly"][-2]["amount"], d["monthly"][-1]["amount"]), (400, 50, 470))
        self.assertEqual((d["monthly"][0]["start"], d["monthly"][2]["amount"]), (date(2026, 1, 1), 3))
        self.assertEqual((d["spent"]["amount"], len(d["spent"]["by_category"])), (80, 1))
        self.assertEqual((d["owed"], d["overdue"]), ({"count": 1, "amount": 700},) * 2)

    def test_bank_details_stay_private(self):
        d = self.call("patch", "billing-settings", {"bank_details": "ACC 123", "gst_number": "33abcde1234f1z5"})
        self.assertEqual((d["gst_number"], d["company"]["company_name"]), ("33ABCDE1234F1Z5", "HaizoTech"))
        self.call("patch", "billing-settings", {"gst_number": "12"}, 400)
        self.client.force_authenticate(None)
        self.assertNotIn("ACC 123", str(self.client.get("/api/public/settings/").content))

    def quote(self, code=201, **extra):
        return self.call("post", "quotations", {"items": LINES, **extra}, code)

    def test_new_customers_stay_out_of_clients_until_sent_there(self):
        self.quote(400)
        self.assertIn("customer", self.quote(400, customer={"company": "No name"}))
        names = lambda **p: {c["name"] for c in self.client.get("/api/admin/clients/", p).data["results"]}  # noqa: E731
        q = self.quote(client=None, customer={"name": "Nila", "phone": "98", "gst_number": "33abcde1234f1z5"}, issued_on="2026-12-05", valid_until=None)
        self.assertEqual((q["number"], q["client_name"], q["client_detail"]["gst_number"]), ("QTNN-262712-001", "Nila", "33ABCDE1234F1Z5"))
        self.assertEqual((names(), names(prospects="true")), ({"A", "B"}, {"Nila"}))
        # the same person again, with a corrected phone number
        again = self.quote(client=q["client"], customer={"name": "Nila", "phone": "99"}, issued_on="2026-12-06")
        self.assertEqual((again["client"], again["client_detail"]["phone"], again["number"]), (q["client"], "99", "QTNN-262712-002"))
        self.quote(400, client=self.buyer.pk, customer={"name": "Hijack"})
        self.call("patch", f"clients/{q['client']}", {"is_prospect": False})
        self.assertNotIn("Nila", names())
        self.call("post", f"clients/{q['client']}/promote")
        self.assertIn("Nila", names())
        self.assertEqual(self.call("get", f"quotations/{q['id']}")["number"], "QTNN-262712-001")  # already given out
        self.assertEqual(self.quote(client=q["client"], issued_on="2026-12-07")["number"], "QTNE-262712-001")
        self.assertEqual(self.quote(client=q["client"], issued_on="2027-01-07")["number"], "QTNE-262701-001")

    def test_draft_quotation_changes_kind_of_number(self):
        q = self.quote(client=self.buyer.pk, issued_on="2026-12-05")
        q2 = self.call("patch", f"quotations/{q['id']}", {"client": None, "customer": {"name": "New"}, "number": q["number"]})
        self.assertEqual((q["number"], q2["number"]), ("QTNE-262712-001", "QTNN-262712-001"))
        self.call("delete", f"quotations/{q['id']}", code=204)
        self.assertFalse(Client.objects.filter(name="New").exists())
        self.assertTrue(Client.objects.filter(pk=self.buyer.pk).exists())

    def test_won_quotation_is_in_invoices(self):
        q = self.quote(customer={"name": "Nila"}, status="sent")
        url = f"quotations/{q['id']}"
        self.assertEqual(Invoice.objects.count(), 0)
        won = self.call("patch", url, {"status": "accepted"})
        inv = Invoice.objects.get()
        self.assertEqual((won["invoice_id"], str(inv.total), inv.client_id), (inv.pk, "10500.00", q["client"]))
        self.call("patch", url, {**won, "notes": "x"})
        self.assertEqual(Invoice.objects.count(), 1)
        d = self.call("get", "accounting")["drafts"]
        self.assertEqual((d["count"], d["amount"]), (1, 10500))
        # the invoice follows the quotation until it goes out
        self.call("patch", url, {"items": [{"description": "x", "quantity": "1", "rate": "500"}]})
        inv.refresh_from_db()
        self.assertEqual(inv.total, 500)
        self.assertIn(inv.number, self.call("patch", url, {"status": "declined"}, 400)["status"][0])
        self.call("patch", f"invoices/{inv.pk}", {"status": "sent"})
        self.call("patch", url, {"discount": "5"}, 400)
        self.call("patch", url, {"notes": "fine"})
        self.call("patch", f"invoices/{inv.pk}", {"status": "cancelled"})
        self.call("patch", url, {"status": "declined"})
        self.assertIsNotNone(self.quote(client=self.buyer.pk, status="accepted")["invoice_id"])

    def income(self, code=201, **extra):
        return self.call("post", "payments", {"amount": "100", **extra}, code)

    def test_income_from_projects_clients_and_other_sources(self):
        project = Project.objects.create(name="Shop", client=self.buyer)
        d = self.income(project=project.pk, paid_on="2026-08-05")
        self.assertEqual((d["received_from"], d["origin"], d["invoice"]), ("Shop", {"project": project.pk}, None))
        self.assertIn("origin", self.income(400, source=" "))
        self.income(source="Workshop")
        d2 = self.income(source="Workshop")
        self.assertEqual(self.call("get", "payments/sources"), ["Workshop"])
        d2 = self.call("patch", f"payments/{d2['id']}", {"project": None, "source": "", "client": self.buyer.pk})
        self.assertEqual((d2["received_from"], d2["origin"]), ("Acme", {"client": self.buyer.pk}))
        self.call("patch", f"payments/{d2['id']}", {"amount": "7"})
        # a project nobody listed yet
        new = self.income(new_project={"name": "Fresh", "kind": "client", "client": None})
        made = Project.objects.get(name="Fresh")
        self.assertEqual((new["project"], made.manager, made.code[:4]), (made.pk, self.boss, "HTC-"))
        self.income(400, new_project={"name": ""})
        # the income outlives its project
        self.call("delete", f"projects/{project.pk}", code=204)
        d = self.call("get", f"payments/{d['id']}")
        self.assertEqual((d["received_from"], d["project"], d["amount"]), ("Shop", None, "100.00"))
        # an invoice already says where its money came from
        paid = self.pay(self.invoice(), "5", source="x", new_project={"name": "No"})
        self.assertEqual((paid["received_from"], Project.objects.filter(name="No").exists()), ("Acme", False))

    def test_outstanding_counts_every_amount_once(self):
        today = timezone.localdate()
        ago, later = today - timedelta(days=3), today + timedelta(days=9)
        shop = Project.objects.create(name="Shop", client=self.buyer, budget=50000, due_date=later)
        Project.objects.create(name="Off", client=self.buyer, budget=9, status="cancelled")
        Project.objects.create(name="Own", kind="product", budget=9)
        row = lambda key: next(r for r in self.call("get", "outstanding")["rows"] if r["key"] == key)  # noqa: E731
        sums = lambda: tuple(int(self.call("get", "outstanding")[k]) for k in ["total", "received", "pending"])  # noqa: E731
        self.assertEqual((sums(), row(f"project-{shop.pk}")["due_on"]), ((50000, 0, 50000), later))
        self.income(project=shop.pk, amount="10000")
        one = [{"description": "x", "quantity": "1", "rate": "20000"}]
        inv = self.invoice(project=shop.pk, items=one, issued_on=str(ago), due_on=str(ago))
        self.pay(inv, "5000")
        self.assertEqual(sums(), (50000, 15000, 35000))
        r = row(f"project-{shop.pk}")
        self.assertEqual((r["due_on"], r["overdue"], r["invoices"][0]["balance"]), (ago, True, 15000))
        self.call("patch", f"projects/{shop.pk}", {"payment_due_on": str(later)})
        self.assertFalse(row(f"project-{shop.pk}")["overdue"])
        # GST takes the invoices over the budget
        self.invoice(project=shop.pk, items=one, gst_rate="18"), self.invoice(project=shop.pk, items=one)
        self.assertEqual(sums(), (63600, 15000, 48600))
        # without a project, and drafts don't count
        alone = self.invoice(items=one)
        self.invoice(items=one, status="draft")
        self.assertEqual((sums()[0], row(f"invoice-{alone['id']}")["pending"]), (83600, 20000))

    def test_amounts_to_collect_by_hand(self):
        self.assertIn("origin", self.call("post", "receivables", {"title": "Old work", "amount": "100"}, 400))
        r = self.call("post", "receivables", {"title": "Old work", "amount": "100", "client": self.buyer.pk, "due_on": "2026-01-01"}, 201)
        p = self.call("post", "payments", {"receivable": r["id"], "amount": "60"}, 201)
        self.assertEqual((p["received_from"], p["client"]), ("Acme", self.buyer.pk))
        self.call("post", "payments", {"receivable": r["id"], "amount": "41"}, 400)
        self.call("patch", f"payments/{p['id']}", {"amount": "101"}, 400)
        self.call("patch", f"payments/{p['id']}", {"amount": "70", "receivable": r["id"], "client": self.buyer.pk})
        self.call("patch", f"receivables/{r['id']}", {"amount": "69"}, 400)
        d = self.call("get", "outstanding")
        self.assertEqual((d["total"], d["received"], d["pending"], d["overdue"]), (100, 70, 30, {"count": 1, "amount": 30}))
        self.call("delete", f"clients/{self.buyer.pk}", code=400)
        self.call("delete", f"receivables/{r['id']}", code=204)
        self.assertEqual((self.call("get", "outstanding")["rows"], Payment.objects.count()), ([], 1))
        self.call("post", "receivables", {"title": "x", "amount": "1", "source": "Neighbour"}, 201)
        self.assertEqual(self.call("get", "outstanding")["rows"][0]["client_name"], "Neighbour")

    def test_newest_work_is_on_top(self):
        first, second = [Project.objects.create(name=n) for n in "ab"]
        self.call("patch", f"projects/{first.pk}", {"name": "edited"})
        self.assertEqual([p["id"] for p in self.call("get", "projects")["results"]], [second.pk, first.pk])
        old, new = [CaseStudy.objects.create(title=t, client_name="c", summary="s") for t in ["old", "new"]]
        for url in ["/api/admin/case-studies/", "/api/public/case-studies/"]:
            d = self.client.get(url).data
            self.assertEqual([c["id"] for c in (d["results"] if "results" in d else d)], [new.pk, old.pk])

    def test_months_start_in_august(self):
        with mock.patch.object(timezone, "localdate", return_value=date(2026, 12, 29)):
            self.income(source="x", paid_on="2026-08-31")
            months = lambda: [(m["start"].month, m["amount"]) for m in self.call("get", "accounting")["monthly"]]  # noqa: E731
            self.assertEqual(months(), [(8, 100), (9, 0), (10, 0), (11, 0), (12, 0)])
            self.assertEqual(self.call("get", "accounting")["year"]["amount"], 100)
            self.income(source="x", paid_on="2026-06-30")
            self.assertEqual(months()[0], (6, 100))
        with mock.patch.object(timezone, "localdate", return_value=date(2027, 9, 1)):
            self.assertEqual((len(months()), months()[0][0]), (12, 10))

    def test_bank_account_follows_income_and_expenses(self):
        acc = self.call("post", "bank-accounts", {"name": "HDFC", "opening_balance": "-50", "last_digits": "1234"}, 201)["id"]
        self.call("post", "bank-accounts", {"name": "x", "last_digits": "12a"}, 400)
        balance = lambda: self.call("get", f"bank-accounts/{acc}")["balance"]  # noqa: E731
        rows = lambda **p: self.client.get("/api/admin/bank-transactions/", {"account": acc, **p}).data["results"]  # noqa: E731
        got = self.income(source="Workshop", account=acc)
        spent = self.call("post", "expenses", {"title": "Rent", "amount": "30", "account": acc}, 201)
        own = self.call("post", "bank-transactions", {"account": acc, "direction": "out", "amount": "5", "title": "Cash taken out"}, 201)
        self.assertEqual((balance(), {r["name"] for r in rows()}), (15, {"Workshop", "Rent", "Cash taken out"}))
        self.assertEqual([r["name"] for r in rows(search="work")], ["Workshop"])
        self.call("patch", f"payments/{got['id']}", {"amount": "200"})
        self.assertEqual((balance(), len(rows())), (115, 3))
        line = rows(direction="in")[0]
        self.call("patch", f"bank-transactions/{line['id']}", {"amount": "1"}, 400)
        self.call("delete", f"bank-transactions/{line['id']}", code=204)
        self.assertEqual((balance(), self.call("get", f"payments/{got['id']}")["account"]), (-85, None))
        self.call("delete", f"expenses/{spent['id']}", code=204)
        self.call("patch", f"bank-transactions/{own['id']}", {"amount": "10"})
        self.assertEqual(balance(), -60)
        for bad in [{"title": ""}, {"amount": "0"}, {"date": "2999-01-01"}, {"direction": "up"}]:
            self.call("post", "bank-transactions", {"account": acc, "amount": "5", "title": "x", **bad}, 400)
        # only money marked as income counts as sales
        self.assertEqual(self.call("get", "accounting")["today"]["amount"], 200)
        self.call("patch", f"payments/{got['id']}", {"account": acc})
        self.call("delete", f"bank-accounts/{acc}", code=204)
        self.assertEqual((BankTransaction.objects.count(), Payment.objects.count()), (0, 1))


class RecurringTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.boss = User.objects.create_user("boss", "boss@test.local", "x", role="manager")

    def setUp(self):
        self.client.force_authenticate(self.boss)

    def on(self, day):
        real = timezone.localdate
        return mock.patch.object(timezone, "localdate", side_effect=lambda value=None: real(value) if value else date.fromisoformat(day))

    def add(self, day, **kw):
        noon = datetime.fromisoformat(f"{day}T12:00+05:30")
        with self.on(day), mock.patch.object(timezone, "now", return_value=noon):
            r = self.client.post("/api/admin/subscriptions/", {"name": "Tool", "cost": "100", "category": "ai", **kw}, format="json")
        self.assertEqual(r.status_code, 201, r.data)
        return r.data["id"]

    def edit(self, day, pk, **kw):
        with self.on(day):
            r = self.client.patch(f"/api/admin/subscriptions/{pk}/", kw, format="json")
        self.assertEqual(r.status_code, 200, r.data)

    def seen(self, day):
        with self.on(day):
            rows = self.client.get("/api/admin/expenses/", {"ordering": "spent_on"}).data["results"]
        return [(r["spent_on"], r["amount"]) for r in rows]

    def test_each_payment_is_entered_once_when_due(self):
        self.add("2026-12-28", started_on="2026-10-31")
        self.assertEqual(self.seen("2026-12-28"), [("2026-11-30", "100.00")])
        self.assertEqual(len(self.seen("2026-12-31")), 2)
        self.assertEqual([d for d, _ in self.seen("2027-03-01")], ["2026-11-30", "2026-12-31", "2027-01-31", "2027-02-28"])
        self.assertEqual(len(self.seen("2027-03-01")), 4)
        self.assertEqual(Expense.objects.first().category, "software")

    def test_yearly_is_one_full_payment(self):
        self.add("2026-12-28", cycle="yearly", cost="4000", next_renewal="2027-06-10")
        self.assertEqual(self.seen("2027-06-09"), [("2026-06-10", "4000.00")])
        self.assertEqual(self.seen("2028-01-01"), [("2026-06-10", "4000.00"), ("2027-06-10", "4000.00")])
        self.add("2026-12-28", name="Future", started_on="2028-05-01")
        self.add("2026-12-28", name="Dollars", currency="USD")
        self.add("2026-12-28", name="Free")
        Subscription.objects.filter(name="Free").update(cost=None)
        self.assertEqual(len(self.seen("2028-01-01")), 3)

    def test_without_dates_it_counts_from_the_day_it_was_added(self):
        pk = self.add("2026-12-28")
        self.assertEqual(self.seen("2026-12-28"), [("2026-12-28", "100.00")])
        # filling in the price and dates corrects that payment instead of adding another
        self.edit("2026-12-29", pk, cost="150", started_on="2026-12-05", next_renewal="2027-01-05")
        self.assertEqual(self.seen("2027-01-05"), [("2026-12-05", "150.00"), ("2027-01-05", "150.00")])
        self.edit("2027-01-06", pk, cost="200")
        self.assertEqual(self.seen("2027-01-06"), [("2026-12-05", "150.00"), ("2027-01-05", "200.00")])

    def test_manual_renewals_count_when_marked(self):
        pk = self.add("2026-12-28", auto_renew=False, next_renewal="2026-12-23")
        self.assertEqual([d for d, _ in self.seen("2026-12-28")], ["2026-11-23"])
        with self.on("2026-12-28"):
            self.assertEqual(self.client.post(f"/api/admin/subscriptions/{pk}/renew/").data["next_renewal"], "2027-01-23")
        self.assertEqual([d for d, _ in self.seen("2027-02-10")], ["2026-11-23", "2026-12-23"])

    def test_pauses_and_deleted_expenses_are_respected(self):
        pk = self.add("2026-12-10")
        self.edit("2027-01-12", pk, status="paused")  # January was still due
        self.edit("2027-04-12", pk, status="active")
        self.assertEqual([d for d, _ in self.seen("2027-05-10")], ["2026-12-10", "2027-01-10", "2027-05-10"])
        Expense.objects.filter(spent_on="2027-05-10").delete()
        self.assertEqual(len(self.seen("2027-05-20")), 2)
        self.client.delete(f"/api/admin/subscriptions/{pk}/")
        self.assertEqual(len(self.seen("2027-07-20")), 2)
