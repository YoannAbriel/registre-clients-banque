"""Vérifie les profils utilisés par le coordinateur et le hook Git."""
from pathlib import Path
import tomllib

root = Path(__file__).resolve().parents[1]
guide = (root / "AGENTS.md").read_text(encoding="utf-8")

for role in ("quality", "functional", "security"):
    path = Path(".codex/agents") / f"{role}.toml"
    with (root / path).open("rb") as file:
        profile = tomllib.load(file)
    if profile.get("name") != role or f"]({path})" not in guide:
        raise SystemExit(f"{path} doit déclarer {role} et être lié depuis AGENTS.md")
    for field in ("description", "developer_instructions"):
        value = profile.get(field)
        if not isinstance(value, str) or not value.strip():
            raise SystemExit(f"{path} — champ manquant ou vide, {field}")

print("OK — les trois profils de revue sont définis et référencés.")
