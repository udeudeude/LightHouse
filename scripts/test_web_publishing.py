import json
import tempfile
import unittest
from pathlib import Path

from verify_web_publishing import prepare_pages


class WebPublishingTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.site = Path(self.tmp.name)
        self.write("index.html", '<base href="/LightHouse/">')
        self.write("flutter_bootstrap.js", "flutter loader")
        self.write("main.dart.js", "main" * 30_000)
        self.write("support.html", "browser check")

    def write(self, path: str, value: str) -> None:
        file = self.site / path
        file.parent.mkdir(parents=True, exist_ok=True)
        file.write_text(value, encoding="utf-8")

    def stage_html(self, base="/LightHouse/html-experiment/"):
        self.write("html-experiment/index.html", f'<base href="{base}">')
        self.write("html-experiment/main.dart.js", "html" * 30_000)
        self.write("html-experiment/flutter_bootstrap.js", "html loader")

    def status(self):
        return json.loads((self.site / "compat-status.json").read_text())

    def test_complete_html_build_is_preserved(self):
        self.stage_html()
        self.assertEqual(prepare_pages(self.site), "ready")
        self.assertEqual(self.status()["html_experiment"], "ready")
        self.assertIn(
            'base href="/LightHouse/html-experiment/"',
            (self.site / "html-experiment/index.html").read_text(),
        )

    def test_missing_html_build_has_explanatory_page(self):
        self.assertEqual(prepare_pages(self.site), "unavailable")
        self.assertEqual(self.status()["html_experiment"], "unavailable")
        self.assertIn(
            "experiment unavailable",
            (self.site / "html-experiment/index.html").read_text().lower(),
        )
        self.assertNotIn(
            "Abandoned Lighthouse",
            (self.site / "html-experiment/index.html").read_text(),
        )

    def test_partial_html_build_is_not_falsely_published(self):
        self.write("html-experiment/index.html", "<html>partial</html>")
        self.assertEqual(prepare_pages(self.site), "unavailable")
        self.assertFalse((self.site / "html-experiment/main.dart.js").exists())

    def test_wrong_base_path_is_rejected(self):
        self.stage_html(base="/LightHouse/")
        self.assertEqual(prepare_pages(self.site), "unavailable")

    def test_modern_build_must_be_present(self):
        (self.site / "main.dart.js").unlink()
        with self.assertRaises(RuntimeError):
            prepare_pages(self.site)


if __name__ == "__main__":
    unittest.main()
