# Architecture de la revue de code espacée

[Back-end](#architecture-hexagonale-du-back-end) · [Front-end](#architecture-hexagonale-du-front-end) · [Modèle DDD](#modèle-du-domaine) · [Contrat OpenAPI](../Swagger.yaml)

Les deux schémas reprennent la convention du chapitre 10 du cours de Clean Code (p. 43 à 45). L’hexagone contient le cœur. Les ports en bleu définissent ses contrats, les adaptateurs en orange le relient à l’extérieur. **Une flèche pleine indique une utilisation. Une flèche en pointillés pointe vers le contrat réalisé.** Les flèches ne décrivent donc pas l’ordre chronologique d’une requête.

## Architecture hexagonale du back-end

![Contrôleurs Express, six cas d’utilisation, domaine, ports et adaptateurs du back-end](diagrams/02-architecture-hexagonale.png)

### De la requête HTTP au domaine

Les contrôleurs REST sont les gestionnaires de routes de [`createHttpApp`](../backend/src/infrastructure/http/HttpApp.ts). Ils vérifient la forme des requêtes, appellent une opération et traduisent sa réponse ou son erreur selon Swagger. Par exemple, la réponse d’une fiche expose le code de sa métrique. Le domaine conserve l’objet `Metric` pour effectuer la comparaison.

[`Application`](../backend/src/application/Application.ts) est le contrat d’entrée. Il réunit les opérations de `CardOperations` et `ReviewOperations` ainsi que la fonction de type `StartReviewSession`. La fonction `applicationFor` assemble les six cas d’utilisation.

| Route | Cas d’utilisation | Travail confié au cœur |
|---|---|---|
| `GET /metrics` | [`getMetrics`](../backend/src/application/Cards.ts) | Lire les cinq définitions de `MetricCatalog`. |
| `GET /cards` | [`getCards`](../backend/src/application/Cards.ts) | Demander au dépôt toutes les fiches ou celles qui partagent au moins un tag avec le filtre. |
| `POST /cards` | [`createCard`](../backend/src/application/Cards.ts) | Résoudre la métrique, générer l’identifiant, laisser `Card.create` valider et initialiser la fiche au niveau 1, puis la sauvegarder. |
| `POST /review-sessions` | [`startReviewSession`](../backend/src/application/StartReviewSession.ts) | Charger les fiches et la dernière session antérieure. `ReviewSession.start` sélectionne les identifiants avant la création de la session en mémoire. |
| `POST /cards/{cardId}/evaluation` | [`evaluateMeasurement`](../backend/src/application/Reviews.ts) | Lire la fiche et appeler `Card.evaluate` sans écriture ni obligation de session. |
| `PATCH /cards/{cardId}/review` | [`reviewCard`](../backend/src/application/Reviews.ts) | Charger la session du jour, préparer la nouvelle session et la nouvelle fiche, puis enregistrer les deux versions ensemble. |

### Ports secondaires et inversion des dépendances

[`server.ts`](../backend/src/server.ts) choisit les adaptateurs concrets au démarrage. Il fournit à `applicationFor` un [espace en mémoire](../backend/src/infrastructure/persistence/InMemoryWorkspace.ts) initialisé avec Lovelace et une horloge système. Les cas d’utilisation dépendent des contrats ci-dessous. Les adaptateurs réalisent ces contrats, ce qui explique le sens des flèches à droite du schéma.

| Port attendu par le cœur | Adaptateur injecté | Responsabilité |
|---|---|---|
| [`CardRepository`](../backend/src/domain/card/CardRepository.ts) | [`InMemoryCardRepository`](../backend/src/infrastructure/persistence/InMemoryCardRepository.ts) | Lire, filtrer et sauvegarder les fiches par identifiant. |
| [`ReviewSessionRepository`](../backend/src/domain/session/ReviewSessionRepository.ts) | [`InMemoryReviewSessionRepository`](../backend/src/infrastructure/persistence/InMemoryReviewSessionRepository.ts) | Retrouver les sessions par date et garantir l’unicité quotidienne, même pour une session vide. |
| [`ReviewCommit`](../backend/src/application/Reviews.ts) | Fonction fournie par [`InMemoryReviewSessionRepository.reviewCommit(cards)`](../backend/src/infrastructure/persistence/InMemoryReviewSessionRepository.ts) | Vérifier les deux versions lues et remplacer ensemble la fiche et la session. |
| [`HourglassPort`](../backend/src/domain/clock/HourglassPort.ts) | [`SystemClock`](../backend/src/infrastructure/clock/SystemClock.ts) | Fournir le jour UTC. Les tests injectent [`FakeClock`](../backend/tests/infrastructure/clock/FakeClock.ts) pour choisir la date. |

Les trois ports de dépôt et d’horloge sont définis dans le domaine. `ReviewCommit` appartient à l’application, car il coordonne deux agrégats. Chaque cas d’utilisation ne demande que les opérations dont il a besoin. Ce découpage permet de tester les règles sans Express et de remplacer l’horloge sans modifier les échéances calculées par `Card.isDueOn`.

**Exemple de confirmation.** `ReviewSession.recordReview` vérifie que la fiche a été proposée et reste à traiter. `Card.review` recalcule la conformité et applique la décision. Les deux appels produisent de nouvelles versions. Si une autre requête a déjà modifié l’une des versions lues, `ReviewCommit` refuse l’écriture et `reviewCard` relit les données. Une seconde confirmation de la même fiche est alors rejetée. Cette garantie vaut dans un seul processus en mémoire.

### Extensions prévues

Aujourd’hui, un `Workspace` anonyme est partagé. Les [deux contrats prévus](../backend/src/application/Application.ts) n’ajoutent aucune route.

- **Authentification et propriété.** Un futur adaptateur vérifierait l’identité. `WorkspaceForOwner` permettrait ensuite de sélectionner les dépôts et la fonction d’enregistrement du propriétaire avant d’assembler l’application.
- **Notifications.** Chaque propriétaire pourrait choisir une heure locale et un fuseau horaire, par exemple 18 h 30 dans `Europe/Paris`. Un futur planificateur lirait cette préférence et tiendrait compte des changements d’heure. À l’heure choisie, il appellerait `ReviewReminderPort(ownerId, reviewDate)` pour le jour de revue UTC concerné. Cette préférence ne changerait ni les échéances des fiches ni la limite d’une session par jour UTC. La saisie, le stockage de la préférence, la planification et l’envoi restent à implémenter.

## Architecture hexagonale du front-end

![Ports, adaptateurs et vues de Vigie](diagrams/08-frontend.png)

[`main.tsx`](../frontend/src/main.tsx) assemble les vues React, le client HTTP et la mémoire de l’onglet. À la compilation, Vite produit les fichiers statiques de `frontend/dist`. Le serveur Express les sert après les routes de l’API.

| Responsabilité | Implémentation |
|---|---|
| Adaptateur primaire | [`App`](../frontend/src/ui/App.tsx) présente [`Library`](../frontend/src/ui/Cards.tsx), [`CreateCard`](../frontend/src/ui/CreateCard.tsx) et [`DailySession`](../frontend/src/ui/Session.tsx). [`Measurement`](../frontend/src/ui/Measurement.tsx) efface l’évaluation et la dérogation dès que la valeur change. |
| Entrées de l’application | [`useDashboard` et `useTagFilter`](../frontend/src/application/useDashboard.ts) exposent l’état et les actions aux composants. `Dashboard` est le type du résultat du premier hook. Les vues appellent ces actions sans construire de requêtes. |
| Modèle de présentation | Les types [`Card`, `Metric`, `Session`, `Evaluation` et `ReviewOutcome`](../frontend/src/application/ReviewApi.ts) représentent les données de l’API. [`presentation.ts`](../frontend/src/ui/presentation.ts) formate les libellés, dates et pourcentages en français. |
| Port secondaire `ReviewApi` | [`createReviewApi`](../frontend/src/infrastructure/http.ts) réalise les six opérations avec `fetch`. Les tags sont transmis en paramètres répétés. Les erreurs HTTP sont traduites en messages français. |
| Port secondaire `SessionMemory` | [`tabSession`](../frontend/src/infrastructure/sessionMemory.ts) mémorise la date et les identifiants des fiches proposées et confirmées dans `sessionStorage`. Après actualisation, les fiches sont relues via `GET /cards`. |

Le client utilise les propositions du serveur et les dates de dernière revue pour afficher la progression. Si le PATCH réussi omet `lastReviewDate`, le client utilise la date de session. Après actualisation, les identifiants confirmés servent de secours si la date manque aussi dans le catalogue du jour. Le client ne recalcule ni le calendrier ni les transitions. Les adaptateurs injectés permettent de [tester les vues](../frontend/tests/App.test.tsx) sans dépendre de l’état du serveur.

### Exemple de revue depuis une vue

1. L’utilisateur ouvre une session. La vue présente les fiches renvoyées par le serveur pour cette date.
2. Il saisit une mesure. Le client demande une évaluation et affiche l’écart reçu. La fiche reste à traiter.
3. Il confirme la revue, avec ou sans dérogation. Le client envoie la mesure et le choix de l’utilisateur puis affiche la fiche et l’évaluation retournées par le PATCH.

Le back-end reste la seule autorité pour la conformité, les niveaux, les échéances et la validité d’une confirmation. Cela évite de dupliquer les règles dans chaque client. Par exemple, une dérogation peut faire progresser la fiche tout en laissant visible l’écart initial.

## Modèle du domaine

![Modèle du domaine](diagrams/03-domaine.png)

<details>
<summary>Source Mermaid</summary>

```mermaid
classDiagram
  class Card {
    +string id
    +string module
    +number threshold
    +string[] tags
    +string lastReviewDate
    +evaluate(measuredValue) Evaluation
    +review(review) ReviewOutcome
    +isDueOn(date) boolean
  }
  class Metric {
    +MetricCode code
    +Comparison comparison
    +isConform(value, threshold) boolean
  }
  class Level {
    <<enumeration>>
    LEVEL_1
    LEVEL_2
    LEVEL_3
    LEVEL_4
    LEVEL_5
    LEVEL_6
    STABILIZED
  }
  class DriftGauge {
    +number deviationRate
    +string conformity
  }
  class Evaluation {
    +number measuredValue
    +number threshold
    +Comparison comparison
  }
  class ReviewOutcome {
    +Level previousLevel
    +boolean waived
  }
  class ReviewSession {
    +string date
    +string[] proposedCardIds
    +string[] reviewedCardIds
    +contains(id) boolean
    +recordReview(id) ReviewSession
  }
  Card "*" --> "1" Metric
  Card --> Level
  Evaluation --|> DriftGauge
  Card ..> Evaluation : calcule
  ReviewOutcome --> Card : nouvelle version
  ReviewOutcome --> Evaluation : mesure réelle
  ReviewSession ..> Card : références par identifiant
```

</details>

`ReviewSession` est le nom exporté de `NightWatch`. Les deux racines d’agrégat sont la fiche et la session. `lastReviewDate` vaut `null` avant la première revue. `Level` est une union TypeScript. `DriftGauge`, `Evaluation` et `ReviewOutcome` sont des valeurs en lecture seule. La session conserve les identifiants, ce qui évite de maintenir deux copies des fiches.
