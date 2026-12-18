"""The FastAPI app: each area's router under /api."""

from contextlib import asynccontextmanager

from fastapi import FastAPI

from accountable import db, errors
from accountable.crm import router as crm_router
from accountable.guard import LocalOnly


@asynccontextmanager
async def lifespan(_app: FastAPI):
    new = db.is_new_database()
    db.create_all()
    if new:
        from accountable.seed import seed

        seed()
    yield


app = FastAPI(title="Accountable", lifespan=lifespan)
app.add_middleware(LocalOnly)
errors.install(app)
app.include_router(crm_router, prefix="/api")
