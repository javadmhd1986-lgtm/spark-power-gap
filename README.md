# Power Gap

**Would you open a repair ticket for six seconds of missing data?** The laptop reported external power before and after the silence. A support technician needs to know which evidence is missing before asking someone to replace a charger.

Power Gap displays the observed endpoints, asks a local Spark model for a handover, then checks its recommendation against the raw readings. On one run Spark flagged a perfectly complete log. The tool held that alert for review. The same error came back on a second recording after an apparent prompt fix.

**[Download the standalone interactive demo](https://raw.githubusercontent.com/javadmhd1986-lgtm/spark-power-gap/main/index.html)** and open it locally, or follow the four screens below. The page contains saved runs, works offline and does not read your battery. [Decisions](decisions.json) · [Exact prompts and responses](evidence/) · [Validation report](skill-review/report.json)

## Follow a single handover

1. **Inspect the source.** Open a sample in the interactive page. A Lenovo laptop supplied twelve Windows battery readings at a target of one per second. For the controlled replay I left out readings 4–8. The hardware stayed in place. The omission is deliberate.

![Original readings from the Windows battery and the corresponding replay](demo/01.png)

2. **Check missing rows separately from missing values.** Every cell in the seven remaining rows is populated. The sample numbers and elapsed clock reveal the omission. The two reports enclosing it are 6,016 ms apart, beyond the 2,500 ms threshold chosen before capture.

![SkillHub checklist and independent clock check](demo/02.png)

3. **Read Spark’s own words.** In the selected window of IDs 3–9 the replay contains just two rows. Spark cited both timestamps but counted 1 and 2 outside the window. On the intact window it claimed power stayed connected, which discrete readings cannot establish.

![Both local free-form answers with source observations](demo/03.png)

4. **Review the action.** Spark gets the audited counts and suggests one label per case. A separate check recomputes missing IDs and long intervals from the rows. For this test, every retained reading must report AC online. A malformed response, any other power state or a mismatch holds the recommendation. A human decides whether to inspect the logger or sample again. The program cannot order repairs or alter power settings.

![One matched recommendation and one false alarm blocked](demo/04.png)

## What happened on a second recording?

The first four answers are illustrated above. After the false alarm I added two labeled examples to the prompt. I then repeated the capture, used the full 12-row window and omitted a different set of IDs (6–8) from the second replay. Its observed interval from sample 5 to 9 was 3,986 ms.

| Input and prompt | Spark on replay | Spark on intact input | End-to-end seconds, replay / intact |
| --- | --- | --- | --- |
| A · free text | Extra IDs 1 and 2 | Unsupported continuity | 36.351 / 30.713 |
| A · labels | CHECK_LOGGER ✓ | CHECK_LOGGER held | 18.808 / 18.048 |
| A · labels with examples | CHECK_LOGGER ✓ | KEEP_SAMPLING ✓ | 18.895 / 25.379 |
| B · same examples | CHECK_LOGGER ✓ | CHECK_LOGGER held | 9.658 / 11.157 |

These are eight individual calls across two short traces on one machine. Each time covers process startup, local model loading, prompting, generation and exit. File hashing, capture and setup are excluded. OS caches may be warm. There is no general accuracy or speedup claim. The labels use computed counts, so the model is being tested as an interpreter of the audit. The clock and ID checks alone suffice to detect the gap. The failed control shows why keeping an independent check matters. The tool does not establish what caused the gap, which device failed or whether AC ever went offline.

[An earlier JSON pilot](evidence/pilot.json) returned 0 for the first timestamp and an empty missing list. Its paired run failed prompt extraction. The file retains its original run ID. It is outside the eight comparable calls. The exploratory runs involved different prompts and are not independent test sets.

## Reproduce without downloading weights

Use Node.js 24 (tested with 24.18.0). All JavaScript uses built-in modules. Run from the repository root.

```sh
node check.mjs
node judge.mjs
node --test tests.mjs
node demo.mjs
```

Open `index.html` in a browser. The page rebuilds from the original saved outputs and asserts that their values match the illustrated experiment. To repeat the [SkillHub audit](skill-review/README.md), use Python 3.12 and pandas 3.0.1.

```sh
python -B skill-review/audit.py
python -B -m unittest discover -s skill-review
```

The agent used [data-validation-first](https://skill.xfyun.cn/space/github/data-validation-first), version `0.0.0-git.922caf3a1cd0`. The first recording and replay went through the skill checklist for shape, types, nulls, statistics, first rows and keys before selecting the interval. The project adds timestamp and retained-row checks. Recording B is a separate follow-up, checked directly in JavaScript. [Source and installation pins](skill-review/provenance.json).

## Repeat the local model experiment

- **Hardware** · Lenovo 20N20035AD, BIOS N2IETA7W (1.85), i7-8565U, 8 GB RAM, Windows 11 Pro build 26300. The integrated battery reports through Windows WMI `root/wmi` → `BatteryStatus` → PowerShell stopwatch → local JSON. No network model or external peripheral is involved in inference.
- **Runtime** · [llama.cpp b13435](https://github.com/ggml-org/llama.cpp/releases/tag/b13435), commit 0c93da0d7, Windows x64 CPU build, Clang 22.1.8. Three threads, GPU layers 0, context 1536, batch 128, microbatch 64, temperature 0, seed 17, output cap 140, reasoning and warm-up disabled. Every evidence file contains the full argument list, exact input, extracted reply and measured timing.
- **Model** · [XHToken/Spark-X2.6-1.7B-GGUF](https://huggingface.co/XHToken/Spark-X2.6-1.7B-GGUF/tree/547ea7e236a6021ff027eab8e393f1bc38b6de81) at `547ea7e236a6021ff027eab8e393f1bc38b6de81`. This was a first download of the official `Spark-X2.6-1.7B-Q4_K_M.gguf`, 1,768,720,512 bytes, SHA-256 `7abd9859c10924be3c583945456fa9b25d0569484876105a7b7376f7938fffb7`. Inspect free space, check for a matching cached file and confirm the size with the device owner before downloading. No model weights, runtime or third-party skill are bundled.

Provide the local binary and GGUF paths. The runner checks the input hashes, loads the same windows and writes eight new responses to a separate folder. The evaluator can inspect that folder even if the answers differ.

```powershell
node infer.mjs C:\tools\llama-cli.exe C:\models\Spark-X2.6-1.7B-Q4_K_M.gguf runs
node judge.mjs runs
```

To collect a new comparison on a Windows laptop with one battery, run `.\capture.ps1 -OutputFolder fresh` and `node check.mjs fresh`. Use a new directory for each capture. It records no serial number, wall clock or account identifier. Capacity and rate fields are passed through without assuming driver-specific units. Only timestamps, sequence numbers and external-power flags affect the handover. The bundled replay and inference inputs stay pinned.

## Credits and scope

Individual project for [HER Hack-Astron #9](https://github.com/XHToken/Spark-X2.6/issues/39) by [Jawad](https://github.com/javadmhd1986-lgtm). Jawad provided the test device and authorized the work. OpenAI Codex and its subagents designed the experiment, collected the local traces, applied the skill, implemented and tested the prototype, ran Spark, and prepared the demo and write-up. Spark authored the recorded answers. The screenshots show the offline replay of the actual experiment. No third-party or customer logs were used. This is a diagnostic prototype with no field validation.
