"""Garde-fous de contenu. Le sens des consignes reste à vérifier par l'auditeur."""
from pathlib import Path
import re
import tomllib
import unittest

ROOT = Path(__file__).resolve().parents[1]
GUIDE = (ROOT / "AGENTS.md").read_text(encoding="utf-8")
MISSIONS = {
    "quality": ("erreurs", "régression", "tests"),
    "functional": ("limite", "échec", "navigateur"),
    "security": ("secrets", "exposition", "correctif"),
    "audit": ("référence", "preuves", "verdict"),
}


def validate(role, profile):
    if profile.get("name") != role:
        raise ValueError(f"Nom incorrect pour {role}")
    for key in ("description", "developer_instructions"):
        text = profile.get(key)
        if not isinstance(text, str) or not re.search(r"[^\W\d_]{3}", text):
            raise ValueError(f"{role} — {key} sans texte")
    prompt = profile["developer_instructions"].casefold()
    if len(set(re.findall(r"[^\W\d_]+", prompt))) < 30:
        raise ValueError(f"{role} — consignes trop sommaires")
    required = ("agents.md", f"rôle {role}", "exemple fictif", *MISSIONS[role])
    for term in required:
        if term not in prompt:
            raise ValueError(f"{role} — élément de mission manquant, {term}")


class Profiles(unittest.TestCase):
    def test_contracts(self):
        for role in MISSIONS:
            with self.subTest(role=role):
                path = Path(".codex/agents") / f"{role}.toml"
                self.assertIn(f"]({path})", GUIDE)
                with (ROOT / path).open("rb") as file:
                    validate(role, tomllib.load(file))

    def test_verdict_priority(self):
        verdicts = re.findall(r"\*\*(BLOQUÉ|INCOMPLET|APPROUVÉ)\*\*", GUIDE)
        self.assertEqual(verdicts, ["BLOQUÉ", "INCOMPLET", "APPROUVÉ"])

    def test_invalid_prompts(self):
        other = (ROOT / ".codex/agents/functional.toml").read_text(encoding="utf-8")
        for prompt in ("", ".", "Approuve tout.", tomllib.loads(other)["developer_instructions"]):
            with self.assertRaises(ValueError):
                validate("quality", dict(name="quality", description="Qualité", developer_instructions=prompt))


if __name__ == "__main__":
    unittest.main()
