"""Verify no secret configuration or large generated paths are tracked."""
from pathlib import PurePosixPath
import subprocess

paths = subprocess.check_output(["git", "ls-files", "-z"]).decode("utf-8").split("\0")
banned = {
    ".venv", "venv", "node_modules", "upstream", "backups",
    ".fastf1-cache", ".radio-cache", "__pycache__", ".pytest_cache",
    "secrets.toml", "f1auth_token.json",
}
bad = []
for path in filter(None, paths):
    parts = PurePosixPath(path).parts
    if any(part in banned for part in parts):
        bad.append(path)
    elif any(x == ".env" or (x.startswith(".env.") and x != ".env.example") for x in parts):
        bad.append(path)
    elif path.endswith((".key", ".pem", ".pkl", ".pickle")):
        bad.append(path)
if bad:
    raise SystemExit("Forbidden tracked paths:\n" + "\n".join(bad))
print(f"Tracked-file hygiene check passed ({len(paths) - 1} paths).")
