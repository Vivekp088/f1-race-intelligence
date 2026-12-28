"""Execute the plain Python notebook examples and verify the published input contracts."""

import json
from pathlib import Path
from scripts.build_site import OUTPUT, build

ROOT = Path(__file__).resolve().parents[1]


def test_reproducibility_notebook(tmp_path, monkeypatch):
    monkeypatch.chdir(tmp_path)
    lab = json.loads((ROOT / "site/labs/project.ipynb").read_text(encoding="utf-8"))
    assert lab["nbformat"] == 4
    namespace = {}
    for cell in lab["cells"]:
        if cell["cell_type"] == "code":
            exec(compile("".join(cell["source"]), cell["id"], "exec"), namespace)
    assert len(namespace["errors"]) == 3


def test_lab_inputs():
    build()
    data = json.loads((OUTPUT / "labs/sessions.json").read_bytes())
    fields = set(
        """source_id source_url retrieved_at_utc source_version_or_commit input_sha256
        license_or_terms_url redistribution_status session_identity units time_basis sampling_resolution
        coverage transformations missingness limitations evidence_mode""".split()
    )
    for source in [data["suzuka"]["manifest"], data["yas"]["manifest"], data["bahrain"]]:
        assert fields <= set(source)
        assert all(len(d) == 64 for d in source["input_sha256"].values())
    assert len(data["yas"]["cars"]) == 5
