"""Circuit 3D keeps its geometry module lazy and its width data versioned."""

from pathlib import Path
import re
import shutil
from tempfile import TemporaryDirectory
import unittest

from scripts.build_site import SOURCE, asset_version, bundle_circuit_kit, fingerprint_studio


class CircuitBundle(unittest.TestCase):
    def setUp(self):
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.assets = Path(temp.name) / "assets"
        self.geometry = shutil.copytree(SOURCE / "assets/geometry", self.assets / "geometry")

    def test_entry_and_replay_share_one_geometry_module(self):
        for file in (SOURCE / "assets").iterdir():
            if file.suffix in {".js", ".json"}:
                shutil.copyfile(file, self.assets / file.name)
        fingerprint_studio(self.assets)
        kit = self.geometry / "kit.js"
        source = kit.read_text(encoding="utf-8")
        groups = re.findall(r"^export const \{([\w,]+)\}", source, re.MULTILINE)
        expected = ["stands", "icons", "raceCar", "makePitRoute", "landmarks", "profile", "prepareWidths"]
        self.assertCountEqual([name for group in groups for name in group.split(",")], expected)
        self.assertNotRegex(source, r"(?m)^\s*import\b")
        self.assertIn("./widths.json?v=" + asset_version(self.geometry / "widths.json"), source)
        url = "./geometry/kit.js?v=" + asset_version(kit)
        for script in ("circuit-entry.js", "studio.js"):
            self.assertIn(url, (self.assets / script).read_text(encoding="utf-8"))

    def test_unexpected_dependency_fails_the_build(self):
        with (self.geometry / "icons.js").open("a", encoding="utf-8") as file:
            file.write('\nimport "./extra.js";\n')
        with self.assertRaisesRegex(ValueError, "dependency in icons.js"):
            bundle_circuit_kit(self.geometry)
