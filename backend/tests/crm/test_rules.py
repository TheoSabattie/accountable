from datetime import date

import pytest

from accountable.crm.stages import expected_revenue_cents, is_late

TODAY = date(2026, 12, 15)


def test_expected_revenue():
    assert expected_revenue_cents(12_500_00, 40) == 5_000_00
    assert expected_revenue_cents(0, 70) == 0
    assert expected_revenue_cents(999, 5) == 50  # 49.95 rounds to 50
    assert expected_revenue_cents(12_345, 100) == 12_345


@pytest.mark.parametrize(
    ("stage", "close_date", "late"),
    [
        ("new", date(2026, 12, 14), True),
        ("negotiation", date(2025, 1, 1), True),
        ("proposal", date(2026, 12, 15), False),
        ("proposal", date(2027, 1, 1), False),
        ("qualified", None, False),
        ("won", date(2026, 1, 1), False),
        ("lost", date(2026, 1, 1), False),
    ],
)
def test_is_late(stage, close_date, late):
    assert is_late(stage, close_date, TODAY) is late


def test_board_totals_through_the_api(client, make):
    make.deal("A", stage="new", value_cents=100_00)
    make.deal("B", stage="proposal", value_cents=200_00)
    make.deal("C", stage="won", value_cents=999_00)
    deals = client.get("/api/deals").json()
    open_deals = [d for d in deals if d["stage"] not in ("won", "lost")]
    assert sum(d["expected_revenue_cents"] for d in open_deals) == 5_00 + 80_00
