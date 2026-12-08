"""HTTP API for the game. The frontend posts choices; the engine answers with everything the game should show."""

from __future__ import annotations

import json
import logging
import math
import os
import random
import time
from collections import OrderedDict
from pathlib import Path
from typing import Any, Literal

from pydantic import BaseModel, Field, ValidationError
from starlette.applications import Starlette
from starlette.concurrency import run_in_threadpool
from starlette.middleware import Middleware
from starlette.middleware.cors import CORSMiddleware
from starlette.requests import Request
from starlette.responses import FileResponse, JSONResponse, PlainTextResponse, Response
from starlette.routing import Route
from starlette.types import ASGIApp, Receive, Scope, Send

from ..engine.bridge import make_view
from ..engine.lines import claude_generator, facts_for, line_for
from ..engine.state import EventError, apply, chain, check, derive, digest, fold
from ..engine.story import t as at
from .store import Conflict, EventStore, SqliteStore

VERSION = "0.1.0"
MAX_BODY = 16_384  # a choice is about 80 bytes; nothing legitimate comes close


class TooLarge(Exception):
    pass


log = logging.getLogger("sige")


class NewRun(BaseModel):
    seed: int | None = Field(default=None, ge=0, le=2**31 - 1)


class NewEvent(BaseModel):
    seq: int = Field(ge=1)
    type: Literal["choice", "day"]
    data: dict[str, Any]


class Metrics:
    BUCKETS = (1, 2, 5, 10, 25, 50, 100, 250, 1000)

    def __init__(self) -> None:
        self.requests: dict[tuple[str, int], int] = {}
        self.hist: dict[str, list[int]] = {}
        self.sums: dict[str, float] = {}

    def observe(self, name: str, ms: float) -> None:
        h = self.hist.setdefault(name, [0] * (len(self.BUCKETS) + 1))
        for i, b in enumerate(self.BUCKETS):
            if ms <= b:
                h[i] += 1
                break
        else:
            h[-1] += 1
        self.sums[name] = self.sums.get(name, 0.0) + ms

    def render(self) -> str:
        out = ["# TYPE sige_requests_total counter"]
        for (route, code), n in sorted(self.requests.items()):
            out.append(f'sige_requests_total{{route="{route}",code="{code}"}} {n}')
        for name, h in sorted(self.hist.items()):
            out.append(f"# TYPE sige_{name}_ms histogram")
            acc = 0
            for b, n in zip(self.BUCKETS, h, strict=False):
                acc += n
                out.append(f'sige_{name}_ms_bucket{{le="{b}"}} {acc}')
            acc += h[-1]
            out.append(f'sige_{name}_ms_bucket{{le="+Inf"}} {acc}')
            out.append(f"sige_{name}_ms_sum {self.sums[name]:.3f}")
            out.append(f"sige_{name}_ms_count {acc}")
        return "\n".join(out) + "\n"


class RateLimit:
    """Token bucket per client address, for /api only."""

    def __init__(self, app: ASGIApp, rate: float = 10.0, burst: int = 40) -> None:
        self.app, self.rate, self.burst = app, rate, burst
        self.buckets: dict[str, tuple[float, float]] = {}

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] == "http" and scope["path"].startswith("/api/"):
            host = (scope.get("client") or ("?", 0))[0]
            now = time.monotonic()
            tokens, last = self.buckets.get(host, (float(self.burst), now))
            tokens = min(self.burst, tokens + (now - last) * self.rate)
            if tokens < 1:
                await JSONResponse({"error": "slow down"}, status_code=429, headers={"retry-after": "1"})(
                    scope, receive, send
                )
                return
            self.buckets[host] = (tokens - 1, now)
            if len(self.buckets) > 10_000:  # forget clients idle long enough to have a full bucket again
                idle = self.burst / self.rate
                self.buckets = {h: b for h, b in self.buckets.items() if now - b[1] < idle}
        await self.app(scope, receive, send)


class Timing:
    """Counts requests per route template and records latency, without labelling by raw path."""

    def __init__(self, app: ASGIApp, metrics: Metrics) -> None:
        self.app, self.metrics = app, metrics

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return
        t0 = time.perf_counter()
        code = [500]

        async def send2(msg: Any) -> None:
            if msg["type"] == "http.response.start":
                code[0] = msg["status"]
            await send(msg)

        try:
            await self.app(scope, receive, send2)
        finally:
            route = scope.get("route")
            name = getattr(route, "path", None) or "other"
            key = (name, code[0])
            self.metrics.requests[key] = self.metrics.requests.get(key, 0) + 1
            self.metrics.observe("http", (time.perf_counter() - t0) * 1000)


def create_app(
    store: EventStore | None = None, web_dir: str | None = None, samples: int | None = None, rate: float | None = None
) -> Starlette:
    store = store or SqliteStore(os.environ.get("SIGE_DB", "sige.db"))
    samples = samples or int(os.environ.get("SIGE_MC_SAMPLES", "2000"))
    web = Path(web_dir or os.environ.get("SIGE_WEB", Path(__file__).resolve().parents[3] / "web" / "dist"))
    key = os.environ.get("ANTHROPIC_API_KEY")
    gen = claude_generator(key, os.environ.get("SIGE_MODEL", "claude-haiku-5-5")) if key else None
    metrics = Metrics()
    cache: OrderedDict[tuple[str, int], dict[str, Any]] = OrderedDict()

    def view(run_id: str, events: list[dict[str, Any]]) -> dict[str, Any]:
        k = (run_id, events[-1]["seq"])
        if k in cache:
            cache.move_to_end(k)
            return cache[k]
        t0 = time.perf_counter()
        d = derive(fold(events), samples)
        metrics.observe("derive", (time.perf_counter() - t0) * 1000)
        metrics.observe("solve", d["perf"]["solve_ms"])
        out = make_view(run_id, events, d)
        cache[k] = out
        if len(cache) > 512:
            cache.popitem(last=False)
        return out

    async def body(req: Request) -> Any:
        raw = await req.body()
        if len(raw) > MAX_BODY:
            raise TooLarge
        return json.loads(raw) if raw else {}

    async def create_run(req: Request) -> Response:
        try:
            m = NewRun.model_validate(await body(req))
        except TooLarge:
            return JSONResponse({"error": f"body over {MAX_BODY} bytes"}, 413)
        except (ValidationError, ValueError) as e:
            return JSONResponse({"error": str(e)}, 422)
        seed = m.seed if m.seed is not None else random.randrange(2**31)
        run_id = await run_in_threadpool(store.create_run, seed)
        events = await run_in_threadpool(store.events, run_id)
        return JSONResponse(await run_in_threadpool(view, run_id, events), 201)

    async def get_run(req: Request) -> Response:
        events = await run_in_threadpool(store.events, req.path_params["run_id"])
        if not events:
            return JSONResponse({"error": "no such run"}, 404)
        return JSONResponse(await run_in_threadpool(view, req.path_params["run_id"], events))

    async def post_event(req: Request) -> Response:
        run_id = req.path_params["run_id"]
        try:
            m = NewEvent.model_validate(await body(req))
        except TooLarge:
            return JSONResponse({"error": f"body over {MAX_BODY} bytes"}, 413)
        except (ValidationError, ValueError) as e:
            return JSONResponse({"error": str(e)}, 422)
        events = await run_in_threadpool(store.events, run_id)
        if not events:
            return JSONResponse({"error": "no such run"}, 404)
        try:
            check(fold(events), m.type, m.data)
            ev = await run_in_threadpool(store.append, run_id, m.seq, m.type, m.data)
        except EventError as e:
            return JSONResponse({"error": str(e)}, 422)
        except Conflict as e:
            return JSONResponse({"error": str(e), "seq": events[-1]["seq"]}, 409)
        return JSONResponse(await run_in_threadpool(view, run_id, events + [ev]))

    async def verify(req: Request) -> Response:
        run_id = req.path_params["run_id"]
        events = await run_in_threadpool(store.events, run_id)
        if not events:
            return JSONResponse({"error": "no such run"}, 404)

        def replay() -> dict[str, Any]:
            prev, bad, state_events = run_id, None, []
            for e in events:
                h = chain(prev, e)
                if h != e["hash"]:
                    bad = e["seq"]
                    break
                prev = h
                state_events.append(e)
            st = fold(state_events)
            a, b = digest(derive(st, samples)), digest(derive(fold(state_events), samples))
            return {
                "ok": bad is None and a == b,
                "events": len(events),
                "chain_ok": bad is None,
                "broken_at": bad,
                "digest": a[:16],
                "deterministic": a == b,
            }

        return JSONResponse(await run_in_threadpool(replay))

    async def line(req: Request) -> Response:
        run_id, npc = req.path_params["run_id"], req.query_params.get("npc", "")
        try:
            now = float(req.query_params.get("at", at("Fri", "18:00")))
        except ValueError:
            return JSONResponse({"error": "at must be a number of minutes"}, 422)
        if not math.isfinite(now) or not 0 <= now <= 7 * 1440:
            return JSONResponse({"error": "at must be within the story week"}, 422)
        events = await run_in_threadpool(store.events, run_id)
        if not events:
            return JSONResponse({"error": "no such run"}, 404)
        d = (await run_in_threadpool(view, run_id, events))["derived"]
        t0 = time.perf_counter()
        cand, steps = await run_in_threadpool(line_for, npc, facts_for(npc, d, now), gen)
        metrics.observe("line", (time.perf_counter() - t0) * 1000)
        return JSONResponse({"npc": npc, "text": cand.text, "source": cand.source, "log": steps})

    async def stats(req: Request) -> Response:
        raw = await run_in_threadpool(store.choice_stats)
        out = {}
        for cid, opts in raw.items():
            total = sum(opts.values())
            out[cid] = {"total": total, "sige": round(opts.get("0", 0) / total, 3) if total else 0, "counts": opts}
        return JSONResponse(out)

    async def healthz(req: Request) -> Response:
        return JSONResponse({"ok": True, "version": VERSION, "claude": gen is not None})

    async def prom(req: Request) -> Response:
        return PlainTextResponse(metrics.render())

    async def index(req: Request) -> Response:
        f = web / "index.html"
        if f.exists():
            return FileResponse(f)
        return PlainTextResponse("frontend not built: run `python web/build.py`", 404)

    routes = [
        Route("/", index),
        Route("/healthz", healthz),
        Route("/metrics", prom),
        Route("/api/healthz", healthz),
        Route("/api/runs", create_run, methods=["POST"]),
        Route("/api/runs/{run_id}", get_run),
        Route("/api/runs/{run_id}/events", post_event, methods=["POST"]),
        Route("/api/runs/{run_id}/verify", verify),
        Route("/api/runs/{run_id}/line", line),
        Route("/api/stats", stats),
    ]
    origins = [o for o in os.environ.get("SIGE_CORS", "").split(",") if o]
    app = Starlette(
        routes=routes,
        middleware=[
            Middleware(Timing, metrics=metrics),
            Middleware(RateLimit, rate=rate or float(os.environ.get("SIGE_RATE", "10")), burst=40),
            Middleware(
                CORSMiddleware, allow_origins=origins, allow_methods=["GET", "POST"], allow_headers=["content-type"]
            ),
        ],
    )

    app.state.metrics = metrics
    _ = apply  # re-exported for tests
    return app
