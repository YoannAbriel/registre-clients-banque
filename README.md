# Registre clients

Gérer les fiches d’une banque et suivre chaque requête d’Angular jusqu’à PostgreSQL.

**État actuel** — Spring Boot liste les clients et ouvre une fiche. La création et Angular viendront ensuite. Les maquettes restent indépendantes.

## Démarrer

Sur macOS ou Linux avec Python 3.11+, Docker Compose (testé avec 2.40.3) et BuildKit. Depuis la racine du dépôt, préparer les accès une seule fois et construire l’application.

```sh
./banque dev init
./banque recette init
./banque build
```

Lancer un environnement ou les deux. Chaque profil utilise la même image Java, son propre conteneur PostgreSQL, son réseau et son volume.

```sh
./banque dev up
./banque recette up
./banque dev logs
./banque recette logs
```

Les journaux doivent indiquer `clients_dev` et `clients_recette`. Seul le serveur web est accessible depuis la machine. Utiliser des données fictives.

`./banque dev status` affiche les services. `./banque dev down` les arrête en conservant le volume. Remplacer `dev` par `recette` pour l’autre environnement. Relancer `./banque build` après un changement Java.

## Lire les fiches

1. Ouvrir [dev](http://127.0.0.1:8080/api/clients) pour voir cinq exemples classés par nom, puis [recette](http://127.0.0.1:8081/api/clients) pour voir la liste initialement vide.
2. Copier la valeur de `id` d’une Lina Morel. Ajouter `/` puis cette valeur à l’adresse de dev pour ouvrir sa fiche. Refaire le test avec l’autre Lina.
3. Comparer [un identifiant mal formé](http://127.0.0.1:8080/api/clients/abc) et [une fiche absente](http://127.0.0.1:8080/api/clients/00000000-0000-0000-0000-000000000000).

Les adresses affichent les données brutes au format JSON. Les exemples sont insérés une seule fois en dev. [Schéma et choix de conception](docs/choix-techniques.md#lire-une-fiche).

## Mots de passe locaux

`init` génère deux mots de passe distincts par environnement, ou importe ceux du ticket #7 sans les supprimer. Les fichiers privés `.env.dev` et `.env.recette` restent en clair sur la machine, hors Git. Ne pas les partager ni les modifier à la main.

| Situation | Commande pour dev |
| --- | --- |
| Changer les deux mots de passe | `./banque dev rotate` |
| Fichier perdu ou rotation interrompue sur une base existante | `./banque dev reset` |

Ces commandes remplacent les accès dans PostgreSQL et dans le fichier, puis relancent l’application. Prévoir une courte coupure du profil choisi. Le volume reste en place. La récupération nécessite les droits Docker sur la machine de démo.

## Vérifier

- `./tests/profiles.sh` teste sur des bases jetables la lecture, les erreurs, les profils, la rotation des accès et la reprise après panne.
- `./tests/verify.sh` lance la suite de GitHub Actions avec Git, OpenSSL, ShellCheck et Gitleaks 8. Voir les [règles de publication](AGENTS.md#contrôle-git-obligatoire).

![Refus d’une création avant l’accès à PostgreSQL](docs/apercu-coulisses.png)

## Essayer la démo

Après avoir téléchargé le dépôt, ouvrir [coulisses.html](docs/coulisses.html) dans un navigateur. Cliquer sur **Voir les coulisses**, puis choisir **Âge insuffisant**. Le trajet s’arrête avant la base.

Le [guide interactif](docs/guide.html) explique chaque étape. Les deux fichiers fonctionnent hors ligne.

[Exigences](PRD.md) · [Les cinq étapes](https://github.com/YoannAbriel/registre-clients-banque/issues?q=is%3Aissue%20label%3A%C3%89tape%20sort%3Acreated-asc) · [Choix techniques](docs/choix-techniques.md) · [Sécurité](docs/securite.md) · [Décisions](decision.md)
