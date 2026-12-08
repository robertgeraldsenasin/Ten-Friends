"""Bundles the game into one HTML file.

dist/index.html       served by `python -m sige serve`; talks to the engine over HTTP
dist/standalone.html  no server needed: ships the engine's Python source and runs it in the page through Pyodide
"""

import json
import pathlib

root = pathlib.Path(__file__).parent
PYODIDE = "https://cdn.jsdelivr.net/pyodide/v0.26.4/full/"
js = "\n".join((root / "src" / f).read_text() for f in ["core.js", "art.js", "ui.js", "games.js", "api.js", "xray.js", "story.js"])
shell = (root / "shell.html").read_text()
(root / "dist").mkdir(exist_ok=True)
(root / "dist" / "index.html").write_text(shell.replace("/*JS*/", js))
engine = root.parent / "src" / "sige"
src = {"__init__.py": ""} | {f"engine/{p.name}": p.read_text() for p in sorted((engine / "engine").glob("*")) if p.suffix in (".py", ".json")}
blob = json.dumps(src).replace("</", "<\\/")
head = f"const PYODIDE_URL = {json.dumps(PYODIDE)};\nconst ENGINE_SRC = {blob};\n"
standalone = shell.replace("<script>\n/*JS*/", f'<script src="{PYODIDE}pyodide.js"></script>\n<script>\n' + head + js)
(root / "dist" / "standalone.html").write_text(standalone)
print("built index.html", len(shell) + len(js), "bytes; standalone.html", len(standalone), "bytes with", len(src), "engine files")
