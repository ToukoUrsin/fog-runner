#!/usr/bin/env python3
"""Every number the README, the Devpost text and the film may state, measured from this checkout's data.
usage: python3 scripts/measure.py [DATA_DIR] > numbers.json   (DATA_DIR = web/public/data by default)"""
import json, pathlib, subprocess, sys
from statistics import median

ROOT = pathlib.Path(__file__).resolve().parents[1]
data = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "web/public/data"
out = ROOT / "pipeline/out"
ix = json.loads((data / "index.json").read_text())
levels = [json.loads((data / "levels" / (l["id"] + ".json")).read_text()) for l in ix["levels"]]
feat = json.loads((data / "levels" / (ix["featured"] + ".json")).read_text())
foot = json.loads((out / "foot_stats.json").read_text())
search = json.loads((out / "levels_numbers.json").read_text())
tiers = {}
for l in ix["levels"]:
    tiers[str(l["tier"])] = tiers.get(str(l["tier"]), 0) + 1
def rate(k): return [l["stats"][k]["rate"] for l in levels if l["stats"].get(k)]
# Task 23: the hold player's rate and the casual bot's median closest call (units), as rebot.py writes them
closes = [l["stats"]["casual"]["close_median"] for l in levels
          if (l["stats"].get("casual") or {}).get("close_median") is not None]
def med(xs, nd=3): return round(median(xs), nd) if xs else None
# Task 24: the share of the casual bot's runs caught in their first 3 s and the start margin (units), as rebot.py writes
# them, over every playable level (the daily pool and the featured level)
playable = levels + ([] if ix["featured"] in {l["id"] for l in ix["levels"]} else [feat])
early = [l["stats"]["casual"]["early"] for l in playable if (l["stats"].get("casual") or {}).get("early") is not None]
margins = [l["stats"]["start_margin"] for l in playable if l["stats"].get("start_margin") is not None]
series = sorted({l["series"] for l in levels} | {feat["series"]})
fan_death = next((e for e in feat["events"] if e["kind"] == "death" and e["text"].startswith(feat["fan"] + " ")), None)
# whole booth sessions played headless by the pipeline's bots (scripts/runlength.mjs): median and p90 seconds per player
run_length = json.loads(subprocess.run(["node", str(ROOT / "scripts/runlength.mjs"), str(data), "--json"],
                                       capture_output=True, text=True, check=True).stdout)
commit = subprocess.run(["git", "-C", str(ROOT), "rev-parse", "--short", "HEAD"], capture_output=True, text=True).stdout.strip()
print(json.dumps({
    "commit": commit,
    "grid": {"lol_series": foot["series"], "lol_games": foot["games"], "position_samples": foot["position_samples"],
             "c9_games_searched": search["n_games"], "moments_considered": search["n_candidates"],
             "moments_simulated": search["n_scanned"], "finalists": search["n_final"]},
    "levels": {"shipped": len(levels), "featured": ix["featured"],
               "playable": len(levels) + (0 if ix["featured"] in {l["id"] for l in ix["levels"]} else 1), "by_tier": tiers, "series": len(series),
               "with_oracle_route": sum(1 for l in levels if l.get("oracle_path")) + (1 if feat.get("oracle_path") else 0),
               "oracle_exact_start": sum(1 for l in levels if l["stats"]["oracle"]["exact_start"]) + (1 if feat["stats"]["oracle"]["exact_start"] else 0),
               "casual_bot_win_rate_median": round(median(rate("casual")), 3),
               "random_bot_win_rate_median": round(median(rate("random")), 3),
               "hold_rate_median": med(rate("hold")), "hold_rate_max": max(rate("hold"), default=None),
               "casual_close_median_units": med(closes, None), "casual_close_max_units": max(closes, default=None),
               "casual_early_rate_median": med(early), "casual_early_rate_max": max(early, default=None),
               "start_margin_min_units": min(margins, default=None),
               "players_per_level": 10, "run_levels": 3, "level_seconds_max": max(l["dur"] for l in levels)},
    "featured": {"id": feat["id"], "teams": feat["teams"], "game": feat["game"], "date": feat["date"], "event": feat["event"],
                 "fan": feat["fan"], "clock_start": feat["clock_start"], "caught": fan_death and fan_death["clock"],
                 "caught_text": fan_death and fan_death["text"], "winner": feat["winner"], "game_end": feat["game_end"],
                 "oracle_arrival_s": feat["stats"]["oracle"]["arrival_s"], "casual": feat["stats"]["casual"],
                 "sharp": feat["stats"]["sharp"], "random": feat["stats"]["random"], "hold": feat["stats"].get("hold"),
                 "start_margin_units": feat["stats"].get("start_margin"),
                 "level_seconds": feat["dur"], "goal": feat["goal"]},
    "run_length_s": run_length,
}, indent=1))
