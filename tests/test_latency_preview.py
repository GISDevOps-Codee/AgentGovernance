"""Check the latency probe's console plan with no network or SDK login."""
import io
import json
import os
import runpy
import tempfile
import unittest
from contextlib import redirect_stderr, redirect_stdout
from pathlib import Path
from unittest.mock import Mock, patch

PROBE = (Path(__file__).resolve().parents[1] / "external-skills/anthropic-skills/skills"
         / "claude-api/shared/latency-optimization/latency_probe.py")
main = runpy.run_path(str(PROBE))["main"]


class LatencyPreview(unittest.TestCase):
    def preview(self, beta, *options, sdk=False):
        output = io.StringIO()
        connection = Mock()
        connection.check.side_effect = OSError("offline fixture")
        with tempfile.TemporaryDirectory() as folder:
            capture = Path(folder) / "sample.json"
            capture.write_text(json.dumps({
                "request": {"model": "demo", "max_tokens": 12, "messages": []},
                "headers": {"anthropic-beta": beta, "anthropic-version": "2023-06-01"},
            }), encoding="utf-8")
            with patch.dict(os.environ, {}, clear=True), patch.dict(main.__globals__, {
                "Connection": Mock(return_value=connection),
                "sdk_credentials": Mock(return_value=lambda: {}),
            }), redirect_stdout(output), redirect_stderr(output):
                status = main([str(capture), *options])
        connection.post_stream.assert_not_called()
        self.assertEqual(status, 1 if sdk else 0, output.getvalue())
        return output.getvalue()

    def test_capture_and_cli_values_hidden(self):
        text = self.preview("fixture-one,fixture-two", "--beta", "fixture-three")
        self.assertNotIn("fixture-", text)
        self.assertIn("beta_count=3", text)
        self.assertIn("model=demo max_tokens=12", text)
        self.assertIn("nothing sent", text)

    def test_no_beta(self):
        self.assertIn("beta_count=0", self.preview(""))

    def test_duplicate_flag(self):
        self.assertIn("beta_count=1", self.preview("fixture-one", "--beta", "fixture-one"))

    def test_sdk_marker_hidden(self):
        text = self.preview("", "--yes", sdk=True)
        self.assertNotIn(main.__globals__["OAUTH_BETA"], text)
        self.assertIn("beta_count=1", text)
        self.assertIn("offline fixture", text)


if __name__ == "__main__":
    unittest.main()
