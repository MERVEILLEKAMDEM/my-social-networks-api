# My Social Networks API

API REST développée dans le cadre du projet **My Social Networks** (refonte des API de gestion d'événements et de groupes).

Elle permet de gérer : les utilisateurs, les événements, les groupes, les fils de discussion (messages et commentaires), les albums photo, les sondages, la billetterie, la shopping list et le covoiturage (bonus).

## Documentation Postman

Documentation publiée : **https://marvelous-553976.docs.buildwithfern.com**

La collection se trouve aussi dans le dépôt : [`postman/My_Social_Networks_API.postman_collection.json`](postman/My_Social_Networks_API.postman_collection.json)

Pour chaque route, la documentation contient l'URL, l'explication fonctionnelle, un exemple de body et un exemple de réponse.

## Stack technique

- **Node.js** (>= 18) + **Express**
- **MongoDB** + **Mongoose**
- bcryptjs (hash des mots de passe), helmet, cors, morgan
- Docker / docker compose (optionnel)

## Installation

### Avec Docker (le plus simple)

```bash
docker compose up -d --build
```

L'API est disponible sur `http://localhost:3000` et MongoDB sur `localhost:27017`.

### Sans Docker

Prérequis : Node.js et une base MongoDB qui tourne en local.

```bash
npm install
cp .env.example .env
npm run dev      # ou npm start
```

### Variables d'environnement

| Variable | Description | Défaut |
|---|---|---|
| `PORT` | Port de l'API | `3000` |
| `MONGO_URI` | URL de connexion MongoDB | `mongodb://localhost:27017/my_social_networks` |
| `PUBLIC_URL` | URL publique, utilisée pour les liens de partage | `http://localhost:3000` |

## Tester l'API

1. Importer la collection `postman/My_Social_Networks_API.postman_collection.json` dans Postman.
2. Vérifier la variable de collection `baseUrl` (`http://localhost:3000`).
3. Lancer la collection complète avec le **Collection Runner** : les requêtes sont ordonnées comme un scénario et les ids créés sont enregistrés automatiquement dans les variables. Chaque requête contient un test sur le code HTTP attendu (124 requêtes).

En ligne de commande avec Newman :

```bash
npx newman run postman/My_Social_Networks_API.postman_collection.json
```

## Structure du projet

```
src/
├── app.js               # configuration Express
├── server.js            # point d'entrée
├── config/db.js         # connexion MongoDB
├── models/              # schémas Mongoose
├── controllers/         # logique des routes
├── routes/              # définition des routes
├── services/
│   ├── access.js        # vérification des droits (membre, organisateur, admin...)
│   └── cascade.js       # suppressions en cascade
├── middlewares/         # gestion des erreurs
└── utils/               # helpers (pagination, AppError...)
postman/                 # collection Postman
```

## Conventions

- Les réponses sont au format JSON : `{ "data": ... }`
- Les listes sont paginées : `?page=1&limit=20` → `{ "data": [...], "pagination": { "page", "limit", "total", "pages" } }`
- Les erreurs : `{ "error": { "status", "message", "details" } }`
- Codes HTTP : `200`, `201`, `204`, `400` (données invalides), `403` (action non autorisée), `404` (introuvable), `409` (conflit / doublon)
- Pas d'authentification : l'utilisateur qui fait l'action est indiqué dans le body (`author`, `createdBy`, `user`, `userId`, `driver`) et l'utilisateur qui consulte dans le paramètre `?viewer=`.

## Modèle de données

| Collection | Champs principaux |
|---|---|
| **User** | firstName, lastName, email (unique), password (hashé), birthDate, phone, city, avatar, bio |
| **Event** | name, description, startDate, endDate, location, coverPhoto, visibility (public/private), organizers[], participants[], group, ticketingEnabled, shoppingListEnabled, carpoolEnabled |
| **Group** | name, description, icon, coverPhoto, type (public/private/secret), allowMemberPosts, allowMemberEvents, admins[], members[] |
| **Thread** | title, group **ou** event, createdBy |
| **Message** | thread, author, content, comments[] (author, content) |
| **Album** | event, name, description, createdBy |
| **Photo** | album, author, url, caption, comments[] |
| **Poll** | event, createdBy, title, questions[] (label, options[]) |
| **PollResponse** | poll, user, answers[] (question, option) |
| **TicketType** | event, name, price, quantity, sold |
| **Ticket** | event, ticketType, buyer (firstName, lastName, email, address), purchaseDate |
| **ShoppingItem** | event, user, name (unique par événement), quantity, arrivalTime |
| **Carpool** | event, driver, departureLocation, departureTime, price, seats, maxDetourMinutes, passengers[] |

## Endpoints

Toutes les routes sont préfixées par `/api`.

### Utilisateurs
| Méthode | Route | Description |
|---|---|---|
| POST | `/users` | Créer un utilisateur (email unique) |
| GET | `/users` | Lister (`search`, `page`, `limit`) |
| GET | `/users/:id` | Détail |
| PATCH | `/users/:id` | Modifier |
| DELETE | `/users/:id` | Supprimer |
| GET | `/users/:id/events` | Événements de l'utilisateur (avec son rôle) |
| GET | `/users/:id/groups` | Groupes de l'utilisateur (avec son rôle) |

### Événements
| Méthode | Route | Description |
|---|---|---|
| POST | `/events` | Créer un événement |
| GET | `/events` | Lister (`viewer`, `search`, `group`, `from`, `to`) |
| GET | `/events/:id` | Détail (`viewer` pour un événement privé) |
| PATCH | `/events/:id` | Modifier |
| DELETE | `/events/:id` | Supprimer (+ données liées) |
| GET | `/events/:id/participants` | Organisateurs et participants |
| POST | `/events/:id/participants` | Ajouter un participant |
| DELETE | `/events/:id/participants/:userId` | Retirer un participant |
| POST | `/events/:id/organizers` | Ajouter un organisateur |
| DELETE | `/events/:id/organizers/:userId` | Retirer un organisateur (min. 1) |
| POST | `/events/:id/invite-group-members` | Inviter tous les membres du groupe en un clic |
| POST | `/events/:id/share` | Liens de partage réseaux sociaux (groupe public) |

### Groupes
| Méthode | Route | Description |
|---|---|---|
| POST | `/groups` | Créer un groupe (+ fil de discussion par défaut) |
| GET | `/groups` | Lister (`viewer`, `search`, `type`) |
| GET | `/groups/:id` | Détail (groupe secret : membres uniquement) |
| PATCH | `/groups/:id` | Modifier les paramètres |
| DELETE | `/groups/:id` | Supprimer |
| GET | `/groups/:id/members` | Admins et membres |
| POST | `/groups/:id/members` | Ajouter un membre |
| DELETE | `/groups/:id/members/:userId` | Retirer un membre |
| POST | `/groups/:id/admins` | Ajouter un administrateur |
| DELETE | `/groups/:id/admins/:userId` | Retirer un administrateur (min. 1) |
| POST | `/groups/:groupId/events` | Créer un événement dans le groupe (invite tous les membres) |

### Fils de discussion, messages, commentaires
| Méthode | Route | Description |
|---|---|---|
| POST | `/threads` | Créer un fil (`group` **ou** `event`) |
| GET / POST | `/groups/:groupId/threads` | Fils d'un groupe |
| GET / POST | `/events/:eventId/threads` | Fils d'un événement |
| GET / PATCH / DELETE | `/threads/:id` | Détail / modifier / supprimer |
| GET / POST | `/threads/:threadId/messages` | Messages d'un fil |
| GET / PATCH / DELETE | `/messages/:id` | Détail / modifier / supprimer |
| GET / POST | `/messages/:id/comments` | Commentaires d'un message |
| PATCH / DELETE | `/messages/:id/comments/:commentId` | Modifier / supprimer un commentaire |

### Albums photo
| Méthode | Route | Description |
|---|---|---|
| GET / POST | `/events/:eventId/albums` | Albums d'un événement |
| GET / PATCH / DELETE | `/albums/:id` | Détail / modifier / supprimer |
| GET / POST | `/albums/:albumId/photos` | Photos d'un album |
| GET / PATCH / DELETE | `/photos/:id` | Détail / modifier / supprimer |
| GET / POST | `/photos/:id/comments` | Commentaires d'une photo |
| PATCH / DELETE | `/photos/:id/comments/:commentId` | Modifier / supprimer un commentaire |

### Sondages
| Méthode | Route | Description |
|---|---|---|
| GET / POST | `/events/:eventId/polls` | Sondages d'un événement (création par un organisateur) |
| GET / PATCH / DELETE | `/polls/:id` | Détail / modifier / supprimer |
| GET / POST | `/polls/:id/responses` | Réponses (1 réponse par question, 1 fois par participant) |
| PUT / DELETE | `/poll-responses/:id` | Modifier / supprimer une réponse |
| GET | `/polls/:id/results` | Résultats (votes et pourcentages) |

### Billetterie
| Méthode | Route | Description |
|---|---|---|
| GET / POST | `/events/:eventId/ticket-types` | Types de billets (nom, montant, quantité) |
| GET / PATCH / DELETE | `/ticket-types/:id` | Détail / modifier / supprimer |
| GET / POST | `/events/:eventId/tickets` | Billets achetés / acheter un billet |
| GET / PATCH / DELETE | `/tickets/:id` | Détail / modifier / annuler |

### Shopping list
| Méthode | Route | Description |
|---|---|---|
| GET / POST | `/events/:eventId/shopping-items` | Liste / ajouter un élément |
| GET / PATCH / DELETE | `/shopping-items/:id` | Détail / modifier / supprimer |

### Covoiturage (bonus)
| Méthode | Route | Description |
|---|---|---|
| GET / POST | `/events/:eventId/carpools` | Trajets proposés (`available=true`) / proposer un trajet |
| GET / PATCH / DELETE | `/carpools/:id` | Détail / modifier / supprimer |
| POST | `/carpools/:id/passengers` | Réserver une place |
| DELETE | `/carpools/:id/passengers/:userId` | Annuler une réservation |

## Règles métier implémentées

- **Utilisateurs** : email unique (`409`), mot de passe hashé et jamais renvoyé.
- **Événements** : au moins 1 organisateur, date de fin après la date de début, événement privé visible uniquement par les invités, billetterie réservée aux événements publics.
- **Groupes** : au moins 1 administrateur et 1 membre, les admins sont automatiquement membres, groupe secret invisible pour les non-membres. Création d'événement dans un groupe avec invitation automatique de tous les membres, création réservée aux admins si `allowMemberEvents = false`. Partage sur les réseaux sociaux pour les événements des groupes publics.
- **Fils de discussion** : liés à un groupe **ou** un événement (pas les deux). Messages publiés par les membres / participants (admins uniquement si `allowMemberPosts = false`). Commentaires par tout membre / participant.
- **Albums** : liés à un événement, photos postées et commentées uniquement par les participants.
- **Sondages** : créés par un organisateur, au moins 1 question et 2 réponses possibles par question, une seule réponse choisie par question, un participant répond une seule fois.
- **Billetterie** : types de billets créés par un organisateur, quantité limitée (réservation atomique, pas de survente), 1 seul billet par personne et par événement, date d'achat enregistrée.
- **Shopping list** : uniquement si activée, chaque élément est unique par événement (insensible à la casse).
- **Covoiturage** : uniquement si activé, nombre de places contrôlé, temps maximum d'écart (`maxDetourMinutes`).
- **Suppressions en cascade** : supprimer un événement supprime ses fils, albums, photos, sondages, billets, shopping list et covoiturages.
