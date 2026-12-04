# PROBLEME N°1

Error: Database is uninitialized and superuser password is not specified.

       You must specify POSTGRES_PASSWORD to a non-empty value for the superuser. For example, "-e POSTGRES_PASSWORD=password" on "docker run".


       You may also use "POSTGRES_HOST_AUTH_METHOD=trust" to allow all connections without a password. This is *not* recommended.

- Symptôme : Aucune variable n'est chargée

- Cause : Il n'y avait aucun .env, la variable ne se chargeait pas

- Preuve : La commande ls -Force ne montrait pas de fichier .env

J'ai crée un fichier .env et relancé, à présent le containeur db tourne 

# PROBLEME N°2

2026/11/02 16:58:47 [emerg] 1#1: host not found in upstream "front:5173" in /etc/nginx/nginx.conf:12

- Symptôme : Docker ne reconnait pas le nommé front

- Cause : NGINX cherche à appeler un service qui s'appelle front mais dans le docker-compose il se nomme frontend

- Preuve : nginx.conf:12 Dans le docker-compose le service s'appelle bien frontend

# PROBLEME N°3 :

- Symptôme : NGINX RENverra une erreur 502 mauvaise porte

- Cause : NGINX cherche à appeler le service backend tournant sur le port 5000 mais dans docker-compose il est défini sur 3000

- Preuve : nginx.conf:17 + compose:21 + index.js

# PROBLEME N°4

http://localhost:3000/api/health

{
  "status": "error",
  "error": "connect ECONNREFUSED 127.0.0.1:5432"
}

- Symptôme : Le backend refuse la connexion vers l'adresse 127 port 5432

- Cause : erreur dans l'url il indique le mauvais service docker-compose.yml ligne 24 DATABASE_URL: postgres://${POSTGRES_USER}:${POSTGRES_PASSWORD}@localhost:5432/${POSTGRES_DB}

- Preuve : docker compose exec backend getent hosts db, 172.21.0.2      db

Dans le conteneur backend, localhost désigne le conteneur, or Postgres tourne dans le conteneur db

# PROBLEME N°5

- Symptôme : erreur 500 pour le health et erreur CORS pour le message dans l’onglet Réseau
- Cause : le navigateur interdit les origines différentes
- Preuve : App.jsx, ligne 5

# PROBLEME N°6

- Symptôme : frontend a accès à DB (getent affichait l'Ip de db avant/ maintenant il affiche rien)
- Cause : frontend  est sur le réseau backend qu'il n'appelle jamais
- Preuve : docker-compose.yml lignes 12-13, 43-46

# PROBLEME N°7

- Symptôme : On peut accéder au front et au back sans NGINX
- Cause : les clés ports présentes dans les services
- Preuve : docker-compose.yml lignes 25-26, 39-40

# PROBLEME N°8

- Symptôme : Décalage entre la db et le backend
- Cause : Le backend attend que la db soit lancée pas qu'elle soit prête, il n'y a pas de healtcheck dans le service db
- Preuve : m2_backend  | 2026-11-03T07:45:32.049959038Z API listening on port 3000

m2_db       | 2026-11-03T07:45:33.602821273Z 2026-11-03 07:45:33.602 UTC [1] LOG:  database - System is ready to accept connections

docker-compose.yml lignes 27-28

- Correction :
  - `db` : healthcheck `pg_isready -U ${POSTGRES_USER} -d ${POSTGRES_DB}` → Postgres n'est « healthy » que lorsqu'il accepte réellement les connexions
  - `backend` : `depends_on: db: condition: service_healthy` → le backend ne démarre qu'une fois la DB prête
  - `backend` : healthcheck `wget --spider http://localhost:${API_PORT}/api/health` → vérifie l'API **et** sa connexion à la DB (la route fait un `SELECT 1`)
  - `nginx` : `depends_on: backend: condition: service_healthy` → la porte d'entrée n'ouvre qu'une fois toute la chaîne prête
- Vérification : `docker compose ps` affiche `m2_db (healthy)` puis `m2_backend (healthy)` ; dans les logs, « ready to accept connections » apparaît **avant** « API listening »

Avant : backend prêt 1,5 s **avant** la DB
```
m2_backend | 2026-11-03T07:45:32.049Z API listening on port 3000
m2_db      | 2026-11-03T07:45:33.602Z database system is ready to accept connections
```
Après : backend lancé 6 s **après** la DB
```
m2_db      | 2026-12-04T11:00:54.856Z database system is ready to accept connections
m2_backend | 2026-12-04T11:01:00.952Z API listening on port 3000
```

| Service | Healthcheck | Démarre quand… | Pourquoi |
|---|---|---|---|
| `db` | `pg_isready` | immédiatement | Postgres doit accepter les connexions, pas juste être lancé |
| `backend` | `wget --spider /api/health` | `db` est **healthy** | l'API teste la DB via `SELECT 1` : healthy = API **et** DB OK |
| `frontend` | aucun | immédiatement | Vite n'a aucune dépendance |
| `nginx` | aucun | `frontend` **started** + `backend` **healthy** | ne pas router vers une API pas encore prête |

| Paramètre | Valeur | Rôle |
|---|---|---|
| `start_period` | 30-35 s | délai de grâce : les échecs pendant le démarrage ne comptent pas |
| `start_interval` | 3 s | test rapproché pendant ce délai → passe vite à healthy |
| `interval` | 30 s | ensuite, test toutes les 30 s pour ne pas surcharger |
| `timeout` / `retries` | 5 s / 5 | « unhealthy » après 5 échecs consécutifs |

# PROBLEME N°9

- Symptôme : Fuite du postgres_password dans les logs
- Cause : Une ligne restante qui envoie ces infos dans les logs
- Preuve : backend/src/index.js ligne n°29, et `docker inspect` / `env` affichaient `POSTGRES_PASSWORD=change-me` et `DATABASE_URL=...change-me...`
- Correction :
  - `console.log` de `DATABASE_URL` supprimé
  - `db` : `POSTGRES_PASSWORD_FILE: /run/secrets/postgres_password` + Docker secret déclaré depuis `secrets/postgres_password.txt` (gitignoré)
  - `backend` : reçoit le même secret, le code lit le fichier (`fs.readFileSync(...).trim()`) et passe `host`, `user`, `password`, `database` au `Pool` → plus de `DATABASE_URL` avec mot de passe
- Vérification : `docker inspect m2_db` n'affiche plus que `POSTGRES_PASSWORD_FILE=/run/secrets/postgres_password` ; `/api/health` → `{"status":"ok","db":1}`

# PROBLEME N°10

- Symptôme : GET /api/health via 8080 renvoie 404 Cannot GET /health
- Cause : le / à la fin du proxy_pass remplace le préfixe /api/ de la location, donc Nginx transmet /health au lieu de /api/health
- Preuve : nginx.conf:24 + la ligne de log upstream: "http://...:5000/health"
- Correction : retrait du slash → 200

# PROBLEME N°11

- Symptôme : une modification de `App.jsx` ou `index.js` n'apparaît pas sans `docker compose up -d --build`
- Cause : le code est copié dans l'image par `COPY . .` au build, aucun volume ne relie le dossier du PC au conteneur
- Preuve : `API_BASE` toujours à `http://localhost:3000` dans le conteneur après modification du fichier, jusqu'au rebuild
- Correction :
  - `docker-compose.override.yml` (chargé automatiquement en dev) : `target: dev`, volumes `./backend:/app` et `./frontend:/app`, volume anonyme `/app/node_modules` pour garder les dépendances de l'image
  - backend : `nodemon -L` (polling, car les événements de fichiers Windows ne traversent pas le volume) ; frontend : `CHOKIDAR_USEPOLLING=true`
  - Nginx : `proxy_http_version 1.1` + en-têtes `Upgrade` / `Connection` pour laisser passer le WebSocket du hot reload de Vite
- Vérification : modification de `index.js` et `App.jsx` visible sur http://localhost:8080 sans rebuild

# RESUME

Pourquoi le front n'appelle pas l'API ? A - Cause des fautes de noms et de ports (Problème n°2 et 3)
Pourquoi la db ne répond pas ? Le backend n'attend pas que db soit prêt (Problème n°8)
Quels services ne communiquent pas : backend et frontend Problèmes n°2 et 3

L'application est cassée il y a des défauts de nommage et de communication. Des secrets sont exposés, des portes sont ouvertes pour rien il ne doit y avoir qu'une seule porte 8080 (le nginx)

## Bilan Partie 2 — Nginx, point d'entrée unique

| Rôle | Problèmes corrigés | Effet |
|---|---|---|
| Nginx **sait** joindre les services | n°2 (nom `frontend`), n°3 (port `3000`), n°10 (slash du `proxy_pass`) | 502 → 404 → 200 |
| Le navigateur **passe par** Nginx | n°5 (`API_BASE` en URL relative) | même origine, plus de CORS |
| **Impossible** de contourner Nginx | n°7 (suppression des `ports` de backend et frontend) | seul `8080` est exposé |

Corrections complémentaires :
- n°4 : `DATABASE_URL` pointe vers `db` → le backend joint Postgres
- n°6 : frontend retiré du réseau `backend` et de son `depends_on` → moindre privilège

Corrigés ensuite : n°9 (Partie 4, secrets), n°8 (Partie 5, healthchecks), n°11 (Partie 6, hot reload)

## Bilan Partie 3 — Dockerfiles

| Objectif | Avant | Après | Preuve |
|---|---|---|---|
| Taille (backend) | 1.6 GB (`node:20`, Debian complète) | 216 MB prod / 221 MB dev (`node:20-alpine`) | `docker images` ; prod mesurée avec `docker compose -f docker-compose.yml build backend` |
| Taille (frontend) | 1.8 GB | 418 MB | ancien Dockerfile reconstruit via `git show 4d899d1:frontend/Dockerfile` |
| Cache | `COPY . .` avant `npm install` → réinstall à chaque modif | `COPY package*.json` → `npm install` → `COPY . .` | `CACHED` sur `npm install` |
| Non-root | `whoami` → `root` | `USER node` juste avant `CMD` ; code et `node_modules` appartiennent à root | `whoami` → `node`, `ls -la /app` |
| Multi-stage | une seule image avec nodemon | stages `base` / `dev` / `prod`, prod en `--omit=dev` + `CMD ["node", "src/index.js"]` | nodemon absent de `node_modules/.bin` en prod |

| Image de base | Taille (disque) |
|---|---|
| `node:20` | ~1.6 GB avec l'appli |
| `node:20-slim` | 293 MB |
| `node:20-alpine` | 194 MB |

Le frontend gagne moins (÷ 4 contre ÷ 7) : il n'a pas de stage prod sans devDependencies, Vite, React et leurs outils de build restent dans l'image.

Frontend : mêmes principes (alpine, cache, `USER node`). Effet de bord du non-root : Vite écrit son cache dans `node_modules/.vite`, or `node_modules` a été créé par `npm install` en root → l'utilisateur `node` n'a pas le droit d'y écrire (erreur EACCES, permission refusée). Correction : `cacheDir: '/tmp/vite-cache'`, un dossier où tout utilisateur peut écrire, plutôt que de rendre `node_modules` modifiable par l'appli.

## Bilan Parties 4 à 6

| Partie | Problème | Correction |
|---|---|---|
| 4 — Secrets | n°9 | Docker secret + `*_FILE`, lecture du fichier dans le backend |
| 5 — Healthchecks | n°8 | `pg_isready`, `/api/health`, `condition: service_healthy` |
| 6 — Dev | n°11 | override dev, volumes, polling, WebSocket via Nginx |

