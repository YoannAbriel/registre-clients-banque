# Comment j’ai utilisé l’IA

J’ai confié à Codex une grande partie de l’implémentation, des tests et de la documentation. J’ai choisi les règles métier et les scénarios à montrer. **Aucun outil d’IA n’est nécessaire pour [lancer le registre](../../README.md#démarrer).**

## Un choix que j’ai dû faire

Une personne née le 29 février 2008 peut-elle ouvrir une fiche le 28 février 2026 ? Le sujet ne le précise pas. Pour cette démo, j’ai retenu le **1er mars** comme anniversaire les années sans 29 février.

Le [test à date fixe](../../backend/src/test/java/ch/banque/clients/AgeMinimumTest.java) vérifie que la [règle Java](../../backend/src/main/java/ch/banque/clients/AgeMinimum.java) refuse cette date de naissance le 28 février et l’accepte le 1er mars, quelle que soit la date du jour.

## Configuration et outils

MCP signifie *Model Context Protocol*. C’est le protocole qui permet ici à Codex d’interroger un service externe, par exemple pour lire une documentation.

| Outil | Usage sur ce projet | Limite |
| --- | --- | --- |
| Context7 via MCP | Consultation de la documentation de Docker Compose et Spring Boot. Voir [le réglage utilisé](config.example.toml). | Le quota a été atteint pendant le projet. Certaines vérifications ont donc été faites directement dans les documentations officielles. |
| GitHub | Suivi des tickets, des revues et des tests. | Le connecteur MCP n’a pas pu lire le dépôt privé lors de la préparation de la remise. Git et la commande `gh` ont pris le relais. |
| Playwright et Docker | Vérification du formulaire dans un navigateur et des écritures sur PostgreSQL dans des environnements jetables. | La [suite complète](../../README.md#vérifier) demande aussi Chrome et Node.js. |

Les compétences Superpowers, Frontend Design et UI UX Pro Max étaient installées pour guider le développement et la conception de l’interface. Leur installation ne permet pas d’attribuer chaque modification à une compétence précise.

## Comment les changements ont été contrôlés

Les [consignes du projet](../../AGENTS.md) séparent trois relectures de la même version, chacune dans un contexte distinct. Les fichiers ci-dessous contiennent les instructions réellement données aux agents.

- [Qualité](../../.codex/agents/quality.toml) vérifie le code et les tests.
- [Fonctionnel](../../.codex/agents/functional.toml) rejoue les parcours et les cas limites.
- [Sécurité](../../.codex/agents/security.toml) examine les données, les droits et les risques de perte.
- [Audit](../../.codex/agents/audit.toml) intervient aussi quand les consignes ou les contrôles de revue changent.

Le [contrôle Git local](../../.githooks/pre-push) vérifie la présence des avis et lance les tests avant la publication d’une branche de travail. Les avis proviennent d’agents IA. Ils ne valent pas une validation humaine. [GitHub Actions](../../.github/workflows/ci.yml) exécute à nouveau les tests.
