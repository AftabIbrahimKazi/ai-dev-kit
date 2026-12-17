import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "lib"))
import spec


def good():
    return {
        "name": "t",
        "materials": {"m": {"color": [1, 0, 0]}},
        "objects": [{"name": "a", "type": "cube", "material": "m", "loc": [0, 0, 0]}],
    }


class SpecTests(unittest.TestCase):
    def test_valid_spec_has_no_errors(self):
        self.assertEqual(spec.validate(good()), [])

    def test_unknown_material_and_primitive_are_reported(self):
        bad = good()
        bad["objects"][0]["material"] = "nope"
        bad["objects"].append({"name": "b", "type": "teapot"})
        errors = spec.validate(bad)
        self.assertTrue(any("not defined" in e for e in errors))
        self.assertTrue(any("objects[1].type" in e for e in errors))

    def test_bad_vectors_and_duplicates(self):
        bad = good()
        bad["objects"][0]["loc"] = [1, 2]
        bad["objects"].append({"name": "a", "type": "cube"})
        errors = spec.validate(bad)
        self.assertTrue(any("expected 3 numbers" in e for e in errors))
        self.assertTrue(any("duplicate" in e for e in errors))

    def test_parent_must_exist(self):
        bad = good()
        bad["objects"][0]["parent"] = "ghost"
        self.assertTrue(any("not an object name" in e for e in spec.validate(bad)))


if __name__ == "__main__":
    unittest.main()
