import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
import bl


@unittest.skipUnless(bl.find_blender(), "Blender not installed")
class SmokeTests(unittest.TestCase):
    def test_build_crate_writes_blend_glb_and_preview(self):
        with tempfile.TemporaryDirectory() as out:
            proc = subprocess.run(
                [sys.executable, str(ROOT / "bl.py"), "build", str(ROOT / "examples" / "crate.json"), "--out", out],
                capture_output=True,
                text=True,
            )
            self.assertEqual(proc.returncode, 0, proc.stderr)
            folder = Path(out) / "crate"
            for ext in ("blend", "glb", "png"):
                self.assertTrue((folder / f"crate.{ext}").stat().st_size > 1000, ext)

    def test_lantern_passes_game_audit_and_exports_draco(self):
        py = [sys.executable, str(ROOT / "bl.py")]
        with tempfile.TemporaryDirectory() as out:
            built = subprocess.run(py + ["build", str(ROOT / "examples" / "lantern.json"), "--out", out], capture_output=True, text=True)
            self.assertEqual(built.returncode, 0, built.stderr)
            self.assertIn("pass game", built.stdout)
            glb = Path(out) / "web.glb"
            done = subprocess.run(py + ["export", str(glb), "--draco"], capture_output=True, text=True)
            self.assertEqual(done.returncode, 0, done.stderr)
            self.assertGreater(glb.stat().st_size, 500)
            audit = subprocess.run(py + ["audit", "--target", "web", "--glb", str(glb)], capture_output=True, text=True)
            self.assertIn("pass web", audit.stdout)

    def test_bake_makes_one_material_and_small_game_glb(self):
        py = [sys.executable, str(ROOT / "bl.py")]
        with tempfile.TemporaryDirectory() as out:
            subprocess.run(py + ["build", str(ROOT / "examples" / "lantern.json"), "--out", out], capture_output=True, text=True)
            baked = subprocess.run(py + ["bake", "--size", "256", "--out", out], capture_output=True, text=True)
            self.assertEqual(baked.returncode, 0, baked.stderr)
            self.assertIn("4 materials -> 1", baked.stdout)
            for kind in ("albedo", "orm"):
                self.assertTrue((Path(out) / f"beach_lantern_{kind}.png").stat().st_size > 500)
            glb = Path(out) / "game.glb"
            subprocess.run(py + ["export", str(glb), "--draco"], capture_output=True, text=True)
            audit = subprocess.run(py + ["audit", "--target", "game", "--glb", str(glb)], capture_output=True, text=True)
            self.assertIn("pass game", audit.stdout)
            self.assertIn("1 materials", audit.stdout)

    def test_exec_keeps_state_and_reports_short_errors(self):
        py = [sys.executable, str(ROOT / "bl.py")]
        subprocess.run(py + ["exec", "x_state = 41"], capture_output=True, text=True)
        proc = subprocess.run(py + ["exec", "print(x_state + 1)"], capture_output=True, text=True)
        self.assertIn("42", proc.stdout)
        bad = subprocess.run(py + ["exec", "a = 1\nb = 1 / 0"], capture_output=True, text=True)
        self.assertNotEqual(bad.returncode, 0)
        self.assertIn("line 2: b = 1 / 0", bad.stderr)
        self.assertLess(len(bad.stderr.splitlines()), 4)

    def test_help_lists_operator_arguments(self):
        proc = subprocess.run([sys.executable, str(ROOT / "bl.py"), "help", "bpy.ops.mesh.primitive_cube_add"], capture_output=True, text=True)
        self.assertIn("size: float", proc.stdout)

    @classmethod
    def tearDownClass(cls):
        subprocess.run([sys.executable, str(ROOT / "bl.py"), "stop"], capture_output=True, text=True)


if __name__ == "__main__":
    unittest.main()
