# Sécurité et exploitation

- Authentification par e-mail/mot de passe, bcrypt, JWT à durée limitée.
- Verrouillage temporaire après cinq tentatives échouées.
- RBAC côté serveur et contrôle d'accès au périmètre processus/projet.
- Helmet, CORS explicite, limitation de débit, validation Zod.
- Prisma paramètre les requêtes ; les secrets sont exclusivement fournis par environnement.
- Fichiers : liste blanche de types MIME, taille maximale 10 Mo, stockage non public, téléchargement authentifié.
- Ne pas journaliser les mots de passe, jetons ou contenus de livrables.
- HTTPS obligatoire en production via Nginx / certificat TLS.
- Sauvegarde quotidienne de PostgreSQL et des fichiers ; test de restauration mensuel recommandé.
- Durée de conservation et procédure d'effacement à définir avec le responsable de traitement selon les exigences camerounaises applicables.

## À compléter avant production
Configurer SMTP, HTTPS, sauvegardes automatiques, politique de rétention, journalisation centralisée, monitoring, audit de sécurité et tests de charge.
