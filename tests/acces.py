"""Tests du lanceur dans un dossier privé sans accès aux secrets de la démo."""
import json
import os
from pathlib import Path
import secrets
import shutil
import socket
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

    def banque(self, *args, ok=True, **variables):
        result = subprocess.run(["./banque", *args], cwd=self.root,
                                capture_output=True, text=True,
                                env=dict(os.environ, **variables, PATH=f"{self.root}:{os.environ['PATH']}"))
        self.assertEqual(result.returncode == 0, ok)
        return result.stdout + result.stderr

    def simuler_docker(self, conteneurs=()):
        (self.root / "etat").write_text("".join(json.dumps(c) + "\n" for c in conteneurs))
        self.docker.write_text("""#!/bin/sh
case " $* " in
  *" ps "*) cat etat ;;
  *" volume ls "*) if [ -f volume ]; then cat volume; fi ;;
  *" port "*) echo 127.0.0.1:4200 ;;
  *) touch modification ;;
esac
""")

    def test_port_occupe_avant_modification(self):
        self.banque("dev", "init")
        self.simuler_docker()
        for adresse in ("127.0.0.1", "0.0.0.0"):
            with self.subTest(adresse=adresse), socket.socket() as autre:
                autre.bind((adresse, 0))
                autre.listen()
                port = str(autre.getsockname()[1])
                for action, variable in (("up", "BANQUE_PORT"), ("up", "BANQUE_WEB_PORT"),
                                         ("web", "BANQUE_WEB_PORT")):
                    options = {"BANQUE_PORT": "0", "BANQUE_WEB_PORT": "0", variable: port}
                    message = self.banque("dev", action, ok=False, **options)
                    self.assertIn(port, message)
                    self.assertIn(variable, message)
                    self.assertFalse((self.root / "modification").exists())

    def test_ports_identiques_ou_invalides(self):
        self.banque("dev", "init")
        self.simuler_docker()
        for port in ("4100", "-1", "65536", "abc", "8080:9000", ""):
            self.banque("dev", "up", ok=False, BANQUE_PORT=port, BANQUE_WEB_PORT="4100")
        self.assertFalse((self.root / "modification").exists())
        self.banque("dev", "up", BANQUE_PORT="0", BANQUE_WEB_PORT="0")

    def test_autre_copie_meme_sur_ports_libres(self):
        self.banque("dev", "init")
        self.simuler_docker([{"dir": "/autre", "service": "db", "state": "running", "ports": []}])
        for action in ("up", "web", "down"):
            message = self.banque("dev", action, ok=False, BANQUE_PORT="0", BANQUE_WEB_PORT="0")
            self.assertIn("BANQUE_PROJECT", message)
        self.assertFalse((self.root / "modification").exists())

    def test_volume_apres_arret(self):
        self.simuler_docker()
        options = dict(BANQUE_PROJECT="essai", BANQUE_PORT="0", BANQUE_WEB_PORT="0")
        volume = self.root / "volume"
        for copie in ("autre", ""):
            volume.write_text(f"essai-dev_pgdata:essai-dev:{copie}\n")
            for args in (("build", "--check-ports"), ("dev", "reset")):
                message = self.banque(*args, ok=False, **options)
                self.assertIn("BANQUE_PROJECT", message)
                self.assertFalse((self.root / "modification").exists())
        self.banque("dev", "init")
        self.banque("dev", "up", BANQUE_LEGACY_VOLUME="essai-dev_pgdata", **options)
        self.assertTrue((self.root / "modification").exists())

    def test_controle_du_bloc_avant_compilation(self):
        self.simuler_docker()
        message = self.banque("build", "--check-ports", ok=False,
                              BANQUE_PORT="0", BANQUE_WEB_PORT="45123")
        self.assertIn("45123", message)
        self.assertFalse((self.root / "modification").exists())

    def test_propre_port_autorise_uniquement_pour_le_bon_service(self):
        self.banque("dev", "init")
        with socket.socket() as serveur:
            serveur.bind(("127.0.0.1", 0))
            serveur.listen()
            port = serveur.getsockname()[1]
            self.simuler_docker([{"dir": str(self.root), "service": "web", "state": "running",
                                  "ports": [{"URL": "127.0.0.1", "TargetPort": 8080,
                                             "PublishedPort": port}]}])
            self.banque("dev", "up", ok=False, BANQUE_PORT=str(port), BANQUE_WEB_PORT="0")
            self.assertFalse((self.root / "modification").exists())
            self.banque("dev", "up", BANQUE_PORT="0", BANQUE_WEB_PORT=str(port))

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
case " $* " in
  *" ps "*|*" volume ls "*) exit 0 ;;
  *" stop api ") touch arret ;;
esac
if [ "$1" = volume ]; then echo banque-dev; exit 0; fi
exit 1
""")
        self.banque("dev", "rotate", ok=False, BANQUE_PORT="0", BANQUE_WEB_PORT="0")
        self.assertTrue((self.root / "arret").exists())
        self.assertTrue(self.env.read_bytes() == before)

    def test_reprise_apres_fichier_partiel(self):
        self.env.with_suffix(".dev.tmp").touch()
        self.banque("dev", "init")
        self.assertTrue(self.env.is_file())


if __name__ == "__main__":
    unittest.main()
