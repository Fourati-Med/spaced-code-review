# Traçabilité des exigences

[README](../README.md) · [Architecture](architecture.md) · [Swagger](../Swagger.yaml)

Les chemins de réalisation partent de [backend/src](../backend/src). Les chemins de preuve partent de [backend/tests](../backend/tests), sauf pour les liens explicites du front-end. Chaque nom de test TypeScript ci-dessous est suivi de `.test.ts` dans le dépôt.

| Exigence | État | Réalisation | Preuve |
|---|---|---|---|
| Créer une fiche au niveau 1, module et seuil valides, UUID | Réalisé | `domain/card/Card.ts`, `application/Cards.ts` | `domain/card/Card`, `application/Cards` |
| Cinq métriques, comparaisons dans les deux sens et égalité | Réalisé | `domain/metric/MetricCatalog.ts` et `Metric.ts` | `domain/metric/MetricCatalog`, `domain/metric/Metric` |
| Lister et filtrer par au moins un tag sans doublon | Réalisé | `infrastructure/persistence/InMemoryCardRepository.ts` | `infrastructure/persistence/inMemoryCardRepository`, `http/Api` |
| Évaluer sans modifier la fiche, rejeter une mesure invalide | Réalisé | `Card.evaluate`, `application/Reviews.ts` | `domain/card/Evaluation`, `application/Reviews` |
| Calcul relatif, limite de 20 % comprise et arrondis | Réalisé | `domain/card/DriftGauge.ts`, `HOPPER_TOLERANCE` | `domain/card/Evaluation` |
| Monter, reculer, revenir au niveau 1, stabiliser et refuser une nouvelle revue | Réalisé | `domain/card/Level.ts`, `Card.review` | `domain/card/Review` |
| Déroger sans altérer la mesure ni la conformité réelle | Réalisé | `Card.review`, `infrastructure/http/Input.ts` | `domain/card/Review`, `http/Api` |
| Déclencher une seule session par jour, même vide | Réalisé | `application/StartReviewSession.ts`, `InMemoryReviewSessionRepository.create` | `application/StartReviewSession`, `infrastructure/persistence/InMemoryReviewSessionRepository` |
| Reporter les fiches en attente et exclure les fiches stabilisées | Réalisé | `domain/session/ReviewSession.ts`, `findPrevious` | `domain/session/ReviewSession`, `application/StartReviewSession` |
| Refuser une revue hors session, non proposée ou répétée | Réalisé | `NightWatch.recordReview`, `application/Reviews.ts` | `application/Reviews`, `http/Api` |
| Persister ensemble la session et la fiche, même en cas de concurrence | Réalisé en mémoire | `ReviewCommit`, `reviewCommit`, `replaceIfCurrent` | `application/Reviews` |
| Date substituable et délais par niveau | Réalisé | `domain/clock/HourglassPort.ts`, `Card.isDueOn` | `infrastructure/clock/Clock`, `domain/card/Scheduling` |
| Six routes, schémas, codes HTTP et CORS | Réalisé | `infrastructure/http/`, `server.ts` | `http/Api` valide les réponses avec le contrat fourni. Démarrage réel vérifié séparément |
| Jeu Lovelace et simulation des dépôts | Réalisé, données volatiles | `infrastructure/persistence/` | `application/Reviews`, `infrastructure/persistence/inMemoryCardRepository` |
| Bonus 1, délais individuels jusqu’à stabilisation | Réalisé | `reviewIntervalDays` et `lastReviewDate` | `application/Progression`, `domain/card/Scheduling` |
| Bonus 2, scénario Gherkin de progression | Réalisé via HTTP et Chromium | [Scénario](../backend/tests/e2e/Progression.feature) | `e2e/Progression` et [test Playwright](../frontend/e2e/bonus2.pw.ts) |
| Identification et fiches propres à un utilisateur | Conception seulement | `WorkspaceForOwner` et `Workspace` dans `application/Application.ts` | `application/Application` vérifie uniquement l’isolation des espaces |
| Notifications à l’heure choisie | Conception seulement | `ReviewReminderPort`, [extensions prévues](architecture.md#extensions-prévues) | Aucun envoi ni réglage horaire |
| Interface et modèle client | Réalisé | [Vues](../frontend/src/ui), [actions](../frontend/src/application/useDashboard.ts), [architecture](architecture.md#architecture-hexagonale-du-front-end) | [Composants](../frontend/tests/App.test.tsx), [client HTTP](../frontend/tests/http.test.ts) et [parcours Chromium](../frontend/e2e/bonus2.pw.ts) |

Les décisions techniques et les hypothèses de calendrier figurent dans le [carnet de bord](../README.md#carnet-de-bord).
