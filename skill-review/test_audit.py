"""Negative controls for the skill-guided data checks."""
import json
import unittest

from audit import HERE, PROJECT, audit, intervals


class Checks(unittest.TestCase):
    def setUp(self):
        self.original = json.loads((PROJECT / "recording.json").read_bytes())
        self.replay = json.loads((PROJECT / "replay.json").read_bytes())

    def test_report_matches_source(self):
        saved = json.loads((HERE / "report.json").read_bytes())
        saved.pop("sha256")  # Raw byte hashes depend on checkout line endings.
        self.assertEqual(audit(self.original, self.replay), saved)

    def test_missing_and_wrong_types(self):
        for field, value in [("online", None), ("elapsedMs", "8053"), ("capacity", False)]:
            with self.subTest(field=field), self.assertRaises(ValueError):
                rows = [dict(row) for row in self.replay]
                rows[-1][field] = value
                audit(self.original, rows)

    def test_duplicate_identity(self):
        self.replay[-1]["sample"] = self.replay[-2]["sample"]
        with self.assertRaisesRegex(ValueError, "Repeated"):
            audit(self.original, self.replay)

    def test_clock_stall(self):
        self.original[1]["elapsedMs"] = self.original[0]["elapsedMs"]
        with self.assertRaisesRegex(ValueError, "clock"):
            audit(self.original, self.replay)

    def test_altered_endpoint(self):
        self.replay[3]["online"] = not self.replay[3]["online"]
        with self.assertRaisesRegex(ValueError, "retained"):
            audit(self.original, self.replay)

    def test_missing_row(self):
        with self.assertRaisesRegex(ValueError, "row count"):
            audit(self.original, self.replay[:-1])

    def test_elapsed_boundary(self):
        rows = [{"sample": 1, "elapsedMs": 0, "online": True},
                {"sample": 2, "elapsedMs": 2500, "online": False}]
        self.assertEqual(intervals(rows), [])
        rows[1]["elapsedMs"] += 1
        self.assertEqual(intervals(rows)[0]["gap_ms"], 2501)
        self.assertEqual(intervals(rows)[0]["missing_samples"], [])


if __name__ == "__main__":
    unittest.main()
