# Catalogue des règles métier ProcessLab

| ID | Règle | Implémentation |
|---|---|---|
| RG01 | Budget facultatif à la création ; positif ou nul s'il est fourni | Valeur par défaut zéro, Zod `nonnegative()` et type Decimal |
| RG02 | Ordres de phase uniques par projet | Contrainte unique Prisma `(projetId, ordre)` |
| RG03 | Un projet commence par Idée ordre 1 | Création transactionnelle des trois phases |
| RG04 | Réalisation après Conception terminée | `validatePhaseCompletion()` |
| RG05 | Phase terminée seulement si toutes ses tâches sont terminées | `validatePhaseCompletion()` |
| RG06 | Phase terminée avec au moins un livrable | `validatePhaseCompletion()` |
| RG07 | Charge strictement positive | Zod `positive()` |
| RG08 | Pas d'auto-dépendance | `assertNoCycle()` (auto-dépendance) |
| RG09 | Démarrage si dépendances terminées | `validateTaskStart()` |
| RG10 | Noms des membres uniques par processus | Contrainte unique Prisma `(name, processusId)` |
| RG11 | Un responsable et au moins une phase | `responsableId` obligatoire + création des phases |
| RG12 | Les tâches d'un sprint sont en Réalisation et dans le même projet | Validation serveur à la création et à la réaffectation |
| RG13 | Un sprint ne se clôture qu'une fois ses tâches terminées ou réaffectées | Vérification serveur avant changement d'état |
| RG14 | Une tâche passe par En cours avant d'être terminée | Validation serveur de transition |

Les contrôles RG04 à RG06 s'exécutent côté serveur avant la validation de phase. Les refus sont structurés en HTTP 422 avec la liste des motifs. RG09 renvoie HTTP 409 et les tâches bloquantes.
