# Choix techniques du premier MVP

**Note de discussion du 19 décembre 2026** · [Périmètre produit](../PRD.md) · [Décisions](../decision.md)

**Recommandation** — Conserver PostgreSQL sous Docker. Les quatre champs du client tiennent dans une table. Le vrai test consiste à retrouver la fiche après un redémarrage, à garder la recette isolée et à pouvoir expliquer comment on l’a vérifié. PostgreSQL, MySQL et MariaDB conviennent tous les trois.

## Ce qui peut changer

| Statut | Choix | Quand le revoir |
| --- | --- | --- |
| Imposé par l’exercice | API REST Spring Boot, interface Angular, une entité et deux bases distinctes | Un changement de cadre ou de périmètre demanderait de clarifier le sujet avec le commanditaire. |
| Retenu par Yoann | Docker et finition soignée | Docker simplifie la démonstration sur une autre machine, au prix d’un prérequis pour l’évaluateur. Prévoir un démarrage documenté depuis un clone vierge. |
| Réexaminé à la demande de Yoann | PostgreSQL | Le choix initial reste la référence du dépôt. Le remplacer est encore peu coûteux avant l’écriture des migrations et des tests. |
| Proposé par l’agent | Langage Java, versions, Maven, bibliothèques de persistance, tests et organisation Angular | Confirmer au démarrage du code. Aucun serveur ni paquet Angular n’est encore installé dans le projet. |
| Facultatif | Intégration continue, documentation interactive, déploiement, environnements supplémentaires | Une fois le parcours complet reproductible en local, privilégier d’abord les tests automatiques à chaque modification. |

## Comparaison des bases

Une base **relationnelle** range les données en tables. Ici, chaque ligne représente une personne. SQL est le langage qui permet de lire et de modifier ces lignes. Une **transaction** permet de valider ensemble des changements ou de les annuler en cas d’erreur. Ces mécanismes sont courants. Aucun besoin du sujet ne justifie de départager les moteurs par un classement de performances.

Les trois candidats évoqués au départ sont détaillés en premier. Les autres lignes couvrent les principales alternatives pour cet exercice.

| Moteur | Atouts concrets | Coût ou limite pour ce MVP | Quand le choisir |
| --- | --- | --- | --- |
| [PostgreSQL](https://www.postgresql.org/docs/current/ddl-constraints.html) | [Type date sans heure](https://www.postgresql.org/docs/current/datatype-datetime.html), contraintes sur les champs et identifiant, transactions. Yoann connaît déjà le moteur. | Il faut démarrer un serveur, gérer les secrets et les volumes, attendre que la base soit prête. | **Choix recommandé** avec Docker, y compris pour tester une migration sur une base vierge. |
| [MySQL avec InnoDB](https://dev.mysql.com/doc/refman/8.4/en/innodb-introduction.html) | Moteur transactionnel adapté aux mêmes cinq opérations. Deux bases séparées sont possibles. | Même coût de démarrage que les autres serveurs. Changer implique de vérifier les scripts SQL, la génération des identifiants et les règles de comparaison de texte. | Si l’équipe cible travaille avec MySQL ou fournit un environnement prêt. |
| [H2](https://www.h2database.com/html/features.html) | Embarqué dans Java. Démarre vite. Deux fichiers persistants distincts peuvent satisfaire le sujet. | En mémoire, les données disparaissent à l’arrêt. Son mode de compatibilité PostgreSQL ne reproduit pas tout le moteur. | Si la priorité devient une démo Java sans serveur de base séparé. Pour tester PostgreSQL, utiliser PostgreSQL. |
| [MariaDB avec InnoDB](https://mariadb.com/docs/server/server-usage/storage-engines/innodb/innodb-storage-engine-introduction) | Autre moteur relationnel transactionnel bien adapté à ce modèle simple. | Service et volumes à gérer. Il faut vérifier son propre pilote et ses versions même si l’on connaît MySQL. | Si l’environnement de l’équipe est déjà fondé sur MariaDB. |
| [SQLite](https://www.sqlite.org/whentouse.html) | Chaque environnement peut tenir dans un fichier. Déploiement local léger. | Un seul écrivain simultané. [Pas de type date dédié](https://www.sqlite.org/datatype3.html). Il faut choisir une convention de stockage et adapter l’accès Java. | Pour une application locale autonome. Le volume du MVP ne pose pas de problème à lui seul. |
| [SQL Server](https://learn.microsoft.com/en-us/sql/linux/quickstart-install-connect-docker?view=sql-server-ver17) | Permet de reproduire les conventions d’une équipe équipée du moteur Microsoft. | Les conteneurs Linux officiels sont pris en charge sur processeur x86-64. Le Mac de développement utilise ARM64. | Si la cible l’impose et qu’une machine compatible est disponible. |
| [Oracle Database Free](https://www.oracle.com/database/free/) | Utile pour reproduire un schéma et des requêtes Oracle sans acheter une édition commerciale. | Apprentissage des outils et conventions Oracle, limites de l’édition gratuite. Le sujet n’utilise aucune particularité Oracle. | Si la compatibilité Oracle fait partie des critères d’évaluation. |
| [MongoDB](https://www.mongodb.com/docs/manual/core/schema-validation/) | Une fiche peut être enregistrée comme document avec un schéma de validation. | La flexibilité des documents apporte peu à quatre champs stables. L’accès aux données et les tests changeraient. | Si les fiches deviennent très hétérogènes ou fortement imbriquées. |

**Ce qui ferait changer la recommandation** — Une pile imposée par le commanditaire, l’impossibilité d’exécuter Docker ou un besoin d’application autonome. La pile technique interne de la mission est inconnue.

**Coût d’un changement ultérieur** — Avant le premier développement, modifier le choix dans le journal, les consignes et la documentation. Après développement, remplacer le pilote Java et l’image, adapter les migrations, les types, les identifiants et les tests. Si des données existent, prévoir leur transfert. Le contrat HTTP peut rester identique et Angular peut alors rester inchangé.

## Pile proposée et compromis

| Besoin | Proposition | Pourquoi et à quel prix |
| --- | --- | --- |
| Écrire et démarrer le serveur | Java 21 et Spring Boot 4.x maintenu avec Spring MVC | Le parcours requête, validation, réponse se lit facilement avec des accès classiques à la base. Java 25 est une autre option. Vérifier [les prérequis de la version exacte de Spring](https://docs.spring.io/spring-boot/system-requirements.html) et les correctifs au premier build. |
| Compiler et exécuter les tests | [Maven Wrapper](https://maven.apache.org/wrapper/) | Le dépôt fixe la version de Maven et fournit la commande `./mvnw verify`. Le fichier XML est verbeux. Gradle est une alternative si l’équipe le maîtrise déjà. |
| Isoler les responsabilités | Contrôleur HTTP, service métier, [repository Spring Data JPA](https://docs.spring.io/spring-data/jpa/reference/jpa/getting-started.html) | Le contrôleur reçoit la fiche, le service décide, le repository enregistre. JPA relie l’objet Java à une ligne SQL et réduit le code répétitif. Le SQL généré est moins visible qu’avec des requêtes explicites via JDBC. |
| Faire évoluer la table | [Flyway](https://docs.spring.io/spring-boot/how-to/data-initialization.html) avec une première migration SQL, validation du schéma par Hibernate | Même table construite en dev, recette et test. Une dépendance de plus, mais une création explicite et rejouable sur base vierge. Éviter deux mécanismes qui modifient le schéma en concurrence. |
| Décrire les échanges | Objets d’entrée et de sortie dédiés, validation des champs, erreurs [ProblemDetail](https://docs.spring.io/spring-framework/reference/web/webmvc/mvc-ann-rest-exceptions.html) | Le navigateur ne peut pas imposer l’identifiant d’une création. Quelques lignes de conversion en plus. Pour quatre champs, une conversion manuelle suffit. |
| Construire l’interface | Angular, TypeScript, [formulaires réactifs](https://angular.dev/guide/forms/reactive-forms), composants autonomes et styles propres au projet | Le formulaire garde son état après une erreur. Une seule page peut gérer la liste sans bibliothèque d’état supplémentaire. Des styles sur mesure demandent de tester le clavier et le mobile. |
| Construire Angular de façon reproductible | Candidat Angular 22 avec Node.js 24 à partir de 24.15, versions corrigées et verrouillées | La [matrice Angular](https://angular.dev/reference/versions) exclut le Node.js 20 installé sur le Mac pour cette branche. Une étape de construction Docker peut isoler Node sans modifier les autres projets. Vérifier les versions avant de les fixer. |
| Séparer les environnements | [Profils Spring](https://docs.spring.io/spring-boot/reference/features/profiles.html) et deux [projets Compose](https://docs.docker.com/compose/how-tos/project-name/) | Le profil choisit la connexion. Chaque projet a son service PostgreSQL, sa base, son compte, son volume et son secret. Deux démarrages successifs suffisent. Un profil seul ne garantit aucune séparation. |
| Vérifier le fonctionnement | JUnit, [Testcontainers PostgreSQL](https://java.testcontainers.org/modules/databases/postgres/) et tests Angular | Le test unitaire vérifie le seuil avec une date fixe, sans base. Le test d’intégration lance une base temporaire, plus lentement, et vérifie aussi le SQL. Aucun troisième environnement permanent à maintenir. |

Les versions citées sont des candidates. Les [contrôles de sécurité](securite.md) s’appliqueront au pilote, aux images, aux dépendances et aux outils effectivement retenus. Les identifiants de connexion seront injectés par [secrets Compose](https://docs.docker.com/compose/how-tos/use-secrets/) et les paramètres non secrets par [configuration externe](https://docs.spring.io/spring-boot/reference/features/external-config.html).

## Réponse courte pour l’entretien

> Je connaissais déjà PostgreSQL. J’ai comparé les options en regardant ce que je voulais prouver. Avec Docker, je peux utiliser le même moteur pour développer, vérifier la recette et lancer des tests sur une base temporaire. Ça me coûte le démarrage d’un service en plus. MySQL aurait aussi convenu. Le point important est de pouvoir montrer qu’un client créé en dev n’apparaît jamais en recette.
