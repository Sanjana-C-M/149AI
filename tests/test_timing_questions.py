"""Timing questions: the bus time comes from the GTFS dataset (data/mtc), never from a fixed answer."""
import re
from datetime import datetime
from unittest.mock import patch
from zoneinfo import ZoneInfo

import pytest
from fastapi.testclient import TestClient

from app.logic40h import next_departures
from app.main import app

IST = ZoneInfo("Asia/Kolkata")
FIXED_NOW = datetime(2026, 11, 29, 8, 0, 0, tzinfo=IST)
client = TestClient(app)

TIMING_QUESTIONS = [
    ("Pattabiram Terminal-ல பஸ் எப்போ வரும்?", "Pattabiram Terminal"),
    ("Anna Square-ல அடுத்த பஸ் எப்போ?", "Anna Square"),
    ("Triplicane-ல எப்போ பஸ்?", "Triplicane"),
    ("Thirumangalam-ல பஸ் எப்போ வரும்?", "Thirumangalam"),
    ("Dunlop stop-ல எத்தனை நிமிஷத்துல பஸ்?", "Dunlop"),
    ("Madras University-ல அடுத்த பஸ் எப்போ?", "Madras University"),
    ("Anna Arch bus eppo varum?", "Anna Arch"),
    ("Blue Star-ல பஸ் எத்தனை மணிக்கு?", "Blue Star"),
    ("Shanthi Theatre-ல எப்போ பஸ்?", "Shanthi Theatre"),
    ("Anna Nagar West Depot-ல பஸ் எப்போ வரும்?", "Anna Nagar West Depot"),
]


@pytest.mark.parametrize("question, stop", TIMING_QUESTIONS)
def test_timing_question_returns_dataset_departures(question: str, stop: str) -> None:
    expected = next_departures(stop, now=FIXED_NOW)["departures"]
    assert expected, f"dataset has no upcoming departure for {stop} at 08:00"

    with patch("app.main.get_now", return_value=FIXED_NOW):
        data = client.post("/api/ask", data={"text": question}).json()

    assert data["status"] == "ok"
    assert data["extracted"] == {"stop": stop}
    assert data["departures"] == expected
    assert data["is_scheduled"] is True
    first = expected[0]
    assert re.fullmatch(r"\d{2}:\d{2}", first["time"])
    assert str(first["minutes_until"]) in data["reply_ta"]
    assert "நேரடி கண்காணிப்பு அல்ல" in data["reply_ta"]  # says it is scheduled, not live


def test_generic_timing_question_without_stop_asks_for_stop() -> None:
    with patch("app.main.get_now", return_value=FIXED_NOW):
        data = client.post("/api/ask", data={"text": "பஸ் எத்தனை மணிக்கு வரும்?"}).json()
    assert data["status"] == "needs_followup"
    assert data["departures"] == []
