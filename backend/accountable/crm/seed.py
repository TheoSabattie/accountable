"""CRM sample data (spec §9), built relative to the day it runs (concern 6).

Every date is computed from today, so the dashboard looks alive whenever the
seed runs: wins in each of the last 12 months, deals closing in the months
ahead, a few running late, and follow-ups due soon and overdue.
"""

import calendar
import random
from datetime import UTC, date, datetime, timedelta

from sqlalchemy import Connection, delete, insert, update

from accountable import clock
from accountable.crm.stages import STAGES, USUAL_PROBABILITY
from accountable.crm.tables import activities, contacts, deals, organizations, stage_changes

# (name, website, industry, notes). Websites and email domains use the
# reserved .example name, so no sample link reaches a real company.
ORGANIZATIONS = [
    ("Fieldstone Group", "fieldstonegroup.example", "Manufacturing", "Three plants in the Midwest. Buys through a yearly budget cycle that closes in March."),
    ("Helios Health", "helioshealth.example", "Healthcare", None),
    ("Kestrel Bank", "kestrelbank.example", "Finance", "Every supplier goes through a security review first. Allow six weeks."),
    ("Bluepeak Retail", "bluepeakretail.example", "Retail", None),
    ("Northgate Logistics", "northgatelogistics.example", "Logistics", None),
    ("Orbit Analytics", "orbitanalytics.example", "Software", None),
    ("Summit Foods", "summitfoods.example", "Food and beverage", "Family-owned. Gareth signs anything above $20,000."),
    ("Pinecrest Schools", "pinecrestschools.example", "Education", None),
    ("Tidewater Hotels", "tidewaterhotels.example", "Hospitality", None),
    ("Ardent Media", "ardentmedia.example", "Media", None),
    ("Quarry Labs", None, "Software", None),
    ("Copperline Tools", "copperlinetools.example", "Manufacturing", "Met at the regional trade fair. No project yet."),
]

# (key, name, organization index or None, job title, status)
CONTACTS = [
    ("carlos", "Carlos Mendes", 0, "Chief operating officer", "customer"),
    ("hannah", "Hannah Wright", 0, "Plant manager", "qualified"),
    ("owen", "Owen Price", 0, "Procurement lead", "lead"),
    ("grace", "Grace Kim", 0, "Finance director", "customer"),
    ("nadia", "Nadia Bose", 1, "Head of operations", "customer"),
    ("peter", "Peter Lang", 1, "IT manager", "qualified"),
    ("ruth", "Ruth Okafor", 1, "Practice manager", "lead"),
    ("amir", "Amir Haddad", 1, "Chief financial officer", "customer"),
    ("priya", "Priya Raman", 2, "Head of digital", "customer"),
    ("tom", "Tom Becker", 2, "Security officer", "qualified"),
    ("laura", "Laura Chen", 2, "Procurement manager", "lead"),
    ("sam", "Sam Whitlock", 2, "Branch network director", "lead"),
    ("dana", "Dana Whitfield", 3, "Store operations director", "customer"),
    ("mark", "Mark Ellis", 3, "E-commerce manager", "qualified"),
    ("ivy", "Ivy Turner", 3, "Buyer", "lead"),
    ("rafael", "Rafael Brooks", 4, "Fleet manager", "customer"),
    ("emma", "Emma Novak", 4, "Operations analyst", "lead"),
    ("victor", "Victor Hale", 4, "VP of operations", "qualified"),
    ("diane", "Diane Walsh", 5, "Chief technology officer", "customer"),
    ("leo", "Leo Park", 5, "Product manager", "qualified"),
    ("mia", "Mia Svensson", 5, "Data lead", "customer"),
    ("rachel", "Rachel Stone", 5, "Finance manager", "lead"),
    ("gareth", "Gareth Lewis", 6, "Managing director", "customer"),
    ("olivia", "Olivia Reyes", 6, "Supply chain manager", "lead"),
    ("noah", "Noah Fischer", 6, "Quality manager", "lead"),
    ("ellen", "Ellen Grant", 7, "Head of IT", "customer"),
    ("ben", "Ben Adler", 7, "Business manager", "qualified"),
    ("beatrice", "Beatrice Nolan", 8, "General manager", "customer"),
    ("ian", "Ian Murphy", 8, "Revenue manager", "lead"),
    ("chloe", "Chloe Martin", 8, "Front office manager", "lead"),
    ("yusuf", "Yusuf Chowdhury", 9, "Commercial director", "customer"),
    ("zoe", "Zoe Carter", 9, "Marketing lead", "qualified"),
    ("felix", "Felix Wong", 9, "Managing editor", "lead"),
    ("sofia", "Sofia Ferreira", 10, "Founder", "customer"),
    ("adam", "Adam Ross", 10, "Engineering manager", "qualified"),
    ("jordan", "Jordan Diaz", 11, "Sales manager", "lead"),
    ("ana", "Ana Petrova", 11, "Owner", "lead"),
    ("marcus", "Marcus Lee", None, "Independent consultant", "customer"),
    ("kate", "Kate Morgan", None, "Freelance advisor", "qualified"),
    ("hugo", "Hugo Silva", None, "Independent buyer", "lead"),
]

# Won deals: (name, organization index, contact key, value in dollars, months ago)
# At least one in each of the last 12 months, more in recent months.
WON = [
    ("Fieldstone ERP pilot", 0, "carlos", 8_000, 11),
    ("Helios patient portal", 1, "nadia", 12_000, 10),
    ("Kestrel onboarding audit", 2, "priya", 6_500, 9),
    ("Bluepeak inventory sync", 3, "dana", 9_500, 8),
    ("Quarry Labs licences", 10, "sofia", 4_000, 8),
    ("Orbit data warehouse", 5, "diane", 15_000, 7),
    ("Summit Foods traceability", 6, "gareth", 11_000, 6),
    ("Pinecrest staff portal", 7, "ellen", 7_500, 6),
    ("Tidewater booking engine", 8, "beatrice", 18_000, 5),
    ("Ardent ad platform", 9, "yusuf", 14_000, 5),
    ("Advisory retainer", None, "marcus", 14_500, 4),
    ("Fieldstone shop-floor tablets", 0, "grace", 22_000, 3),
    ("Helios billing module", 1, "amir", 16_500, 3),
    ("Kestrel fraud dashboard", 2, "priya", 26_000, 2),
    ("Orbit Analytics renewal 2026", 5, "mia", 19_000, 2),
    ("Bluepeak POS rollout", 3, "dana", 34_000, 1),
    ("Northgate route planning", 4, "rafael", 28_500, 1),
    ("Fieldstone ERP rollout", 0, "carlos", 41_200, 0),
    ("Quarry Labs platform upgrade", 10, "sofia", 18_600, 0),
    ("Summit Foods warehouse scanners", 6, "gareth", 48_000, 0),
]

# Lost deals: (name, organization index, contact key, value, months ago, last open stage)
LOST = [
    ("Ardent video archive", 9, "zoe", 24_000, 9, "proposal"),
    ("Pinecrest tablet bundle", 7, "ben", 13_000, 7, "negotiation"),
    ("Tidewater spa bookings", 8, "ian", 9_000, 6, "qualified"),
    ("Kestrel mobile app", 2, "tom", 31_000, 4, "negotiation"),
    ("Northgate driver app", 4, "victor", 15_500, 3, "proposal"),
    ("Summit Foods recall tool", 6, "olivia", 6_000, 2, "new"),
    ("Helios telehealth add-on", 1, "peter", 12_500, 1, "proposal"),
]

# Open deals: (name, organization index, contact key, stage, value, close in days
# (negative: late; None: no date), probability set by hand, created at stage)
OPEN = [
    ("Orbit Analytics API access", 5, "leo", "new", 12_000, 75, None, "new"),
    ("Tidewater guest wifi portal", 8, "chloe", "new", 6_500, 110, None, "new"),
    ("Summit Foods supplier portal", 6, "noah", "new", 10_000, 95, None, "new"),
    ("Kestrel Bank branch kiosks", 2, "sam", "new", 22_500, None, None, "new"),
    ("Sourcing tool", None, "hugo", "new", 4_000, 60, None, "new"),
    ("Helios Health expansion", 1, "nadia", "qualified", 34_000, 55, None, "new"),
    ("Northgate fleet tracking", 4, "emma", "qualified", 26_000, 70, None, "qualified"),
    ("Kestrel Bank onboarding", 2, "laura", "qualified", 21_000, -7, None, "new"),
    ("Pinecrest school bundle", 7, "ben", "qualified", 13_000, 80, None, "new"),
    ("Ardent Media renewal", 9, "felix", "qualified", 18_500, 25, 30, "new"),
    ("Bluepeak loyalty app", 3, "mark", "proposal", 42_000, 30, None, "new"),
    ("Orbit Analytics renewal", 5, "diane", "proposal", 18_500, 38, None, "qualified"),
    ("Fieldstone data migration", 0, "hannah", "proposal", 36_000, -11, None, "new"),
    ("Quarry Labs analytics add-on", 10, "adam", "proposal", 21_500, 58, 50, "new"),
    ("Summit Foods ERP", 6, "gareth", "negotiation", 48_000, 16, None, "new"),
    ("Northgate Logistics quote", 4, "victor", "negotiation", 29_500, -3, None, "new"),
    ("Ardent Media licensing", 9, "zoe", "negotiation", 18_500, 23, 60, "qualified"),
    ("Fieldstone maintenance contract", 0, None, "negotiation", 9_800, -15, None, "new"),
]

NOTES = [
    "Budget is confirmed for next quarter",
    "Wants references from a customer in the same industry",
    "Decision moves to the board meeting",
    "Asked for a breakdown of the yearly costs",
    "Prefers a phased rollout, starting with one site",
    "Legal is reviewing the contract terms",
    "Current supplier contract ends in the spring",
    "Champion is keen, finance is still cautious",
]
CALLS = [
    "Walked through pricing tiers with procurement",
    "Discovery call about their current process",
    "Agreed a two-year term if support hours stay",
    "Call with the IT team about integration",
    "Checked in on the pilot results",
    "Went through the open questions on the proposal",
    "Introductory call, they found us through a referral",
    "Talked through the implementation timeline",
]
EMAILS = [
    "Sent proposal v2 with the annual discount",
    "Shared the security questionnaire",
    "Sent the case study and pricing sheet",
    "Followed up on the meeting notes",
    "Sent the draft contract for review",
    "Confirmed the demo date and attendees",
    "Shared the onboarding plan",
    "Answered questions on data retention",
]
TEXTS = {"note": NOTES, "call": CALLS, "email": EMAILS}

# Follow-ups: (type, description, due in days from today, done, contact key, deal name)
FOLLOW_UPS = [
    ("call", "Send revised quote", -6, False, None, "Northgate Logistics quote"),
    ("email", "Answer security questionnaire", -4, False, "priya", None),
    ("note", "Chase signed order form", -3, False, None, "Fieldstone data migration"),
    ("call", "Ask for pilot feedback", -1, False, None, "Kestrel Bank onboarding"),
    ("call", "Confirm demo agenda", 0, False, None, "Helios Health expansion"),
    ("email", "Send onboarding checklist", 0, False, "dana", None),
    ("email", "Check in after trial", 3, False, "marcus", None),
    ("note", "Send contract draft", 5, False, None, "Summit Foods ERP"),
    ("call", "Review renewal terms", 7, False, None, "Ardent Media renewal"),
    ("email", "Share the rollout plan", 8, False, None, "Bluepeak loyalty app"),
    ("call", "Book a site visit", 10, False, None, "Northgate fleet tracking"),
    ("email", "Send pricing for the second site", 13, False, None, "Orbit Analytics renewal"),
    ("call", "Introduce the support team", -20, True, "sofia", None),
    ("email", "Send the signed contract copy", -12, True, None, "Fieldstone ERP rollout"),
    ("note", "Prepare questions for the review", -8, True, None, "Quarry Labs analytics add-on"),
]


class _Times:
    """Turns local calendar dates and times into UTC timestamps that are never in the future."""

    def __init__(self, today: date, now: datetime):
        self.today = today
        self.latest = now - timedelta(minutes=5)

    def at(self, day: date, hour: int = 10, minute: int = 0) -> datetime:
        # Local working hours on this computer, stored in UTC.
        moment = datetime(day.year, day.month, day.day, hour, minute).astimezone(UTC)
        return min(moment, self.latest)

    def spread(self, start: datetime, end: datetime, steps: int, rng: random.Random) -> list[datetime]:
        """`steps` increasing moments from start to end, during working hours."""
        end = max(end, start + timedelta(minutes=steps))
        gap = (end - start) / max(steps - 1, 1)
        moments = [start]
        for i in range(1, steps - 1):
            day = (start + gap * i).date()
            moments.append(self.within(self.at(day, rng.randint(9, 16), rng.randint(0, 59)), moments[-1], end))
        if steps > 1:
            moments.append(max(end, moments[-1] + timedelta(minutes=1)))
        return moments

    def within(self, moment: datetime, after: datetime, before: datetime) -> datetime:
        """Keeps a moment strictly after one and no later than another."""
        return min(max(moment, after + timedelta(minutes=1)), max(before, after + timedelta(minutes=1)))


def _month_day(today: date, months_ago: int, rng: random.Random) -> date:
    """A day in the month `months_ago` before this one, never after today."""
    year, month = today.year, today.month - months_ago
    while month < 1:
        year, month = year - 1, month + 12
    if months_ago == 0:
        return date(year, month, rng.randint(1, today.day))
    last = calendar.monthrange(year, month)[1]
    return date(year, month, rng.randint(1, last))


def clear(conn: Connection) -> None:
    for table in (activities, stage_changes, deals, contacts, organizations):
        conn.execute(delete(table))


def seed(conn: Connection) -> None:
    rng = random.Random(20261215)
    today = clock.today()
    times = _Times(today, clock.now())
    created_org = clock.stamp(times.at(today - timedelta(days=400)))

    org_ids = []
    for name, website, industry, notes in ORGANIZATIONS:
        org_ids.append(
            conn.execute(
                insert(organizations).values(
                    name=name, website=website, industry=industry, notes=notes,
                    created_at=created_org, updated_at=created_org,
                )
            ).inserted_primary_key[0]
        )

    contact_ids: dict[str, int] = {}
    for key, name, org, title, status in CONTACTS:
        first, last = name.lower().split(" ", 1)
        domain = ORGANIZATIONS[org][1] if org is not None else None
        email = f"{first}.{last.replace(' ', '')}@{domain}" if domain else f"{first}{last[0]}@mail.example"
        phone = f"+1 555 {rng.randint(100, 999)} {rng.randint(1000, 9999)}"
        contact_ids[key] = conn.execute(
            insert(contacts).values(
                name=name, email=email, phone=phone if rng.random() < 0.85 else None,
                job_title=title, organization_id=org_ids[org] if org is not None else None,
                status=status, created_at=created_org, updated_at=created_org,
            )
        ).inserted_primary_key[0]

    # Each deal: its row values, the stages it went through and its dates.
    plans = []
    for name, org, contact, value, months_ago in WON:
        closed = _month_day(today, months_ago, rng)
        created = closed - timedelta(days=rng.randint(25, 80))
        path = ["new", "qualified", "proposal", "negotiation", "won"]
        if rng.random() < 0.3:
            path = path[1:]
        plans.append((name, org, contact, "won", value, closed, None, path, created, closed))
    for name, org, contact, value, months_ago, last_open in LOST:
        closed = _month_day(today, months_ago, rng)
        created = closed - timedelta(days=rng.randint(20, 70))
        path = STAGES[: STAGES.index(last_open) + 1] + ["lost"]
        plans.append((name, org, contact, "lost", value, closed, None, path, created, closed))
    for name, org, contact, stage, value, close_in, probability, start in OPEN:
        close = today + timedelta(days=close_in) if close_in is not None else None
        created = today - timedelta(days=rng.randint(20, 75))
        if close is not None and close <= created:
            created = close - timedelta(days=30)
        path = STAGES[STAGES.index(start) : STAGES.index(stage) + 1]
        plans.append((name, org, contact, stage, value, close, probability, path, created, None))

    deal_ids: dict[str, int] = {}
    deal_contact: dict[str, int | None] = {}
    deal_span: dict[str, tuple[datetime, datetime]] = {}
    for name, org, contact, stage, value, close, probability, path, created, closed in plans:
        start = times.at(created, 9, 30)
        if closed:
            end = times.at(closed, 15)
        else:
            # Open deals last moved at some point in the past few weeks.
            end = times.at(today - timedelta(days=rng.randint(1, 24)), rng.randint(9, 16), rng.randint(0, 59))
            end = max(end, start + timedelta(hours=len(path)))
        moments = times.spread(start, end, len(path), rng)
        contact_id = contact_ids[contact] if contact else None
        deal_id = conn.execute(
            insert(deals).values(
                name=name,
                organization_id=org_ids[org] if org is not None else None,
                contact_id=contact_id,
                stage=stage,
                value_cents=value * 100,
                probability=USUAL_PROBABILITY[stage] if probability is None else probability,
                close_date=close,
                position=0,
                created_at=clock.stamp(moments[0]),
                updated_at=clock.stamp(moments[-1]),
            )
        ).inserted_primary_key[0]
        previous = None
        for moment, to_stage in zip(moments, path):
            conn.execute(
                insert(stage_changes).values(
                    deal_id=deal_id, from_stage=previous, to_stage=to_stage,
                    changed_at=clock.stamp(moment),
                )
            )
            previous = to_stage
        deal_ids[name] = deal_id
        deal_contact[name] = contact_id
        deal_span[name] = (moments[0], moments[-1])

    _positions(conn, plans, deal_ids)

    # Activities on deals (linked to the main contact too, R6).
    rows = []
    for name, (start, end) in deal_span.items():
        for _ in range(rng.randint(1, 3)):
            kind = rng.choice(["note", "call", "call", "email", "email"])
            day = (start + (end - start) * rng.random()).date()
            moment = times.within(times.at(day, rng.randint(8, 17), rng.randint(0, 59)), start, end)
            rows.append((kind, rng.choice(TEXTS[kind]), moment, deal_contact[name], deal_ids[name]))
    # Activities on contacts only, over the last 12 months.
    for key in contact_ids:
        for _ in range(rng.randint(0, 1)):
            kind = rng.choice(["note", "call", "email"])
            day = today - timedelta(days=rng.randint(2, 360))
            rows.append((kind, rng.choice(TEXTS[kind]), times.at(day, rng.randint(8, 17), rng.randint(0, 59)), contact_ids[key], None))
    for kind, text, moment, contact_id, deal_id in rows:
        _activity(conn, kind, text, moment, contact_id, deal_id)

    # Follow-ups, due relative to today.
    for kind, text, due_in, done, contact, deal in FOLLOW_UPS:
        due = today + timedelta(days=due_in)
        logged_on = min(due - timedelta(days=4), today - timedelta(days=rng.randint(1, 6)))
        logged = times.at(logged_on, rng.randint(9, 16), rng.randint(0, 59))
        contact_id = contact_ids[contact] if contact else deal_contact[deal]
        _activity(
            conn, kind, text, logged, contact_id, deal_ids[deal] if deal else None,
            follow_up_date=due, follow_up_done=done,
        )


def _activity(conn, kind, text, moment, contact_id, deal_id, **follow_up) -> None:
    stamp = clock.stamp(moment)
    conn.execute(
        insert(activities).values(
            type=kind, description=text, occurred_at=stamp, contact_id=contact_id,
            deal_id=deal_id, created_at=stamp, updated_at=stamp,
            follow_up_date=follow_up.get("follow_up_date"),
            follow_up_done=follow_up.get("follow_up_done", False),
        )
    )


def _positions(conn: Connection, plans, deal_ids: dict[str, int]) -> None:
    """Won and Lost: most recently closed first. Open: soonest close date first."""
    for stage in STAGES:
        in_column = [p for p in plans if p[3] == stage]
        if stage in ("won", "lost"):
            in_column.sort(key=lambda p: p[5], reverse=True)
        else:
            in_column.sort(key=lambda p: (p[5] is None, p[5] or date.max))
        for position, plan in enumerate(in_column):
            conn.execute(update(deals).where(deals.c.id == deal_ids[plan[0]]).values(position=position))
