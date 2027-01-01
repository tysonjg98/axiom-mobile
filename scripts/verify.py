#!/usr/bin/env python3
"""Run Axiom Mobile's offline verification suite (syntax, JSON, sw.js, tests)."""

from __future__ import annotations

import json
import py_compile
import re
import subprocess
import sys
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
SKIP_DIRS = {".git", "site", "tools", "node_modules", "__pycache__"}


def iter_files(suffixes: tuple[str, ...]) -> list[Path]:
    found: list[Path] = []
    for path in ROOT.rglob("*"):
        if not path.is_file():
            continue
        if any(part in SKIP_DIRS for part in path.relative_to(ROOT).parts):
            continue
        if path.suffix in suffixes:
            found.append(path)
    return sorted(found)


def check_versions_and_sw() -> list[str]:
    errors: list[str] = []
    index_html = (ROOT / "index.html").read_text(encoding="utf-8-sig")
    readme = (ROOT / "README.md").read_text(encoding="utf-8-sig")
    sw_text = (ROOT / "sw.js").read_text(encoding="utf-8-sig")

    header_m = re.search(r'class="header-version">v([^<]+)</small>', index_html)
    app_m = re.search(r"APP_VERSION\s*=\s*'([^']+)'", index_html)
    readme_m = re.search(r"^#\s+Axiom Mobile\s+(\S+)", readme, re.MULTILINE)

    if not (header_m and app_m and readme_m):
        errors.append("Versionsmarker in index.html oder README.md nicht gefunden.")
    elif len({header_m.group(1), app_m.group(1), readme_m.group(1)}) > 1:
        errors.append(
            f"Versionsabweichung: header={header_m.group(1)}, "
            f"APP_VERSION={app_m.group(1)}, README={readme_m.group(1)}"
        )

    cache_m = re.search(r"const CACHE='([^']+)';", sw_text)
    if not cache_m:
        errors.append("CACHE-Konstante in sw.js nicht gefunden.")

    assets_m = re.search(r"const ASSETS=(\[[\s\S]*?\]);", sw_text)
    if not assets_m:
        errors.append("ASSETS-Array in sw.js nicht gefunden.")
        return errors

    try:
        assets = json.loads(assets_m.group(1))
    except json.JSONDecodeError as exc:
        errors.append(f"sw.js ASSETS ist kein gültiges JSON: {exc}")
        return errors

    if not isinstance(assets, list) or not all(isinstance(x, str) for x in assets):
        errors.append("sw.js ASSETS muss ein String-Array sein.")
        return errors

    seen: set[str] = set()
    dups: list[str] = []
    missing: list[str] = []
    for entry in assets:
        if entry in seen:
            dups.append(entry)
        seen.add(entry)
        if not (ROOT / entry.lstrip("./")).is_file():
            missing.append(entry)

    if dups:
        errors.append(f"Doppelte Einträge in sw.js ASSETS: {dups[:10]}")
    if missing:
        errors.append(f"Fehlende Dateien aus sw.js ASSETS: {missing[:10]}")

    return errors


def check_json() -> tuple[int, list[str]]:
    files = iter_files((".json", ".webmanifest"))
    errors: list[str] = []
    for path in files:
        try:
            json.loads(path.read_text(encoding="utf-8-sig"))
        except (OSError, UnicodeDecodeError, json.JSONDecodeError) as exc:
            errors.append(f"{path.relative_to(ROOT)}: {exc}")
    return len(files), errors


def check_python() -> tuple[int, list[str]]:
    files = sorted((ROOT / "scripts").glob("*.py")) if (ROOT / "scripts").is_dir() else []
    errors: list[str] = []
    for path in files:
        try:
            py_compile.compile(str(path), doraise=True)
        except py_compile.PyCompileError as exc:
            errors.append(f"{path.relative_to(ROOT)}: {exc}")
    return len(files), errors


def check_js_syntax() -> tuple[int, list[str]]:
    targets = [ROOT / "sw.js"]
    if (ROOT / "game").is_dir():
        targets.extend(sorted((ROOT / "game").glob("*.js")))
    if (ROOT / "tests").is_dir():
        targets.extend(sorted((ROOT / "tests").rglob("*.cjs")))
    errors: list[str] = []
    for path in targets:
        if not path.is_file():
            continue
        res = subprocess.run(
            ["node", "--check", str(path)],
            cwd=ROOT,
            capture_output=True,
            text=True,
            encoding="utf-8",
        )
        if res.returncode != 0:
            errors.append(f"{path.relative_to(ROOT)}: {res.stderr.strip() or res.stdout.strip()}")
    return len(targets), errors


def run_node_tests() -> tuple[bool, str]:
    tests = sorted(str(p.relative_to(ROOT)) for p in (ROOT / "tests").glob("*.test.cjs"))
    res = subprocess.run(
        ["node", "--test", *tests],
        cwd=ROOT,
        capture_output=True,
        text=True,
        encoding="utf-8",
    )
    summary = "\n".join(
        line
        for line in (res.stdout + "\n" + res.stderr).splitlines()
        if re.match(r"^(# (tests|suites|pass|fail|cancelled|skipped|todo|duration_ms)|not ok )", line)
    )
    if res.returncode != 0 and not summary:
        summary = (res.stdout + "\n" + res.stderr)[-2000:]
    return res.returncode == 0, summary


def main() -> int:
    errors: list[str] = []

    sw_errors = check_versions_and_sw()
    errors.extend(sw_errors)
    print(f"[{'OK' if not sw_errors else 'FAIL'}] Versionen & sw.js")

    json_count, json_errors = check_json()
    errors.extend(json_errors)
    print(f"[{'OK' if not json_errors else 'FAIL'}] JSON/Manifeste ({json_count} Dateien)")

    py_count, py_errors = check_python()
    errors.extend(py_errors)
    print(f"[{'OK' if not py_errors else 'FAIL'}] Python-Syntax ({py_count} Dateien)")

    js_count, js_errors = check_js_syntax()
    errors.extend(js_errors)
    print(f"[{'OK' if not js_errors else 'FAIL'}] JS/CJS-Syntax ({js_count} Dateien)")

    tests_ok, summary = run_node_tests()
    print(f"[{'OK' if tests_ok else 'FAIL'}] node --test tests/*.test.cjs")
    if summary:
        for line in summary.splitlines():
            print(f"  {line}")
    if not tests_ok:
        errors.append("Mindestens ein Node-Test ist fehlgeschlagen.")

    if errors:
        print("\nFehler:")
        for err in errors:
            print(f"  - {err}")
        return 1

    print("\nAlle Prüfungen bestanden.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
