Feature: Progression d'une fiche conforme

  Scenario: Une fiche conforme passe au niveau supérieur
    Given une fiche de revue au niveau 1 avec un seuil de couverture de 80 %
    When une session de revue est déclenchée
    And une mesure de 85 % est saisie
    And la mesure est évaluée
    And la revue est confirmée
    Then la mesure est conforme
    And la fiche passe au niveau 2
    And son nouveau niveau est accessible via GET /cards
