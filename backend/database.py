"""
XPhish Backend - Database Layer (SQLite)
Stores URL scan history, alerts, contact inquiries, and registered users.
"""

import json
import sqlite3
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

DB_PATH = Path(__file__).resolve().parent / "xphish.db"


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


@contextmanager
def get_conn():
    conn = sqlite3.connect(str(DB_PATH))
    conn.row_factory = sqlite3.Row
    try:
        yield conn
        conn.commit()
    finally:
        conn.close()


def init_db() -> None:
    with get_conn() as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                full_name TEXT NOT NULL,
                email TEXT UNIQUE NOT NULL,
                role TEXT NOT NULL DEFAULT 'analyst',
                password_hash TEXT NOT NULL,
                created_at TEXT NOT NULL
            )
            """
        )
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS scans (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER,
                url TEXT NOT NULL,
                normalized_url TEXT NOT NULL,
                hostname TEXT,
                prediction INTEGER NOT NULL,
                label TEXT NOT NULL,
                phishing_probability REAL NOT NULL,
                legitimate_probability REAL NOT NULL,
                risk_level TEXT NOT NULL,
                explanation_method TEXT NOT NULL,
                inference_ms REAL NOT NULL,
                features_json TEXT NOT NULL,
                shap_json TEXT NOT NULL,
                batch_id TEXT,
                created_at TEXT NOT NULL,
                FOREIGN KEY (user_id) REFERENCES users (id)
            )
            """
        )
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS alerts (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                severity TEXT NOT NULL,
                title TEXT NOT NULL,
                message TEXT NOT NULL,
                scan_id INTEGER,
                is_read INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL,
                FOREIGN KEY (scan_id) REFERENCES scans (id)
            )
            """
        )
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS contact_messages (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                email TEXT NOT NULL,
                subject TEXT NOT NULL,
                category TEXT NOT NULL,
                message TEXT NOT NULL,
                status TEXT NOT NULL DEFAULT 'received',
                created_at TEXT NOT NULL
            )
            """
        )


def save_scan(
    *,
    url: str,
    normalized_url: str,
    hostname: str,
    prediction: int,
    label: str,
    phishing_probability: float,
    legitimate_probability: float,
    risk_level: str,
    explanation_method: str,
    inference_ms: float,
    features: Dict[str, Any],
    shap_values: List[Dict[str, Any]],
    user_id: Optional[int] = None,
    batch_id: Optional[str] = None,
) -> int:
    now = utc_now_iso()
    with get_conn() as conn:
        cur = conn.execute(
            """
            INSERT INTO scans (
                user_id, url, normalized_url, hostname, prediction, label,
                phishing_probability, legitimate_probability, risk_level,
                explanation_method, inference_ms, features_json, shap_json,
                batch_id, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                user_id,
                url,
                normalized_url,
                hostname,
                prediction,
                label,
                phishing_probability,
                legitimate_probability,
                risk_level,
                explanation_method,
                inference_ms,
                json.dumps(features),
                json.dumps(shap_values),
                batch_id,
                now,
            ),
        )
        scan_id = int(cur.lastrowid)

        if prediction == 1 and phishing_probability >= 0.7:
            severity = "critical" if phishing_probability >= 0.9 else "warning"
            conn.execute(
                """
                INSERT INTO alerts (severity, title, message, scan_id, is_read, created_at)
                VALUES (?, ?, ?, ?, 0, ?)
                """,
                (
                    severity,
                    f"High-Risk Phishing URL Detected",
                    f"{hostname or url} flagged with {phishing_probability * 100:.1f}% phishing probability.",
                    scan_id,
                    now,
                ),
            )
        return scan_id


def list_scans(
    *,
    limit: int = 50,
    search: Optional[str] = None,
    label: Optional[str] = None,
) -> List[Dict[str, Any]]:
    query = "SELECT * FROM scans WHERE 1=1"
    params: List[Any] = []
    if search:
        query += " AND (LOWER(url) LIKE ? OR LOWER(hostname) LIKE ?)"
        term = f"%{search.strip().lower()}%"
        params.extend([term, term])
    if label in ("Legitimate", "Phishing"):
        query += " AND label = ?"
        params.append(label)
    query += " ORDER BY id DESC LIMIT ?"
    params.append(max(1, min(limit, 500)))

    with get_conn() as conn:
        rows = conn.execute(query, params).fetchall()
    return [_row_to_scan(row) for row in rows]


def get_scan(scan_id: int) -> Optional[Dict[str, Any]]:
    with get_conn() as conn:
        row = conn.execute("SELECT * FROM scans WHERE id = ?", (scan_id,)).fetchone()
    return _row_to_scan(row) if row else None


def delete_scan(scan_id: int) -> bool:
    with get_conn() as conn:
        conn.execute("DELETE FROM alerts WHERE scan_id = ?", (scan_id,))
        cur = conn.execute("DELETE FROM scans WHERE id = ?", (scan_id,))
        return cur.rowcount > 0


def _row_to_scan(row: sqlite3.Row) -> Dict[str, Any]:
    return {
        "id": row["id"],
        "url": row["url"],
        "normalized_url": row["normalized_url"],
        "hostname": row["hostname"],
        "prediction": row["prediction"],
        "label": row["label"],
        "phishing_probability": row["phishing_probability"],
        "legitimate_probability": row["legitimate_probability"],
        "risk_level": row["risk_level"],
        "explanation_method": row["explanation_method"],
        "inference_ms": row["inference_ms"],
        "features": json.loads(row["features_json"]),
        "shap_values": json.loads(row["shap_json"]),
        "batch_id": row["batch_id"],
        "created_at": row["created_at"],
    }


def get_telemetry_summary() -> Dict[str, Any]:
    with get_conn() as conn:
        totals = conn.execute(
            """
            SELECT
                COUNT(*) AS total_scans,
                SUM(CASE WHEN prediction = 1 THEN 1 ELSE 0 END) AS phishing_count,
                SUM(CASE WHEN prediction = 0 THEN 1 ELSE 0 END) AS legitimate_count,
                AVG(phishing_probability) AS avg_phishing_prob,
                AVG(inference_ms) AS avg_inference_ms
            FROM scans
            """
        ).fetchone()

        risk_rows = conn.execute(
            "SELECT risk_level, COUNT(*) AS count FROM scans GROUP BY risk_level"
        ).fetchall()

        recent_hosts = conn.execute(
            """
            SELECT hostname, COUNT(*) AS count, AVG(phishing_probability) AS avg_prob
            FROM scans
            WHERE hostname IS NOT NULL AND hostname != ''
            GROUP BY hostname
            ORDER BY count DESC, avg_prob DESC
            LIMIT 8
            """
        ).fetchall()

        unread_alerts = conn.execute(
            "SELECT COUNT(*) AS cnt FROM alerts WHERE is_read = 0"
        ).fetchone()["cnt"]

        contact_count = conn.execute(
            "SELECT COUNT(*) AS cnt FROM contact_messages"
        ).fetchone()["cnt"]

    return {
        "total_scans": int(totals["total_scans"] or 0),
        "phishing_count": int(totals["phishing_count"] or 0),
        "legitimate_count": int(totals["legitimate_count"] or 0),
        "avg_phishing_probability": float(totals["avg_phishing_prob"] or 0.0),
        "avg_inference_ms": float(totals["avg_inference_ms"] or 0.0),
        "unread_alerts": int(unread_alerts or 0),
        "contact_messages": int(contact_count or 0),
        "risk_breakdown": [
            {"level": row["risk_level"], "count": int(row["count"])} for row in risk_rows
        ],
        "top_domains": [
            {
                "hostname": row["hostname"],
                "count": int(row["count"]),
                "avg_probability": round(float(row["avg_prob"] or 0.0), 4),
            }
            for row in recent_hosts
        ],
    }


def list_alerts(limit: int = 20) -> List[Dict[str, Any]]:
    with get_conn() as conn:
        rows = conn.execute(
            "SELECT * FROM alerts ORDER BY id DESC LIMIT ?", (max(1, min(limit, 100)),)
        ).fetchall()
    return [dict(row) for row in rows]


def mark_alerts_read() -> None:
    with get_conn() as conn:
        conn.execute("UPDATE alerts SET is_read = 1 WHERE is_read = 0")


def save_contact_message(
    *, name: str, email: str, subject: str, category: str, message: str
) -> Dict[str, Any]:
    now = utc_now_iso()
    with get_conn() as conn:
        cur = conn.execute(
            """
            INSERT INTO contact_messages (name, email, subject, category, message, status, created_at)
            VALUES (?, ?, ?, ?, ?, 'received', ?)
            """,
            (name, email, subject, category, message, now),
        )
        msg_id = int(cur.lastrowid)
    return {
        "id": msg_id,
        "name": name,
        "email": email,
        "subject": subject,
        "category": category,
        "status": "received",
        "created_at": now,
    }


def create_user(*, full_name: str, email: str, password_hash: str, role: str = "analyst") -> Dict[str, Any]:
    now = utc_now_iso()
    with get_conn() as conn:
        cur = conn.execute(
            """
            INSERT INTO users (full_name, email, role, password_hash, created_at)
            VALUES (?, ?, ?, ?, ?)
            """,
            (full_name, email.lower().strip(), role, password_hash, now),
        )
        user_id = int(cur.lastrowid)
    return {
        "id": user_id,
        "full_name": full_name,
        "email": email.lower().strip(),
        "role": role,
        "created_at": now,
    }


def get_user_by_email(email: str) -> Optional[Dict[str, Any]]:
    with get_conn() as conn:
        row = conn.execute(
            "SELECT * FROM users WHERE email = ?", (email.lower().strip(),)
        ).fetchone()
    return dict(row) if row else None


def get_user_by_id(user_id: int) -> Optional[Dict[str, Any]]:
    with get_conn() as conn:
        row = conn.execute(
            "SELECT id, full_name, email, role, created_at FROM users WHERE id = ?",
            (user_id,),
        ).fetchone()
    return dict(row) if row else None
