# Registre clients

Gérer les fiches d’une banque et suivre chaque requête d’Angular jusqu’à PostgreSQL.

**État actuel** — Angular et Spring Boot gèrent les cinq opérations sur les fiches. « Sous le capot » montre le dernier appel réel.

## Démarrer

Sur macOS ou Linux avec Python 3.11+, Docker Compose (testé avec 2.40.3) et BuildKit. Depuis la racine du dépôt, préparer les accès une seule fois et construire l’application.

```sh
./banque dev init
./banque recette init
./banque build
```

Lancer un environnement ou les deux. Chaque profil a ses trois conteneurs (web, Java et PostgreSQL), son réseau et son volume.

```sh
./banque dev up
./banque recette up
./banque dev logs
./banque recette logs
```

Les journaux doivent indiquer `clients_dev` et `clients_recette`. Les ports web et Java sont réservés à la machine locale. Utiliser des données fictives.

`./banque dev status` affiche les services. `./banque dev down` les arrête en conservant le volume. Remplacer `dev` par `recette` pour l’autre environnement. Relancer `./banque build` après un changement Java.

Pour mettre à jour uniquement l’interface, exécuter `./banque build-web` puis `./banque dev web` sur un profil lancé.

## Essayer Angular

1. Ouvrir [Développement](http://127.0.0.1:4200/) et cliquer sur chacune des deux Lina Morel. Comparer les e-mails et dates de naissance.
2. Appuyer sur Échap pour revenir au nom choisi. Sous 768 pixels de large, la fiche occupe tout l’écran.
3. Ouvrir [Recette](http://127.0.0.1:4201/). La liste est vide au premier démarrage.
4. Cliquer sur **Ajouter un client** et ouvrir **Sous le capot**. Essayer Camille Aubert, `camille.test@example.org`, née le 01.05.2015. Avec le minimum par défaut, la demande s’arrête à Spring Boot. PostgreSQL peut être « Disponible » et « Non sollicitée ». Cliquer sur **Vérifier maintenant** contrôle les services sans renvoyer la fiche.
5. Corriger la date en 01.05.1994. Après confirmation, **Rejouer le trajet** anime les étapes sans réécrire la fiche. **Voir la liste** relit le registre trié sans recharger la page.
6. Ouvrir la même fiche dans deux onglets. Modifier son e-mail dans le premier puis son prénom dans le second. Au refus, **Comparer les versions**, choisir les valeurs, **Reprendre la correction** et enregistrer. **Voir la fiche** actualise aussi la liste.
7. Cliquer sur **Supprimer** et vérifier le nom et l’e-mail. Annuler ou confirmer la suppression définitive. Si la fiche a changé, il faut la relire et confirmer à nouveau.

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

La réponse `201` fournit la fiche et son adresse dans `Location`. Répéter avec une autre casse donne `409`. Une saisie incorrecte donne `400` et précise le champ si possible. Le serveur attribue l’identifiant. La démo accepte les adresses usuelles en caractères ASCII avec un domaine contenant un point.

Par défaut, le minimum est de 18 ans. Pour tester à 21 ans, lancer `BANQUE_AGE_MINIMUM=21 ./banque dev up`. Repasser à 18 avec `./banque dev up` sans cette variable. Le réglage vaut pour le lancement courant. Le jour est celui de Zurich. Pour une naissance le 29 février, le seuil est atteint le 1er mars hors année bissextile.

`./tests/verify.sh` lance les tests unitaires lors de la compilation et les essais HTTP sur deux bases temporaires. Ne jamais utiliser de données réelles.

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

`init` génère deux mots de passe distincts par environnement, ou importe ceux du ticket #7 sans les supprimer. Les fichiers privés `.env.dev` et `.env.recette` restent en clair sur la machine, hors Git. Ne pas les partager ni les modifier à la main.

| Situation | Commande pour dev |
| --- | --- |
| Changer les deux mots de passe | `./banque dev rotate` |
| Fichier perdu ou rotation interrompue sur une base existante | `./banque dev reset` |

Ces commandes remplacent les accès dans PostgreSQL et dans le fichier, puis relancent l’application. Prévoir une courte coupure du profil choisi. Le volume reste en place. La récupération nécessite les droits Docker sur la machine de démo.

## Vérifier

Pour les tests dans Chrome, installer Google Chrome, Node.js 22 ou 24 et npm. Le script installe Playwright dans un dossier temporaire.

- `./tests/profiles.sh` teste sur des bases jetables l’interface Angular, les cinq opérations, les erreurs, les profils, la rotation des accès et la reprise après panne.
- `./tests/verify.sh` lance la suite de GitHub Actions avec Git, OpenSSL, ShellCheck et Gitleaks 8. Voir les [règles de publication](AGENTS.md#contrôle-git-obligatoire).

![Refus d’une création avant l’accès à PostgreSQL](docs/apercu-coulisses.png)

## Explorer la maquette des coulisses

Après avoir téléchargé le dépôt, ouvrir [coulisses.html](docs/coulisses.html) dans un navigateur. Cliquer sur **Voir les coulisses**, puis choisir **Âge insuffisant**. Le trajet s’arrête avant la base.

Le [guide interactif](docs/guide.html) explique chaque étape. Les deux fichiers fonctionnent hors ligne.

[Exigences](PRD.md) · [Les cinq étapes](https://github.com/YoannAbriel/registre-clients-banque/issues?q=is%3Aissue%20label%3A%C3%89tape%20sort%3Acreated-asc) · [Choix techniques](docs/choix-techniques.md) · [Sécurité](docs/securite.md) · [Décisions](decision.md)
