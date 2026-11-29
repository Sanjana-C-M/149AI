import ast
import csv
import tempfile
import unittest
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

from app.logic40h import (
    DEFAULT_GTFS_DIR,
    REPO_ROOT,
    SOURCE_LABEL,
    feed_status,
    load_full_trips,
    load_stops,
    next_departures,
    service_today,
)

IST = ZoneInfo("Asia/Kolkata")


def _load_app_stops_from_script() -> list[str]:
    src = (REPO_ROOT / "build_40h_stops.py").read_text(encoding="utf-8")
    tree = ast.parse(src)
    for node in tree.body:
        if isinstance(node, ast.Assign):
            for target in node.targets:
                if isinstance(target, ast.Name) and target.id == "APP_STOPS":
                    return ast.literal_eval(node.value)
    raise AssertionError("APP_STOPS not found in build_40h_stops.py")


def _write_gtfs_fixture(
    gtfs_dir: Path,
    *,
    feed_start_date: str,
    feed_end_date: str,
    trips_rows: list[list[str]],
    stop_times_rows: list[list[str]],
) -> None:
    (gtfs_dir / "feed_info.txt").write_text(
        "feed_publisher_name,feed_publisher_url,feed_lang,feed_start_date,feed_end_date,feed_version,feed_contact_email,feed_contact_url\n"
        f"Test,https://example.com,en,{feed_start_date},{feed_end_date},0.1,,\n",
        encoding="utf-8",
    )
    (gtfs_dir / "calendar.txt").write_text(
        "service_id,monday,tuesday,wednesday,thursday,friday,saturday,sunday,start_date,end_date\n"
        "Regular,1,1,1,1,1,1,1,20240501,20300501\n",
        encoding="utf-8",
    )
    with (gtfs_dir / "trips.txt").open("w", encoding="utf-8", newline="") as f:
        w = csv.writer(f)
        w.writerow(["trip_id", "route_id", "service_id", "direction_id"])
        w.writerows(trips_rows)
    with (gtfs_dir / "stop_times.txt").open("w", encoding="utf-8", newline="") as f:
        w = csv.writer(f)
        w.writerow(["trip_id", "arrival_time", "departure_time", "stop_id", "stop_sequence"])
        w.writerows(stop_times_rows)


class TestLogic40H(unittest.TestCase):
    def test_csv_count_uniqueness_and_order_matches_app_stops(self) -> None:
        rows = load_stops()
        app_stops = _load_app_stops_from_script()

        self.assertEqual(len(rows), 36)
        self.assertEqual([r["seq"] for r in rows], list(range(1, 37)))
        self.assertEqual([r["app_name"] for r in rows], app_stops)

        stop_ids = [r["stop_id"] for r in rows if r["stop_id"]]
        self.assertEqual(len(stop_ids), 36)
        self.assertEqual(len(set(stop_ids)), len(stop_ids))

    def test_each_stop_id_exists_in_stops_txt(self) -> None:
        with (DEFAULT_GTFS_DIR / "stops.txt").open("r", encoding="utf-8-sig", newline="") as f:
            feed_stop_ids = {row["stop_id"] for row in csv.DictReader(f)}

        for row in load_stops():
            self.assertIn(row["stop_id"], feed_stop_ids)

    def test_full_trip_filter_returns_26_trips(self) -> None:
        full_trips = load_full_trips()
        self.assertEqual(len(full_trips), 26)

    def test_known_stop_returns_hhmm_or_no_more_service_today(self) -> None:
        morning = datetime(2026, 11, 29, 8, 0, 0, tzinfo=IST)
        res = next_departures("Pattabiram Terminal", now=morning, n=2)

        self.assertEqual(res["source"], SOURCE_LABEL)
        self.assertIs(res["is_scheduled"], True)
        self.assertIn("feed_start_date", res)
        self.assertIn("feed_end_date", res)
        self.assertGreater(len(res["departures"]), 0)
        for dep in res["departures"]:
            self.assertRegex(dep["time"], r"^\d{2}:\d{2}$")
            self.assertIsInstance(dep["minutes_until"], int)
            self.assertGreaterEqual(dep["minutes_until"], 0)
            self.assertTrue(dep["trip_id"])

        late = datetime(2026, 11, 29, 23, 59, 0, tzinfo=IST)
        late_res = next_departures("Pattabiram Terminal", now=late, n=2)
        self.assertEqual(late_res["departures"], [])
        self.assertEqual(late_res["message"], "no more service today")
        self.assertEqual(late_res["source"], SOURCE_LABEL)
        self.assertIs(late_res["is_scheduled"], True)

    def test_departure_at_or_after_24_00_normalized_and_partial_trip_ignored(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            gtfs_dir = Path(tmp)
            _write_gtfs_fixture(
                gtfs_dir,
                feed_start_date="20260101",
                feed_end_date="20261231",
                trips_rows=[
                    ["full_late", "18683", "Regular", "1"],
                    ["partial_late", "18683", "Regular", "1"],
                ],
                stop_times_rows=[
                    ["full_late", "24:15:00", "24:15:00", "10430", "1"],
                    ["full_late", "25:05:00", "25:05:00", "495", "2"],
                    # Missing stop 495 -> must be ignored by full-trip filter
                    ["partial_late", "24:05:00", "24:05:00", "10430", "1"],
                ],
            )
            now = datetime(2026, 11, 29, 23, 50, 0, tzinfo=IST)
            res = next_departures("Avadi Terminal", now=now, n=2, gtfs_dir=gtfs_dir)

            self.assertEqual(
                res["departures"],
                [{"time": "00:15", "minutes_until": 25, "trip_id": "full_late"}],
            )
            self.assertEqual(res["source"], SOURCE_LABEL)
            self.assertIs(res["is_scheduled"], True)
            self.assertIn("calendar_dates.txt missing", res["calendar_dates_note"])

    def test_feed_status_uses_feed_info_and_calendar_fallback(self) -> None:
        today = datetime(2026, 11, 29, 12, 0, 0, tzinfo=IST)

        # Real data/mtc/ has blank feed_info dates -> falls back to active calendar.txt rows
        real_status = feed_status(now=today)
        self.assertEqual(real_status["date_source"], "calendar")
        self.assertEqual(real_status["feed_start_date"], "20240501")
        self.assertEqual(real_status["feed_end_date"], "20300501")
        self.assertIs(real_status["timetable_current"], True)
        self.assertEqual(real_status["source"], SOURCE_LABEL)
        self.assertIs(real_status["is_scheduled"], True)

        # Outside calendar.txt range -> calendar fallback still reports timetable_current=False
        far_future = datetime(2035, 1, 1, 12, 0, 0, tzinfo=IST)
        future_status = feed_status(now=far_future)
        self.assertEqual(future_status["date_source"], "calendar")
        self.assertEqual(future_status["feed_start_date"], "20240501")
        self.assertEqual(future_status["feed_end_date"], "20300501")
        self.assertIs(future_status["timetable_current"], False)

        # Calendar fallback picks earliest start_date and latest end_date across active rows
        with tempfile.TemporaryDirectory() as tmp:
            gtfs_dir = Path(tmp)
            _write_gtfs_fixture(
                gtfs_dir,
                feed_start_date="",
                feed_end_date="",
                trips_rows=[],
                stop_times_rows=[],
            )
            (gtfs_dir / "calendar.txt").write_text(
                "service_id,monday,tuesday,wednesday,thursday,friday,saturday,sunday,start_date,end_date\n"
                "Regular,1,1,1,1,1,1,1,20250101,20271231\n"
                "Weekend,0,0,0,0,0,1,1,20240601,20280630\n"
                "WeekdayOnly,1,1,1,1,1,0,0,20200101,20350101\n",
                encoding="utf-8",
            )
            cal_status = feed_status(now=today, gtfs_dir=gtfs_dir)
            self.assertEqual(cal_status["date_source"], "calendar")
            self.assertEqual(cal_status["feed_start_date"], "20240601")
            self.assertEqual(cal_status["feed_end_date"], "20280630")
            self.assertIs(cal_status["timetable_current"], True)

        # Explicit feed_info.txt dates take precedence over calendar.txt
        with tempfile.TemporaryDirectory() as tmp:
            gtfs_dir = Path(tmp)
            _write_gtfs_fixture(
                gtfs_dir,
                feed_start_date="20250101",
                feed_end_date="20251231",
                trips_rows=[],
                stop_times_rows=[],
            )
            expired = feed_status(now=today, gtfs_dir=gtfs_dir)
            self.assertEqual(expired["date_source"], "feed_info")
            self.assertIs(expired["timetable_current"], False)
            self.assertEqual(expired["feed_start_date"], "20250101")
            self.assertEqual(expired["feed_end_date"], "20251231")

            current_feed = feed_status(
                now=datetime(2025, 6, 15, 12, 0, 0, tzinfo=IST),
                gtfs_dir=gtfs_dir,
            )
            self.assertEqual(current_feed["date_source"], "feed_info")
            self.assertIs(current_feed["timetable_current"], True)

            svc = service_today(now=today, gtfs_dir=gtfs_dir)
            self.assertEqual(svc["date_source"], "feed_info")
            self.assertIn("no exceptions applied", svc["calendar_dates_note"])


if __name__ == "__main__":
    unittest.main()
