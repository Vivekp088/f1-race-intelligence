"""Verify the public timing bundles consumed by the history export."""

import base64
import gzip
import hashlib
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SITE_HASHES = {
    "data/calendar_2027.json": "9eaf1574ec5baa6b75a8d2b3bc9562fb3ca6c64ea0ee6f2a089b171178dfa3dd",
    "site/assets/archive.js": "5f96dd84d7d1184a8f623eab7e3d1766227bf31e5c14c1bbde14a5e387b9a868",
    "site/assets/catalogue.js": "79065ec18c131772b58f593f2a1abe822bdbad3d90c57ecab7594879c8dc8e9c",
    "site/assets/ghost.js": "9287805e792c88e9bb123735f05ebb0aa7bd7870d25ca2e7a6f0a58e57a5fbbe",
    "site/assets/laps-04c52256d39c.b64": "04c52256d39ca2115e50b3b9cefc0bd30d022e2cf387886ee55f81fda3e1433a",
    "site/assets/laps-0d863f874268.b64": "0d863f874268cb01bfedda702d02ee1b5e399c2f0ef3f7ebefaef6a2b2245d16",
    "site/assets/laps-1a46c16e0dc1.b64": "1a46c16e0dc144f5e4b607d7bf5dbb9a16197d07a66652cf68e20db5d992ecfd",
    "site/assets/laps-1cf59d2e725d.b64": "1cf59d2e725db8861f498e3b1a96f9d41830c28f05da24bfcee74ed06727f262",
    "site/assets/laps-23978ab2f031.b64": "23978ab2f031cbbd56b5df7643e743b580b5df02ecf4093826478b3a52ebaafe",
    "site/assets/laps-23b2a657ccbc.b64": "23b2a657ccbc99b0dcf0615a039ba5ef283d1393753e52b1a8333ff4e63a7d57",
    "site/assets/laps-3c26e62b4ac9.b64": "3c26e62b4ac94b78a6b5a0d2938f7941da9a6f5e231b5d689192c6137301ef22",
    "site/assets/laps-6335923250be.b64": "6335923250bea9306017bb1c3ee64f41ef7108261cfeab1eb8cd2f06b6dfb388",
    "site/assets/laps-78c407d76efb.b64": "78c407d76efb835f54ddd9daf2ec55a4aba7f43b10e69fc14a5a3deb516089a2",
    "site/assets/laps-7d7f9b847c9e.b64": "7d7f9b847c9e4b6e362fa9584e23b2d9b7483b8c744cc0439b0499b635b02c28",
    "site/assets/laps-9aa72859411f.b64": "9aa72859411f4dff9255d2eba822e240bf71ec0a29f6afbdd5de33447c5a8c96",
    "site/assets/laps-9aba0bafcc10.b64": "9aba0bafcc10a981a7bef740d187649747190b17123faff4dc96146f9413ea4d",
    "site/assets/laps-a7ffe016324b.b64": "a7ffe016324b00d82fba60fc2f82529da9d7d807f6e1dd95cd78d94174bf70b7",
    "site/assets/laps-a93ec3700d50.b64": "a93ec3700d50d97e427efa9479736ac51a6b452fe382f7b2fd6f5428615f4d6a",
    "site/assets/laps-bc2e7f8da647.b64": "bc2e7f8da647bfaf3ef716793432f7e1014413d2723aecfe6421a6483df34587",
    "site/assets/laps-cf0de194b304.b64": "cf0de194b30432a710ce8dc6c2043dd1dc04b97d45043480392443275969a5ed",
    "site/assets/laps-da34a24532bf.b64": "da34a24532bfbd52ee288ecd905d5c2683fd59e5cb9a884c924df4974fac212d",
    "site/assets/laps-e439c792f5e2.b64": "e439c792f5e250900478d0dcdc211c0cc8ca5bf00c4aea1d7679d59407fd8008",
    "site/assets/laps-fce4741fcf6a.b64": "fce4741fcf6a806c77dd8fdba600baef4adcc606e35080313c0bd41df16a12a2",
    "site/assets/openings.js": "e35917741e90873163ca863e7115ba7419d7764aac835699e5c5d582bae277ca",
    "site/assets/snapshots.js": "be6bc81ce8751df98e994f9a3a5587b3b0b9d1ef641886932484050a31bb449b"
}


class Mismatch(ValueError):
    """The supplied evidence differs from the reviewed reference."""


def expect(actual, expected, label):
    if actual != expected:
        raise Mismatch(f"{label}: expected {str(expected)[:160]}, got {str(actual)[:160]}")


def digest(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def read_json(path):
    return json.loads(path.read_bytes())


def assignment(path, name):
    # Site bundles contain multiple assignments. Never evaluate the JavaScript.
    prefix = f"window.{name}="
    values = [s.removeprefix(prefix).removesuffix(";") for s in path.read_text(encoding="utf-8").splitlines()
              if s.startswith(prefix)]
    expect(len(values), 1, name)
    return json.loads(values[0])


def unique(items, key, label):
    result = {}
    for row in items:
        k = key(row)
        if k in result:
            raise Mismatch(f"duplicate {label}: {k}")
        result[k] = row
    return result


def verify_site():
    for member, expected in SITE_HASHES.items():
        # Git checks text files out with CRLF on some Windows workstations.
        content = (ROOT / member).read_bytes().replace(b"\r\n", b"\n")
        expect(hashlib.sha256(content).hexdigest(), expected, member)


def site_data():
    assets = ROOT / "site/assets"
    catalog = unique(assignment(assets / "catalogue.js", "raceCatalogue"), lambda r: str(r["id"]), "session")
    files = assignment(assets / "snapshots.js", "lapFiles")
    openings = assignment(assets / "openings.js", "openingLaps")
    sessions = {}
    expect(len(set(files.values())), 19, "timing shard count")
    for name in sorted(set(files.values())):
        data = json.loads(gzip.decompress(base64.b64decode((assets / name).read_bytes(), validate=True)))
        for sid, (laps, stints) in data.items():
            expect(sid in sessions, False, "duplicated timing session")
            expect(files[sid], name, sid)
            expect(all(len(x) == 9 for x in laps) and all(len(x) == 6 for x in stints), True, sid)
            sessions[sid] = (laps, stints)
    expect(catalog.keys() == files.keys() == sessions.keys(), True, "catalogue, manifest and timing keys")
    expect({k: len(v) for k, v in openings.items()}, {"9496": 36, "9523": 16, "10033": 475}, "opening records")
    return catalog, sessions, openings
