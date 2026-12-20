# Première version du registre clients

**Exercice demandé** — Cinq opérations dans Spring Boot, deux bases, âge configurable et gestion des erreurs. Angular doit lister et créer des fiches.

**Ajouts de Yoann** — Les cinq opérations dans Angular et un volet pour suivre les requêtes. Les critères ci-dessous restent à valider.

## Interface

[Aperçu ordinateur](docs/apercu-registre.png) · [Aperçu mobile](docs/apercu-mobile.png)

| Réf. | Action | Résultat attendu |
| --- | --- | --- |
| F01 | Lister | Afficher les quatre champs, le chargement, une invitation si la liste est vide ou « Réessayer » en cas de panne. |
| F02 | Consulter | Ouvrir la bonne fiche par identifiant, même pour deux homonymes. Si elle a disparu, actualiser la liste. |
| F03 | Créer | Bloquer le double envoi. Afficher la nouvelle ligne une seule fois après confirmation, sans recharger la page. |
| F04 | Modifier | Préremplir les champs. Annuler sans effet ou enregistrer sous le même identifiant. |
| F05 | Supprimer | Confirmer avec le nom et l’e-mail. Annuler sans appel ou retirer la ligne après succès. |
| F06 | Corriger | Garder la saisie. À la validation, signaler chaque champ vide et cibler le premier. Si la réponse se perd, revérifier la liste avant de renvoyer. |
| F07 | Voir les coulisses | Ouvrir et fermer le volet sans perdre la saisie ni la position de lecture. |

La liste transmet l’identifiant à la page. La carte envoie les quatre champs au serveur puis indique à la page quand actualiser la liste.

Tester à 360, 768 et 1 280 px, sans défilement horizontal. Vérifier clavier, focus, libellés, erreurs lisibles sans couleur, animations réduites et [contraste du texte courant](https://www.w3.org/TR/WCAG22/) de 4,5 pour 1 minimum.

## API

Une seule entité, le client. Le serveur génère l’identifiant. Les quatre champs sont obligatoires. Les limites de longueur ci-dessous sont proposées.

- `nom` et `prenom` — 1 à 100 caractères après retrait des espaces externes. Accepter accents, apostrophes et traits d’union.
- `email` — adresse valide, unique sans distinction de casse dans chaque base, 254 caractères maximum.
- `dateNaissance` — date réelle, non future, au format `AAAA-MM-JJ`. Affichage en `JJ.MM.AAAA`.

**Âge minimum** — 18 ans par défaut. Pour le 29 février, retenir le 1er mars les années non bissextiles. Le serveur vérifie l’âge à la création et si la date change. Au 19.12.2026, une naissance le 19.12.2008 passe, le 20.12.2008 échoue. Relever le seuil ne bloque pas une correction d’e-mail.

| Réf. | Requête | Succès |
| --- | --- | --- |
| A01 | `GET /api/clients` | `200` liste, éventuellement vide |
| A02 | `GET /api/clients/{id}` | `200` fiche |
| A03 | `POST /api/clients` | `201` fiche créée et en-tête `Location` |
| A04 | `PUT /api/clients/{id}` | `200` fiche complète mise à jour |
| A05 | `DELETE /api/clients/{id}` | `204` sans contenu |

**Deux onglets** — La consultation d’une fiche fournit sa version dans `ETag`. Pour modifier ou supprimer, renvoyer exactement cette valeur dans `If-Match`. Si la version manque (`428`) ou ne correspond plus (`412`), inviter à relire la fiche. La suppression est définitive et libère l’e-mail.

**Erreurs** — `400` requête invalide, `404` fiche absente, `409` e-mail déjà utilisé, `503` base indisponible, `500` erreur inattendue. Répondre au format [Problem Details](https://www.rfc-editor.org/rfc/rfc9457.html) avec un message en français, le champ et le seuil si utiles. Un refus laisse les données intactes.

## Coulisses

| Réf. | Critère |
| --- | --- |
| C01 | Afficher méthode, route générique, état en cours, puis code et durée. Distinguer une panne réseau. |
| C02 | Rejouer au ralenti les étapes confirmées par Spring, sans renvoyer la requête. Signaler les durées manquantes. |
| C03 | Volet ouvert, contrôler les services toutes les 10 secondes ou via « Vérifier maintenant ». Dater les états sur les icônes sans remplacer le dernier trajet. Si le serveur est injoignable, état de la base inconnu. |
| C04 | Montrer où l’appel s’arrête, pourquoi et comment réagir. Un refus d’âge ne signale pas une panne. |
| C05 | Séparer l’aller-retour côté navigateur des temps internes en millisecondes. Afficher le p99 de session. |
| C06 | Fermer le volet par défaut. Masquer les données sensibles. Les fiches restent utilisables sans mesures. |

Un refus d’âge à la création précède tout accès à la base. À la modification, le serveur peut lire la fiche pour comparer les dates.

**p99** — Trier les 100 dernières durées de réponse de l’API clients du profil actif, erreurs HTTP incluses. Afficher la 99ᵉ valeur côté navigateur. Recharger la page efface les durées. Une série de 100 lectures successives peut être lancée et arrêtée depuis le volet. Avant 100 réponses, afficher le compteur. Exclure sondes, relectures et appels sans réponse.

## Configuration

| Réf. | Vérification |
| --- | --- |
| E01 | Passer de `dev` à `recette` sans recompilation. Chaque base PostgreSQL conserve ses propres fiches après redémarrage. |
| E02 | Passer le seuil à 21 ans par configuration. Refuser au démarrage une valeur négative ou non numérique. |
| E03 | Aucun mot de passe dans Git, son historique ou les images. Sans secret, refuser le démarrage. |
| E04 | Démo locale, données fictives, aucun port public pour la base. Authentification et pagination hors périmètre. |

## Livraison

Tester les règles à date fixe, les cinq routes avec PostgreSQL et la communication entre composants Angular. Depuis un clone vierge, suivre le README, lancer les tests et rejouer les cinq actions. Vérifier les [contrôles de sécurité](docs/securite.md) et l’accès au dépôt avant la remise.
