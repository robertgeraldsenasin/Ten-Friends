"""`python -m sige serve` runs the API and serves the built game."""

from __future__ import annotations

import argparse
import os


def main() -> None:
    p = argparse.ArgumentParser(prog="sige")
    sub = p.add_subparsers(dest="cmd", required=True)
    s = sub.add_parser("serve")
    s.add_argument("--host", default=os.environ.get("HOST", "127.0.0.1"))
    s.add_argument("--port", type=int, default=int(os.environ.get("PORT", "8000")))
    s.add_argument("--db", default=os.environ.get("SIGE_DB", "sige.db"))
    lc = sub.add_parser("lint-content", help="check a week.json and play its story beats")
    lc.add_argument("path", nargs="?", default=None)
    a = p.parse_args()
    if a.cmd == "lint-content":
        import json
        import sys
        from pathlib import Path

        from .engine.content import lint
        from .engine.story import DEFAULT

        path = Path(a.path or DEFAULT)
        report = lint(json.loads(path.read_text(encoding="utf-8")))
        for problem in report.problems:
            print("  problem:", problem)
        for name, ok, detail in report.beats:
            print(f"  {'pass' if ok else 'FAIL'}  {name}: {detail}")
        print(f"{path.name}: {'ok' if report.ok else 'needs fixing'}")
        sys.exit(0 if report.ok else 1)
    if a.cmd == "serve":
        import uvicorn

        from .server.app import create_app
        from .server.store import SqliteStore

        uvicorn.run(create_app(SqliteStore(a.db)), host=a.host, port=a.port, log_level="info")


if __name__ == "__main__":
    main()
