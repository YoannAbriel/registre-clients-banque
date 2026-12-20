# Sécurité de la démo

**Accès local uniquement.** Sans authentification, toute personne qui atteint l’API peut modifier les fiches. Utiliser des données fictives et des adresses sous `example.org`.

## Contrôles avant livraison

- [ ] **Réseau.** Vérifier avec `docker compose ps` que seule la boucle locale est publiée. Garder PostgreSQL sur le réseau interne. Restreindre origines et types de contenu.
- [ ] **Secrets.** Garder les fichiers `.env.dev` et `.env.recette` hors Git et hors compilation. [Compose](https://docs.docker.com/reference/compose-file/secrets/) monte uniquement le mot de passe applicatif dans Spring Boot. Vérifier le refus de démarrage sans secret. Relire le diff et scanner l’historique avec [Gitleaks](https://github.com/gitleaks/gitleaks). Remplacer tout secret divulgué.
- [ ] **Isolation.** Exiger un profil explicite. Séparer comptes à droits limités, bases et volumes. Vérifier qu’aucune fiche ne passe de dev à recette.
- [ ] **Entrées.** Limiter la taille des requêtes. Tester directement les quatre champs, l’âge et les identifiants imposés. Utiliser des requêtes paramétrées et afficher les données comme texte.
- [ ] **Confidentialité.** Provoquer une erreur. Contrôler réponses, journaux et coulisses. Exclure données personnelles, corps des requêtes, secrets, SQL et traces Java.
- [ ] **Dépendances.** Vérifier versions maintenues, pilote et bibliothèques indirectes avec `./mvnw dependency:tree`. Lancer `npm ci`, `npm audit` et [Trivy](https://trivy.dev/docs/latest/coverage/language/java/) sur l’archive Java et les images. En intégration continue, limiter les permissions et figer les actions tierces.

## Disponibilité du #18

Volet ouvert, Angular lit `GET /api/sante` toutes les 10 secondes ou sur demande. Nginx cible uniquement le groupe PostgreSQL d’Actuator, sans transmettre le corps ni les paramètres. Seul le statut est publié. Une réponse de Spring Boot confirme que le serveur est joignable. Sans réponse exploitable, la base reste d’état inconnu.

## Modification et suppression du #15

Nginx transmet `PUT` en JSON et `DELETE` sur une fiche identifiée. Spring Boot contrôle la version. Après une réponse perdue, la carte propose une lecture sans répéter l’écriture. La comparaison reste dans la carte, hors des mesures.

Le 20 décembre 2026, aucun changement de dépendance. Les deux contrôles `npm audit` sont vierges. Trivy retrouve les 5 alertes de l’image web et les 6 de l’image Java décrites ci-dessous.

## Création et coulisses des tickets #14 et #17

Le 20 décembre 2026 sur Mac ARM64, `npm audit` et Trivy ne signalent rien sur le verrouillage Angular avec Forms 22.3.4, Standard Schema 1.1.0 et Zod 4.6.7. Les images conservent 5 alertes côté web et 6 côté Java. Refaire les contrôles avant remise.

Nginx autorise en plus la création JSON sur `/api/clients`, avec une limite de 16 Kio. Aucune relance automatique de l’écriture. Le volet garde en mémoire uniquement la route générique, l’état et les mesures du dernier appel. Il fonctionne sans accès au moteur Docker.

## Interface du ticket #13

Le 20 décembre 2026 sur Mac ARM64, `npm audit` ne signale rien pour les deux fichiers de verrouillage (Angular 22.3.4 et Playwright Core 1.66.1). Trivy 0.77.0 relève encore des alertes sur les images.

- Compilation Node.js 24.24.0 Alpine, 32 alertes distinctes dont 23 élevées. Utiliser les dépendances verrouillées, sans scripts d’installation ni accès à la base. Seuls les fichiers web passent dans l’image finale.
- Nginx 1.30.9 Alpine, 5 alertes BusyBox dont 2 élevées (CVE-2026-124747 et CVE-2026-38754). La sonde utilise une adresse HTTP locale fixe. Le conteneur tourne sans privilèges, sans secret et en lecture seule, sauf fichiers temporaires.

Au #13, Nginx transmettait les lectures du registre à Java. Les ports Java locaux restent accessibles pour les cinq opérations. Avant remise, reconstruire sans cache, relancer `trivy image --scanners vuln banque-web:local` et contrôler les correctifs Alpine.

## Lecture du ticket #9

Le 19 décembre 2026 sur Mac ARM64, les deux modules [Flyway 12.11.0](https://github.com/flyway/flyway/releases/tag/flyway-12.11.0) suivent la version gérée par Spring Boot. Aucun avis GitHub trouvé pour ces versions. Trivy 0.77.0 ne signale rien sur les 70 entrées de l’arbre Maven converti en CycloneDX. Les six alertes système de l’image Java du #7 persistent.

Le serveur écoute sur la boucle locale. Le compte applicatif possède le schéma `registre` pour le migrer au démarrage. En production, séparer les droits de migration de ceux de lecture. Les réponses interdisent la mise en cache et les erreurs de lecture ne reproduisent ni la requête ni la trace Java.

## Accès locaux du ticket #8

Une personne qui contrôle Docker peut réinitialiser les deux comptes par la connexion locale de PostgreSQL. Limiter cet accès à la machine de démo. Ne pas exporter les conteneurs, qui peuvent contenir les secrets. Les commandes [de rotation et de récupération](../README.md#mots-de-passe-locaux) utilisent [psql](https://www.postgresql.org/docs/18/app-psql.html) sans placer les mots de passe dans les arguments.

## Image PostgreSQL du ticket #6

Le 19 décembre 2026, Trivy 0.77.0 a relevé 70 identifiants distincts sur `postgres:18.7-alpine` (ARM64), dont 1 critique et 31 élevés. Ces alertes concernent les outils de l’image.

- `gosu` embarque Go 1.24.6, visé par [CVE-2025-68121](https://pkg.go.dev/vuln/GO-2026-4337). Démarrer directement avec l’utilisateur système `postgres` évite son exécution.
- BusyBox 1.38.0-r9 est concerné notamment par CVE-2026-124747. Le démarrage ne télécharge aucun fichier par FTP.

Ces composants restent présents. Avant remise, rechercher une image corrigée, actualiser son empreinte dans `compose.yaml`, relancer le test et `trivy image --scanners vuln "$(docker compose config --images db)"`.

## Serveur du ticket #7

Le 19 décembre 2026, Trivy 0.77.0 sur Mac ARM64. Aucun signalement sur les 68 entrées de l’arbre Maven converti en inventaire CycloneDX, tests compris. Le scan direct de l’image n’identifie que 21 composants Java.

- Spring Boot 4.2.1 corrige [CVE-2026-59463](https://spring.io/security/cve-2026-59463/). Pilote PostgreSQL 42.7.15, Spring Framework 7.1.1 et Tomcat 11.0.30 vérifiés dans l’archive.
- Image Java finale après mise à jour Alpine, 6 alertes distinctes dont 3 élevées sur BusyBox et SQLite. La sonde appelle une adresse locale fixe. Aucun accès FTP ni usage de la console SQLite.
- Image de compilation Maven, 188 alertes distinctes dont 6 élevées. Seule l’archive Java passe dans l’image finale. Aucun secret de base fourni à la compilation.

Avant remise, refaire le build sans cache, actualiser les images et relancer `trivy image --scanners vuln banque-clients:local`. Contrôler aussi la plateforme de livraison.

## Avis suivis

Première revue du 18 décembre 2026.

| Composant | Point à contrôler |
| --- | --- |
| [pgJDBC](https://jdbc.postgresql.org/changelogs/2026-11-23-42.7.15-release/) | CVE-2026-134841 corrigée en 42.7.15 sur la branche 42.7. |
| [Spring Boot](https://spring.io/security/cve-2026-59463/) | CVE-2026-59463 concerne certaines configurations WebFlux avec Actuator. |
| [Angular](https://github.com/advisories/GHSA-f3m7-gqxr-g87x) | CVE-2026-50557 concerne le compilateur et le cœur d’Angular. |
| [PostgreSQL](https://www.postgresql.org/support/security/CVE-2026-116318/) | CVE-2026-116318 concerne `pg_dump` 18 avant 18.7. |

Pour chaque alerte, noter version, origine, exposition et correctif. Prioriser les failles graves applicables. Si une alerte reste ouverte, préciser la mesure temporaire et la date de réexamen. Relancer les contrôles après correction et avant remise.
