"""The only place the backend reads the clock, so tests can fix it."""

from datetime import UTC, date, datetime


def today() -> date:
    """The computer's local date."""
    return date.today()


def now() -> datetime:
    """The current time in UTC."""
    return datetime.now(UTC)


def stamp(moment: datetime | None = None) -> str:
    """A UTC timestamp as stored: 2026-12-15T09:30:00Z."""
    moment = moment or now()
    if moment.tzinfo is None:
        moment = moment.replace(tzinfo=UTC)
    return moment.astimezone(UTC).strftime("%Y-%m-%dT%H:%M:%SZ")
