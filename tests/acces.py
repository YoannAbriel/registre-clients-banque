"""Tests du lanceur dans un dossier privé sans accès aux secrets de la démo."""
import os
from pathlib import Path
import secrets
import shutil
import subprocess
import tempfile
import unittest


class Acces(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.root = Path(directory.name)
        shutil.copy("banque", self.root)
        self.env = self.root / ".env.dev"
        self.docker = self.root / "docker"
        self.docker.write_text("#!/bin/sh\ntouch docker-called\nexit 1\n")
        self.docker.chmod(0o700)

    def banque(self, *args, ok=True):
        result = subprocess.run(["./banque", *args], cwd=self.root,
                                capture_output=True, text=True,
                                env=dict(os.environ, PATH=f"{self.root}:{os.environ['PATH']}"))
        self.assertEqual(result.returncode == 0, ok)
        return result.stdout + result.stderr

    def test_initialisation_privee_sans_ecrasement(self):
        self.banque("dev", "init")
        self.assertTrue(self.env.is_file())
        self.assertEqual(self.env.stat().st_mode & 0o777, 0o600)
        before = self.env.read_bytes()
        self.banque("dev", "init", ok=False)
        self.assertTrue(before == self.env.read_bytes())
        self.banque("recette", "init")
        self.assertTrue(before != (self.root / ".env.recette").read_bytes())

    def test_refus_avant_docker(self):
        self.env.touch(mode=0o600)
        password = secrets.token_hex(32)
        prefix = f"POSTGRES_PASSWORD={password}\nAPP_PASSWORD="
        for value in ("", "APP_PASSWORD=", prefix, prefix + password, prefix + "$(touch surprise)"):
            self.env.write_text(value)
            message = self.banque("dev", "up", ok=False)
            self.assertIn(".env.dev", message)
            self.assertNotIn("surprise", message)
            self.assertFalse((self.root / "surprise").exists())
            self.assertFalse((self.root / "docker-called").exists())

    def test_import_incomplet_sans_perte(self):
        legacy = self.root / "secrets/dev"
        legacy.mkdir(parents=True)
        original = secrets.token_hex(32)
        (legacy / "postgres_password").write_text(original)
        message = self.banque("dev", "init", ok=False)
        self.assertIn("secrets/dev/app_password", message)
        self.assertIn("sans volume", message)
        self.assertFalse(self.env.exists())
        legacy.rename(self.root / "secrets/ancien")
        self.banque("dev", "init")
        self.assertTrue(self.env.is_file())
        self.assertTrue((self.root / "secrets/ancien/postgres_password").read_text() == original)

    def test_import_des_deux_acces_existants(self):
        legacy = self.root / "secrets/dev"
        legacy.mkdir(parents=True)
        for key in ("app_password", "postgres_password"):
            (legacy / key).write_text(secrets.token_hex(32) + "\n")
        self.banque("dev", "init")
        for key in ("app_password", "postgres_password"):
            self.assertTrue((legacy / key).read_text() in self.env.read_text())

    def test_echec_avant_changement_conserve_les_acces(self):
        self.banque("dev", "init")
        before = self.env.read_bytes()
        self.docker.write_text("""#!/bin/sh
if [ "$1" = volume ]; then echo banque-dev; exit 0; fi
exit 1
""")
        self.banque("dev", "rotate", ok=False)
        self.assertTrue(self.env.read_bytes() == before)

    def test_reprise_apres_fichier_partiel(self):
        self.env.with_suffix(".dev.tmp").touch()
        self.banque("dev", "init")
        self.assertTrue(self.env.is_file())


if __name__ == "__main__":
    unittest.main()
