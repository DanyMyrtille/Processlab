# Architecture technique

## Vue logique
Navigateur (Vue 3 + TypeScript + Pinia) → API REST (Express 5) → services métier / Prisma → PostgreSQL 17.

Le serveur est responsable de toutes les règles de gestion. L'interface ne constitue jamais une barrière de sécurité.
Le déploiement local peut utiliser Docker Compose ou une installation native Windows avec Node.js, PostgreSQL local et le proxy API de Vite.

## Modules backend
- `routes.ts` : contrôleurs HTTP et validation des entrées.
- `middleware.ts` : JWT, RBAC et contrôle d'accès projet.
- `rules.ts` : règles de gestion transversales et erreurs métier.
- `prisma/schema.prisma` : modèle persistant et relations.
- `server.ts` : configuration Express, Helmet, CORS, limitation de débit et documentation.

## Décisions
- Une table `Phase` porte les propriétés communes ; les données spécifiques sont séparées en `Idee`, `Conception`, `Realisation`, partageant l'identifiant de phase.
- Les `Sprint` sont rattachés à un projet ; les tâches de Réalisation peuvent être affectées à un sprint, tandis que les tâches non planifiées restent dans le backlog.
- Les dépendances de tâches utilisent une table d'association `TacheDependance`.
- Les états de tâches alimentent les colonnes Kanban et les agrégats de progression du projet et du sprint.
- Les mots de passe sont hachés avec bcrypt (coût 12).
- Les jetons JWT ont une durée limitée et sont transmis dans l'en-tête Authorization.
- Les fichiers déposés sont stockés hors du répertoire public et servis via une route autorisée.
