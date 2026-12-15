# Guide d'installation

## Windows sans Docker

1. Installer Node.js 24 ou plus récent et PostgreSQL 17, puis démarrer le service PostgreSQL.
2. Créer un utilisateur PostgreSQL et la base `processlab` (instructions SQL détaillées dans le README).
3. Depuis la racine du projet, lancer `setup-windows.bat`. Au premier lancement, le script crée les fichiers `.env` et s'arrête.
4. Configurer `backend/.env` avec l'URL de la base locale, un secret JWT et un mot de passe administrateur.
5. Relancer `setup-windows.bat` pour installer les dépendances, appliquer les migrations et créer le compte initial.
6. Lancer `start-windows.bat`, puis ouvrir `http://localhost:5173` si le navigateur ne s'ouvre pas automatiquement.

## Docker Compose

1. Installer Docker Desktop.
2. Copier `.env.example` en `.env`.
3. Modifier impérativement les mots de passe et le secret JWT.
4. Exécuter `docker compose up --build`.
5. Vérifier `http://localhost:3000/health`.
6. Ouvrir `http://localhost:5173`.
7. Se connecter avec l'adresse administrateur et le mot de passe de `.env`.
8. Créer les comptes nominatifs puis remplacer le mot de passe initial.

Pour arrêter : `docker compose down`. Pour conserver les données, ne pas supprimer les volumes. Pour réinitialiser entièrement la base locale : `docker compose down -v` (destructif).
