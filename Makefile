.PHONY: dev test check bench web serve
dev:   ; pip install -e ".[dev]"
web:   ; python web/build.py
serve: web ; python -m sige serve
check: ; ruff check src tests && ruff format --check src tests && mypy
test:  ; pytest -q
bench: ; python bench/run.py --gate
