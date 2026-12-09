import importlib.util
from pathlib import Path
import unittest
spec=importlib.util.spec_from_file_location('configure',Path(__file__).parents[1]/'deploy/configure.py')
configure=importlib.util.module_from_spec(spec);spec.loader.exec_module(configure)
class Deploy(unittest.TestCase):
    def test_proxy_patch_is_idempotent_and_preserves_site(self):
        old='server {\n    # BEGIN mindmap independent origin\n    location / { return 200 "portfolio"; }\n}\n'
        route=Path(__file__).parents[1].joinpath('deploy/nginx-cloud.conf').read_text()
        new=configure.patch(old,route)
        self.assertIn('return 200 "portfolio"',new)
        self.assertEqual(configure.patch(new,route),new)
        self.assertIn('proxy_pass http://127.0.0.1:8110/',new)
    def test_missing_origin_never_replaces_nginx(self):
        with self.assertRaises(ValueError):configure.patch('server {}','route')
