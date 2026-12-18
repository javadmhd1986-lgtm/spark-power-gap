"""Reproduce the pre-inference review. No network or model required."""
import argparse
import hashlib
import json
from pathlib import Path

import pandas as pd

HERE = Path(__file__).resolve().parent
PROJECT = HERE.parent
PIN = json.loads((HERE / "provenance.json").read_text(encoding="utf8"))
FIELDS = {
    "sample": int, "elapsedMs": int, "online": bool, "charging": bool,
    "discharging": bool, "capacity": int, "chargeRate": int, "dischargeRate": int,
}
LIMIT_MS = 2500


def require(condition, message):
    if not condition:
        raise ValueError(message)


def profile(rows, ids):
    """Apply the SkillHub checklist before interpreting or aligning timestamps."""
    require(isinstance(rows, list) and all(isinstance(r, dict) for r in rows),
            "Expected a JSON array of observations")
    df = pd.DataFrame(rows)
    shape = list(df.shape)
    types = df.dtypes.astype(str).to_dict()
    missing = df.isnull().sum().to_dict()
    require(shape == [len(ids), len(FIELDS)] and set(df) == set(FIELDS),
            "Unexpected row count or column names")
    summary = json.loads(df.describe().to_json())
    head = json.loads(df.head().to_json(orient="records"))
    require(sum(missing.values()) == 0, "Missing values in captured rows")
    require(all(type(row[k]) is t for row in rows for k, t in FIELDS.items()),
            "Wrong field type, including a string instead of a number")
    require(df["sample"].is_unique, "Repeated sample identifier")
    require(df["sample"].tolist() == ids, "Unexpected sample identifiers or ordering")
    require(df["elapsedMs"].iloc[0] >= 0 and df["elapsedMs"].diff().iloc[1:].gt(0).all(),
            "Elapsed clock is negative or failed to advance")
    return {"shape": shape, "dtypes": types, "null_counts": missing,
            "numeric_summary": summary, "head": head, "unique_sample_ids": True}


def intervals(rows):
    return [
        {"from_sample": a["sample"], "to_sample": b["sample"],
         "from_elapsed_ms": a["elapsedMs"], "to_elapsed_ms": b["elapsedMs"],
         "gap_ms": b["elapsedMs"] - a["elapsedMs"],
         "missing_samples": list(range(a["sample"] + 1, b["sample"])),
         "left_online": a["online"], "right_online": b["online"]}
        for a, b in zip(rows, rows[1:]) if b["elapsedMs"] - a["elapsedMs"] > LIMIT_MS
    ]


def audit(original, replay):
    baseline = profile(original, list(range(1, 13)))
    retained = profile(replay, [1, 2, 3, 9, 10, 11, 12])
    require(replay == original[:3] + original[8:], "The retained samples have changed")
    candidates = [g for g in intervals(replay) if g["from_sample"] == 3 and g["to_sample"] == 9]
    require(len(candidates) == 1, "The controlled omission did not produce the expected interval")
    return {"skill": PIN["skill"], "version": PIN["version"], "threshold_ms": LIMIT_MS,
            "recording": baseline, "replay": retained, "baseline_gaps": intervals(original),
            "replay_gaps": intervals(replay), "spark_input": candidates[0]}


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--check-skill", action="store_true", help="Require the local SkillHub snapshot")
    p.add_argument("--write", action="store_true", help="Write skill-review/report.json")
    args = p.parse_args()
    print(f"SkillHub  {PIN['skill']}  {PIN['version']}")
    if args.check_skill:
        path = PROJECT / ".skills/data-validation-first/SKILL.md"
        digest = hashlib.sha256(path.read_bytes()).hexdigest()
        require(digest == PIN["skill_md_sha256"], "Skill file differs from reviewed version")
        print("Verified local SKILL.md  SHA-256", digest)

    inputs = {n: (PROJECT / (n + ".json")).read_bytes() for n in ("recording", "replay")}
    result = audit(*(json.loads(b) for b in inputs.values()))
    result["sha256"] = {n + ".json": hashlib.sha256(b).hexdigest() for n, b in inputs.items()}
    for name in inputs:
        rows, cols = result[name]["shape"]
        print(f"{name:10} {rows:2} x {cols}   0 null cells   unique keys   types and clock OK")
    print("Baseline gaps:", len(result["baseline_gaps"]))
    g = result["spark_input"]
    print(f"Replay    #{g['from_sample']} at {g['from_elapsed_ms']} ms  ->  "
          f"#{g['to_sample']} at {g['to_elapsed_ms']} ms")
    print("Omitted samples:", g["missing_samples"], "  Interval:", g["gap_ms"], "ms")
    print("Power between those two observations is unknown from the replay.")
    if args.write:
        (HERE / "report.json").write_text(json.dumps(result, indent=2) + "\n",
                                         encoding="utf8", newline="\n")
        print("Saved skill-review/report.json  |  model evidence in spark_input")


if __name__ == "__main__":
    main()
