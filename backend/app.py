import os
import time
from flask import Flask, jsonify, request
from flask_cors import CORS
import psycopg
from psycopg.rows import dict_row

app = Flask(__name__)
CORS(app)

DB_HOST = os.getenv("DB_HOST", "localhost")
DB_NAME = os.getenv("DB_NAME", "taskflow")
DB_USER = os.getenv("DB_USER", "taskflow_user")
DB_PASSWORD = os.getenv("DB_PASSWORD", "change_this_password")

def connect():
    return psycopg.connect(
        host=DB_HOST, dbname=DB_NAME, user=DB_USER,
        password=DB_PASSWORD, connect_timeout=3, row_factory=dict_row
    )

def initialize():
    for attempt in range(30):
        try:
            with connect() as conn:
                conn.execute("""
                    CREATE TABLE IF NOT EXISTS tasks (
                        id SERIAL PRIMARY KEY,
                        title VARCHAR(180) NOT NULL,
                        description TEXT DEFAULT '',
                        priority VARCHAR(10) NOT NULL DEFAULT 'Medium',
                        status VARCHAR(20) NOT NULL DEFAULT 'Pending',
                        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                    )
                """)
            return
        except Exception:
            if attempt == 29:
                raise
            time.sleep(2)

@app.get("/health")
def health():
    try:
        with connect() as conn:
            conn.execute("SELECT 1")
        return jsonify(status="healthy", database="connected")
    except Exception as exc:
        return jsonify(status="unhealthy", error=str(exc)), 503

@app.get("/api/tasks")
def list_tasks():
    with connect() as conn:
        rows = conn.execute(
            "SELECT id, title, description, priority, status, created_at FROM tasks ORDER BY id DESC"
        ).fetchall()
    return jsonify(rows)

@app.post("/api/tasks")
def create_task():
    data = request.get_json(silent=True) or {}
    title = (data.get("title") or "").strip()
    if not title:
        return jsonify(error="Task title is required"), 400
    priority = data.get("priority", "Medium")
    if priority not in ("Low", "Medium", "High"):
        return jsonify(error="Invalid priority"), 400
    description = (data.get("description") or "").strip()
    with connect() as conn:
        row = conn.execute(
            """INSERT INTO tasks (title, description, priority)
               VALUES (%s, %s, %s)
               RETURNING id, title, description, priority, status, created_at""",
            (title[:180], description[:1000], priority)
        ).fetchone()
    return jsonify(row), 201

@app.patch("/api/tasks/<int:task_id>")
def update_task(task_id):
    data = request.get_json(silent=True) or {}
    status = data.get("status")
    if status not in ("Pending", "In Progress", "Completed"):
        return jsonify(error="Invalid status"), 400
    with connect() as conn:
        row = conn.execute(
            """UPDATE tasks SET status=%s WHERE id=%s
               RETURNING id, title, description, priority, status, created_at""",
            (status, task_id)
        ).fetchone()
    if not row:
        return jsonify(error="Task not found"), 404
    return jsonify(row)

@app.delete("/api/tasks/<int:task_id>")
def delete_task(task_id):
    with connect() as conn:
        result = conn.execute("DELETE FROM tasks WHERE id=%s", (task_id,))
    if result.rowcount == 0:
        return jsonify(error="Task not found"), 404
    return jsonify(message="Task deleted")

if __name__ == "__main__":
    initialize()
    app.run(host="0.0.0.0", port=5000)
