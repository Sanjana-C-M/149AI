import csv

import pytest

from app.logic40h import DEFAULT_STOPS_CSV, load_stops
from app.match40h import DEFAULT_ALIASES_CSV, match_stop, match_stop_detail, normalise

STOPS = load_stops()
ALIAS_ROWS = list(csv.DictReader(DEFAULT_ALIASES_CSV.open(encoding="utf-8-sig")))
FEED_NAMES = {r["app_name"]: r["feed_name"] for r in STOPS}


def test_there_are_36_stops():
    assert len(STOPS) == 36


@pytest.mark.parametrize("stop", [s["app_name"] for s in STOPS])
def test_every_stop_matches_its_english_app_name(stop):
    assert match_stop(stop) == stop


@pytest.mark.parametrize("stop", [s["app_name"] for s in STOPS])
def test_every_stop_matches_its_feed_name(stop):
    assert match_stop(FEED_NAMES[stop]) == stop


@pytest.mark.parametrize("stop", [s["app_name"] for s in STOPS])
def test_every_stop_matches_all_its_tamil_aliases(stop):
    tamil = [r["alias"] for r in ALIAS_ROWS if r["app_name"] == stop and r["lang"] == "ta"]
    assert tamil, f"no Tamil alias for {stop}"
    for alias in tamil:
        assert match_stop(alias) == stop, alias


@pytest.mark.parametrize(
    "text",
    [
        "Anna", "Madras", "Padi", "Ambattur", "Anna Nagar", "College", "Hospital", "Station",
        "University", "Square", "Road", "Terminal", "Bus Stand", "Lucas", "Bells",
        "Central Railway Station", "T Nagar", "the bus", "", "   ", "???",
        "அண்ணா", "பாடி", "அம்பத்தூர்", "கல்லூரி", "நகர்", "நிலையம்", "சென்னை",
    ],
)
def test_partial_or_unknown_input_is_rejected(text):
    assert match_stop(text) is None


def test_partial_word_cannot_return_a_time_through_the_api():
    """The old matcher answered 'Anna' with Anna Nagar West Depot. Never again."""
    assert match_stop("Anna") is None
    assert match_stop("Madras") is None
    assert match_stop("Padi") is None


@pytest.mark.parametrize(
    "text,expected",
    [
        ("anna square", "Anna Square"),
        ("ANNA SQUARE!", "Anna Square"),
        ("what time is the bus at Anna Square please", "Anna Square"),
        ("I am at Marina Beach", "Marina Beach"),
        ("Pattabiram Terminus", "Pattabiram Terminal"),
        ("Avadi", "Avadi Terminal"),
        ("LIC", "Lic"),
        ("d p i", "D P I"),
        ("DPI", "D P I"),
        ("Loyola College", "Loyala College"),
        ("Ambattur OT", "Ambattur OT Bus Stand"),
        ("Ambattur Industrial Estate", "Ambattur Industrial Estate"),
        ("Anna Nagar Roundana", "Anna Nagar Roundtana"),
        ("Anna Nagar West Depot", "Anna Nagar West Depot"),
        ("Britannia", "Britannia Bus Stop Padi"),
        ("Padi Lucas TVS", "Padi Lucas TVS"),
    ],
)
def test_spoken_variants(text, expected):
    assert match_stop(text) == expected


@pytest.mark.parametrize(
    "text,expected",
    [
        ("அண்ணா சதுக்கம்", "Anna Square"),
        ("நான் அண்ணா சதுக்கம் நிறுத்தத்தில் இருக்கிறேன்", "Anna Square"),
        ("அண்ணாசதுக்கம்", "Anna Square"),  # no space
        ("மெரினா பீச்", "Marina Beach"),
        ("திருவல்லிக்கேணி", "Triplicane"),
        ("திருவல்லிகேணி", "Triplicane"),  # common spelling slip
        ("ஆவடி", "Avadi Terminal"),
        ("பாடி லூகாஸ் டிவிஎஸ்", "Padi Lucas TVS"),
        ("அம்பத்தூர் தொழிற்பேட்டை", "Ambattur Industrial Estate"),
        ("அண்ணா நகர் ரவுண்டானா", "Anna Nagar Roundtana"),
    ],
)
def test_tamil_input(text, expected):
    assert match_stop(text) == expected


def test_normalise_keeps_tamil_vowel_signs():
    assert normalise("அண்ணா சதுக்கம்") == "அண்ணா சதுக்கம்"
    assert normalise("  Anna,   Square!! ") == "anna square"
    assert normalise("அண்ணா\u200c சதுக்கம்") == "அண்ணா சதுக்கம்"  # zero-width joiner removed


def test_detail_reports_reason():
    assert match_stop_detail("").reason == "empty"
    assert match_stop_detail("Anna").reason == "no_match"
    ok = match_stop_detail("Anna Square")
    assert (ok.reason, ok.app_name) == ("ok", "Anna Square")


def test_alias_file_is_consistent():
    stop_names = {s["app_name"] for s in STOPS}
    assert {r["app_name"] for r in ALIAS_ROWS} == stop_names
    owner: dict[str, str] = {}
    for r in ALIAS_ROWS:
        key = normalise(r["alias"]).replace(" ", "")
        assert owner.setdefault(key, r["app_name"]) == r["app_name"], f"alias {r['alias']!r} belongs to two stops"
        assert r["lang"] in ("en", "ta")
    for name in stop_names:
        assert any(r["app_name"] == name and r["lang"] == "ta" for r in ALIAS_ROWS)
