"""Reproduce the 2008 regular-season PITCHf/x estimates in src/roster.js.

Run with Python 3 and internet access. The simulator uses the saved values
offline. MLB's fitted coordinates use feet from the back point of the plate.
"""
import json
from concurrent.futures import ThreadPoolExecutor
from math import isfinite, sqrt
from statistics import median
from urllib.request import urlopen

PLAYERS = {
    "pedro-martinez": 118377, "greg-maddux": 118120, "mariano-rivera": 121250,
    "randy-johnson": 116615, "tom-glavine": 114849, "roy-halladay": 136880,
    "trevor-hoffman": 116034,
}
FIELDS = ("allPlays,matchup,pitcher,id,playEvents,pitchData,isPitch,coordinates,"
          "vX0,vY0,vZ0,aX,aY,aZ,x0,y0,z0,details,type,code")
COORDS = "x0 y0 z0 vX0 vY0 vZ0 aX aY aZ".split()
DEPTH = 60.5 - 6.4  # Common assumed extension, in feet from the rubber


def fetch(path):
    with urlopen("https://statsapi.mlb.com/api/v1/" + path, timeout=30) as data:
        return json.load(data)


def release(row):
    x, y, z, vx, vy, vz, ax, ay, az = (row[key] for key in COORDS)
    # Solve y + vy*t + ay*t²/2 = DEPTH going backward from the 50 ft plane.
    d = DEPTH - y
    t = 2 * d / (vy - sqrt(vy * vy + 2 * ay * d))
    return 12 * (x + t * (vx + t * ax / 2)), 12 * (z + t * (vz + t * az / 2))


def game(game_pk, pitcher):
    data = fetch(f"game/{game_pk}/playByPlay?fields={FIELDS}")
    points = []
    for play in data["allPlays"]:
        if play["matchup"]["pitcher"].get("id") != pitcher:
            continue
        for event in play.get("playEvents", []):
            code = event.get("details", {}).get("type", {}).get("code")
            if not event.get("isPitch") or code in ("IN", "PO"):
                continue
            row = event.get("pitchData", {}).get("coordinates", {})
            if row.get("y0") == 50 and all(row.get(k) is not None and isfinite(row[k]) for k in COORDS):
                points.append(release(row))
    return points


def season(pitcher, pool):
    log = fetch(f"people/{pitcher}/stats?stats=gameLog&group=pitching&season=2008")
    games = [s["game"]["gamePk"] for s in log["stats"][0]["splits"] if s["gameType"] == "R"]
    results = pool.map(lambda pk: game(pk, pitcher), games)
    xs, zs = zip(*(point for points in results for point in points))
    # The game supplies the lateral sign from the selected throwing hand.
    return {"mlbId": pitcher, "lateral": round(abs(median(xs)), 1),
            "height": round(median(zs), 1), "count": len(xs)}


if __name__ == "__main__":
    with ThreadPoolExecutor(max_workers=4) as pool:
        print(json.dumps({name: season(pid, pool) for name, pid in PLAYERS.items()}, indent=2))
