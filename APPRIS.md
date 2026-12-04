# NUMER0 1

le docker-compose charge automatiquement le .env, .env est obligatoire pour que ça marche

# NUMERO 2

dans le compose, le noms des services servent d'hôtes DNS

# NUMERO 3

Il y a plusieurs conteneurs qui chacun a son nom. Il faut mettre le nom du conteneur dans l'url pour l'atteindre, le nom est ensuite transformé en adresse par le DNS interne de docker

# NUMERO 4

Une image c'est comme une classe, un conteneur c'est comme un objet
Avec une image on peut créer plusieurs objets

# NUMERO 5

docker compose ps -a, pour voir qui est mort
docker compose logs <service>, pour lire la 1ʳᵉ erreur
comparer noms et ports entre compose, nginx.conf et le code
F12 → Réseau, pour voir ce que fait le navigateur

# NUMERO 6

Chaque service ne doit avoir accès qu'à ce dont il a besoin et rien d'autre (checker networks)

# NUMERO 7

reverse proxy = Nous passons par 1 seul port pour accéder à tous les services

le navigateur exécute le code React sur le PC, et non dans le conteneur ;
origine = protocole + hôte + port ;
une URL relative évite de coder un hôte en dur ça marchera partout et ça ne cassera pas en cas de modifs

ports: sert à relier un port de ta machine à un port du conteneur. Entre conteneurs du même réseau, ports est inutile.

| Commande | Ce qu'elle fait | Prend en compte |
| --- | --- | ---|
| ```restart``` | redémarre le **même** conteneur | rien de nouveau |
| ```up -d``` | **recrée** le conteneur si le compose a changé | le compose |
| ```up -d --build``` | **reconstruit l'image**, puis recrée | le compose et le code |

- image = classe : le modèle, figé, construit par le Dockerfile
- conteneur = objet : une instance qui tourne, avec son propre localhost
- service = la ligne alice = Personne("Alice") avec ses arguments : la recette d’instanciation (image + variables + ports + réseaux)
# NUMERO 8 — Réseau et HTTP

- Same-Origin Policy : le navigateur bloque la réponse d'une autre origine (CORS error), même si le serveur a répondu 200
- `localhost` dans un conteneur = le conteneur lui-même, jamais le PC ni un autre service

| Code / erreur | Ce que ça veut dire |
| --- | --- |
| 500 | l'appli a planté en interne (ex : connexion DB ratée) |
| 502 Bad Gateway | Nginx n'arrive pas à joindre le service derrière lui |
| 504 Gateway Timeout | Nginx a joint le service mais il répond trop lentement |
| 404 | la route demandée n'existe pas (ex : slash du `proxy_pass`) |
| `host not found` | le **nom** n'existe pas dans le DNS Docker (faute de nom de service) |
| `ECONNREFUSED` | l'adresse existe mais **personne n'écoute** sur ce port |

- Nginx résout les noms des upstreams **au démarrage** : si un conteneur est recréé et change d'IP → 502 → `docker compose restart nginx`
- Les cookies sont liés à l'**hôte**, pas au port : tous les `localhost:xxxx` partagent les mêmes cookies (erreur 400 « Cookie Too Large ») → navigation privée ou `curl.exe -i`

# NUMERO 9 — Dockerfile

- On **mesure avant d'optimiser** : `docker images`, `whoami`
- `node:20` = Debian complète (git, gcc, python3, curl) → lourd et grande **surface d'attaque**
- `slim` = Debian allégée ; `alpine` = autre distribution, minuscule (musl au lieu de glibc : attention aux paquets natifs comme `bcrypt`, `sharp`)
- Cache : Docker refait une étape **et toutes les suivantes** dès que ce qu'elle reçoit change → copier `package*.json`, `npm install`, **puis** `COPY . .` (du moins modifié au plus modifié)
- `USER node` juste avant `CMD` : on construit en root, on **exécute** en utilisateur limité → l'appli ne peut modifier ni son code ni ses dépendances
- `COPY` copie toujours en root (sauf `--chown`)
- Multi-stage : `FROM ... AS nom`, un stage peut repartir d'un autre (`FROM base AS prod`) ; le compose choisit avec `build: target:`
- `devDependencies` (nodemon) = dev seulement → `npm install --omit=dev` en prod
- `npm ci` = versions exactes du `package-lock.json`, reproductible, mais exige ce fichier
- `CMD ["node", "src/index.js"]` plutôt que `npm start` : node reçoit directement les signaux d'arrêt (pas de npm intermédiaire qui finit en SIGTERM)

# NUMERO 10 — Secrets

- Une variable d'environnement se lit partout : `docker inspect` (depuis l'extérieur), `env` (dans le conteneur), et les logs si on la `console.log`
- Docker secret = un **fichier** monté dans `/run/secrets/<nom>`, déclaré à 2 niveaux (racine : d'où il vient ; service : qui y a droit)
- Images officielles : variables `*_FILE` (`POSTGRES_PASSWORD_FILE`) → la clé finit par `_FILE`, la valeur est le **chemin dans le conteneur**
- `${...}` est remplacé **sur le PC** depuis le `.env`, avant le conteneur → le compose ne peut jamais lire le contenu d'un secret ; c'est le code qui lit le fichier (`fs.readFileSync(...).trim()`)
- `.trim()` enlève le retour à la ligne invisible (`\n`, `\r\n`) ajouté par les éditeurs
- Postgres ne lit le mot de passe qu'à la **première initialisation** du volume

# NUMERO 11 — Healthchecks

- `depends_on` simple attend que le conteneur soit **lancé**, pas **prêt**
- `condition: service_healthy` attend que le healthcheck réussisse
- db : `pg_isready` ; backend : appeler `/api/health`, qui teste aussi la DB
- `start_period` = délai de grâce, `start_interval` = tests rapprochés pendant ce délai (Docker 25+), `interval` = rythme normal, `retries` = échecs avant « unhealthy »
