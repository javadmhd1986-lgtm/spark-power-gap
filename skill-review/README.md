# How the trace was checked

A clean table can hide a missing interval. All 56 cells in the replay contain values. Five whole rows are absent.

## Skill and source

OpenAI Codex searched [iFlytek SkillHub](https://skill.xfyun.cn/api/cli/v1/skills/search?q=data-validation&limit=80) for `data-validation`, selected [github/data-validation-first](https://skill.xfyun.cn/space/github/data-validation-first), and installed the single reviewed Markdown file from the [versioned SkillHub download](https://skill.xfyun.cn/api/cli/v1/skills/github/data-validation-first/versions/0.0.0-git.922caf3a1cd0/download) in the project's local `.skills/data-validation-first/` directory. The registry version is `0.0.0-git.922caf3a1cd0`. The file matches [MetaClaw at revision 922caf3](https://github.com/aiming-lab/MetaClaw/blob/922caf3a1cd093fb316e95183a8acc8aa47b3b21/memory_data/skills/data-validation-first/SKILL.md) after removing the registry's version line. [Provenance and SHA-256 pins](provenance.json) identify the archive and the file. No third-party skill code runs.

## What Codex did

Codex read the installed instructions and applied their checklist to both JSON arrays with Python 3.12.16 and pandas 3.0.1. Before interpreting the gap, it inspected dimensions, column types, per-column null counts, numeric statistics and the first five rows. It then checked sample key uniqueness and the expected counts. The saved [report](report.json) preserves the observations.

The project adds its own checks for a strictly increasing elapsed clock, exact agreement of retained rows and a gap longer than 2,500 ms. The time unit is milliseconds from the capture stopwatch. The decision uses only that clock and the external-power flag. No estimate of battery life or energy depends on the driver's capacity or rate units.

The original has 12 observations and no gap over the threshold. The replay keeps seven, with samples 4 through 8 deliberately omitted. Samples 3 and 9 both report external power, 6,016 ms apart. The replay cannot resolve the intervening state. Use only the `spark_input` object as interval evidence to avoid leaking the withheld observations to the model.

## Reproduce

From the project root in a Python environment with pandas installed, run the following offline checks.

```sh
python -B skill-review/audit.py
python -B skill-review/test_audit.py
```

To repeat the skill step, obtain the exact SkillHub archive linked above, check both SHA-256 pins, and place only `SKILL.md` under `.skills/data-validation-first/`. Open that file with the coding agent and ask it to apply the checklist to both arrays before analyzing any gap. Run `python -B skill-review/audit.py --check-skill` to verify the local file. The optional `--write` flag replaces the saved report after checks pass. Raw file hashes reflect the capture's original line endings. The tests compare parsed data so different Git line endings are harmless.
