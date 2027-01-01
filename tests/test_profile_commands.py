"""Offline decisions only. No shell command or provider request is executed."""
import runpy
import sys
import unittest
from pathlib import Path

path = (Path(__file__).resolve().parents[1] / "external-skills/anthropic-skills/skills"
        / "claude-api/shared/user-profiles/profile_check.py")
saved_path = sys.path[:]
try:
    checker = runpy.run_path(str(path))
finally:
    sys.path[:] = saved_path


class ProfileCommands(unittest.TestCase):
    def test_install(self):
        for line in ("pip install 'demo>=1'", "uv pip install demo", "npm ci",
                     "python3.12 -m pip --cache-dir tmp install demo", "go mod download",
                     "pip -q -v install demo", "pip -v - install", "bundle install"):
            with self.subTest(line=line):
                self.assertTrue(checker["install_command"](line))

    def test_reject_non_install(self):
        for line in ("npm run build", "pip install demo && echo next", "pip install 'demo",
                     "pip --config a b install", "pip installer", "pip install demo\n"):
            with self.subTest(line=line):
                self.assertFalse(checker["install_command"](line))

    def test_watch(self):
        for line in ("python -O main.py", "python -W ignore main.py",
                     "PYTHONPATH=$PYTHONPATH:src", "NODE_OPTIONS=${NODE_OPTIONS}"):
            with self.subTest(line=line):
                self.assertFalse(checker["unwatched"](line))

    def test_preserve_restrictions(self):
        for line in ("python -W -I run.py", "python -X dev -S", "pypy3 -OE",
                     "python\t-I", "PYTHONPATH=src", "NODE_OPTIONS=$PYTHONPATH",
                     "python --mode dev -E", "python -O run.py && python -I"):
            with self.subTest(line=line):
                self.assertTrue(checker["unwatched"](line))

    def test_long_option_lists(self):
        options = "-v " * 10000
        self.assertFalse(checker["install_command"]("pip " + options + "list"))
        self.assertTrue(checker["install_command"]("pip " + options + "install demo"))
        self.assertFalse(checker["unwatched"]("python " + options + "main.py"))
        self.assertTrue(checker["unwatched"]("python " + options + "-E"))


if __name__ == "__main__":
    unittest.main()
