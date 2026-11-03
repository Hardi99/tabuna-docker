# PROBLEME N°1

Error: Database is uninitialized and superuser password is not specified.

       You must specify POSTGRES_PASSWORD to a non-empty value for the superuser. For example, "-e POSTGRES_PASSWORD=password" on "docker run".


       You may also use "POSTGRES_HOST_AUTH_METHOD=trust" to allow all connections without a password. This is *not* recommended.

Symptôme : Aucune variable n'est chargée

Cause : Il n'y avait aucun .env, la variable ne se chargeait pas

Preuve : La commande ls -Force ne montrait pas de fichier .env

J'ai crée un fichier .env et relancé, à présent le containeur db tourne 

# PROBLEME N°2

2026/11/02 16:58:47 [emerg] 1#1: host not found in upstream "front:5173" in /etc/nginx/nginx.conf:12

Sypmtome : Docker ne reconnait pas le nommé front

Cause : NGINX cherche à appeler un service qui s'appelle front mais dans le docker-compose il se nomme frontend

Preuve : nginx.conf:12 Dans le docker-compose le service s'appelle bien frontend

# PROBLEME N°3 :

Sypmtome : NGINX RENverra une erreur 502 mauvaise porte

Cause : NGINX cherche à appeler le service backend tournant sur le port 5000 mais dans docker-compose il est défini sur 3000

Preuve : nginx.conf:17 + compose:21 + index.js

# PROBLEME N°4

http://localhost:3000/api/health

{
  "status": "error",
  "error": "connect ECONNREFUSED 127.0.0.1:5432"
}

Symptome : Le backend refuse la connexion vers l'adresse 127 port 5432

Cause : erreur dans l'url il indique le mauvais service docker-compose.yml ligne 24 DATABASE_URL: postgres://${POSTGRES_USER}:${POSTGRES_PASSWORD}@localhost:5432/${POSTGRES_DB}

Preuve : docker compose exec backend getent hosts db, 172.21.0.2      db

Dans le conteneur backend, localhost désigne le conteneur, or Postgres tourne dans le conteneur db

# PROBLEME N°5

Symptôme : erreur 500 pour le health et erreur CORS pour le message dans l’onglet Réseau
Cause : le navigateur interdit les origines différentes
Preuve : App.jsx, ligne 5

# PROBLEME N°6

Syptôme : frontend a accès à DB (getent affichait l'Ip de db avant/ maintenant il affiche rien)
Cause : frontend  est sur le réseau backend qu'il n'appelle jamais
Preuve : docker-compose.yml lignes 12-13, 43-46

# PROBLEME N°7

Symptôme : On peut accéder au front et au back sans NGINX
Cause : les clés ports présentes dans les services
Preuve : docker-compose.yml lignes 25-26, 39-40

# PROBLEME N°8

Symptôme : Décalage entre la db et le backend
Cause : Le backend attend que la db soit lancée pas qu'elle soit prête, il n'y a pas de healtcheck dans le service db
Preuve : m2_backend  | 2026-11-03T07:45:32.049959038Z API listening on port 3000

m2_db       | 2026-11-03T07:45:33.602821273Z 2026-11-03 07:45:33.602 UTC [1] LOG:  database system is ready to accept connections

docker-compose.yml lignes 27-28

# PROBLEME N°9

Symptôme : Fuite du postgres_password dans les logs
Cause : Une ligne restante qui envoie ces infos dans les logs
Preuve : backend/src/index.js ligne n°29

# RESUME

Pourquoi le front n'appelle pas l'API ? A cause des fautes de noms et de ports (Problème n°2 et 3)
Pourquoi la db ne répond pas ? Le backend n'attend pas que db soit prêt (Problème n°8)
Quels services ne communiquent pas : backend et frontend Problèmes n°2 et 3

L'application est cassée il y a des défauts de nommage et de communication. Des secrets sont exposés, des portes sont ouvertes pour rien il ne doit y avoir qu'une seule porte 8080 (le nginx)