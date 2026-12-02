#!/usr/bin/env python3
"""Validate the two Lighthouse web builds before GitHub Pages publishes them.

Both editions must remain full Lighthouse. A missing experimental build is
represented by an explicit unavailable page, not a dead 404 or an unnoticed
redirect to Abandoned Lighthouse.
"""
import json
import shutil
import sys
from pathlib import Path

LEGACY_BASE = "/LightHouse/html-experiment/"


def require_regular_file(path: Path, min_size: int = 1) -> None:
    if not path.is_file() or path.stat().st_size < min_size:
        raise RuntimeError(f"Missing or empty Lighthouse build artifact: {path}")


def prepare_pages(site: Path) -> str:
    require_regular_file(site / "index.html")
    require_regular_file(site / "flutter_bootstrap.js")
    require_regular_file(site / "main.dart.js", min_size=100_000)
    require_regular_file(site / "support.html")

    html = site / "html-experiment"
    index = html / "index.html"
    main = html / "main.dart.js"
    bootstrap = html / "flutter_bootstrap.js"
    complete = all(
        path.is_file() and path.stat().st_size > threshold
        for path, threshold in (
            (index, 0),
            (main, 100_000),
            (bootstrap, 0),
        )
    )
    if complete:
        # A bundle built with the modern application's base path loads the
        # wrong scripts and could replace normal Lighthouse's local storage.
        complete = (
            f'<base href="{LEGACY_BASE}">' in index.read_text(encoding="utf-8")
        )

    if complete:
        status = "ready"
    else:
        # Remove partial files: the route must never appear to be a working
        # Lighthouse when the optional build is absent or incomplete.
        if html.exists():
            shutil.rmtree(html)
        html.mkdir(parents=True, exist_ok=True)
        (html / "index.html").write_text(
            '<!doctype html><html lang="en"><head>'
            '<meta charset="utf-8">'
            '<meta name="viewport" content="width=device-width, initial-scale=1">'
            '<title>LightHouse HTML experiment unavailable</title></head>'
            '<body style="background:black;color:white;font:16px/1.5 system-ui;'
            'max-width:36em;margin:3em auto;padding:1em">'
            '<h1>LightHouse HTML experiment unavailable</h1>'
            '<p>The experimental full LightHouse build was not produced by '
            'this deployment. The regular web application is unaffected.</p>'
            '<p><a style="color:#bbdfff" href="../support.html">'
            'Check browser compatibility</a></p></body></html>',
            encoding="utf-8",
        )
        status = "unavailable"

    (site / "compat-status.json").write_text(
        json.dumps(
            {
                "html_experiment": status,
                "html_renderer": "flutter-3.27.4" if status == "ready" else None,
                "web_base": "/LightHouse/",
                "html_base": LEGACY_BASE,
            },
            indent=2,
        )
        + "\n",
        encoding="utf-8",
    )
    print(f"Full LightHouse older-browser build: {status}")
    return status


if __name__ == "__main__":
    if len(sys.argv) != 2:
        raise SystemExit("Usage: verify_web_publishing.py <built-pages-directory>")
    prepare_pages(Path(sys.argv[1]))
