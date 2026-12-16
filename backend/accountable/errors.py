"""The 422 error shape: one code per field, never English text.

    {"errors": {"name": "required", "email": "invalid_email"}}

The frontend turns each code into text in the user's language.
"""

from typing import Annotated

from annotated_types import Interval
from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse


# SQLite stores an integer in 8 bytes: a larger id would crash the query
# instead of finding nothing.
RecordId = Annotated[int, Interval(ge=-(2**63), le=2**63 - 1)]

# The largest deal value, $10 trillion: well within SQLite's integers, even
# summed over every deal on the dashboard.
MAX_AMOUNT_CENTS = 10**15


class FieldErrors(Exception):
    def __init__(self, errors: dict[str, str]):
        super().__init__(errors)
        self.errors = errors


class Checker:
    """Collects field errors, then raises them all at once."""

    def __init__(self) -> None:
        self.errors: dict[str, str] = {}

    def add(self, field: str, code: str) -> None:
        self.errors.setdefault(field, code)

    def raise_if_any(self) -> None:
        if self.errors:
            raise FieldErrors(self.errors)


def _code_for(error_type: str) -> str:
    if error_type == "missing":
        return "required"
    if error_type.startswith("date") or error_type.startswith("datetime"):
        return "invalid_date"
    if error_type.startswith(("int", "float", "decimal")):
        return "invalid_number"
    return "invalid"


def install(app: FastAPI) -> None:
    @app.exception_handler(FieldErrors)
    async def _field_errors(_request: Request, exc: FieldErrors):
        return JSONResponse(status_code=422, content={"errors": exc.errors})

    @app.exception_handler(RequestValidationError)
    async def _validation(_request: Request, exc: RequestValidationError):
        errors: dict[str, str] = {}
        for error in exc.errors():
            loc = [str(part) for part in error.get("loc", ()) if part != "body"]
            field = loc[-1] if loc else "body"
            errors.setdefault(field, _code_for(error.get("type", "")))
        return JSONResponse(status_code=422, content={"errors": errors})


# Small checks shared by every area.

_EMAIL_SHAPE = __import__("re").compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def clean(text: str | None) -> str | None:
    """Trims text; an empty string becomes None."""
    if text is None:
        return None
    text = text.strip()
    return text or None


def plausible_email(email: str) -> bool:
    return bool(_EMAIL_SHAPE.match(email))
