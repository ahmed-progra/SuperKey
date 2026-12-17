import sqlite3

conn = sqlite3.connect("amperi.db")

cursor = conn.cursor()

cursor.execute(
    "UPDATE users SET role = ? WHERE phone_number = ?",
    ("admin", "0782599000")
)

conn.commit()

print("Rows updated:", cursor.rowcount)

conn.close()