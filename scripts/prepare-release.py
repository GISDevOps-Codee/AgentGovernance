"""Build a source candidate from HEAD. Never tag, upload or publish it."""
import argparse
import hashlib
from pathlib import Path
import re
import subprocess
import tempfile
import zipfile


def sha256(path):
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("version", help="For example v1.0.0-rc.1")
    parser.add_argument("output", type=Path, help="New directory under a trusted parent")
    args = parser.parse_args()
    if not re.fullmatch(r"v(0|[1-9][0-9]*)(\.(0|[1-9][0-9]*)){2}(-rc\.[1-9][0-9]*)?", args.version):
        parser.error("Expected vMAJOR.MINOR.PATCH with optional -rc.N")
    root = Path(__file__).resolve().parents[1]
    git = ["git", "--no-replace-objects", "-C", str(root)]
    revision = subprocess.check_output(git + ["rev-parse", "--verify", "HEAD^{commit}"]).strip()
    if subprocess.check_output(git + ["status", "--porcelain", "--untracked-files=normal"]):
        parser.error("Use a clean checkout")
    name = "AgentGovernance-" + args.version
    output = args.output.absolute()
    if output.exists() or output.is_symlink():
        parser.error("Output already exists")
    with tempfile.TemporaryDirectory(dir=output.parent) as temp:
        stage = Path(temp)
        archive = stage / (name + ".zip")
        subprocess.run(git + ["archive", "--format=zip", "--prefix=" + name + "/",
                              "--output=" + str(archive), revision.decode("ascii")], check=True)
        with zipfile.ZipFile(archive) as bundle:
            if bundle.comment != revision or bundle.testzip() is not None:
                raise ValueError("Archive verification failed")
            for item in ["README.md", "SECURITY.md", "LICENSE", "SKILL-INDEX.md",
                         "package-lock.json", "scripts/publication-guard.mjs"]:
                bundle.getinfo(name + "/" + item)
        commit = stage / "COMMIT"
        commit.write_bytes(revision + b"\n")
        lines = [sha256(p) + "  " + p.name + "\n" for p in (archive, commit)]
        (stage / "SHA256SUMS").write_bytes("".join(lines).encode("ascii"))
        output.mkdir()
        for file in (archive, commit, stage / "SHA256SUMS"):
            file.rename(output / file.name)
    print("Prepared", name, "from", revision.decode("ascii"))


if __name__ == "__main__":
    main()
