# Décisions de conception

Cette copie de présentation reprend les sources et les tests du projet. L’historique de travail, les échanges et les tickets restent privés. Les numéros dans les documents renvoient aux étapes du développement.

| Question | Décision | Comment la vérifier |
| --- | --- | --- |
| Comment isoler les données ? | Une base et un volume Docker par profil. | Ouvrir Dev puis Recette. Seul Dev contient des exemples au premier démarrage. |
| À quel moment contrôler l’âge ? | À la création et si la date de naissance change. Seuil configurable de 18 ans par défaut. | Essayer la création d’une fiche trop jeune. Le serveur refuse avant l’accès à la base. |
| Comment éviter les doublons ? | Une adresse e-mail unique, sans distinction de casse. | Réutiliser une adresse avec une majuscule. La saisie est conservée après le refus. |
| Et si deux personnes modifient la même fiche ? | Le serveur vérifie la version avant de modifier ou supprimer. | Ouvrir deux onglets, enregistrer dans le premier, puis essayer une autre correction dans le second. |
| Que montre « Sous le capot » ? | Les durées mesurées et une animation qui illustre les étapes. | Cliquer sur « Rejouer le trajet ». Le ralenti conserve les mesures sans renvoyer la demande. |

[Essai en deux minutes](README.md#essai-en-deux-minutes) · [Choix techniques](docs/choix-techniques.md) · [Travail avec l’IA](docs/ia/README.md)
