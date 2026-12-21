# Registre clients

Gérer les fiches d’une banque et suivre chaque requête d’Angular jusqu’à PostgreSQL.

Angular et Spring Boot permettent de lister, consulter, créer, modifier et supprimer des fiches. Ouvrir **Sous le capot** pour voir les mesures du dernier appel réel.

[Du ticket au code](docs/historique.md) · [Les 21 tickets](https://github.com/YoannAbriel/registre-clients-banque/issues?q=is%3Aissue%20is%3Aclosed) · [Comment j’ai utilisé l’IA](docs/ia/README.md)

## Démarrer

Télécharger [la version de présentation](https://github.com/YoannAbriel/registre-clients-banque/archive/refs/heads/main.zip) ou cloner le dépôt, puis ouvrir le dossier du projet.

Sur macOS ou Linux, prévoir Python 3.11+, Docker démarré avec Compose et BuildKit, et une connexion internet pour la première compilation. Testé avec Compose 2.40.3. Java et Angular sont compilés dans Docker.

Depuis la racine d’une **copie neuve**, copier ce bloc. La première commande vérifie les quatre ports avant de construire les images. Chaque commande attend la réussite de la précédente.

```sh
./banque build --check-ports &&
./banque dev init &&
./banque recette init &&
./banque dev up &&
./banque recette up
```

| Profil | Interface | API | Première ouverture |
| --- | --- | --- | --- |
| Dev | [4200](http://127.0.0.1:4200/) | [8080](http://127.0.0.1:8080/api/clients) | Cinq exemples |
| Recette | [4201](http://127.0.0.1:4201/) | [8081](http://127.0.0.1:8081/api/clients) | Liste vide |

Accès local sans authentification. Utiliser uniquement des données fictives. Chaque profil possède son réseau, ses trois conteneurs et son volume PostgreSQL.

## Essai en deux minutes

1. En dev, ouvrir les deux Lina Morel. Leurs e-mails diffèrent.
2. En recette, ouvrir **Ajouter un client** puis **Sous le capot**. Saisir Camille Aubert, `camille.test@example.org`, née le 01.05.2015. Enregistrer. Le serveur refuse la création et PostgreSQL indique « Non sollicitée ».
3. Corriger la date en 01.05.1994 et enregistrer. Cliquer sur **Voir la liste**. Camille apparaît en recette. En dev, **Actualiser** conserve les cinq exemples.
4. Pour vérifier la persistance, lancer `./banque recette down && ./banque recette up`. Recharger la page de recette et retrouver Camille.

## Relancer ou dépanner

- **Accès déjà créés** — Conserver les fichiers `.env.dev` et `.env.recette`. Reprendre à la première étape manquante. Pour relancer, utiliser seulement `./banque dev up` ou `./banque recette up`.
- **Port occupé** — Libérer le port indiqué ou choisir d’autres ports. Par exemple, après `./banque build` et l’initialisation des accès, lancer `BANQUE_PORT=8180 BANQUE_WEB_PORT=4300 ./banque dev up`. Réutiliser les mêmes valeurs aux relances. Le contrôle ne réserve pas les ports.
- **Seconde copie** — Avant le premier bloc, dans un nouveau terminal, choisir un nom inédit avec `export BANQUE_PROJECT=essai2 BANQUE_IMAGE=essai2:api BANQUE_WEB_IMAGE=essai2:web BANQUE_PORT=0 BANQUE_WEB_PORT=0`. Garder ces variables pour cette copie. Docker attribue des ports libres. Suivre les adresses affichées au lancement, qui peuvent changer après un arrêt. Chaque nouveau volume reste lié à son dossier, même après `down`. Conserver ce dossier à son emplacement initial.
- **Ancien volume sans étiquette** — Vérifier son nom et son origine dans Docker. Pour retrouver sa propre base depuis le dossier d’origine, préfixer chaque relance, par exemple `BANQUE_LEGACY_VOLUME=banque-dev_pgdata ./banque dev up`. En cas de doute, utiliser une seconde copie isolée.
- **Diagnostic** — `./banque dev status` affiche les services et ports. `./banque dev logs` doit indiquer `clients_dev`. Remplacer `dev` par `recette` pour vérifier `clients_recette`.
- **Arrêt** — `./banque dev down && ./banque recette down` conserve les volumes.
- **Après modification** — Reconstruire avec `./banque build` puis relancer le profil. Pour l’interface seule, utiliser `./banque build-web && ./banque dev web` sur un profil lancé.

Les [tests complets](#vérifier) sont facultatifs pour la démo.

## Essayer Angular

Après l’essai de deux minutes, continuer avec la fiche de Camille en recette.

1. Dans **Sous le capot**, la boule parcourt les étapes confirmées à la réception de la réponse. L’animation dure le temps mesuré par le navigateur. **Rejouer le trajet** ralentit la lecture sans renvoyer la demande. **Vérifier maintenant** teste les services indépendamment de cette action.
2. Ouvrir Camille dans deux onglets. Modifier son e-mail dans le premier puis son prénom dans le second. Au refus, **Comparer les versions**, choisir les valeurs, **Reprendre la correction** et enregistrer. **Voir la fiche** actualise aussi la liste.
3. Cliquer sur **Supprimer** et vérifier le nom et l’e-mail. Annuler ou confirmer la suppression définitive. Une modification concurrente impose une relecture et une nouvelle confirmation.

**P99 navigateur** — Dans « Sous le capot », cliquer sur **Lancer 100 lectures**. La série lit la liste sans modifier les fiches ni remplacer le dernier trajet. Elle s’arrête à la première erreur, au clic sur **Arrêter** ou à la fermeture du volet. Le p99 est la 99ᵉ durée triée des 100 dernières réponses. Recharger la page efface les mesures et la lecture initiale relance le compteur.

Les durées en millisecondes se recouvrent. Angular mesure l’aller-retour, Nginx le traitement jusqu’aux en-têtes et Spring Boot le traitement avant écriture de la réponse. La durée PostgreSQL additionne les accès mesurés depuis Java. Une étape sans mesure reste grisée. Le volet ne lit pas les journaux Docker.

[Comment les composants communiquent](docs/choix-techniques.md#ouvrir-une-fiche-dans-angular)

## Lire les fiches

1. Ouvrir [dev](http://127.0.0.1:8080/api/clients) pour voir cinq exemples classés par nom, puis [recette](http://127.0.0.1:8081/api/clients) pour voir la liste initialement vide.
2. Copier la valeur de `id` d’une Lina Morel. Ajouter `/` puis cette valeur à l’adresse de dev pour ouvrir sa fiche. Refaire le test avec l’autre Lina.
3. Comparer [un identifiant mal formé](http://127.0.0.1:8080/api/clients/abc) et [une fiche absente](http://127.0.0.1:8080/api/clients/00000000-0000-0000-0000-000000000000).

Les adresses affichent les données brutes au format JSON. Les exemples sont insérés une seule fois en dev. [Schéma et choix de conception](docs/choix-techniques.md#lire-une-fiche).

## Créer une fiche

Après le démarrage de dev, essayer une création fictive.

```sh
curl -i http://127.0.0.1:8080/api/clients \
  -H 'Content-Type: application/json' \
  -d '{"nom":"Aubert","prenom":"Camille","email":"camille@example.org","dateNaissance":"1994-06-17"}'
```

Une fiche JSON est limitée à 16 Kio, via Nginx comme en accès direct. Au-delà, le serveur répond `413`. En cas de délai dépassé, seule une réponse `503` avec `annulationConfirmee` à vrai permet de réessayer immédiatement. Si la réponse se perd, vérifier les données avant toute nouvelle tentative.

La réponse `201` fournit la fiche et son adresse dans `Location`. Répéter avec une autre casse donne `409`. Une saisie incorrecte donne `400` et précise le champ si possible. Le serveur attribue l’identifiant. La démo accepte les adresses usuelles en caractères ASCII avec un domaine contenant un point.

Par défaut, le minimum est de 18 ans. Pour tester à 21 ans, lancer `BANQUE_AGE_MINIMUM=21 ./banque dev up`. Repasser à 18 avec `./banque dev up` sans cette variable. Le réglage vaut pour le lancement courant. Le jour est celui de Zurich. Pour une naissance le 29 février, le seuil est atteint le 1er mars hors année bissextile.

## Modifier et supprimer une fiche

Pour la Camille fictive créée ci-dessus, remplacer `ID` par son identifiant. Ouvrir sa fiche avec `curl -i` et copier la valeur de `ETag`, guillemets doubles compris, à la place de `"VERSION"`.

```sh
fiche='http://127.0.0.1:8080/api/clients/ID'
curl -i "$fiche"
version='"VERSION"'
curl -i -X PUT "$fiche" -H "If-Match: $version" -H 'Content-Type: application/json' \
  -d '{"nom":"Aubert","prenom":"Camille","email":"camille.test@example.org","dateNaissance":"1994-06-17"}'
```

La modification renvoie `200`. Répéter avec la même version donne `412`. Relire la fiche, vérifier son contenu et affecter la nouvelle valeur à `version` avant de la supprimer.

```sh
curl -i -X DELETE "$fiche" -H "If-Match: $version"
```

La suppression est définitive (`204`). L’e-mail redevient disponible. [Pourquoi vérifier la version](docs/choix-techniques.md#modifier-et-supprimer).

## Mots de passe locaux

`init` génère deux mots de passe distincts par environnement, ou importe les anciens accès locaux sans les supprimer. Les fichiers privés `.env.dev` et `.env.recette` restent en clair sur la machine, hors Git. Ne pas les partager ni les modifier à la main.

| Situation | Commande pour dev |
| --- | --- |
| Changer les deux mots de passe | `./banque dev rotate` |
| Fichier perdu ou rotation interrompue sur une base existante | `./banque dev reset` |

Ces commandes remplacent les accès dans PostgreSQL et dans le fichier, puis relancent l’application. Prévoir une courte coupure du profil choisi. Le volume reste en place. La récupération nécessite les droits Docker sur la machine de démo.

## Vérifier

Pour la suite complète, installer Google Chrome, Node.js 22 ou 24, npm, Git, OpenSSL, curl, ShellCheck et Gitleaks 8. Depuis la racine, lancer `./tests/verify.sh`. Le script installe Playwright dans un dossier temporaire et utilise des bases jetables.

- `./tests/profiles.sh` teste sur des bases jetables l’interface Angular, les cinq opérations, les erreurs, les profils, la rotation des accès et la reprise après panne.
- `./tests/verify.sh` ajoute les contrôles des scripts et des [règles de publication](AGENTS.md#contrôle-git-obligatoire).

![Refus d’une création avant l’accès à PostgreSQL](docs/apercu-coulisses.png)

## Explorer la maquette des coulisses

Après avoir téléchargé le dépôt, ouvrir [coulisses.html](docs/coulisses.html) dans un navigateur. Cliquer sur **Voir les coulisses**, puis choisir **Âge insuffisant**. Le trajet s’arrête avant la base.

Le [guide interactif](docs/guide.html) explique chaque étape. Les deux fichiers fonctionnent hors ligne.

[Exigences](PRD.md) · [Choix techniques](docs/choix-techniques.md) · [Sécurité](docs/securite.md) · [Décisions](decision.md)
