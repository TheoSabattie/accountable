"""Stages, statuses, activity types and the rules that depend only on them."""

from datetime import date

from fastapi import APIRouter

from accountable import clock

STAGES = ["new", "qualified", "proposal", "negotiation", "won", "lost"]
USUAL_PROBABILITY = {
    "new": 5,
    "qualified": 20,
    "proposal": 40,
    "negotiation": 70,
    "won": 100,
    "lost": 0,
}
OPEN_STAGES = ["new", "qualified", "proposal", "negotiation"]
CLOSED_STAGES = ["won", "lost"]

STATUSES = ["lead", "qualified", "customer"]
ACTIVITY_TYPES = ["note", "call", "email"]


def is_open(stage: str) -> bool:
    return stage in OPEN_STAGES


def expected_revenue_cents(value_cents: int, probability: int) -> int:
    """R4: value × probability / 100, rounded to the nearest cent."""
    return (value_cents * probability + 50) // 100


def is_late(stage: str, close_date: date | None, today: date) -> bool:
    """R5: open, has a close date, and that date is before today."""
    return is_open(stage) and close_date is not None and close_date < today


router = APIRouter()


@router.get("/meta")
def meta():
    return {
        "stages": [
            {
                "code": code,
                "probability": USUAL_PROBABILITY[code],
                "open": is_open(code),
            }
            for code in STAGES
        ],
        "statuses": STATUSES,
        "activity_types": ACTIVITY_TYPES,
        "today": clock.today().isoformat(),
    }
