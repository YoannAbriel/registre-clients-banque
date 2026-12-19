# Choix techniques

**Spring Boot et Angular sont imposés.** Yoann a choisi Docker et PostgreSQL. Les bibliothèques et versions restent à confirmer.

## Pourquoi PostgreSQL ?

Yoann connaît déjà ce moteur. Avec Docker, on peut tester les mêmes requêtes en développement, en recette et sur une base temporaire. En contrepartie, il faut démarrer un service supplémentaire et gérer ses volumes.

Changer de moteur reste simple avant la première migration. Ensuite, il faudra adapter le pilote, les scripts et les tests. Angular peut rester inchangé si l’API garde le même contrat.

<details>
<summary>Comparer les huit moteurs</summary>

| Base | Atout | Limite pour le projet |
| --- | --- | --- |
| [PostgreSQL](https://www.postgresql.org/docs/current/ddl-constraints.html) | Contraintes, dates, moteur déjà connu | Serveur à démarrer |
| [MySQL](https://dev.mysql.com/doc/refman/8.4/en/innodb-introduction.html) | Transactions avec InnoDB | Même besoin de serveur, autre dialecte SQL |
| [MariaDB](https://mariadb.com/docs/server/server-usage/storage-engines/innodb/innodb-storage-engine-introduction) | Convient aux mêmes opérations | Pilote et versions à vérifier séparément |
| [H2](https://www.h2database.com/html/features.html) | Embarqué dans Java, stockage sur fichier possible | Le mode mémoire perd les fiches à l’arrêt |
| [SQLite](https://www.sqlite.org/whentouse.html) | Un fichier par environnement | Un seul écrivain à la fois |
| [SQL Server](https://learn.microsoft.com/en-us/sql/linux/quickstart-install-connect-docker?view=sql-server-ver17) | Utile en environnement Microsoft | Conteneurs Linux officiellement pris en charge sur x86-64, Mac de développement ARM64 |
| [Oracle Free](https://www.oracle.com/database/free/) | Compatibilité Oracle | Outillage supplémentaire sans besoin identifié |
| [MongoDB](https://www.mongodb.com/docs/manual/core/schema-validation/) | Documents flexibles | Peu d’intérêt pour quatre champs stables |

</details>

## Architecture proposée

Quand on clique sur « Ajouter », Angular envoie la fiche au **contrôleur** Java. Le **service** vérifie l’âge. Si la demande passe, le **repository** enregistre la fiche dans PostgreSQL.

| Outil envisagé | Rôle |
| --- | --- |
| Java 21, Spring Boot 4 et Maven Wrapper | Compiler le serveur et lancer les tests avec une version fixe de Maven. |
| Spring Data JPA et Flyway | Relier les objets Java aux lignes SQL et versionner le schéma. |
| Angular 22 et Node.js 24.15 ou compatible | Construire les formulaires. Vérifier la [compatibilité](https://angular.dev/reference/versions) avant installation. |
| JUnit et Testcontainers | Tester l’âge à date fixe, puis les requêtes sur PostgreSQL temporaire. |
| [Server-Timing](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Server-Timing) et [Actuator](https://docs.spring.io/spring-boot/reference/actuator/endpoints.html) | Transmettre les durées et vérifier la disponibilité des services. |
