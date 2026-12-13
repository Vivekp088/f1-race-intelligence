"""Regression tests for faithful source-verified historical team image cleanup."""
import io
import unittest

from PIL import Image

from scripts.normalize_f1_logos import clear_solid_backdrop, decode_image, source_manifest, MANIFEST


class LogoNormalizationTests(unittest.TestCase):
    def test_entire_historical_grid_has_source_and_year(self):
        rows = source_manifest(MANIFEST.read_text(encoding="utf-8"))
        self.assertGreaterEqual(len(rows), 110)
        years = set(year for year, _, _ in rows)
        self.assertEqual(years, set(range(2016, 2027)))
        self.assertTrue(all(len(row[2]["sha"]) == 64 for row in rows))

    def test_flat_colored_tile_is_removed_without_changing_logo(self):
        image = Image.new("RGBA", (32, 32), (0, 190, 112, 255))
        for y in range(8, 24):
            for x in range(8, 24):
                image.putpixel((x, y), (251, 251, 251, 255))
        result, changed, fraction = clear_solid_backdrop(image)
        self.assertTrue(changed)
        self.assertGreater(fraction, 0.4)
        self.assertEqual(result.getpixel((0, 0))[3], 0)
        self.assertEqual(result.getpixel((16, 16)), (251, 251, 251, 255))
        self.assertEqual(image.getpixel((0, 0))[3], 255, "Original must not be mutated")

    def test_solid_original_is_never_made_invisible(self):
        original = Image.new("RGBA", (32, 32), (10, 190, 112, 255))
        result, changed, fraction = clear_solid_backdrop(original)
        self.assertFalse(changed)
        self.assertEqual(fraction, 1.0)
        self.assertEqual(result.getpixel((0, 0)), (10, 190, 112, 255))

    def test_transparent_art_is_preserved(self):
        image = Image.new("RGBA", (32, 32), (0, 0, 0, 0))
        for y in range(9, 23):
            for x in range(9, 23):
                image.putpixel((x, y), (225, 0, 0, 255))
        result, changed, _ = clear_solid_backdrop(image)
        self.assertFalse(changed)
        self.assertEqual(result.getpixel((11, 11)), (225, 0, 0, 255))

    def test_multicolored_border_is_not_destroyed(self):
        image = Image.new("RGBA", (32, 32), (0, 0, 0, 255))
        image.putpixel((0, 0), (255, 255, 255, 255))
        result, changed, _ = clear_solid_backdrop(image)
        self.assertFalse(changed)
        self.assertEqual(result.getpixel((0, 0)), (255, 255, 255, 255))

    def test_real_raster_is_kept_not_vectorized(self):
        image = Image.new("RGBA", (32, 32), (70, 140, 200, 255))
        buf = io.BytesIO()
        image.save(buf, format="PNG")
        decoded = decode_image(buf.getvalue(), "png")
        self.assertEqual(decoded.size, (32, 32))


if __name__ == "__main__":
    unittest.main()
