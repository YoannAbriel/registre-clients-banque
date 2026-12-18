# Consignes de travail

Lire [decision.md](decision.md) et [la revue de sécurité](docs/securite.md) avant de modifier ce projet. Vérifier la branche, le dépôt distant et les changements locaux. Préserver le travail en cours.

## Travailler avec Yoann

- Répondre en français. Expliquer chaque notion nouvelle avec un exemple du projet, en partant d'une action dans l'interface. Définir les sigles à leur première utilisation.
- L'agent développe et vérifie. Yoann arbitre les choix qui changent le périmètre, le comportement métier ou l'exposition des données. Présenter alors les options, une recommandation et sa contrepartie.
- Avancer sur les tâches indépendantes. Identifier les hypothèses et les choix d'implémentation de l'agent. Ne jamais attribuer à Yoann une décision qu'il n'a pas prise.
- Privilégier des changements courts, lisibles et faciles à défendre en entretien. À la fin d'une étape, expliquer ce qui fonctionne, comment le démontrer et quelles limites subsistent.

## Confidentialité de la copie publique

Ne pas publier les échanges, coordonnées, secrets ou le journal de travail. Toute publication exige une demande explicite.

## Respecter le sujet

- Une seule entité client, avec nom, prénom, email et date de naissance. Spring Boot doit permettre de lister, consulter, créer, modifier et supprimer. Traiter les erreurs de façon cohérente.
- Même application pour `dev` et `recette`, avec deux bases PostgreSQL distinctes sous Docker. Rendre l'âge minimum à la création configurable sans recompilation. Aucun mot de passe dans Git.
- Angular doit afficher la liste et permettre l'ajout. Au moins deux composants communiquent. Soigner le rendu sur mobile et ordinateur, le clavier, les libellés et les états vide, chargement, erreur et succès.
- Authentification et pagination hors périmètre. Utiliser des données fictives et limiter l'accès à la machine locale. Ne présenter aucune configuration de démonstration comme prête pour une banque.

## Vérifier avant de livrer

- Pour le code, exécuter les vérifications adaptées au changement et indiquer les résultats réels. Mettre les commandes reproductibles dans le README dès que l'application existe.
- Tester les limites d'âge à date fixe, les requêtes invalides, les cinq opérations HTTP, la persistance PostgreSQL et l'isolation des profils. Vérifier dans le navigateur qu'un ajout actualise la liste sans rechargement et qu'une erreur conserve la saisie.
- Pour chaque nouvelle dépendance ou image, vérifier la maintenance, les avis de sécurité et les versions effectivement utilisées. Suivre [la procédure de sécurité](docs/securite.md). Ne déclarer aucun contrôle réussi sans l'avoir exécuté.
- Pour les changements documentaires, vérifier les liens internes, le diff et les fichiers inclus dans le commit. Éviter d'ajouter un outil si les commandes existantes suffisent.
