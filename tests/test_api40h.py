from datetime import datetime
from unittest.mock import patch
from zoneinfo import ZoneInfo

from fastapi.testclient import TestClient

from app.logic40h import SOURCE_LABEL, next_departures
from app.main import app

IST = ZoneInfo("Asia/Kolkata")
client = TestClient(app)


def test_health_returns_ok() -> None:
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_known_stop_returns_ok_and_time_from_next_departures() -> None:
    fixed_now = datetime(2026, 11, 29, 8, 0, 0, tzinfo=IST)
    expected = next_departures("Pattabiram Terminal", now=fixed_now)

    with patch("app.main.get_now", return_value=fixed_now):
        response = client.post("/api/ask", data={"text": "Pattabiram Terminal"})

    assert response.status_code == 200
    data = response.json()
    assert data["transcript"] == "Pattabiram Terminal"
    assert data["extracted"] == {"stop": "Pattabiram Terminal"}
    assert data["status"] == "ok"
    assert data["departures"] == expected["departures"]
    assert data["departures"][0]["time"] == expected["departures"][0]["time"]
    assert str(expected["departures"][0]["minutes_until"]) in data["reply_ta"]
    assert data["is_scheduled"] is True
    assert data["source"] == SOURCE_LABEL
    assert "feed_start_date" in data
    assert "feed_end_date" in data
    assert "timetable_current" in data


def test_unknown_stop_returns_needs_followup() -> None:
    fixed_now = datetime(2026, 11, 29, 8, 0, 0, tzinfo=IST)

    with patch("app.main.get_now", return_value=fixed_now):
        response = client.post("/api/ask", data={"text": "Central Railway Station"})

    assert response.status_code == 200
    data = response.json()
    assert data["transcript"] == "Central Railway Station"
    assert data["extracted"] == {"stop": None}
    assert data["status"] == "needs_followup"
    assert data["departures"] == []
    assert data["reply_ta"]
    assert data["is_scheduled"] is True
    assert data["source"] == SOURCE_LABEL


def test_stop_after_last_departure_returns_no_service() -> None:
    fixed_now = datetime(2026, 11, 29, 23, 59, 0, tzinfo=IST)

    with patch("app.main.get_now", return_value=fixed_now):
        response = client.post("/api/ask", data={"text": "Pattabiram Terminal"})

    assert response.status_code == 200
    data = response.json()
    assert data["transcript"] == "Pattabiram Terminal"
    assert data["extracted"] == {"stop": "Pattabiram Terminal"}
    assert data["status"] == "no_service"
    assert data["departures"] == []
    assert data["reply_ta"]
    assert data["is_scheduled"] is True
    assert data["source"] == SOURCE_LABEL
