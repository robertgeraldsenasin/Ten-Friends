"""Serves web/dist for testing standalone.html without internet.

Real Pyodide comes from a CDN, which the test machine can't reach, so the test injects a stand-in
`loadPyodide` whose `sige_call` forwards each call here, to the same `sige.engine.bridge.call` that
Pyodide would run. That covers the page's glue and the bridge; only Pyodide's own download is skipped.
"""

import json
import sys
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "src"))
from sige.engine.bridge import call  # noqa: E402

STUB = """
window.loadPyodide = () => new Promise(res => setTimeout(() => res({
  FS: { mkdirTree() {}, writeFile() {} },
  runPython() {},
  globals: { get: () => (name, args) => {
    const x = new XMLHttpRequest(); x.open('POST', '/bridge', false); x.send(JSON.stringify({ name, args })); return x.responseText;
  } },
}), 1200));
"""


class Handler(SimpleHTTPRequestHandler):
    def do_POST(self) -> None:
        body = json.loads(self.rfile.read(int(self.headers["content-length"])))
        out = call(body["name"], body["args"]).encode()
        self.send_response(200)
        self.send_header("content-type", "application/json")
        self.end_headers()
        self.wfile.write(out)

    def log_message(self, *args: object) -> None:
        pass


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8100
    ThreadingHTTPServer(("127.0.0.1", port), partial(Handler, directory=str(ROOT / "web" / "dist"))).serve_forever()
