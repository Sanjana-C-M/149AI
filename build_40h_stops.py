import csv
import difflib
import re
from datetime import datetime, timedelta, timezone

G = "data/mtc"
ROUTE_ID = "18683"  # route_long_name "Pattabiram TO Anna Square"
IST = timezone(timedelta(hours=5, minutes=30))  
# Stops in order, copied from the transit app screen "40H To Anna Square".
APP_STOPS = [
    "Pattabiram Terminal", "Avadi Terminal", "Murugappa Polytechnic",
    "Vaishnavi Nagar", "Thirumullaivoyal", "Ambattur OT Bus Stand",
    "Canara Bank", "Dunlop", "Telephone Exchange",
    "Ambattur Industrial Estate", "Britannia Bus Stop Padi", "Padi Lucas TVS",
    "Anna Nagar West Depot", "Thirumangalam", "12th Main Road",
    "Blue Star", "Anna Nagar Roundtana", "Anna Arch", "Metha Nagar",
    "Nungambakkam Railway Station", "Loyala College",
    "Metrological Department Sterling Road", "Womens Christian College",
    "D P I", "Ethiraj College", "Quaid E Millath Arts College", "Lic",
    "Shanthi Theatre", "D1 Police Station", "Bells Road",
    "Gosha Or Kasthuribai Hospital", "Triplicane",
    "Kannagi Statue Or Presidency College", "Marina Beach",
    "Madras University", "Anna Square",
]

# If a match is wrong, set the feed stop_id here, e.g. "Lic": "1234"
OVERRIDES = {
    "Anna Square": "495",
    "Avadi Terminal": "10430",
    "Gosha Or Kasthuribai Hospital": "1428",
}


def read(name):
    with open(f"{G}/{name}", encoding="utf-8", newline="") as f:
        return list(csv.DictReader(f))


def norm(s):
    return re.sub(r"[^a-z0-9]", "", s.lower())


def variants(app):
    # "Kannagi Statue Or Presidency College" also gets tried as its two halves
    parts = re.split(r"\s+Or\s+", app)
    return {norm(p) for p in parts + [app]}


def secs(t):
    h, m, s = map(int, t.split(":"))
    return h * 3600 + m * 60 + s


def clock(s):
    s %= 86400
    return f"{s // 3600:02d}:{s % 3600 // 60:02d}"


stops = {s["stop_id"]: s for s in read("stops.txt")}
trips = [t for t in read("trips.txt") if t["route_id"] == ROUTE_ID]
trip_service = {t["trip_id"]: t["service_id"] for t in trips}

# stop_times.txt is large, so keep only this route's rows while reading
st = []
with open(f"{G}/stop_times.txt", encoding="utf-8", newline="") as f:
    for r in csv.DictReader(f):
        if r["trip_id"] in trip_service:
            st.append(r)

by_trip = {}
for r in st:
    by_trip.setdefault(r["trip_id"], []).append(r)
rep_id = max(by_trip, key=lambda k: len(by_trip[k]))
rep_seq = {r["stop_id"]: int(r["stop_sequence"]) for r in by_trip[rep_id]}

# Feed stop names, limited to stops this route actually uses
name_to_ids = {}
for sid in {r["stop_id"] for r in st}:
    if sid in stops:
        name_to_ids.setdefault(norm(stops[sid]["stop_name"]), []).append(sid)
names = list(name_to_ids)

match = {}
for app in APP_STOPS:
    if app in OVERRIDES:
        match[app] = ([OVERRIDES[app]], 1.0)
        continue
    best, score = None, 0.0
    for v in variants(app):
        cand = max(names, key=lambda n: difflib.SequenceMatcher(None, v, n).ratio())
        s = difflib.SequenceMatcher(None, v, cand).ratio()
        if s > score:
            best, score = cand, s
    match[app] = (name_to_ids[best], score) if score >= 0.6 else ([], score)

print("MATCHES: app name -> feed stop_id, feed name, score")
for app in APP_STOPS:
    ids, score = match[app]
    feed = stops[ids[0]]["stop_name"] if ids else "NO MATCH"
    flag = "   <-- CHECK" if score < 0.8 else ""
    print(f"{app:<38} {','.join(ids) or '-':<14} {feed:<30} {score:.2f}{flag}")

print()
print(f"ORDER CHECK against feed trip {rep_id}:")
last = 0
for app in APP_STOPS:
    ids, _ = match[app]
    seqs = [rep_seq[i] for i in ids if i in rep_seq]
    if not seqs:
        print(f"  not on trip {rep_id}: {app}")
    elif min(seqs) < last:
        print(f"  out of order: {app} (feed seq {min(seqs)} after {last})")
    else:
        last = min(seqs)

now = datetime.now(IST)
today = now.strftime("%Y%m%d")
weekday = now.strftime("%A").lower()
now_s = now.hour * 3600 + now.minute * 60 + now.second

active = set()
for c in read("calendar.txt"):
    if c[weekday] == "1" and c["start_date"] <= today <= c["end_date"]:
        active.add(c["service_id"])
try:
    for d in read("calendar_dates.txt"):
        if d["date"] == today and d["exception_type"] == "1":
            active.add(d["service_id"])
        elif d["date"] == today and d["exception_type"] == "2":
            active.discard(d["service_id"])
except FileNotFoundError:
    print("calendar_dates.txt not found: no exceptions applied")

print()
print(f"NOW: {now:%Y-%m-%d %H:%M} IST. Active services today: {sorted(active)}")
print("ARRIVALS: scheduled times from the feed, not live")
print(f"{'#':>2}  {'app stop':<38} {'next':<7} {'in':<8} {'then':<7}")

for i, app in enumerate(APP_STOPS, 1):
    ids, _ = match[app]
    if not ids:
        print(f"{i:>2}  {app:<38} NO FEED MATCH")
        continue
    deps = sorted(
        secs(r["arrival_time"] or r["departure_time"])
        for r in st
        if r["stop_id"] in ids
        and trip_service[r["trip_id"]] in active
        and secs(r["arrival_time"] or r["departure_time"]) >= now_s
    )
    if not deps:
        print(f"{i:>2}  {app:<38} no more service today")
        continue
    first = deps[0]
    then = clock(deps[1]) if len(deps) > 1 else "-"
    print(f"{i:>2}  {app:<38} {clock(first):<7} {(first - now_s) // 60:>3} min  {then:<7}")