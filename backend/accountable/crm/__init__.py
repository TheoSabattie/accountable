"""The CRM area: organizations, contacts, deals, activities and the dashboard."""

from fastapi import APIRouter

from accountable.crm import (
    activities,
    contacts,
    dashboard,
    deals,
    organizations,
    stages,
)

router = APIRouter()
for module in (stages, organizations, contacts, deals, activities, dashboard):
    router.include_router(module.router)
