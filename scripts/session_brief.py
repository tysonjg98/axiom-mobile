#!/usr/bin/env python3
"""Print a compact repository briefing to minimize token usage at chat start."""

from __future__ import annotations

import json
import re
import subprocess
import sys
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
LARGE_FILE_CANDIDATES = (
    "index.html",
    "CHANGELOG.md",
    "PROJECT_STATUS.md",
    "LEARNING_PACKAGE_SCHEMA.md",
    "game/pixel-renderer.js",
    "game/cloud-sync.js",
    "game/hero-sprites.js",
)


def git_out(*args: str) -> str:
    try:
        return subprocess.check_output(
            ["git", *args],
            cwd=ROOT,
            text=True,
            encoding="utf-8",
            stderr=subprocess.DEVNULL,
        ).strip()
    except (OSError, subprocess.CalledProcessError):
        return ""


def read_text(rel_path: str) -> str:
    path = ROOT / rel_path
    if not path.is_file():
        return ""
    return path.read_text(encoding="utf-8-sig")


def detect_versions() -> list[str]:
    index_html = read_text("index.html")
    readme = read_text("README.md")
    sw_js = read_text("sw.js")

    header_m = re.search(r'class="header-version">v([^<]+)</small>', index_html)
    app_m = re.search(r"APP_VERSION\s*=\s*'([^']+)'", index_html)
    readme_m = re.search(r"^#\s+Axiom Mobile\s+(\S+)", readme, re.MULTILINE)
    cache_m = re.search(r"const CACHE='([^']+)';", sw_js)
    assets_m = re.search(r"const ASSETS=(\[[\s\S]*?\]);", sw_js)

    header_v = header_m.group(1) if header_m else "?"
    app_v = app_m.group(1) if app_m else "?"
    readme_v = readme_m.group(1) if readme_m else "?"
    cache_v = cache_m.group(1) if cache_m else "?"

    version_line = f"App-Version: {app_v} (Header: {header_v}, README: {readme_v})"
    if len({header_v, app_v, readme_v}) > 1:
        version_line += "  [WARN: Abweichung!]"

    asset_info = "?"
    if assets_m:
        try:
            assets = json.loads(assets_m.group(1))
            dups = len(assets) - len(set(assets))
            missing = sum(1 for item in assets if not (ROOT / item.lstrip("./")).exists())
            asset_info = f"{len(assets)} Einträge"
            if dups or missing:
                asset_info += f" [WARN: {dups} doppelt, {missing} fehlen]"
        except json.JSONDecodeError:
            asset_info = "[WARN: ASSETS JSON ungültig]"

    return [version_line, f"SW-Cache:    {cache_v} ({asset_info})"]


def format_size(path: Path) -> str:
    data = path.read_bytes()
    kb = len(data) / 1024
    lines = data.count(b"\n") + (1 if data and not data.endswith(b"\n") else 0)
    return f"{kb:.0f} KB / {lines} Z."


def main() -> int:
    branch = git_out("rev-parse", "--abbrev-ref", "HEAD") or "?"
    head = git_out("rev-parse", "--short", "HEAD") or "?"
    status_lines = [line for line in git_out("status", "--porcelain").splitlines() if line]
    dirty = f"{len(status_lines)} geänderte Datei(en)" if status_lines else "sauber"

    print(f"=== Axiom Mobile Session Brief ===")
    print(f"Branch:      {branch} @ {head} ({dirty})")
    for line in detect_versions():
        print(line)

    game_js = sorted((ROOT / "game").glob("*.js")) if (ROOT / "game").is_dir() else []
    tests = sorted((ROOT / "tests").glob("*.test.cjs")) if (ROOT / "tests").is_dir() else []
    manifests = sorted((ROOT / "assets").rglob("*.json")) if (ROOT / "assets").is_dir() else []
    print(f"Struktur:    {len(game_js)} game/*.js | {len(tests)} Tests | {len(manifests)} Asset-Manifeste")

    log = git_out("log", "-n", "5", "--oneline")
    if log:
        print("\nLetzte Commits:")
        for line in log.splitlines():
            print(f"  {line}")

    large = []
    for rel in LARGE_FILE_CANDIDATES:
        p = ROOT / rel
        if p.is_file():
            large.append(f"{rel} ({format_size(p)})")
    if large:
        print("\nGroße Dateien (nicht blind komplett laden, gezielt mit rg/Zeilenbereich lesen):")
        print("  " + ", ".join(large))

    handoff = read_text("HANDOFF.md").strip()
    if handoff:
        print("\n--- HANDOFF.md ---")
        lines = handoff.splitlines()
        for line in lines[:45]:
            print(line)
        if len(lines) > 45:
            print(f"... ({len(lines) - 45} weitere Zeilen in HANDOFF.md)")
    else:
        print("\nHinweis: Keine HANDOFF.md vorhanden; bei Bedarf PROJECT_STATUS.md gezielt prüfen.")

    print("\nPrüfung: python3 scripts/verify.py")
    return 0


if __name__ == "__main__":
    sys.exit(main())
