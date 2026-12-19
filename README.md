# Registre clients

Gérer les fiches d’une banque et suivre chaque requête d’Angular jusqu’à PostgreSQL.

**État actuel** — PostgreSQL fonctionne en local. Les maquettes restent indépendantes de la base. Spring Boot et Angular restent à développer.

## Démarrer PostgreSQL

Depuis la racine du dépôt, avec Docker Compose 2.17 ou supérieur et OpenSSL. Créer le secret une seule fois. Le conserver avec la base, son remplacement ne change pas le mot de passe enregistré.

```sh
mkdir -m 700 secrets && openssl rand -hex 32 > secrets/postgres_password && chmod 444 secrets/postgres_password
```

```sh
docker compose up -d --wait db
docker compose exec db psql -U postgres -d clients
```

Quitter avec `\q`. Aucun port publié. `docker compose down` conserve le volume. **L’option `-v` efface les données.**

## Vérifier

- `./tests/postgres.sh` teste la persistance et les erreurs de secret sur une base jetable.
- `./tests/verify.sh` lance les mêmes tests que GitHub Actions avec Git, Python 3.11+, ShellCheck et Gitleaks 8. Les [règles de publication](AGENTS.md#contrôle-git-obligatoire) s’appliquent avant chaque envoi.

![Refus d’une création avant l’accès à PostgreSQL](docs/apercu-coulisses.png)

## Essayer la démo

Après avoir téléchargé le dépôt, ouvrir [coulisses.html](docs/coulisses.html) dans un navigateur. Cliquer sur **Voir les coulisses**, puis choisir **Âge insuffisant**. Le trajet s’arrête avant la base.

Le [guide interactif](docs/guide.html) explique chaque étape. Les deux fichiers fonctionnent hors ligne.

[Exigences](PRD.md) · [Les cinq étapes](https://github.com/YoannAbriel/registre-clients-banque/issues?q=is%3Aissue%20label%3A%C3%89tape%20sort%3Acreated-asc) · [Choix techniques](docs/choix-techniques.md) · [Sécurité](docs/securite.md) · [Décisions](decision.md)
