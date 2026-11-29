from __future__ import annotations

import csv
from datetime import datetime
from functools import lru_cache
from pathlib import Path
from typing import Any
from zoneinfo import ZoneInfo

ROUTE_ID = "18683"
REQUIRED_FULL_TRIP_STOPS = frozenset({"495", "10430"})
IST = ZoneInfo("Asia/Kolkata")
SOURCE_LABEL = "MTC GTFS scheduled, route 18683"

REPO_ROOT = Path(__file__).resolve().parent.parent
DEFAULT_STOPS_CSV = REPO_ROOT / "data" / "40h" / "stops_40h.csv"
DEFAULT_GTFS_DIR = REPO_ROOT / "data" / "mtc"


def resolve_now(now: datetime | None = None) -> datetime:
    """Return a timezone-aware datetime in Asia/Kolkata."""
    if now is None:
        return datetime.now(IST)
    if now.tzinfo is None:
        return now.replace(tzinfo=IST)
    return now.astimezone(IST)


def parse_gtfs_seconds(time_str: str) -> int:
    """Parse HH:MM:SS (including hours >= 24) into raw seconds since service start."""
    parts = time_str.strip().split(":")
    if len(parts) != 3:
        raise ValueError(f"Invalid GTFS time string: {time_str!r}")
    hours, minutes, seconds = (int(p) for p in parts)
    return hours * 3600 + minutes * 60 + seconds


def format_gtfs_hhmm(raw_seconds: int) -> str:
    """Format raw seconds as HH:MM with hours normalized modulo 24."""
    hours = (raw_seconds // 3600) % 24
    minutes = (raw_seconds % 3600) // 60
    return f"{hours:02d}:{minutes:02d}"


def _read_csv(path: Path) -> list[dict[str, str]]:
    with path.open("r", encoding="utf-8-sig", newline="") as f:
        return list(csv.DictReader(f))


@lru_cache(maxsize=8)
def _load_route_feed(gtfs_dir_str: str) -> dict[str, Any]:
    """Load and cache route 18683 trips, full-trip stop_times, calendar, and feed_info."""
    gtfs_dir = Path(gtfs_dir_str)

    route_trips = {
        row["trip_id"]: row
        for row in _read_csv(gtfs_dir / "trips.txt")
        if row["route_id"] == ROUTE_ID
    }

    stop_times_by_trip: dict[str, list[dict[str, str]]] = {}
    with (gtfs_dir / "stop_times.txt").open("r", encoding="utf-8-sig", newline="") as f:
        for row in csv.DictReader(f):
            tid = row["trip_id"]
            if tid in route_trips:
                stop_times_by_trip.setdefault(tid, []).append(row)

    full_trip_ids = {
        tid
        for tid, rows in stop_times_by_trip.items()
        if REQUIRED_FULL_TRIP_STOPS.issubset({r["stop_id"] for r in rows})
    }

    full_trips = {tid: route_trips[tid] for tid in full_trip_ids}
    full_stop_times_by_stop: dict[str, list[tuple[str, int]]] = {}
    for tid in full_trip_ids:
        for row in stop_times_by_trip[tid]:
            time_val = (row.get("departure_time") or row.get("arrival_time") or "").strip()
            if not time_val:
                continue
            dep_secs = parse_gtfs_seconds(time_val)
            full_stop_times_by_stop.setdefault(row["stop_id"], []).append((tid, dep_secs))

    calendar_rows = _read_csv(gtfs_dir / "calendar.txt")

    calendar_dates_path = gtfs_dir / "calendar_dates.txt"
    if calendar_dates_path.exists():
        calendar_dates_rows: list[dict[str, str]] | None = _read_csv(calendar_dates_path)
    else:
        calendar_dates_rows = None

    feed_info_rows = _read_csv(gtfs_dir / "feed_info.txt")
    feed_info = feed_info_rows[0] if feed_info_rows else {}

    return {
        "full_trips": full_trips,
        "full_stop_times_by_stop": full_stop_times_by_stop,
        "calendar": calendar_rows,
        "calendar_dates": calendar_dates_rows,
        "feed_start_date": feed_info.get("feed_start_date", "").strip(),
        "feed_end_date": feed_info.get("feed_end_date", "").strip(),
    }


def load_stops(stops_csv: Path | str = DEFAULT_STOPS_CSV) -> list[dict[str, Any]]:
    """Load the 36 stops from data/40h/stops_40h.csv in seq order."""
    path = Path(stops_csv)
    rows: list[dict[str, Any]] = []
    for row in _read_csv(path):
        rows.append(
            {
                "seq": int(row["seq"]),
                "app_name": row["app_name"],
                "stop_id": row["stop_id"],
                "feed_name": row["feed_name"],
                "match_score": row["match_score"],
            }
        )
    rows.sort(key=lambda r: r["seq"])
    return rows


def load_full_trips(gtfs_dir: Path | str = DEFAULT_GTFS_DIR) -> dict[str, dict[str, str]]:
    """Return full trips on route 18683 (containing both stops 495 and 10430)."""
    feed = _load_route_feed(str(Path(gtfs_dir).resolve()))
    return dict(feed["full_trips"])


def _is_valid_yyyymmdd(value: str) -> bool:
    """Return True if value is a valid YYYYMMDD calendar date string."""
    if len(value) != 8 or not value.isdigit():
        return False
    try:
        datetime.strptime(value, "%Y%m%d")
    except ValueError:
        return False
    return True


def _active_services_for_day(
    feed: dict[str, Any],
    today: str,
    weekday: str,
) -> tuple[set[str], bool, str]:
    """Compute active service_ids and calendar_dates status for a YYYYMMDD date."""
    active: set[str] = set()
    for row in feed["calendar"]:
        if row[weekday] == "1" and row["start_date"] <= today <= row["end_date"]:
            active.add(row["service_id"])

    if feed["calendar_dates"] is None:
        calendar_dates_present = False
        calendar_dates_note = "calendar_dates.txt missing: no exceptions applied"
    else:
        calendar_dates_present = True
        calendar_dates_note = "calendar_dates.txt exceptions applied"
        for row in feed["calendar_dates"]:
            if row["date"] == today:
                if row["exception_type"] == "1":
                    active.add(row["service_id"])
                elif row["exception_type"] == "2":
                    active.discard(row["service_id"])

    return active, calendar_dates_present, calendar_dates_note


def feed_status(
    now: datetime | None = None,
    gtfs_dir: Path | str = DEFAULT_GTFS_DIR,
) -> dict[str, Any]:
    """Read feed_info.txt dates (falling back to calendar.txt) and check if today is in range."""
    now_ist = resolve_now(now)
    today = now_ist.strftime("%Y%m%d")
    weekday = now_ist.strftime("%A").lower()
    feed = _load_route_feed(str(Path(gtfs_dir).resolve()))

    info_start = feed["feed_start_date"]
    info_end = feed["feed_end_date"]
    if (
        _is_valid_yyyymmdd(info_start)
        and _is_valid_yyyymmdd(info_end)
        and info_start <= info_end
    ):
        start_date = info_start
        end_date = info_end
        date_source = "feed_info"
    else:
        active, _, _ = _active_services_for_day(feed, today, weekday)
        valid_rows = [
            row
            for row in feed["calendar"]
            if _is_valid_yyyymmdd(row.get("start_date", "").strip())
            and _is_valid_yyyymmdd(row.get("end_date", "").strip())
        ]
        candidate_rows = [row for row in valid_rows if row["service_id"] in active]
        if not candidate_rows:
            candidate_rows = [row for row in valid_rows if row.get(weekday) == "1"] or valid_rows
        if candidate_rows:
            start_date = min(row["start_date"].strip() for row in candidate_rows)
            end_date = max(row["end_date"].strip() for row in candidate_rows)
        else:
            start_date = ""
            end_date = ""
        date_source = "calendar"

    timetable_current = bool(
        start_date and end_date and start_date <= today <= end_date
    )
    return {
        "feed_start_date": start_date,
        "feed_end_date": end_date,
        "date_source": date_source,
        "timetable_current": timetable_current,
        "source": SOURCE_LABEL,
        "is_scheduled": True,
    }


def service_today(
    now: datetime | None = None,
    gtfs_dir: Path | str = DEFAULT_GTFS_DIR,
) -> dict[str, Any]:
    """Return active service_id values from calendar.txt for today in Asia/Kolkata."""
    now_ist = resolve_now(now)
    today = now_ist.strftime("%Y%m%d")
    weekday = now_ist.strftime("%A").lower()
    resolved_dir = str(Path(gtfs_dir).resolve())
    feed = _load_route_feed(resolved_dir)
    status = feed_status(now_ist, gtfs_dir=resolved_dir)
    active, calendar_dates_present, calendar_dates_note = _active_services_for_day(
        feed, today, weekday
    )

    return {
        "date": today,
        "weekday": weekday,
        "active_services": sorted(active),
        "calendar_dates_present": calendar_dates_present,
        "calendar_dates_note": calendar_dates_note,
        "feed_start_date": status["feed_start_date"],
        "feed_end_date": status["feed_end_date"],
        "date_source": status["date_source"],
        "timetable_current": status["timetable_current"],
        "source": SOURCE_LABEL,
        "is_scheduled": True,
    }


def next_departures(
    app_name: str,
    now: datetime | None = None,
    n: int = 2,
    stops_csv: Path | str = DEFAULT_STOPS_CSV,
    gtfs_dir: Path | str = DEFAULT_GTFS_DIR,
) -> dict[str, Any]:
    """Return up to n upcoming scheduled departures from full route 18683 trips."""
    now_ist = resolve_now(now)
    now_secs = now_ist.hour * 3600 + now_ist.minute * 60 + now_ist.second

    stops = load_stops(stops_csv=stops_csv)
    stop_row = next((r for r in stops if r["app_name"] == app_name), None)
    if stop_row is None:
        target = app_name.strip().lower()
        stop_row = next(
            (r for r in stops if r["app_name"].strip().lower() == target),
            None,
        )
    if stop_row is None:
        raise ValueError(f"Stop {app_name!r} not found in {stops_csv}")

    resolved_dir = str(Path(gtfs_dir).resolve())
    feed = _load_route_feed(resolved_dir)
    svc = service_today(now_ist, gtfs_dir=resolved_dir)
    active_services = set(svc["active_services"])

    stop_id = stop_row["stop_id"]
    candidates: list[tuple[int, str]] = []
    if stop_id:
        full_trips = feed["full_trips"]
        for trip_id, dep_secs in feed["full_stop_times_by_stop"].get(stop_id, []):
            if full_trips[trip_id]["service_id"] in active_services and dep_secs >= now_secs:
                candidates.append((dep_secs, trip_id))

    candidates.sort(key=lambda item: (item[0], item[1]))
    upcoming = [
        {
            "time": format_gtfs_hhmm(dep_secs),
            "minutes_until": (dep_secs - now_secs) // 60,
            "trip_id": trip_id,
        }
        for dep_secs, trip_id in candidates[:n]
    ]

    result: dict[str, Any] = {
        "app_name": stop_row["app_name"],
        "stop_id": stop_id,
        "feed_name": stop_row["feed_name"],
        "departures": upcoming,
        "calendar_dates_note": svc["calendar_dates_note"],
        "feed_start_date": svc["feed_start_date"],
        "feed_end_date": svc["feed_end_date"],
        "date_source": svc["date_source"],
        "timetable_current": svc["timetable_current"],
        "source": SOURCE_LABEL,
        "is_scheduled": True,
    }
    if not upcoming:
        result["message"] = "no more service today"
    return result
