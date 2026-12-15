# ProcessLab

Application web de pilotage du cycle **Idée → Conception → Réalisation**, réalisée à partir du cahier des charges ProcessLab v1.0 (03/12/2026).

## Stack
- Frontend : Vue 3, TypeScript, Vite, Tailwind CSS 4, Pinia, Axios, Vue Router.
- Backend : Node.js 24, Express 5, TypeScript, Prisma.
- Base : PostgreSQL 17.
- Authentification : JWT + bcrypt.
- Exécution locale : Docker Compose ou installation native (Windows sans Docker).

## Fonctionnalités livrées dans cette base
- Connexion, gestion des rôles (ADMIN, CHEF_PROJET, MEMBRE, COMMANDITAIRE).
- Création de projets sans budget obligatoire, avec responsable et phases automatiques : Idée, Conception, Réalisation.
- Pilotage de la réalisation par sprints datés, objectifs d'itération et tableau Kanban.
- Tâches affectées aux membres, priorités, dépendances et transitions d'état contrôlées.
- Vue équipe filtrable par projet, sprint, responsable et priorité, avec suivi des tâches en cours, terminées et bloquées.
- Progression du projet et de chaque sprint, plus suivi des livrables.
- Validation de phase avec contrôles RG04, RG05, RG06 et approbation GO/NO-GO.
- Dépôt et téléchargement des livrables (PDF, DOCX, XLSX, PNG, ZIP, 10 Mo max).
- Export PDF du rapport projet.
- Historique des transitions de tâches.
- Documentation OpenAPI disponible sur `/api/docs`.

> Les notifications SMTP, pipeline CI/CD, tests de charge, monitoring Prometheus/Grafana, sauvegardes planifiées et analyse OWASP ZAP sont préparés/documentés mais nécessitent une configuration d'exploitation réelle. Ils ne sont pas prétendus actifs par défaut.

## Démarrage rapide (Docker)
1. Installer Docker Desktop.
2. Copier `.env.example` vers `.env`.
3. Modifier `JWT_SECRET` et `ADMIN_PASSWORD`.
4. Lancer :
   ```bash
   docker compose up --build
   ```
5. Ouvrir http://localhost:5173
6. Compte initial : `admin@processlab.local` / valeur de `ADMIN_PASSWORD`.

API : http://localhost:3000/api/v1  
Swagger : http://localhost:3000/api/docs

## Démarrage sans Docker

### Windows

Prérequis : Windows 10/11, Node.js 24 ou plus récent (npm inclus) et PostgreSQL 17 installé et démarré comme service Windows. Docker n'est pas nécessaire.

1. Dans pgAdmin ou `psql`, créez un utilisateur et une base locale (remplacez le mot de passe par le vôtre) :
   ```sql
   CREATE USER processlab WITH PASSWORD 'mot-de-passe-local';
   CREATE DATABASE processlab OWNER processlab;
   ```
2. À la racine du projet, lancez la configuration :
   ```powershell
   .\setup-windows.bat
   ```
   Au premier lancement, le script crée `backend/.env` et `frontend/.env`, puis s'arrête pour laisser le temps de configurer l'environnement.
3. Dans `backend/.env`, adaptez `DATABASE_URL` au mot de passe de l'utilisateur PostgreSQL. Remplacez aussi `JWT_SECRET` par une valeur aléatoire d'au moins 32 caractères et choisissez `ADMIN_PASSWORD`. Gardez `UPLOAD_DIR=./uploads`.
4. Relancez `setup-windows.bat`. Il installe les dépendances, génère le client Prisma, applique les migrations et crée le compte administrateur initial.
5. Démarrez l'application :
   ```powershell
   .\start-windows.bat
   ```
   L'interface s'ouvre sur http://localhost:5173. L'API est disponible sur http://localhost:3000.

Le compte initial utilise `ADMIN_EMAIL` et `ADMIN_PASSWORD` de `backend/.env`. Les données restent dans PostgreSQL local et les fichiers déposés dans `backend/uploads`. Pour arrêter l'application, fermez les deux fenêtres de terminal ouvertes par le script.

### macOS/Linux (commandes manuelles)

Copiez `backend/.env.example` vers `backend/.env` et configurez-y l'URL de votre PostgreSQL local, le secret JWT et le mot de passe administrateur.

```bash
cd backend
npm install
npx prisma generate
npm run migrate
npm run seed
npm run dev
```

Dans un second terminal :

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

## Structure
- `frontend/` : interface Vue.
- `backend/` : API Express, règles métier, Prisma, fichiers.
- `docs/` : architecture, règles, sécurité, tests et guide utilisateur.
- `docker-compose.yml` : PostgreSQL + API + interface.

## Règles métier codées côté serveur
- RG01 : budget facultatif à la création ; toute valeur fournie est >= 0.
- RG02 : ordres de phases uniques.
- RG03 : première phase = Idée, ordre 1.
- RG04 : Réalisation ne démarre qu'après validation de Conception.
- RG05 : une phase terminée ne contient que des tâches terminées.
- RG06 : une phase terminée possède au moins un livrable.
- RG07 : charge strictement positive.
- RG08 : pas d'auto-dépendance.
- RG09 : une tâche ne démarre que si ses dépendances sont terminées.
- RG10 : nom de membre unique dans un processus.
- RG11 : un projet possède exactement un responsable et au moins une phase.
- Les tâches d'un sprint appartiennent à la phase Réalisation du même projet.
- Un sprint ne peut être clôturé tant que des tâches ne sont pas terminées ou réaffectées.

## Notes de mise en production
- Configurer HTTPS au niveau du reverse proxy Nginx.
- Utiliser un secret JWT fort, SMTP réel, stockage persistant sécurisé et sauvegardes quotidiennes.
- Ne pas exposer PostgreSQL publiquement.
- Créer les comptes nominatifs et remplacer le mot de passe initial.
- Faire valider la recette par le commanditaire avant toute mise en production.
