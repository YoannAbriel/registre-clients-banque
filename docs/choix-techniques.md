# Choix techniques

**Spring Boot et Angular sont imposés.** Yoann a choisi Docker et PostgreSQL. Le serveur utilise Java 21 et Spring Boot 4.2.1.

## Ouvrir une fiche dans Angular

Un clic sur une ligne déclenche une nouvelle lecture. La fiche reflète alors les données du serveur au moment du clic.

```mermaid
flowchart LR
    L[Liste] -->|Identifiant choisi| P[Page Angular]
    P --> S[Service Angular]
    S -->|GET| W[Serveur web Nginx]
    W --> B[Spring Boot]
    B <--> D[(PostgreSQL)]
    B -->|Réponse| W
    W --> S
    S --> P
    P -->|Données| F[Fiche]
```

| Option | Avantage | Limite |
| --- | --- | --- |
| **Azur** | La ligne bleue reprend la couleur de la fiche. | Il faut un autre repère pour la sélection. On ajoute une barre et une indication pour lecteur d’écran. |
| Sapin | Identité visuelle plus classique | Yoann préfère le bleu pour la présentation. |
| **Fiche à droite, plein écran sur mobile** | On garde la liste sur grand écran et la place pour lire sur téléphone. | Prévoir le retour au nom sélectionné. |
| Page dédiée | Lien direct vers chaque fiche | On perd la liste de vue. |
| **Conteneur web séparé** | Reconstruire l’interface indépendamment du serveur | Un service de plus à configurer par environnement. |
| Fichiers servis par Spring Boot | Une seule application à lancer avec la base | Dans cette configuration, chaque changement visuel impose de reconstruire son image. |

**Vérifié dans Chrome** — En dev, les deux Lina Morel ont des identifiants différents. Entrée ouvre la fiche choisie (12.04.1998 ou 05.11.1989). Échap revient au nom. Si la fiche a disparu, la liste se recharge avec un message.

**À dire** — « La liste indique quelle personne j’ai choisie. La page demande sa fiche à Spring Boot, puis transmet la réponse au composant qui l’affiche. »

## Ajouter sans recharger la page

Pour le #14, Yoann veut garder le formulaire et les coulisses utilisables ensemble. La grande carte masque le registre flouté. Fermer le volet garde les champs. Fermer la carte demande confirmation uniquement si les valeurs ont changé.

Parcours de l’enregistrement. La carte bloque un deuxième envoi pendant l’attente.

```mermaid
flowchart LR
    F[Formulaire] -->|Quatre champs| P[Carte Angular]
    P -->|POST via Nginx| S[Spring Boot]
    S -->|201 · Créé| A[Confirmation]
    A -->|Fermer la carte| L[Relire la liste triée]
    S -->|400 ou 409 · Refus| C[Garder la saisie et cibler le champ]
    P -->|Réponse perdue| V[Vérifier la liste avant tout nouvel envoi]
```

| Option | Avantage | Limite |
| --- | --- | --- |
| **Carte et volet dans la même fenêtre** | On suit la demande en bas pendant la saisie. | Sur mobile, les champs doivent défiler indépendamment du volet. |
| Panneau de droite | La liste reste consultable. | Moins de largeur pour le formulaire et risque de quitter la saisie par erreur. |
| [Formulaire réactif](https://angular.dev/guide/forms) | Le code suit les champs, les erreurs et les modifications. Facile à tester et à réutiliser au #15. | Plus de code au départ. |
| Règles dans le HTML | Rapide pour quatre champs. | Les tests des corrections dépendent davantage de l’écran. |
| Relire la liste après création | PostgreSQL garde la main sur le tri des noms accentués. | Un appel de plus. Si la lecture échoue, proposer de la relancer sans recréer le client. |
| Insérer la réponse dans la liste locale | Affichage immédiat après confirmation. | Angular doit reproduire le tri du serveur. |

**Vérifié côté serveur** — Deux envois simultanés avec la même adresse créent une seule fiche. Les tests sur bases temporaires passent aussi avec les seuils de 18 et 21 ans.

**Après succès** — La confirmation reste au-dessus du volet. Fermer la carte déclenche la lecture de la liste. Si la réponse de création se perd, le bouton de vérification recherche l’adresse sans renvoyer la création.

**À dire** — « Le formulaire garde la saisie. La carte envoie les quatre champs. Si le serveur refuse l’adresse, je peux la corriger sans tout retaper. »

## Signaler les champs vides

À l’ajout et à la modification (#16).

```mermaid
flowchart LR
    A[Enregistrer] --> B{Tous les champs remplis ?}
    B -->|Non| C[Un message sous chaque champ vide]
    C --> D[Curseur dans le premier champ vide]
    B -->|Oui| E[Spring Boot vérifie les règles métier]
```

| Option | Avantage | Limite |
| --- | --- | --- |
| **Tous les champs vides à la fois** | On voit en une fois ce qui manque. | Chaque message doit disparaître indépendamment. |
| Un seul à la fois | Un seul message à lire. | Plusieurs clics pour découvrir les autres oublis. |

**Vérifié dans Chrome** — Effacer le prénom et la date puis enregistrer affiche deux messages. Renseigner le prénom laisse celui de la date. Aucun envoi tant qu’un champ manque.

**À dire** — « Le formulaire montre tout de suite ce qui manque. Le serveur vérifie toujours les quatre champs, même si la demande vient d’un autre outil. »

## Suivre le dernier appel

```mermaid
flowchart LR
    A[Angular] --> N[Nginx]
    N --> S[Spring Boot]
    S -->|Si nécessaire| B[(PostgreSQL)]
    S -->|Server-Timing| N
    N -->|Réponse et durée du proxy| A
    A -->|Durée mesurée| V[Animation du trajet]
    V -->|Rejouer| R[Ralenti local]
```

| Option | Avantage | Limite |
| --- | --- | --- |
| **Mesures dans la réponse** | Un appel suffit. Chaque demande a son propre chronomètre. | Les étapes internes arrivent avec la réponse. Une coupure peut les masquer. |
| Flux d’événements séparé | Suivre une opération longue en direct | Il faut relier chaque événement au bon appel et gérer les reconnexions. |
| **Animation à la durée mesurée** | La boule atteint chaque service avant son passage au vert. | Un appel très court tient en une seule image. |
| Ralenti systématique | Chaque étape est visible. | Un appel rapide semble durer plus d’une seconde. |

**Vérifié** — En démo isolée, un appel de 435 ms donne trois segments de 145 ms. Seul le total est chronométré par le navigateur. Les intervalles sont illustratifs car les durées internes se recouvrent. Un refus d’âge à la création arrête la boule avant PostgreSQL.

**À dire** — « Le résultat arrive tout de suite. La boule rejoue le trajet dans le temps mesuré. Pour le voir au ralenti, je clique sur Rejouer sans renvoyer la demande. »

## Distinguer un refus d’une panne

Dans « Sous le capot », une seule requête suffit. Spring Boot teste sa connexion à PostgreSQL et renvoie son état.

```mermaid
flowchart LR
    A[Enregistrer] --> B[Dernier trajet]
    C[Toutes les 10 secondes ou Vérifier maintenant] --> D{Spring Boot répond ?}
    D -->|Oui| E[Lire le résultat du contrôle PostgreSQL]
    D -->|Non| F[État de la base inconnu]
```

| Option | Avantage | Limite |
| --- | --- | --- |
| **États sur les icônes** | La carte garde sa place. | Séparer les libellés « Disponible » et « Non sollicitée ». |
| Ligne séparée | L’état actuel se distingue du dernier trajet. | Moins de hauteur pour le formulaire. |
| **Contrôle automatique et bouton** | Vérifier une reprise immédiatement, sans renvoyer la fiche. | Éviter deux contrôles simultanés. |
| Automatique seul | Un bouton de moins. | Jusqu’à 10 secondes avant le prochain contrôle. |

**Vérifié en recette jetable** — La création d’une fiche de mineur renvoie le même refus (400) avec PostgreSQL démarré ou arrêté. Base arrêtée, Spring Boot répond encore mais la lecture des fiches échoue (503).

**À dire** — « Le trajet montre ce que mon clic a utilisé. Le contrôle indique ce qui répond à l’heure affichée. Si le serveur ne répond plus, je ne peux pas conclure que la base est en panne. »

## Comprendre le p99

Le p99 mesure l’aller-retour côté navigateur. Le compteur avance pour chaque réponse retenue, y compris un refus. Les contrôles de santé, les relectures de vérification, les animations et les appels sans réponse ne comptent pas.

```mermaid
flowchart LR
    A[Réponse client] --> B[Garder les 100 dernières durées]
    B --> C{100 mesures ?}
    C -->|Non| D[Afficher le compteur]
    C -->|Oui| E[Trier une copie et lire la 99e valeur]
```

| Choix à comparer | Avantage | Limite |
| --- | --- | --- |
| Temps du navigateur | Représente l’attente de la réponse. | Inclut le réseau. |
| Ajouter un p99 Spring Boot | Aide à situer une lenteur. | Certaines réponses n’ont pas de mesure serveur. |
| 100 lectures de démonstration | Atteindre le seuil sans modifier les fiches. | Décrit surtout la lecture de la liste. |
| Actions courantes | Reflète l’usage de la session. | Le compteur peut rester sous 100. |
| **Mémoire de la page** | Aucune durée conservée après rechargement. | Le compteur repart à zéro. |
| Stockage de session | Résiste au rechargement. | Nécessite de gérer la remise à zéro. |

**Vérifié dans Chrome** — Sur 100 lectures locales de la liste, médiane de 16,3 ms, p99 de 24,2 ms et maximum de 52,3 ms. Calcul à partir des durées affichées, hors de l’application. Les résultats varient selon la machine.

**À dire** — « Sur ces 100 lectures, 99 ont pris au plus 24,2 ms. La plus lente a pris 52,3 ms. Je garde le dernier appel à part pour expliquer où le temps a été passé. »

## Modifier et supprimer

```mermaid
flowchart LR
    A[Deux onglets lisent Lina en version 1] --> B[Le premier corrige son e-mail]
    B --> C[(PostgreSQL passe à la version 2)]
    C --> D[Le second tente de supprimer la version 1]
    D --> E[412 · Relire la fiche]
    E -->|Confirmer sur la version 2| F[204 · Fiche supprimée]
```

| Choix | Avantage | Limite |
| --- | --- | --- |
| **Vérifier la version à l’écriture** | Une seule correction concurrente passe. PostgreSQL incrémente la version même pour une correction directe. | Le formulaire doit renvoyer la version lue et gérer un refus. |
| Accepter le dernier envoi | Plus simple | Un ancien onglet peut effacer une correction récente. |
| **Supprimer définitivement** | L’adresse est réutilisable immédiatement. | Aucune annulation après confirmation. |
| Archiver | Restauration possible | Il faut gérer les données conservées et les conflits d’adresses. |

**Essai vérifié** — Sur deux Lina Morel fictives, corriger la première puis supprimer la seconde conserve la correction. Une nouvelle fiche peut reprendre l’adresse libérée avec son propre identifiant.

**Test dans Chrome** — Un onglet corrige l’e-mail de Lina, l’autre son prénom. Après le refus (412), Angular propose le nouveau prénom et l’e-mail du serveur. On peut changer chaque choix avant d’enregistrer. Une suppression périmée impose aussi une relecture. Seule une nouvelle confirmation supprime la fiche (204).

| Interface du #15 | Avantage | Alternative et compromis |
| --- | --- | --- |
| « Supprimer » en bas de la fiche | L’action reste visible, à distance de « Modifier ». | Un menu la rend plus discrète et ajoute un clic. |
| Comparer côte à côte les seuls champs différents | On garde la saisie et on voit ce qui a changé avant de réessayer. | Recharger après confirmation est plus simple mais perd la saisie. |
| Garder le résultat et « Sous le capot » jusqu’au clic | On peut expliquer le dernier appel à son rythme. | Revenir directement à la liste est plus rapide mais peut remplacer la mesure par celle du chargement. |

**À dire** — « L’identifiant me dit quelle fiche je modifie. La version me dit si elle a changé depuis que je l’ai ouverte. La base vérifie les deux au moment d’écrire. »

## Créer une fiche

```mermaid
flowchart LR
    A[Formulaire ou curl] -->|POST| B[Contrôleur]
    B -->|Quatre champs valides| C[Service]
    B -->|Champ incorrect| E[400]
    C -->|Trop jeune| E
    C -->|Âge accepté| D[(PostgreSQL)]
    D -->|Adresse libre| F[201 et identifiant]
    D -->|Adresse utilisée| G[409]
```

| Choix | Avantage | Limite ou alternative |
| --- | --- | --- |
| Seuil au démarrage | Même règle pour toutes les demandes, même sans Angular | Il faut relancer le serveur. Un contrôle dans Angular seul laisserait passer les appels directs. |
| Index unique sur l’e-mail en minuscules | Deux créations simultanées ne peuvent pas enregistrer la même adresse. La casse saisie est conservée. | Un index supplémentaire à maintenir. Vérifier par une lecture avant insertion laisserait un intervalle entre les deux opérations. |

**Essai** — [Créer Camille](../README.md#créer-une-fiche), puis réessayer avec des majuscules. Sur base jetable, une seule des deux demandes concurrentes aboutit.

**À dire** — « Le service vérifie l’âge avant d’écrire. Pour l’unicité, je laisse la base décider au moment de l’insertion, car deux requêtes peuvent arriver ensemble. »

## Lire une fiche

```mermaid
flowchart TD
    F["Au démarrage · Flyway"] -->|Scripts encore à appliquer| P[(PostgreSQL)]
    N["Navigateur · GET /api/clients/id"] --> C["Contrôleur · vérifier le format de l’identifiant"]
    C -->|UUID valide| S["Service · demander la fiche"]
    C -->|Format incorrect| E["400"]
    S --> R["Repository · JdbcClient prépare la requête"]
    R -->|Recherche par identifiant| P
    P -->|Une ligne| O["200 · fiche"]
    P -->|Aucune ligne| A["404 · fiche absente"]
```

**À dire en entretien** — « J’ai deux clientes qui s’appellent Lina Morel. Leur nom sert à les classer. Leur UUID, un identifiant unique, me permet de retrouver la bonne personne. Je peux le montrer en ouvrant les deux fiches et en comparant leurs adresses e-mail. »

| Choix | Avantage | Limite ou raison de changer |
| --- | --- | --- |
| **[JdbcClient](https://docs.spring.io/spring-framework/reference/data-access/jdbc/core.html)** | Pour une table, deux requêtes SQL suffisent. Je vois où le tri se fait et l’identifiant est passé en paramètre. | Chaque nouvelle recherche demande du SQL à maintenir. |
| [Spring Data JPA](https://docs.spring.io/spring-data/jpa/reference/jpa/getting-started.html) | Génère les opérations courantes à partir d’objets Java. Utile si les relations se multiplient. | Il faut comprendre le SQL produit et le chargement des objets liés. |
| **[Flyway](https://documentation.red-gate.com/flyway/flyway-concepts/migrations/versioned-migrations)** | Enregistre les scripts appliqués. La table existe dans les deux bases, les exemples uniquement en dev. | Une évolution exige un nouveau script. Pour annuler un changement, il faut prévoir la correction. |
| [Liquibase](https://docs.liquibase.com/concepts/changelogs/changeset.html) | Décrit les changements en SQL ou en formats structurés. Intéressant pour plusieurs moteurs. | Davantage de conventions à apprendre pour une seule table PostgreSQL. |
| **[Tri dans PostgreSQL](https://www.postgresql.org/docs/18/queries-order.html)** | Même ordre pour tous. Les noms suivent les [règles du français suisse](https://www.postgresql.org/docs/18/collation.html), puis le prénom et l’UUID départagent les homonymes. | Le serveur trie à chaque lecture. Un grand registre justifierait de mesurer le coût et d’étudier un index. |
| Tri dans Angular | L’utilisateur peut changer de colonne sans recharger une petite liste. | Chaque autre consommateur doit refaire ce travail. Il faut disposer de toute la liste pour la trier. |

**À montrer** — [Comparer dev et recette](../README.md#lire-les-fiches). Une liste vide donne `200` avec `[]`. Une fiche absente donne `404`. Une base indisponible donne `503`, car le serveur ne peut pas savoir si la fiche existe.

## Démarrer depuis un clone neuf

```mermaid
flowchart LR
    A[Cloner main] --> B[Contrôler les ports et les volumes puis construire les images]
    B --> C[Générer les accès locaux]
    C --> D[Lancer dev et recette]
    D --> E[Créer une fiche par profil]
    E --> F[Arrêter puis relancer]
    F --> G[Comparer les listes et les identifiants]
```

| Options du #20 | Avantage | Limite |
| --- | --- | --- |
| **Un bloc de cinq commandes** | Chaque étape est visible. | Distinguer la première installation des relances. |
| Une commande unique | Moins de saisie. | Le lanceur doit gérer les installations partielles. |
| **Ports fixes** | Les liens du guide restent valables. | Détecter les conflits avant de toucher aux services. |
| **Volume lié au dossier** | Une autre copie ne peut pas reprendre les accès après un arrêt. | Conserver le dossier et confirmer la reprise des anciens volumes sans étiquette. |
| Nom du projet seul | Le dossier peut changer. | Deux copies portant le même nom peuvent partager les fiches par erreur. |
| Copie isolée et ports libres | Deux copies peuvent cohabiter. | Lire les adresses au lancement. |

**Vérifié sur Mac** — Sur une copie isolée et des ports libres, cinq exemples en dev, aucun en recette. Après un ajout dans chaque profil puis `down` et `up`, les six fiches de dev et celle de recette ont conservé leurs identifiants.

**À dire** — « Je repars des fichiers publiés, je génère les accès sur place et je vérifie que chaque base retrouve ses propres fiches après redémarrage. »

## Pourquoi PostgreSQL ?

Yoann connaît déjà ce moteur. Avec Docker, on peut tester les mêmes requêtes en développement, en recette et sur une base temporaire. En contrepartie, il faut démarrer un service supplémentaire et gérer ses volumes.

Changer de moteur demanderait d’adapter le pilote, les scripts de migration, le tri et les tests. Angular peut rester inchangé si l’API garde le même contrat.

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
| Java 21, Spring Boot 4.2.1 et Maven 3.9.16 | Docker compile et teste le serveur sans installation Java locale. |
| Angular 22 et Node.js 24.15 ou compatible | Construire les formulaires. Vérifier la [compatibilité](https://angular.dev/reference/versions) avant installation. |
| JUnit et Testcontainers | Tester l’âge à date fixe, puis les requêtes sur PostgreSQL temporaire. |
| [Server-Timing](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Server-Timing) et [Actuator](https://docs.spring.io/spring-boot/reference/actuator/endpoints.html) | Transmettre les durées et vérifier la disponibilité des services. |

## Quand l’enregistrement tarde (#21)

```mermaid
flowchart LR
    A[Enregistrer] --> B{Réponse}
    B -->|409| C[Corriger l’adresse]
    B -->|Annulation confirmée| D[Autoriser un nouvel essai]
    B -->|Réponse perdue| E[Relire sans renvoyer]
    E -->|Résultat incertain| E
    E -->|Changement visible| F[Comparer les données]
```

| Choix | Avantage | Limite |
| --- | --- | --- |
| Limiter les requêtes dans PostgreSQL | Une écriture bloquée est annulée sur le serveur. | La limite de 3 s par requête convient à cette petite démo locale. |
| Attendre uniquement côté web | Un seul délai à régler. | Après 10 s, l’écran peut abandonner alors que la base travaille encore. |
| Vérifier les 16 Kio dans Nginx et Java | Même limite si on contacte directement le serveur. | Deux réglages à maintenir ensemble, couverts par un test commun. |

**Essai** — Un verrou de 12 s a bloqué une création, une modification et une suppression. PostgreSQL a annulé les trois demandes. Les fiches sont restées intactes.

**Coupure de connexion** — Si toute la base est suspendue, le pilote cesse d’attendre après 4 s sans réponse. La fiche peut apparaître à la reprise. Une déconnexion ne confirme donc aucune annulation.

**À dire** — « Si je perds la réponse, je garde la saisie. Une liste encore vide ne prouve pas que la création a échoué. Je ne propose un nouvel envoi immédiat que si la base confirme l’annulation. »
