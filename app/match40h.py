"""
Stop-name matching for the 40H assistant.

Design rules (this is a bus-time service, so a wrong stop is worse than no answer):

* A stop matches only when its WHOLE name (or a known alias) is present in what the
  rider said. A partial word such as "Anna", "Padi", "College" or "Ambattur" is
  ambiguous, so it returns None and the rider is asked again.
* Tamil script is supported. Python's default text processing (and rapidfuzz's
  default_process) strips Tamil vowel signs, so we use our own normaliser.
* If two different stops score almost the same, we refuse to guess.
* A whole sentence is fine ("what time is the bus at Anna Square please"): the alias is
  searched for inside the sentence, token window by token window.

Aliases live in data/40h/stop_aliases.csv (English + Tamil). The Tamil rows are drafts and
carry reviewed=no until a native Tamil speaker has checked them.
"""
from __future__ import annotations

import csv
import re
import unicodedata
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path

from rapidfuzz import fuzz

REPO_ROOT = Path(__file__).resolve().parent.parent
DEFAULT_ALIASES_CSV = REPO_ROOT / "data" / "40h" / "stop_aliases.csv"

MATCH_THRESHOLD = 86.0   # similarity (0-100) needed between an alias and the spoken words
AMBIGUITY_MARGIN = 4.0   # two different stops within this many points -> do not guess
SHORT_ALIAS_LEN = 4      # aliases this short (compact form) must match exactly
MIN_COVERAGE = 0.85      # spoken words must cover at least this share of the alias length
MAX_EXTRA_TOKENS = 2     # window may be this many tokens longer than the alias

_INVISIBLE = dict.fromkeys(map(ord, "\u200b\u200c\u200d\u2060\ufeff"), None)
_KEEP = re.compile(r"[^\w\s]", re.UNICODE)


def normalise(text: str) -> str:
    """Lower-case, NFC-normalise and strip punctuation while KEEPING Tamil vowel signs."""
    text = unicodedata.normalize("NFC", text or "").translate(_INVISIBLE).casefold()
    # \w in Python's re does not include combining marks (Tamil vowel signs, virama),
    # so protect them explicitly before stripping punctuation.
    out = []
    for ch in text:
        cat = unicodedata.category(ch)
        if ch.isalnum() or cat in ("Mn", "Mc"):
            out.append(ch)
        else:
            out.append(" ")
    return re.sub(r"\s+", " ", "".join(out)).strip()


def _compact(s: str) -> str:
    return s.replace(" ", "")


@dataclass(frozen=True)
class MatchResult:
    app_name: str | None
    score: float
    matched_alias: str | None = None
    reason: str = ""  # "ok", "empty", "no_match", "ambiguous"


@lru_cache(maxsize=4)
def _load_aliases(path_str: str) -> tuple[tuple[str, str, str, bool], ...]:
    """Return (app_name, alias, alias_normalised, reviewed) rows."""
    rows: list[tuple[str, str, str, bool]] = []
    with Path(path_str).open("r", encoding="utf-8-sig", newline="") as f:
        for row in csv.DictReader(f):
            alias = row["alias"].strip()
            norm = normalise(alias)
            if norm:
                rows.append((row["app_name"], alias, norm, row.get("reviewed", "") == "yes"))
    return tuple(rows)


def _window_score(tokens: list[str], alias_norm: str) -> float:
    """Best similarity between the alias and any run of consecutive spoken tokens."""
    alias_compact = _compact(alias_norm)
    n_alias = len(alias_norm.split())
    best = 0.0
    max_len = min(len(tokens), n_alias + MAX_EXTRA_TOKENS)
    for size in range(1, max_len + 1):
        for start in range(0, len(tokens) - size + 1):
            window = _compact(" ".join(tokens[start : start + size]))
            if len(window) < MIN_COVERAGE * len(alias_compact):
                continue  # a fragment of the alias, e.g. "Ambattur" for "Ambattur OT Bus Stand"
            if len(alias_compact) <= SHORT_ALIAS_LEN:
                score = 100.0 if window == alias_compact else 0.0
            else:
                score = fuzz.ratio(window, alias_compact)
            if score > best:
                best = score
                if best == 100.0:
                    return best
    return best


def match_stop_detail(
    text: str,
    aliases_csv: Path | str = DEFAULT_ALIASES_CSV,
    threshold: float = MATCH_THRESHOLD,
) -> MatchResult:
    """Match free text (English or Tamil) to one of the 36 stops, or explain why not."""
    spoken = normalise(text)
    if not spoken:
        return MatchResult(None, 0.0, None, "empty")
    tokens = spoken.split()

    # best score per stop (and which alias produced it)
    per_stop: dict[str, tuple[float, str]] = {}
    for app_name, alias, alias_norm, _ in _load_aliases(str(Path(aliases_csv))):
        score = _window_score(tokens, alias_norm)
        if score < threshold:
            continue
        # prefer longer aliases on equal score: "anna square bus terminus" beats "anna square"
        key = (score, len(alias_norm))
        cur = per_stop.get(app_name)
        if cur is None or key > (cur[0], len(normalise(cur[1]))):
            per_stop[app_name] = (score, alias)

    if not per_stop:
        return MatchResult(None, 0.0, None, "no_match")

    ranked = sorted(per_stop.items(), key=lambda kv: kv[1][0], reverse=True)
    top_name, (top_score, top_alias) = ranked[0]
    if len(ranked) > 1 and top_score - ranked[1][1][0] < AMBIGUITY_MARGIN:
        # Two stops matched about equally well. If one alias fully contains the other
        # (e.g. "Anna Square" inside "Anna Square Bus Terminus"), they still point to the
        # same stop, so this only triggers for genuinely different stops.
        return MatchResult(None, top_score, top_alias, "ambiguous")
    return MatchResult(top_name, top_score, top_alias, "ok")


def match_stop(text: str, threshold: float = MATCH_THRESHOLD) -> str | None:
    """Return the matching stop's app_name, or None when there is no safe match."""
    return match_stop_detail(text, threshold=threshold).app_name


def stt_keywords() -> list[str]:
    """Tamil stop names, to bias speech recognition (used only with model prisma-v3.0)."""
    seen: list[str] = []
    for _, alias, _, _ in _load_aliases(str(DEFAULT_ALIASES_CSV)):
        if re.search(r"[\u0b80-\u0bff]", alias) and alias not in seen:
            seen.append(alias)
    return seen[:200]
