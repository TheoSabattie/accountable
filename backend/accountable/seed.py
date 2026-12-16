"""`python -m accountable.seed`: empties every table and fills it with the
sample data again, in one transaction, so it works while the app runs."""

from accountable import db


def seed() -> None:
    db.create_all()
    from accountable.crm import seed as crm_seed

    with db.get_engine().begin() as conn:
        crm_seed.clear(conn)
        crm_seed.seed(conn)


if __name__ == "__main__":
    seed()
    print("The sample data is back.")
