.PHONY: run test check

run:
	.venv/bin/python -m streamlit run app.py

test:
	.venv/bin/python -m pytest -q

check:
	.venv/bin/python -m compileall -q app.py historical_demo.py scripts views services components utils tests
	.venv/bin/python -m ruff check .
