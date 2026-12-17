from sqlalchemy import inspect, text
from app.database import engine

inspector = inspect(engine)

columns = [
    column["name"]
    for column in inspector.get_columns("users")
]

with engine.begin() as connection:

    if "subscriber_id" not in columns:
        connection.execute(text("""
            ALTER TABLE users
            ADD COLUMN subscriber_id INTEGER
            REFERENCES subscribers(id)
        """))

    connection.execute(text("""
        CREATE UNIQUE INDEX IF NOT EXISTS
        ix_users_subscriber_id_unique
        ON users (subscriber_id)
    """))

print("Database updated successfully!")
print("Database:", engine.url.database)