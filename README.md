# Face B

Une liste d'albums personnelle pour Noémie et Cédric. Sélectionnez un profil, recherchez des albums sur Deezer, ajoutez-les à votre liste puis tirez au sort parmi vos albums à écouter. Les albums écoutés restent visibles dans leur onglet et peuvent être remis dans la liste. Chaque profil peut ajouter le même album et suivre son écoute indépendamment.

## Utilisation locale

Servir le dossier `dist` avec un serveur HTTP, par exemple `python -m http.server 8000 --directory dist`, puis ouvrir http://localhost:8000. Sans configuration Supabase, les données restent sur l'appareil et ne sont pas synchronisées.

## Base partagée

Dans le projet Supabase de Club 33, exécuter `supabase.sql` dans SQL Editor. `dist/config.js` contient l'URL et la clé publique du même projet. Ne jamais utiliser de clé `service_role`. La table `faceb_albums` est distincte des tables du club.

Comme Club 33, le choix du profil ne comporte pas de mot de passe : toute personne ayant accès à l'application peut choisir un profil et modifier la liste. Les règles Supabase autorisent également les opérations avec la clé publique ; ce mécanisme ne protège pas contre l'usurpation.
