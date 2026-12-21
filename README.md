# Vigie · Revue de code espacée

Vigie aide une équipe à suivre la qualité de son code. Une fiche associe un module à une métrique et à un seuil. Chaque revue détermine quand vérifier à nouveau le module.

[Contrat Swagger](Swagger.yaml) · [Architecture et modèle DDD](docs/architecture.md) · [Traçabilité des exigences](docs/exigences.md)

## Démarrage rapide

Installer Node.js 22.12 ou plus récent dans la série 22, ou Node.js 24 LTS, avec npm. Versions vérifiées sous Windows&nbsp;: Node.js 22.20.0 et npm 11.16.0.

Depuis la **racine du projet**, installer une fois les dépendances des deux parties puis lancer le site.

```sh
npm run setup
npm start
```

Ouvrir **[http://localhost:8080](http://localhost:8080)** dans un navigateur. `npm start` compile le back-end et le front-end puis lance un seul serveur Express. Il sert le tableau de bord et les six routes de l’API sur le même port. Arrêter un éventuel serveur précédent avec Ctrl+C avant de démarrer. Aucun compte, secret, conteneur ou service de base de données n’est nécessaire.

### Essai en deux minutes

1. Cliquer sur **Nouvelle fiche**. Indiquer `src/commandes.ts`, la couverture des tests, un seuil de 80 et les tags `back, domaine`.
2. Sélectionner un ou plusieurs tags. Le filtre retient les fiches qui ont au moins un tag sélectionné. Une recherche par nom de module permet de préciser la liste.
3. Cliquer sur **Démarrer la session**, puis choisir `commandes.ts`. Saisir `85` et cliquer sur **Évaluer la mesure**. Le résultat doit être conforme.
4. Cliquer sur **Confirmer la revue**. Vérifier le passage au niveau 2, puis revenir au tableau de bord. Pour essayer une dérogation sur la fiche Lovelace `OrderService.ts`, évaluer `12`, cocher **Forcer la conformité** et confirmer.

Une fiche ouverte depuis le tableau de bord permet une simulation sans écriture. Pour enregistrer une revue, utiliser la session du jour. **Créer les fiches avant de lancer la session.** Une seule session est autorisée par jour UTC, même si elle est vide.

### Données et connexion

- Le serveur démarre avec les deux fiches Lovelace. Les données restent en mémoire jusqu’au redémarrage. Pour repartir de zéro, arrêter le serveur, relancer `npm start` et ouvrir un nouvel onglet.
- Garder le même onglet pour reprendre une session après actualisation. Le contrat ne permet pas de relire la liste des propositions après fermeture de l’onglet. La date et les identifiants sont conservés dans `sessionStorage`. Les niveaux sont relus sur le serveur. Si l’API omet `lastReviewDate`, l’onglet conserve les identifiants des fiches confirmées pour la journée UTC.
- Le front de l’examinateur peut utiliser `http://localhost:8080` comme URL de base, sans préfixe. La variable facultative `PORT` change le port du serveur. Pour utiliser notre interface avec une autre API compatible, définir `VITE_API_URL` avant `npm start`. Cette API doit autoriser les requêtes CORS du navigateur.
- Pour travailler avec le rechargement à chaud, lancer `npm run dev` dans `backend/` puis dans `frontend/`, dans deux terminaux. Vite relaie les appels vers le port 8080.

## Utilisation de l’API

[Swagger.yaml](Swagger.yaml) décrit les paramètres, types, énumérations et réponses au format OpenAPI 3.0.3. Les corps de requête sont en JSON. Le serveur accepte les appels CORS sans identifiants depuis une autre origine, y compris les requêtes préalables OPTIONS.

| Méthode et chemin | Résultat | Erreurs documentées |
|---|---|---|
| `GET /metrics` | 200 · cinq définitions | — |
| `GET /cards?tags=back&tags=domain` | 200 · toutes les fiches sans filtre, sinon au moins un tag commun | — |
| `POST /cards` | 201 · fiche créée avec UUID | 400 |
| `POST /review-sessions` | 201 · date et fiches proposées | 409 si la date est prise |
| `POST /cards/{cardId}/evaluation` | 200 · évaluation sans écriture | 400, 404 |
| `PATCH /cards/{cardId}/review` | 200 · fiche actualisée, évaluation, niveau précédent et dérogation | 400, 404 |

Une fiche expose `metric` sous forme de code. Les erreurs 400 et 409 ont un champ `message`. La réponse 404 d’une fiche inconnue est vide. Une date invalide ou un identifiant mal formé donne une réponse 400.

### Exemple complet sous PowerShell

Dans un second terminal, utiliser un serveur qui vient de démarrer. Créer la fiche avant d’ouvrir la session du jour. Une seconde ouverture le même jour donne une réponse 409, même pour une session vide.

```powershell
$api = 'http://localhost:8080'
Invoke-RestMethod "$api/metrics"
$body = '{"module":"src/orders.ts","metric":"TEST_COVERAGE","threshold":80,"tags":["back"]}'
$card = Invoke-RestMethod "$api/cards" -Method Post -ContentType 'application/json' -Body $body
Invoke-RestMethod "$api/review-sessions" -Method Post
$path = "$api/cards/$($card.id)"
$measure = '{"measuredValue":85}'
Invoke-RestMethod "$path/evaluation" -Method Post -ContentType 'application/json' -Body $measure
Invoke-RestMethod "$path/review" -Method Patch -ContentType 'application/json' -Body $measure
Invoke-RestMethod "$api/cards?tags=back&tags=domain"
```

La fiche passe de `LEVEL_1` à `LEVEL_2`. Pour tester une dérogation lors d’une autre revue, envoyer par exemple `{"measuredValue":60,"forceConformity":true}` au PATCH. L’écart réel vaut alors 0,25 pour un seuil de 80.

## Règles métier

| Code | Mesure | Condition |
|---|---|---|
| `TEST_COVERAGE` | Couverture des tests en % | ≥ seuil |
| `CYCLOMATIC_COMPLEXITY` | Complexité cyclomatique maximale | ≤ seuil |
| `FUNCTION_LENGTH` | Longueur maximale en lignes | ≤ seuil |
| `PARAMETER_COUNT` | Nombre maximal de paramètres | ≤ seuil |
| `DUPLICATION_RATE` | Taux de duplication en % | ≤ seuil |

Le module doit contenir au moins un caractère autre qu’un espace blanc. Le seuil est fini et strictement positif. La mesure est finie et positive ou nulle. L’égalité au seuil est conforme dans les deux sens.

- **Conformité** · L’écart vaut zéro. La fiche monte d’un niveau. Une réussite au niveau 6 la stabilise définitivement.
- **Écart mineur** · Pour une mesure non conforme, `abs(mesure − seuil) / seuil` vaut au plus 0,2. La fiche recule d’un niveau sans descendre sous le niveau 1.
- **Écart majeur** · Au-delà de 0,2, la fiche revient au niveau 1.
- **Dérogation** · `forceConformity` vaut faux par défaut. Si la dérogation change la décision, la fiche avance et `waived` vaut vrai. L’évaluation conserve la mesure, l’écart et la conformité réels. Une mesure déjà conforme ne nécessite aucune dérogation.

### Sessions et bonus 1

Toutes les dates utilisent `YYYY-MM-DD` en UTC. Une fiche neuve est proposée immédiatement et sa date de dernière revue vaut `null`. Après une revue, le délai dépend du **nouveau niveau** et de la date effective de cette revue.

| Niveau | 1 | 2 | 3 | 4 | 5 | 6 | Stabilisée |
|---|---:|---:|---:|---:|---:|---:|---|
| Délai en jours | 1 | 2 | 3 | 5 | 8 | 13 | Aucune revue |

Une fiche passée au niveau 2 le 28 février 2024 redevient éligible le 1er mars. La session inclut aussi les fiches en retard et celles laissées en attente dans la dernière session strictement antérieure. Chaque identifiant apparaît une seule fois. Une fiche stabilisée reste consultable mais sort des propositions.

Le POST de session accepte un corps absent, `{}` ou une date explicite comme `{"date":"2026-03-01"}`. Le PATCH travaille uniquement sur la session du jour UTC. Une session passée ou future ne change pas l’horloge. Une évaluation est possible hors session. Seule la confirmation enregistre la revue, au plus une fois par fiche dans la session.

## Tests et couverture

Après `npm run setup`, installer Chromium une fois depuis la racine avec `npm --prefix frontend exec -- playwright install chromium`. Exécuter ensuite `npm run verify`. Le test Playwright lance sa propre instance du serveur sur le port 4179, qui doit être libre.

| Commande | Vérification |
|---|---|
| `npm test` | Tests du back-end et du front-end |
| `npm run coverage` | Deux rapports V8 couvrant les sources TypeScript et TSX |
| `npm run build` | Typage et compilation des deux projets |
| `npm run verify` | Suite complète avec couverture, typage, compilation et scénarios HTTP et Chromium. Arrêt au premier échec |
| `npm --prefix backend run test:bonus1` | Progression complète et échéances individuelles |
| `npm --prefix backend run test:e2e` | Scénario Gherkin sur le serveur HTTP isolé |
| `npm --prefix frontend run test:bonus2` | Parcours Chromium après `npm run build` |

**184 tests réussis dans 20 fichiers** avec `npm run verify`. Les 183 tests Vitest incluent le scénario HTTP, compté une seule fois. Le test Playwright est compté séparément et ne contribue pas aux rapports de couverture V8. Le typage et les deux compilations ont réussi.

| Projet | Tests | Instructions | Branches | Fonctions | Lignes |
|---|---:|---:|---:|---:|---:|
| Back-end | 165 | 97,76 % | 98,57 % | 98,76 % | 97,68 % |
| Front-end | 18 | 95,79 % | 88,76 % | 94,68 % | 96,17 % |

Les rapports incluent les points d’entrée `server.ts` et `main.tsx`. Les tests React utilisent jsdom et un port substituable. Un [test de régression](frontend/tests/App.test.tsx) vérifie que la session reste terminée après actualisation lorsque le PATCH et le GET omettent `lastReviewDate`.

**Bonus 1.** Le [test de progression](backend/tests/application/Progression.test.ts) fixe une première date par un écart mineur au niveau 1. Il ouvre ensuite une session chaque jour, vérifie les jours sans proposition et suit les six délais jusqu’à la stabilisation, y compris le 29 février.

**Bonus 2.** Le [scénario Gherkin](backend/tests/e2e/Progression.feature) est exécuté par [Vitest](backend/tests/e2e/Progression.test.ts). Il crée une fiche à 80 %, ouvre la session, évalue 85 %, confirme et relit le niveau 2 via HTTP. Le test utilise une horloge contrôlée et une mémoire isolée. Le [test Playwright](frontend/e2e/bonus2.pw.ts) reproduit ce parcours dans Chromium avec React et Express compilés, sans simuler les appels HTTP. Il vérifie la conformité, le passage du niveau 1 au niveau 2 et le maintien du niveau 2 après rechargement.

## Structure et architecture hexagonale

```text
Swagger.yaml
docs/                    Schémas et traçabilité
frontend/
  src/
    application/         Contrats et état du tableau de bord
    infrastructure/      Client HTTP et mémoire de l’onglet
    ui/                  Vues React et styles
    main.tsx             Injection des adaptateurs
  tests/                 Composants et client REST
backend/
  src/
    domain/              card, metric, session, clock
    application/         Ports primaires et coordination des cas d’utilisation
    infrastructure/      Adaptateurs HTTP, horloge et persistance
    server.ts            Assemblage et écoute réseau
  tests/                 domain, application, infrastructure, http, e2e
```

Les [schémas](docs/architecture.md) détaillent le modèle et les échanges. Le domaine rassemble les règles métier. Les cas d’utilisation chargent les agrégats, leur demandent une décision et coordonnent les écritures. Express valide les données HTTP et traduit les résultats. Les dépendances techniques restent à l’extérieur du cœur.

## Carnet de bord

- **Interface.** React et TypeScript gèrent la saisie et la présentation. Le client REST suit Swagger et le serveur conserve toutes les décisions métier. Les deux parties peuvent être testées séparément. La compatibilité avec les applications de l’examinateur reste à vérifier sur ses services réels.
- **DDD et immutabilité.** `Card` et `NightWatch`, exporté sous le nom `ReviewSession`, portent chacun leurs invariants. Une revue produit de nouvelles versions de ces deux agrégats. Une erreur laisse les anciennes versions intactes. Les objets de valeur `DriftGauge` et `Evaluation` distinguent la mesure de la décision. Les tests du domaine sont regroupés sous `Vigie`.
- **Clean Code.** `MetricCatalog` réunit les cinq définitions et `Metric.isConform` applique le sens de comparaison. `Level.ts` réunit les transitions et délais. La constante `HOPPER_TOLERANCE` fixe la limite de 20 %. Près de la limite, le calcul aligne les décimales pour éviter une erreur d’arrondi. Un rapport trop grand pour être représenté par un nombre fini est rejeté. Cette répartition limite la duplication et donne une responsabilité précise à chaque fonction.
- **Ports et SOLID.** Les interfaces de dépôt permettent de changer le stockage sans modifier les règles métier. Les consommateurs demandent les seules opérations utiles. `HourglassPort` permet de remplacer `SystemClock` par une horloge de test sans changer le comportement attendu du port. Ce découpage applique l’inversion des dépendances et la ségrégation des interfaces.
- **Persistance.** La mémoire simplifie le lancement et l’isolation des tests. Deux sauvegardes asynchrones successives risqueraient de laisser une revue partielle. `ReviewCommit` contrôle les deux versions puis effectue les écritures sans attente entre elles. Une version périmée entraîne une relecture. Cette garantie se limite à un processus et à ses dépôts en mémoire.
- **Évolutions prévues.** Un seul espace anonyme est partagé aujourd’hui. `WorkspaceForOwner` décrit la sélection future des dépôts à partir d’une identité vérifiée. `ReviewReminderPort` décrit la demande de rappel pour un propriétaire et une date. L’authentification, les préférences horaires et l’envoi de notifications ne sont pas implémentés.

## Schémas d’architecture

[Responsabilités, ports et échanges](docs/architecture.md) · [Contrat de l’API](Swagger.yaml)

### Back-end implémenté

![Architecture hexagonale du back-end](docs/diagrams/02-architecture-hexagonale.png)

### Front-end React

![Architecture hexagonale du front-end](docs/diagrams/08-frontend.png)

### Modèle du domaine

![Modèle du domaine](docs/diagrams/03-domaine.png)
