# Consignes de travail

Avant toute modification, lire [les décisions](decision.md) et [la sécurité](docs/securite.md). Vérifier branche, dépôt distant et changements locaux. Préserver le travail en cours.

## Collaboration

- Répondre brièvement en français. Définir les sigles et expliquer les notions nouvelles à partir d’une action dans l’interface.
- Yoann décide du périmètre, des règles métier et de l’exposition des données. Présenter options, recommandation et compromis. Signaler les hypothèses et poursuivre les tâches indépendantes.
- Développer par petites étapes. Expliquer ce qui fonctionne, comment le montrer et ce qui reste à vérifier.

## Confidentialité de la copie publique

Ne pas publier les échanges, coordonnées, secrets ou le journal de travail. Toute publication exige une demande explicite.

## Livraison

Suivre le [PRD](PRD.md). Une entité client, cinq opérations Spring Boot et Angular, deux composants communicants minimum. Deux bases PostgreSQL sous Docker, âge configurable, aucun mot de passe dans Git. Démo locale fictive, sans authentification ni pagination.

- Tester l’âge à date fixe, les erreurs, les cinq routes, la persistance et l’isolation des profils.
- Vérifier clavier, mobile, ordinateur, libellés, états vide et chargement, ajout sans rechargement et saisie conservée après erreur.
- Contrôler maintenance, versions effectives et alertes de chaque dépendance et image. Documenter les commandes dans le README dès que l’application existe.
- Vérifier les liens internes et le contenu du commit. Réutiliser les outils disponibles. Rapporter uniquement les vérifications effectuées.
