# Registre clients · Première version démontrable

**Document d’exigences produit (PRD) · Version 0.1 · 19 décembre 2026**

État de cadrage. Les critères ci-dessous restent à vérifier sur l’application. Les images et la [maquette des coulisses](docs/coulisses.html) illustrent des propositions avec des données fictives.

**Objectif** — Une personne en agence peut gérer une fiche de bout en bout depuis le navigateur. Pendant la restitution, Yoann peut ouvrir un panneau et expliquer pourquoi le serveur accepte ou refuse une opération, quelles couches il a sollicitées et combien de temps l’appel a pris.

[Choix techniques et huit bases comparées](docs/choix-techniques.md) · [Journal](decision.md) · [Sécurité](docs/securite.md) · [Guide pédagogique](docs/guide.html)

## 1. Ce qui rend la livraison acceptable

| Niveau | Contenu | Condition de réussite |
| --- | --- | --- |
| **Socle demandé** | Une entité client, cinq opérations REST en Spring Boot, erreurs, deux bases, âge configurable et aucun mot de passe dans Git. Angular liste et crée à travers au moins deux composants qui communiquent. | Un évaluateur peut lancer l’application, tester chaque opération directement sur le serveur et créer une fiche depuis Angular. |
| **MVP de Yoann** | Le socle, les cinq opérations dans Angular, une interface soignée et un panneau expliquant l’exécution. | Tout le parcours métier se fait en partage d’écran. Un refus d’âge et une défaillance technique se distinguent immédiatement. Les mesures de la version livrée correspondent à des appels réels. |
| **Après le MVP** | Recherche et filtres, historique détaillé, diffusion en continu de chaque étape interne, supervision centralisée et déploiement. | À reconsidérer après validation des deux premiers niveaux. |

Le MVP (produit minimum viable) désigne ici la première version que Yoann souhaite présenter. La priorité va au parcours complet et à la fiabilité du serveur.

## 2. Parcours à montrer dans le navigateur

Une seule page affiche le registre. Sur grand écran, le volet de droite sert à consulter, créer ou modifier une fiche tout en gardant la liste visible. Sur téléphone, la fiche occupe la largeur disponible. La fermeture ramène au même endroit dans la liste.

![Proposition de registre avec deux homonymes et une date refusée](docs/apercu-registre.png)

[Aperçu mobile du refus d’âge](docs/apercu-mobile.png) · Proposition de mise en page. La palette, les polices et le nom du produit restent ouverts.

| Réf. | Action | Critère observable |
| --- | --- | --- |
| F01 | Ouvrir le registre | Charger toutes les fiches depuis le serveur. Montrer nom, prénom, e-mail et date de naissance. Ordre proposé par nom, prénom puis identifiant. Une liste vide invite à créer la première fiche. Une panne propose « Réessayer ». |
| F02 | Consulter | Sélectionner un client au clic ou au clavier. Relire sa fiche par identifiant. Deux homonymes ouvrent chacun la bonne fiche. Si elle a disparu, expliquer la situation et rafraîchir la liste. |
| F03 | Créer | « Ajouter un client » ouvre un formulaire vierge. Pendant l’envoi, bloquer les doubles clics. Après confirmation du serveur, afficher la nouvelle ligne une seule fois, la rendre visible et annoncer le succès sans recharger la page. |
| F04 | Modifier | « Modifier » préremplit les quatre champs. « Annuler » conserve les données d’origine. « Enregistrer » actualise la bonne ligne et la fiche ouverte. Après rechargement, l’identifiant reste le même. |
| F05 | Supprimer | Afficher une confirmation avec le nom et l’e-mail pour distinguer les homonymes. L’annulation ne déclenche aucun appel. Retirer la ligne après le succès du serveur, puis revenir à la liste ou à son état vide. |
| F06 | Corriger une erreur | Afficher une explication près du champ, garder toutes les valeurs saisies et conduire le clavier à la correction. En cas de réponse perdue après envoi, proposer de revérifier la liste avant de relancer une création. |
| F07 | Ouvrir les coulisses | Un seul bouton dévoile le trajet du dernier appel sans quitter le registre. Fermer le panneau préserve la fiche, les modifications en cours et la position de lecture. |

**Communication Angular.** La page `ClientsPage` transmet les données à `ClientList`. La liste signale la sélection d’un identifiant. `ClientForm` reçoit la fiche à éditer et émet une demande d’enregistrement. La page appelle l’API via un service HTTP et restitue le résultat aux composants. La liste reste cohérente avec la base même après rechargement.

**Finition attendue.** Donner la priorité aux noms et aux actions. Utiliser des libellés permanents, des dates alignées et un retour discret sur la ligne modifiée. Vérifier à 360, 768 et 1 280 pixels avec un nom composé et une adresse longue. Aucun défilement horizontal de page. Navigation intégrale au clavier, focus visible, erreurs compréhensibles sans couleur, animations réduites sur demande et contraste du texte courant d’au moins 4,5:1. [Critères de référence WCAG 2.2](https://www.w3.org/TR/WCAG22/).

## 3. Contrat du serveur

L’API est le point de dialogue entre Angular et Spring Boot. Elle échange des objets JSON. CRUD regroupe création, lecture, modification et suppression. La lecture se décline en liste et fiche individuelle. Les routes et codes ci-dessous sont le contrat proposé pour le MVP.

| Réf. | Requête | Succès | Cas à tester |
| --- | --- | --- | --- |
| A01 | `GET /api/clients` | `200` et un tableau, éventuellement `[]` | Après redémarrage, les fiches du profil actif sont toujours présentes. |
| A02 | `GET /api/clients/{id}` | `200` et la fiche | Identifiant inconnu ou supprimé → `404`. |
| A03 | `POST /api/clients` | `201`, fiche avec identifiant généré et en-tête `Location` | Champs ou âge invalides → `400`, aucune création. |
| A04 | `PUT /api/clients/{id}` | `200` et fiche complète mise à jour | Fiche absente → `404`. Données invalides → `400`, ancienne fiche intacte. |
| A05 | `DELETE /api/clients/{id}` | `204` sans contenu | Seconde suppression → `404`. Les autres fiches restent intactes. |

### Données et règles

Une seule entité métier. L’identifiant technique stable est généré par le serveur. Il figure dans les réponses. L’écriture reçoit uniquement les quatre champs suivants.

| Champ JSON | Règle proposée |
| --- | --- |
| `nom`, `prenom` | Textes obligatoires, 1 à 100 caractères après retrait des espaces externes. Conserver accents, espaces internes, apostrophes et traits d’union. |
| `email` | Obligatoire, format valide, 254 caractères maximum. L’unicité reste à décider. Proposition initiale d’autoriser les adresses partagées. |
| `dateNaissance` | Date civile réelle, obligatoire, sans heure, au format `AAAA-MM-JJ`. Refuser une date future. Afficher `JJ.MM.AAAA` dans l’interface. |

**Règle validée par Yoann.** L’âge minimum vaut **18 ans par défaut**. Spring vérifie le seuil à chaque création et lors d’une modification effective de la date de naissance. Un changement de seuil ne bloque pas la correction d’un e-mail si la date reste identique. Le serveur fait autorité même avec un appel direct.

| Test à date fixe au 19.12.2026 | Résultat attendu |
| --- | --- |
| Naissance le 20.12.2008, seuil de 18 ans | Refus. L’anniversaire est demain. |
| Naissance le 19.12.2008 ou le 18.12.2008 | Acceptation au seuil de 18 ans. |
| Passer le seuil à 21 ans et redémarrer | La même création du 19.12.2008 est refusée. Les fiches existantes restent visibles. |
| Seuil relevé à 21 ans, même date, nouvel e-mail | Mise à jour acceptée. Une nouvelle date sous le seuil est refusée sans modification partielle. |

Proposition à confirmer pour les cas limites. Utiliser la date du jour en Europe/Zurich et considérer le 28 février comme anniversaire d’une naissance le 29 février les années non bissextiles. Tester séparément ce choix métier.

### Erreurs et intégrité

Centraliser les erreurs au format [Problem Details](https://www.rfc-editor.org/rfc/rfc9457.html). Un type de problème stable guide Angular, un message en français guide la personne. Exemple abrégé de réponse `400` pour la première ligne de test.

```json
{
  "type": "urn:clients:age-minimum",
  "title": "Âge minimum non atteint",
  "status": 400,
  "detail": "La création est possible à partir de 18 ans.",
  "champ": "dateNaissance",
  "ageMinimum": 18
}
```

Le message doit reprendre le seuil actif. Un JSON illisible ou un identifiant mal formé donne `400`. Une base indisponible avant écriture donne `503`. Une erreur inattendue donne `500` avec un message générique. Aucun mot de passe, corps de requête, détail SQL ou trace Java dans la réponse ou le panneau. Les journaux excluent les données personnelles.

## 4. Voir les coulisses

**Idée retenue pour la maquette** — Un volet coulissant remonte depuis le bas de la fenêtre. Des câbles relient le navigateur, le contrôleur, le service et l’accès à PostgreSQL. L’impulsion montre l’aller et le retour. La partie non sollicitée reste éteinte. Le registre reste le point de départ.

![Maquette des coulisses sur un refus d’âge](docs/apercu-coulisses.png)

La [maquette interactive à ouvrir localement](docs/coulisses.html) propose trois scénarios entièrement simulés. Les durées et sondes de cet exemple sont fictives. Les exigences suivantes visent l’application à développer.

| Réf. | Information | Comportement vérifiable proposé |
| --- | --- | --- |
| C01 | Appel courant | Dès l’envoi, afficher la méthode, la route générique et « En cours ». À la réponse, afficher statut, durée en millisecondes et résultat. Sans réponse, distinguer une erreur réseau d’un code HTTP. |
| C02 | Trajet | Le serveur indique les étapes réellement exécutées. La lumière les rejoue au ralenti à réception. Une étape exécutée sans mesure affiche « Durée indisponible ». Rejouer l’animation ne renvoie jamais la requête. |
| C03 | Santé | Panneau ouvert, sonder l’API et sa connexion à la base toutes les 10 secondes. Afficher l’heure du dernier contrôle et les états disponible, indisponible ou inconnu. Si l’API est injoignable, l’état de la base est inconnu. Arrêter la sonde à la fermeture. |
| C04 | Gestion des erreurs | Expliquer la couche qui refuse, l’effet sur les données et l’action possible. Un refus d’âge laisse la santé au vert si les sondes sont bonnes. Une base indisponible ne doit jamais produire un faux succès. |
| C05 | Latence et p99 | Distinguer l’aller-retour mesuré par le navigateur des durées internes mesurées par Spring. Afficher le p99 de session selon la convention ci-dessous. |
| C06 | Discrétion | Panneau fermé par défaut. Aucun identifiant de client, e-mail, contenu métier, secret, nom d’hôte interne ou requête SQL. L’absence de télémétrie ne bloque aucune opération. |

**Point d’attention pour la démo.** Pour visualiser le contrôle d’âge, envoyer au serveur une date valide dont l’anniversaire tombe demain. Angular laisse le serveur appliquer le seuil. Une date impossible rejetée localement affiche « Aucune requête envoyée ». Une modification peut nécessiter de lire la fiche existante avant la validation, ce que le trajet doit refléter.

**Lecture du p99.** Sur les 100 dernières réponses HTTP des opérations clients de cette session et de ce profil, trier les durées croissantes et retenir la 99ᵉ. Inclure les réponses d’erreur HTTP, exclure les sondes, les animations, les ressources statiques et les échecs sans réponse. Sous 100 réponses, afficher « 37/100 appels » par exemple, sans percentile. Le résultat décrit cet échantillon local. Il ne permet pas de promettre une performance en production.

**Proposition technique.** Angular mesure l’aller-retour. Spring expose uniquement les étapes et durées utiles, par exemple via [Server-Timing](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Server-Timing). Une sonde applicative restreinte s’appuie sur [Spring Boot Actuator](https://docs.spring.io/spring-boot/reference/actuator/endpoints.html). Les statuts de départ et d’arrivée suivent l’appel réel. La relecture des étapes est clairement signalée. Une diffusion étape par étape pendant l’exécution demanderait un canal supplémentaire, par exemple des [événements envoyés par le serveur](https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events/Using_server-sent_events). À arbitrer après le premier parcours complet.

## 5. Configuration et protection des données

| Réf. | Critère de livraison | Preuve à produire |
| --- | --- | --- |
| E01 | Même application en `dev` et `recette`, deux bases et volumes distincts | Créer en dev, vérifier l’absence en recette, créer une autre fiche en recette, revenir en dev et constater l’isolation dans les deux sens. Aucune recompilation. |
| E02 | Âge configurable, valeur absente → 18. Proposition de nom `CLIENT_MIN_AGE` | Passer à 21 via la configuration, redémarrer et rejouer les cas de section 3. Refuser une valeur négative ou non numérique au démarrage. |
| E03 | Aucun mot de passe dans Git, y compris l’historique et les exemples | Secrets fournis localement, hors dépôt et hors image. Sans secret, démarrage refusé. Vérification manuelle et Gitleaks sur l’historique. |
| E04 | Démo locale, données fictives, base sans port public | Vérifier les ports Docker, les journaux et les erreurs selon la [revue de sécurité](docs/securite.md). Pas d’exposition publique d’une API sans contrôle d’accès. |

## 6. Validation finale et restitution

- [ ] **Reproduire.** Depuis un clone vierge, suivre le README, fournir les secrets locaux, lancer chaque profil avec Docker et exécuter les commandes de test documentées. Vérifier l’accès des évaluateurs au dépôt privé avant l’envoi.
- [ ] **Tester le serveur.** Tests unitaires de l’âge à date fixe, puis tests d’intégration A01 à A05 sur une base PostgreSQL temporaire. Vérifier les erreurs et relire la base après chaque refus.
- [ ] **Tester l’interface.** Parcourir F01 à F07 au clavier et sur téléphone. Vérifier liste vide, chargement, ajout, modification, suppression annulée puis confirmée, double clic et panne réseau.
- [ ] **Tester les coulisses.** Comparer les trois parcours et contrôler que « Rejouer » ne crée aucune opération. Avec des durées de 1 à 100 ms, attendre 99 ms. Vérifier aussi 99 échantillons et l’éviction du plus ancien au 101ᵉ appel.
- [ ] **Vérifier la configuration.** Rejouer E01 à E04, contrôler dépendances et images et consigner toute alerte restante.

**Démo proposée en huit minutes.** Montrer le registre et une création refusée, ouvrir les coulisses et expliquer l’arrêt avant la base. Corriger la date, consulter puis modifier la fiche. Recharger, supprimer et constater le retour à la liste. Montrer ensuite les profils, le seuil externe et les résultats des tests. Garder le reste de la restitution pour les choix techniques et les questions.

**Hors périmètre** — Authentification, pagination, comptes bancaires, transactions financières, données réelles et production publique. Les informations techniques du panneau restent temporaires et n’ajoutent aucune entité métier.
