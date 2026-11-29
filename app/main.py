from __future__ import annotations

from datetime import datetime
from typing import Any

from fastapi import FastAPI, Form
from fastapi.middleware.cors import CORSMiddleware
from rapidfuzz import fuzz, process, utils

from app.logic40h import feed_status, load_stops, next_departures, resolve_now
from app.respond40h import (
    format_no_service_reply,
    format_ok_reply,
    format_unknown_stop_reply,
)

MATCH_THRESHOLD = 80.0

app = FastAPI(title="40H Voice Bus Assistant (Text Prototype)")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)


def get_now() -> datetime:
    """Return the current Asia/Kolkata datetime (overridable in tests)."""
    return resolve_now(None)


def match_stop(text: str, threshold: float = MATCH_THRESHOLD) -> str | None:
    """Match input text against data/40h/stops_40h.csv app_name using rapidfuzz."""
    if not text or not text.strip():
        return None
    app_names = [row["app_name"] for row in load_stops()]
    match = process.extractOne(
        text,
        app_names,
        scorer=fuzz.token_set_ratio,
        processor=utils.default_process,
    )
    if match is None or match[1] < threshold:
        return None
    return match[0]


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.post("/api/ask")
def ask(text: str = Form(...)) -> dict[str, Any]:
    now = get_now()
    matched_stop = match_stop(text)

    if matched_stop is None:
        status_info = feed_status(now=now)
        return {
            "transcript": text,
            "extracted": {"stop": None},
            "status": "needs_followup",
            "reply_ta": format_unknown_stop_reply(),
            "departures": [],
            "is_scheduled": status_info["is_scheduled"],
            "source": status_info["source"],
            "feed_start_date": status_info["feed_start_date"],
            "feed_end_date": status_info["feed_end_date"],
            "timetable_current": status_info["timetable_current"],
        }

    dep_result = next_departures(matched_stop, now=now)
    departures = dep_result["departures"]

    if departures:
        first = departures[0]
        status_val = "ok"
        reply_ta = format_ok_reply(
            stop=dep_result["app_name"],
            minutes=first["minutes_until"],
        )
    else:
        status_val = "no_service"
        reply_ta = format_no_service_reply(stop=dep_result["app_name"])

    return {
        "transcript": text,
        "extracted": {"stop": dep_result["app_name"]},
        "status": status_val,
        "reply_ta": reply_ta,
        "departures": departures,
        "is_scheduled": dep_result["is_scheduled"],
        "source": dep_result["source"],
        "feed_start_date": dep_result["feed_start_date"],
        "feed_end_date": dep_result["feed_end_date"],
        "timetable_current": dep_result["timetable_current"],
    }
