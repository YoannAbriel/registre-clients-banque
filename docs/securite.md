# Revue de sécurité du 18 décembre 2026

Cette première revue porte sur la conception. Le dépôt ne contient encore ni application, ni dépendances déclarées, ni images à analyser. Les avis ci-dessous servent à choisir et vérifier les versions lors du développement. Ils ne prouvent aucune vulnérabilité dans le projet.

## Le risque principal de la démo

Sans authentification, toute personne qui atteint l'API peut lire, modifier ou supprimer les clients. Le dépôt peut être partagé pour une revue de code tout en gardant la démo locale. Utiliser uniquement des identités fictives et des adresses sous `example.org`. Aucun export de clientèle ni copie de données réelles.

| Risque | Mesure prévue | Vérification attendue |
| --- | --- | --- |
| Accès depuis le réseau | Publier uniquement sur la boucle locale de l'hôte, par exemple `127.0.0.1`. Garder PostgreSQL sur le réseau interne de Compose. Servir l'API sous la même origine que l'interface via un proxy. | Inspecter les ports avec `docker compose ps`. Vérifier qu'aucun service n'écoute sur toutes les interfaces de l'hôte. Tester aussi les origines web non prévues. |
| Secret dans le dépôt ou dans une image | Fournir les mots de passe par fichiers locaux exclus de Git et montés comme secrets Compose, accessibles uniquement aux services concernés. Exclure ces fichiers du contexte Docker. Aucun secret côté Angular. | Contrôler le diff, l'historique avec Gitleaks et le contexte de construction. Un secret manquant doit empêcher le démarrage. Révoquer et remplacer tout secret divulgué. |
| Confusion entre environnements | Séparer bases, volumes et comptes applicatifs à privilèges limités. Exiger un profil explicite. | Créer un client en dev, constater son absence en recette, puis vérifier sa présence au retour en dev. |
| Contournement du formulaire | Valider côté serveur les quatre champs, les longueurs, l'email, la date et le seuil. Limiter la taille des requêtes. Accepter uniquement les champs modifiables, sans identifiant imposé à la création. | Appeler directement l'API avec une date future, un champ invalide, une valeur trop longue et un âge juste sous le seuil. Vérifier le refus sans insertion. |
| Injection SQL ou de contenu actif | Utiliser des requêtes paramétrées. Afficher les champs clients comme du texte Angular. Éviter le HTML dynamique et les contournements de la protection Angular. | Tester un nom avec apostrophe et un texte contenant des balises. Vérifier que le navigateur ne crée aucun élément actif à partir des données. |
| Fuite dans les erreurs et les journaux | Renvoyer un statut HTTP, un code stable et le champ en erreur. Éviter les valeurs reçues, le SQL, les traces Java, les corps de requête et les informations personnelles dans les logs. | Vérifier réponses et journaux avec une adresse fictive repérable et une erreur de base simulée. |
| Dépendance vulnérable ou construction compromise | Verrouiller les versions, conserver le fichier de verrouillage npm, contrôler les images et les dépendances indirectes. Pour une future CI, limiter les permissions et épingler les actions tierces par SHA complet. | Reconstruire à partir d'un clone propre et appliquer la procédure ci-dessous. |

Le navigateur applique des règles de partage entre origines (CORS). Elles ne contrôlent pas les droits d'accès à l'API. Restreindre les origines et les types de contenu acceptés pour les écritures. Avant toute exposition distante, réexaminer notamment l'authentification, les autorisations par opération et par client, le chiffrement des échanges et la protection contre les abus.

## Avis à contrôler lors du choix des versions

Une CVE est un identifiant public de vulnérabilité. Le nom d'un produit seul ne suffit pas pour établir l'exposition. Vérifier le composant, la version et les conditions d'utilisation.

| Avis de l'éditeur | Conséquence pour ce projet |
| --- | --- |
| [pgJDBC, CVE-2026-134841](https://jdbc.postgresql.org/changelogs/2026-11-23-42.7.15-release/) | Le pilote qui relie Java à PostgreSQL pouvait mal interpréter du texte dans certaines expressions SQL. Dans la série 42.7, le correctif est en 42.7.15. Vérifier la version réellement résolue par Maven, même si Spring la choisit. |
| [Spring Boot, CVE-2026-59463](https://spring.io/security/cve-2026-59463/) | Divulgation possible avec WebFlux, Actuator et une configuration précise de sécurité anonyme. Ces fonctionnalités ne sont pas prévues dans la proposition Spring MVC. Correctifs libres en 4.2.1, 4.1.4 et 4.0.11 pour les branches correspondantes. |
| [Angular, CVE-2026-50557](https://github.com/advisories/GHSA-f3m7-gqxr-g87x) | Certaines structures de templates peuvent contourner la protection contre les scripts. Vérifier ensemble `@angular/core` et `@angular/compiler`. Correctifs en 21.2.15 pour la branche 21 et dès 22.0.0-rc.2 pour la branche 22. Utiliser une version stable maintenue et à jour. |
| [PostgreSQL, CVE-2026-116318](https://www.postgresql.org/support/security/CVE-2026-116318/) | Concerne la génération de sauvegardes par `pg_dump` en version 18 avant 18.7. Vérifier le client de sauvegarde si cette fonction est ajoutée. Le CRUD ordinaire ne passe pas par cet outil. |

## Procédure à appliquer dès le premier build

1. Inventorier les versions résolues de Java, Spring, du pilote SQL, d'Angular, de Node et des images. Vérifier la [compatibilité Angular et Node](https://angular.dev/reference/versions) et les [versions maintenues de PostgreSQL](https://www.postgresql.org/support/versioning/).
2. Contrôler le dépôt et son historique avec [Gitleaks](https://github.com/gitleaks/gitleaks). Examiner aussi manuellement le diff. Un détecteur peut manquer un mot de passe ordinaire.
3. Si les outils proposés sont retenus, examiner `./mvnw dependency:tree`, l'archive Java construite avec [Trivy](https://trivy.dev/docs/latest/coverage/language/java/), les paquets verrouillés avec `npm ci` puis `npm audit` et chaque image finale avec `trivy image`. Distinguer les outils de construction des bibliothèques livrées.
4. Pour chaque alerte, consigner la version, le chemin de dépendance, la condition d'exposition et le correctif. Corriger en priorité les failles graves applicables. Si une alerte reste ouverte, documenter le risque, la mesure temporaire et la date de réexamen avant livraison.
5. Relancer les tests et les analyses après correction, puis avant remise. Si la CI est adoptée, automatiser ces contrôles et envisager [Dependabot](https://docs.github.com/en/code-security/dependabot/dependabot-version-updates/configuring-dependabot-version-updates) pour proposer les mises à jour.

## Références de conception

- OWASP fournit une [grille de vérification applicative](https://owasp.org/www-project-application-security-verification-standard/) et des guides sur les [API REST](https://cheatsheetseries.owasp.org/cheatsheets/REST_Security_Cheat_Sheet.html), les [journaux](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html) et les [requêtes SQL](https://cheatsheetseries.owasp.org/cheatsheets/SQL_Injection_Prevention_Cheat_Sheet.html).
- Docker explique les [secrets Compose](https://docs.docker.com/compose/how-tos/use-secrets/) et la [publication des ports](https://docs.docker.com/engine/network/port-publishing/). Spring décrit la [configuration externe](https://docs.spring.io/spring-boot/reference/features/external-config.html).
- Angular documente la [sécurité des templates](https://angular.dev/best-practices/security) et GitHub le [durcissement des workflows](https://docs.github.com/en/actions/reference/security/secure-use).
