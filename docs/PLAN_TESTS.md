# Plan de tests et recette

| ID | Scénario | Résultat attendu |
|---|---|---|
| T01 | Connexion avec mauvais mot de passe | HTTP 401 |
| T02 | Créer un projet sans budget | HTTP 201, budget interne par défaut à zéro |
| T03 | Créer un sprint avec dates inversées | HTTP 400 |
| T04 | Affecter une tâche d'un autre projet à un sprint | HTTP 400 |
| T05 | Clôturer un sprint avec tâches non terminées | HTTP 409 |
| T06 | Terminer une tâche sans l'avoir démarrée | HTTP 409 |
| T07 | Valider phase avec tâche non terminée | HTTP 422 / RG05 |
| T08 | Valider phase sans livrable | HTTP 422 / RG06 |
| T09 | Valider Réalisation avant Conception | HTTP 422 / RG04 |
| T10 | Démarrer tâche avec dépendance non terminée | HTTP 409 / RG09 |
| T11 | Créer tâche avec charge nulle | HTTP 400 / RG07 |
| T12 | Accéder à un projet hors périmètre | HTTP 403 |
| T13 | Déposer fichier supérieur à 10 Mo | Refus upload |
| T14 | Déposer format non autorisé | Refus upload |

Les tests unitaires et intégration complémentaires sont à étoffer pour couvrir toutes les règles RG01 à RG11 et les parcours Playwright. La recette finale doit être signée par le commanditaire.
