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