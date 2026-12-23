"""Build the offline game-pitch library from Baseball Savant CSV exports.

python3 scripts/savant_seasons.py --cache /tmp/batterbox-csv
Cached files are named <pitcher ID>-<season>.csv. No network use at play time.
"""
import argparse
from collections import Counter
import csv
from datetime import date
import json
from math import hypot, isfinite, sqrt
from pathlib import Path
import subprocess

SOURCES = [
    ('skenes', 694973, 2024, 'Paul Skenes', 'R'),
    ('skubal', 669373, 2024, 'Tarik Skubal', 'L'),
    ('cole', 543037, 2023, 'Gerrit Cole', 'R'),
    ('degrom', 594798, 2021, 'Jacob deGrom', 'R'),
    ('chapman', 547973, 2021, 'Aroldis Chapman', 'L'),
    ('kikuchi', 579328, 2021, 'Yusei Kikuchi', 'L'),
    ('scherzer', 453286, 2020, 'Max Scherzer', 'R'),
    ('randy-johnson', 116615, 2008, 'Randy Johnson', 'L'),
    ('pedro-martinez', 118377, 2008, 'Pedro Martínez', 'R'),
    ('greg-maddux', 118120, 2008, 'Greg Maddux', 'R'),
    ('mariano-rivera', 121250, 2008, 'Mariano Rivera', 'R'),
    ('tom-glavine', 114849, 2008, 'Tom Glavine', 'L'),
    ('roy-halladay', 136880, 2008, 'Roy Halladay', 'R'),
    ('trevor-hoffman', 116034, 2008, 'Trevor Hoffman', 'R'),
]
TYPES = {'FF', 'SI', 'FS', 'CH', 'SL', 'CU', 'KC', 'FC', 'ST'}
FIELDS = ('release_speed release_pos_x release_pos_y release_pos_z plate_x plate_z '
          'vx0 vy0 vz0 ax ay az pfx_x pfx_z').split()
OPTIONAL = 'release_extension effective_speed release_spin_rate spin_axis arm_angle'.split()
FRONT = 17 / 12
MITT = FRONT - 3.5


def load(cache, pitcher, year):
    f = cache / f'{pitcher}-{year}.csv'
    if not f.exists():
        url = ('https://baseballsavant.mlb.com/statcast_search/csv?all=true&type=details'
               f'&player_type=pitcher&pitchers_lookup%5B%5D={pitcher}&hfSea={year}%7C&hfGT=R%7C')
        raw = subprocess.check_output(['curl', '-fsSL', '--retry', '2', '--max-time', '90', url])
        if b'release_pos_x' not in raw[:4096]:
            raise ValueError('Expected a Savant pitch CSV')
        f.write_bytes(raw)
    with f.open(encoding='utf-8-sig', newline='') as stream:
        yield from csv.DictReader(stream)


def validate(numbers, reference):
    # Test against the raw endpoint BEFORE fitting through both endpoints.
    speed, x, y, z, px, pz, vx, vy, vz, ax, ay, az, _, _ = numbers
    if not (48 < y < 60 and vy < 0 and 35 < speed < 115):
        return 'invalid'
    origin = 50 if reference == '50ft' else y

    def time(depth):
        return 2 * (depth-origin) / (vy-sqrt(vy*vy + 2*ay*(depth-origin)))

    start, end = time(y), time(FRONT)
    t = end-start
    delta = (end+start)/2
    error = 12*hypot(x + t*(vx+ax*delta)-px, z + t*(vz+az*delta)-pz)
    actual = hypot(vx+start*ax, vy+start*ay, vz+start*az) * 3600 / 5280
    if error > .20 or abs(actual-speed) > .5:
        return 'inconsistent fit'
    # Skip pitches requiring a dirt bounce or a blocked ball. Check the
    # endpoint-pinned flight all the way through the receiving plane.
    u = time(MITT)-start
    if 12*min(pz, z+(pz-z)*u/t+az*u*(u-t)/2) <= 1.45:
        return 'dirt'
    return None


def build(cache, key, pitcher, year, name, hand):
    # The 2008 exports reproduce their own plate coordinates with v0 at
    # release. The Statcast exports use y=50 as in the CSV documentation.
    reference = '50ft' if year >= 2015 else 'release'
    games, seen, skipped = {}, set(), Counter()
    for row in load(cache, pitcher, year):
        if (int(row['pitcher']), int(row['game_year']), row['p_throws'], row['game_type']) != (pitcher, year, hand, 'R'):
            raise ValueError(f'Unexpected pitcher, year, hand or game type in {key}')
        kind = row['pitch_type']
        if kind not in TYPES:
            skipped['unclassified or excluded'] += 1
            continue
        if not all(row[f] for f in FIELDS):
            skipped['incomplete'] += 1
            continue
        values = [round(float(row[f]), 5) for f in FIELDS]
        extra = [float(row[f]) if row[f] else None for f in OPTIONAL]
        if not all(isfinite(n) for n in values+extra if n is not None):
            raise ValueError('Non-finite tracking data')
        reason = validate(values, reference)
        if reason:
            skipped[reason] += 1
            continue
        game, ab, no = (int(row[f]) for f in ('game_pk', 'at_bat_number', 'pitch_number'))
        if (game, ab, no) in seen:
            raise ValueError(f'Duplicate pitch in {game}')
        seen.add((game, ab, no))
        day = date.fromisoformat(row['game_date']).isoformat()
        pitches = games.setdefault((day, game), [])
        # See decode() in src/seasons.js. Leave out the empty PITCHf/x suffix.
        while extra and extra[-1] is None:
            extra.pop()
        pitches.append([ab, no, kind, *values, *extra])
    if not games:
        raise ValueError(f'No usable data for {name}')
    print(name, len(seen), 'pitches', len(games), 'games', dict(skipped))
    return dict(key=key, name=name, pitcher=pitcher, year=year, hand=hand, reference=reference,
                games=[[day, pk, sorted(pitches)] for (day, pk), pitches in sorted(games.items())])


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--cache', type=Path, required=True)
    args = parser.parse_args()
    args.cache.mkdir(parents=True, exist_ok=True)
    seasons = [build(args.cache, *source) for source in SOURCES]
    dest = Path(__file__).resolve().parents[1] / 'src' / 'seasons.json'
    dest.write_text(json.dumps(seasons, ensure_ascii=False, separators=(',', ':')).replace('],[', '],\n[')+'\n',
                    encoding='utf-8')
