# Consignes de travail

Avant toute modification, lire [les décisions](decision.md) et [la sécurité](docs/securite.md). Vérifier branche, dépôt distant et changements locaux. Préserver le travail en cours.

## Collaboration

- Répondre brièvement en français. Définir les sigles et expliquer les notions nouvelles à partir d’une action dans l’interface.
- Yoann décide du périmètre, des règles métier et de l’exposition des données. Présenter options, recommandation et compromis. Signaler les hypothèses et poursuivre les tâches indépendantes.
- Développer par petites étapes. Expliquer ce qui fonctionne, comment le montrer et ce qui reste à vérifier.

## Confidentialité de la copie publique

Ne pas publier les échanges, coordonnées, secrets ou le journal de travail. Toute publication exige une demande explicite.

## Avant chaque demande de fusion

- Faire relire le diff complet par trois agents indépendants, sans partager leurs conclusions avant la fin. Séparer qualité du code, comportements et bugs, puis sécurité et exploitation.
- Reproduire les problèmes, corriger et faire revoir les changements. Tester le parcours réel, les erreurs et les cas limites. Inclure le navigateur dès qu’une interface est concernée.
- Après validation, ouvrir une pull request vers `main`. Résumer les preuves et limites en français, sans demander à Yoann de relire le code. La publication directe du journal reste séparée.

### Contrôle Git obligatoire

- À chaque clone, installer le hook avec `install -m 755 .githooks/pre-push "$(git rev-parse --git-common-dir)/hooks/pre-push"`. Le réinstaller après modification. Ne jamais contourner le contrôle.
- Chaque agent écrit son propre avis favorable dans `$(git rev-parse --git-common-dir)/reviews/<commit>/<rôle>`. Première ligne attendue `APPROVED <commit-complet> <identifiant-agent>`. Utiliser `quality` pour le code, `functional` pour les comportements et `security` pour la sécurité.
- Le hook exige les trois avis et lance `./tests/verify.sh` sur le commit. Ajouter les tests de chaque fonctionnalité à cette suite. Attendre GitHub Actions au vert avant toute fusion. L’offre actuelle ne bloque pas le bouton de fusion sur GitHub.

## Livraison

Suivre le [PRD](PRD.md). Une entité client, cinq opérations Spring Boot et Angular, deux composants communicants minimum. Deux bases PostgreSQL sous Docker, âge configurable, aucun mot de passe dans Git. Démo locale fictive, sans authentification ni pagination.

- Tester l’âge à date fixe, les erreurs, les cinq routes, la persistance et l’isolation des profils.
- Vérifier clavier, mobile, ordinateur, libellés, états vide et chargement, ajout sans rechargement et saisie conservée après erreur.
- Contrôler maintenance, versions effectives et alertes de chaque dépendance et image. Documenter les commandes dans le README dès que l’application existe.
- Vérifier les liens internes et le contenu du commit. Réutiliser les outils disponibles. Rapporter uniquement les vérifications effectuées.
