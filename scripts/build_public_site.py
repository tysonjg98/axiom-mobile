#!/usr/bin/env python3
"""Build the whitelisted Axiom PWA and static project documentation for Pages."""

from __future__ import annotations

import argparse
import html
import os
import re
import shutil
import subprocess
from datetime import datetime, timezone
from pathlib import Path, PurePosixPath
from urllib.parse import unquote, urlsplit, urlunsplit

import markdown


ROOT = Path(__file__).resolve().parents[1]
DOCUMENTS = (
    "LEARNING_PACKAGE_SCHEMA.md",
    "AGENTS.md",
    "PROJECT_STATUS.md",
    "RPG_ROADMAP.md",
    "CLOUD_SYNC_SETUP.md",
    "CHANGELOG.md",
    "README.md",
)
APP_FILES = (
    "index.html",
    "manifest.webmanifest",
    "icon-192.png",
    "icon-512.png",
    "starter.json",
    "sw.js",
)
APP_DIRECTORIES = ("game", "examples", "schemas", "assets")
MARKDOWN_EXTENSIONS = ("fenced_code", "tables", "toc", "sane_lists")


def git_value(*args: str) -> str:
    try:
        return subprocess.check_output(["git", *args], cwd=ROOT, text=True).strip()
    except (OSError, subprocess.CalledProcessError):
        return ""


def repository_name() -> str:
    value = os.environ.get("SITE_REPOSITORY") or os.environ.get("GITHUB_REPOSITORY")
    if value:
        return value
    remote = git_value("remote", "get-url", "origin")
    match = re.search(r"github\.com[:/]([^/]+/[^/.]+?)(?:\.git)?$", remote)
    return match.group(1) if match else ""


def commit_metadata() -> tuple[str, str]:
    sha = os.environ.get("SITE_COMMIT_SHA") or os.environ.get("GITHUB_SHA") or git_value("rev-parse", "HEAD")
    date = os.environ.get("SITE_COMMIT_DATE") or (git_value("show", "-s", "--format=%cI", sha) if sha else "")
    if not date:
        date = datetime.now(timezone.utc).isoformat(timespec="seconds")
    return sha, date


def page_shell(title: str, body: str, date: str, sha: str, repo: str, base_path: str) -> str:
    safe_title = html.escape(title)
    safe_date = html.escape(date[:10])
    safe_sha = html.escape(sha)
    commit_link = f'<a href="https://github.com/{html.escape(repo)}/commit/{safe_sha}">{safe_sha}</a>' if repo and sha else safe_sha
    stylesheet = """
    :root{color-scheme:light;--ink:#172634;--muted:#52636b;--green:#006954;--line:#dce1dc;--paper:#fff;--bg:#f4f4ef}
    *{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.65 system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}
    header,main,footer{max-width:980px;margin:auto;padding:20px}header{padding-top:32px}header a,nav a{color:var(--green)}header p,footer{color:var(--muted)}main{background:var(--paper);border:1px solid var(--line);border-radius:18px;margin:12px auto 28px;padding:clamp(18px,4vw,38px)}
    h1,h2,h3{line-height:1.25}h1{font-size:clamp(28px,5vw,42px);letter-spacing:-.03em}h2{margin-top:1.7em}a{overflow-wrap:anywhere}code,pre{font-family:ui-monospace,SFMono-Regular,Consolas,monospace}code{overflow-wrap:anywhere}pre{overflow:auto;background:#17263a;color:#f4f7fb;padding:16px;border-radius:12px;line-height:1.5}pre code{white-space:pre}table{display:block;max-width:100%;overflow-x:auto;border-collapse:collapse}th,td{border:1px solid var(--line);padding:8px 11px;text-align:left;vertical-align:top}blockquote{margin-left:0;padding:3px 16px;border-left:4px solid #72b8a5;color:var(--muted)}hr{border:0;border-top:1px solid var(--line);margin:24px 0}.doc-list{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:12px;padding:0;list-style:none}.doc-list a{display:block;height:100%;padding:16px;border:1px solid var(--line);border-radius:13px;background:#fff;color:var(--green);font-weight:700}.meta{display:flex;gap:8px 18px;flex-wrap:wrap;font-size:14px}.missing{color:var(--muted);font-size:14px}footer{font-size:13px;padding-bottom:38px}nav{display:flex;gap:14px;flex-wrap:wrap}
    @media(prefers-color-scheme:dark){:root{color-scheme:dark;--ink:#e7edf0;--muted:#bac7cc;--green:#7bd8c0;--line:#364751;--paper:#17232a;--bg:#10191e}pre{background:#0b141a} .doc-list a{background:#1b2b32}}
    """
    repo_html = html.escape(repo)
    commit_footer = f'<p>Zuletzt aktualisiert: <time datetime="{safe_date}">{safe_date}</time> · Commit {commit_link}</p>'
    page_heading = "" if re.search(r"<h1\b", body, re.IGNORECASE) else f"<h1>{safe_title}</h1>"
    return f'''<!doctype html>
<html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="index,follow"><meta name="description" content="Automatisch aus dem Axiom-Mobile-Repository generierte Projektdokumentation.">
<title>{safe_title} · Axiom Mobile</title><style>{stylesheet}</style></head>
<body><header><nav><a href="./index.html">Alle Dokumente</a><a href="../index.html">Axiom Mobile öffnen</a>{f'<a href="https://github.com/{repo_html}">GitHub-Repository</a>' if repo else ''}</nav>
<p class="meta"><span>Letzte Aktualisierung: <time datetime="{safe_date}">{safe_date}</time></span><span>Git-Commit: {commit_link}</span></p></header>
<main>{page_heading}{body}</main><footer><p>Automatisch aus den Quelldateien im GitHub-Repository generiert. GitHub ist die maßgebliche Datenquelle; dieser HTML-Stand wird nicht separat gepflegt.</p>{commit_footer}</footer></body></html>'''


def rewrite_links(rendered: str, source_name: str, present: set[str], repo: str) -> str:
    anchor = re.compile(r'(<a\b[^>]*\bhref=")([^"]*)(")', re.IGNORECASE)

    def replace(match: re.Match[str]) -> str:
        raw_href = html.unescape(match.group(2))
        parsed = urlsplit(raw_href)
        if parsed.scheme or raw_href.startswith(("//", "#")):
            return match.group(0)
        source_path = unquote(parsed.path).removeprefix("./")
        if not source_path:
            return match.group(0)
        name = PurePosixPath(source_path).name
        if source_path.endswith(".md") and name in present:
            target = f"./{PurePosixPath(name).with_suffix('.html').name}"
        elif source_path.endswith(".md") and repo:
            target = f"https://github.com/{repo}/blob/main/{source_path}"
        else:
            target = f"../{source_path}"
        rewritten = urlunsplit(("", "", target, parsed.query, parsed.fragment))
        return match.group(1) + html.escape(rewritten, quote=True) + match.group(3)

    return anchor.sub(replace, rendered)


def render_document(name: str, present: set[str], date: str, sha: str, repo: str, base_path: str) -> str:
    source = (ROOT / name).read_text(encoding="utf-8-sig")
    body = markdown.markdown(source, extensions=list(MARKDOWN_EXTENSIONS), output_format="html5")
    body = rewrite_links(body, name, present, repo)
    document_title = PurePosixPath(name).stem.replace("_", " ")
    return page_shell(document_title, body, date, sha, repo, base_path)


def render_index(present: list[str], missing: list[str], date: str, sha: str, repo: str, base_path: str) -> str:
    items = []
    for name in present:
        title = html.escape(PurePosixPath(name).stem.replace("_", " "))
        href = html.escape(f"./{PurePosixPath(name).with_suffix('.html').name}", quote=True)
        items.append(f'<li><a href="{href}">{title}<br><small>{html.escape(name)}</small></a></li>')
    absent = ""
    if missing:
        names = ", ".join(html.escape(name) for name in missing)
        absent = f'<p class="missing">Nicht vorhandene optionale Quelldateien werden übersprungen; derzeit nicht vorhanden: {names}.</p>'
    body = (
        '<p>Diese Dokumente stellen den aktuellen Projektkontext für Axiom Mobile bereit. '
        'Jede Seite ist beim Pages-Build direkt aus der gleichnamigen Quelldatei in <code>main</code> gerendert; '
        'sie wird nicht nachträglich im Browser geladen.</p>'
        f'<ul class="doc-list">{"".join(items)}</ul>{absent}'
    )
    return page_shell("Axiom Mobile – Projektdokumentation", body, date, sha, repo, base_path)


def copy_whitelisted_app(output: Path) -> None:
    for name in APP_FILES:
        source = ROOT / name
        if not source.is_file():
            raise FileNotFoundError(f"Erforderliche App-Datei fehlt: {name}")
        destination = output / name
        destination.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(source, destination)
    for directory in APP_DIRECTORIES:
        source_dir = ROOT / directory
        if not source_dir.is_dir():
            continue
        destination_dir = output / directory
        destination_dir.mkdir(parents=True, exist_ok=True)
        for source in source_dir.rglob("*"):
            if not source.is_file():
                continue
            relative = source.relative_to(source_dir)
            # Only checked-in app code, the bundled MP3 soundtrack, schemas, and two public samples are published.
            if directory == "game" and not (
                source.suffix == ".js"
                or (source.suffix == ".mp3" and relative.parts[0] == "audio")
            ):
                continue
            if directory == "examples" and relative.as_posix() not in {
                "axiom-story-example.json",
                "algebra-kapitel-1-storypaket.json",
            }:
                continue
            if directory == "schemas" and relative.as_posix() != "axiom-story-v1.schema.json":
                continue
            if directory == "assets" and not (
                source.suffix == ".png"
                or source.name in {"animation-catalog.json", "spritesheet-manifest.json", "bosses-manifest.json", "weapon-effects-manifest.json", "home-idle-manifest.json", "trophies-manifest.json", "items-manifest.json", "obstacles-manifest.json", "backgrounds-manifest.json"}
            ):
                continue
            target = destination_dir / relative
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(source, target)


def build(output: Path, base_path: str) -> None:
    if output.exists():
        raise FileExistsError(f"Ausgabeordner muss neu sein: {output}")
    output.mkdir(parents=True)
    copy_whitelisted_app(output)
    (output / ".nojekyll").write_text("", encoding="utf-8")

    docs_dir = output / "project-context"
    docs_dir.mkdir()
    present = [name for name in DOCUMENTS if (ROOT / name).is_file()]
    missing = [name for name in DOCUMENTS if not (ROOT / name).is_file()]
    present_names = {PurePosixPath(name).name for name in present}
    sha, commit_date = commit_metadata()
    date = commit_date
    if date.endswith("Z"):
        date = date[:-1] + "+00:00"
    try:
        date = datetime.fromisoformat(date).astimezone(timezone.utc).isoformat(timespec="seconds")
    except ValueError:
        pass
    repo = repository_name()

    for name in present:
        filename = PurePosixPath(name).with_suffix(".html").name
        (docs_dir / filename).write_text(
            render_document(name, present_names, date, sha, repo, base_path), encoding="utf-8"
        )
    (docs_dir / "index.html").write_text(
        render_index(present, missing, date, sha, repo, base_path), encoding="utf-8"
    )


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=ROOT / "site")
    parser.add_argument("--base-path", default="")
    args = parser.parse_args()
    build(args.output.resolve(), args.base_path)
    print(f"Statische App und Dokumentation wurden nach {args.output.resolve()} generiert.")


if __name__ == "__main__":
    main()
