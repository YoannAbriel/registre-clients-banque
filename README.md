# Registre clients

Gérer les fiches d’une banque et suivre chaque requête d’Angular jusqu’à PostgreSQL.

**État actuel** — PostgreSQL fonctionne en local. Les maquettes restent indépendantes de la base. Spring Boot et Angular restent à développer.

## Démarrer PostgreSQL

Depuis la racine du dépôt, avec Docker Compose v2 et OpenSSL. Créer le secret une seule fois et le conserver avec la base.

```sh
mkdir -m 700 secrets && openssl rand -hex 32 > secrets/postgres_password && chmod 444 secrets/postgres_password
```

```sh
docker compose up -d --wait db
docker compose exec db psql -U postgres -d clients
```

Quitter avec `\q`. Aucun port publié. `docker compose down` conserve le volume. **L’option `-v` efface les données.**

Pour tester le redémarrage et la recréation sur une base jetable, lancer `./tests/postgres.sh`.

![Refus d’une création avant l’accès à PostgreSQL](docs/apercu-coulisses.png)

## Essayer la démo

Après avoir téléchargé le dépôt, ouvrir [coulisses.html](docs/coulisses.html) dans un navigateur. Cliquer sur **Voir les coulisses**, puis choisir **Âge insuffisant**. Le trajet s’arrête avant la base.

Le [guide interactif](docs/guide.html) explique chaque étape. Les deux fichiers fonctionnent hors ligne.

[Exigences](PRD.md) · [Les cinq étapes](https://github.com/YoannAbriel/registre-clients-banque/issues?q=is%3Aissue%20label%3A%C3%89tape%20sort%3Acreated-asc) · [Choix techniques](docs/choix-techniques.md) · [Sécurité](docs/securite.md) · [Décisions](decision.md)
