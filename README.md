# Medina Market

Application web de commerce électronique développée dans le cadre du projet Medina Market.

Le projet permet de consulter un catalogue de produits, rechercher et filtrer des articles, consulter les détails et les avis, passer des commandes, suivre leur statut et consulter un tableau de bord vendeur.

## 1. Technologies utilisées

### Frontend
- React
- TypeScript
- Vite
- CSS
- Axios

### Backend
- Python
- Flask
- PyMongo
- MongoDB
- BSON

### Base de données
- MongoDB
- Index simples, composés et textuels
- Agrégations MongoDB

## 2. Architecture du projet

```text
medina_market/
│
├── backend/
│   ├── app.py
│   ├── database.py
│   ├── create_indexes.py
│   ├── test_catalogue.py
│   │
│   └── routes/
│       ├── avis.py
│       ├── clients.py
│       ├── commandes.py
│       ├── produits.py
│       └── vendeurs.py
│
├── data/
│   ├── avis.json
│   ├── clients.json
│   ├── commandes.json
│   ├── produits.json
│   └── vendeurs.json
│
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── services/
│   │   ├── types/
│   │   ├── App.tsx
│   │   └── main.tsx
│   ├── package.json
│   └── vite.config.ts
│
└── scripts/
    ├── .env
    ├── .env.example
    ├── .gitignore
    └── requirements.txt
```

## 3. Fonctionnalités développées

### F1 – Catalogue des produits

- Affichage paginé des produits actifs.
- Filtrage dynamique par catégorie.
- Filtrage par prix minimum et maximum.
- Filtrage par tags.
- Filtrage des produits disponibles en stock.
- Tri par prix croissant et décroissant.
- Tri par nom et date d'ajout.
- Pagination configurable avec une limite maximale de 100 produits.
- Récupération dynamique des catégories et des tags depuis MongoDB.

Endpoints :

- `GET /api/produits`
- `GET /api/categories`
- `GET /api/tags`
- `GET /api/produits/<produit_id>`

Exemples :

```http
GET /api/produits?page=1&limite=12
GET /api/produits?categorie=Décoration
GET /api/produits?prix_min=10&prix_max=100
GET /api/produits?en_stock=true
GET /api/produits?tri=prix_croissant
```

### F2 – Recherche full-text

- Recherche textuelle avec MongoDB.
- Classement des résultats par pertinence.
- Combinaison de la recherche avec les filtres du catalogue.
- Index textuel avec pondération des champs.

Pondérations :

| Champ | Poids |
|---|---:|
| nom | 10 |
| sku | 8 |
| tags | 5 |
| description | 2 |

Langue de l'index : français.

Endpoint :

- `GET /api/produits?recherche=mot`

### F3 – Détail des produits et avis

- Consultation des informations détaillées d'un produit.
- Affichage des images et caractéristiques.
- Caractéristiques dynamiques selon la catégorie du produit.
- Affichage des tags et du stock.
- Affichage des évaluations et des avis.
- Pagination des avis associés à un produit.

Endpoints :

- `GET /api/produits/<produit_id>`
- `GET /api/produits/<produit_id>/avis`
- `GET /api/avis`

### F4 – Passation des commandes

- Création d'une commande.
- Vérification de l'existence du client.
- Vérification de l'existence et de l'activité des produits.
- Validation des quantités.
- Calcul des prix à partir des données MongoDB.
- Regroupement des lignes concernant un même produit.
- Décrémentation conditionnelle du stock.
- Gestion des stocks insuffisants.
- Enregistrement de l'historique des statuts.
- Calcul du sous-total, des frais de livraison et du montant total.

Frais de livraison configurés : 8 TND.

Endpoints :

- `GET /api/commandes`
- `POST /api/commandes`

Exemple de création :

```json
{
  "client_id": "C00001",
  "mode_paiement": "especes",
  "lignes": [
    {
      "produit_id": "IDENTIFIANT_OBJECTID",
      "quantite": 1
    }
  ]
}
```

La mise à jour du stock utilise une opération conditionnelle MongoDB afin d'empêcher la vente d'une quantité supérieure au stock disponible.

**Limite technique :** les décrémentations de plusieurs produits et l'insertion de la commande ne sont pas encore protégées par une transaction MongoDB multi-documents. La compensation du stock est utilisée en cas d'échec.

### F5 – Espace client

- Consultation de l'historique des commandes.
- Pagination des commandes.
- Consultation du statut actuel.
- Affichage de l'historique des changements de statut.

Endpoints :

- `GET /api/clients`
- `GET /api/clients/<client_id>/commandes`
- `GET /api/clients/<client_id>/commandes/<numero>/suivi`

### F6 – Tableau de bord vendeur

- Chiffre d'affaires annuel.
- Chiffre d'affaires mensuel.
- Quantités vendues.
- Classement des cinq meilleurs produits.
- Note moyenne des produits.
- Nombre d'avis.
- Visualisation graphique des statistiques.

Endpoint :

- `GET /api/vendeurs`
- `GET /api/vendeurs/<vendeur_id>/statistiques?annee=2026`

Les statistiques sont calculées avec des pipelines d'agrégation MongoDB.

## 4. Prérequis

Installer les éléments suivants :

- Python 3.10 ou supérieur.
- Node.js et npm.
- MongoDB Community Server ou un serveur MongoDB accessible.
- Git.

## 5. Installation

Cloner le projet :

```bash
git clone <URL_DU_DEPOT>
cd medina_market
```

### 5.1 Environnement Python

Créer un environnement virtuel :

```powershell
python -m venv venv
```

Activer l'environnement :

```powershell
.\venv\Scripts\Activate.ps1
```

Installer les dépendances :

```powershell
pip install -r scripts/requirements.txt
```

### 5.2 Configuration MongoDB

Créer le fichier :

```text
scripts/.env
```

Ajouter les variables suivantes :

```env
MONGO_URI=mongodb://localhost:27017/
DATABASE_NAME=medina
FLASK_DEBUG=True
```

Adapter `MONGO_URI` selon la configuration de MongoDB.

Ne jamais publier le fichier `.env` sur GitHub.

### 5.3 Préparation des index

Depuis la racine du projet :

```powershell
python -m backend.create_indexes
```

Ce script vérifie et crée les index nécessaires aux fonctionnalités de l'application.

Principaux index :

- Index du catalogue.
- Index de catégorie et prix.
- Index des produits récents.
- Index de disponibilité du stock.
- Index des tags.
- Index unique du SKU.
- Index full-text.
- Index des avis par produit et date.
- Index des commandes par client et date.
- Index du statut des commandes.
- Index unique du numéro de commande.

### 5.4 Installation du frontend

Ouvrir un terminal dans le dossier frontend :

```powershell
cd frontend
npm install
```

## 6. Démarrage de l'application

L'application utilise deux serveurs indépendants.

### Backend Flask

Depuis la racine du projet :

```powershell
python backend/app.py
```

Backend :

```text
http://127.0.0.1:5000
```

### Frontend React

Dans un deuxième terminal :

```powershell
cd frontend
npm run dev
```

Frontend :

```text
http://localhost:5173
```

Le frontend communique avec le backend via Axios.

L'URL API par défaut est :

```text
http://127.0.0.1:5000/api
```

Elle peut être remplacée par la variable `VITE_API_URL`.

## 7. Pages frontend

| Page | Route |
|---|---|
| Accueil | `/` |
| Catalogue | `/catalogue` |
| Détail produit | `/produit/:id` |
| Espace client | `/compte` |
| Tableau de bord vendeur | `/dashboard` |

## 8. Gestion des erreurs HTTP

Les principales réponses utilisées par l'API :

| Code HTTP | Signification |
|---|---|
| 200 | Requête réussie |
| 201 | Ressource créée |
| 400 | Paramètres ou données invalides |
| 404 | Ressource introuvable |
| 409 | Conflit, notamment stock insuffisant |
| 500 | Erreur interne du serveur |

Les données reçues par les routes sont validées avant leur utilisation dans les requêtes MongoDB.

## 9. Sécurité et limites actuelles

Cette version est une version de projet académique.

À ce stade :

- Aucun mécanisme d'authentification n'est implémenté.
- Aucun système RBAC (Role-Based Access Control) n'est implémenté.
- Les routes API ne disposent pas encore d'une séparation complète des permissions entre clients, vendeurs et administrateurs.
- L'accès aux données doit être considéré comme ouvert dans l'environnement actuel.
- Le fichier `.env` contient la configuration locale et ne doit pas être versionné.

**Important :** cette application ne doit pas être déployée en production avec des données personnelles réelles sans ajouter l'authentification, l'autorisation, la protection des données et les contrôles d'accès nécessaires.

## 10. Évolutions possibles

- Authentification et gestion des sessions.
- RBAC avec rôles client, vendeur et administrateur.
- Protection des routes privées.
- Transactions MongoDB pour les commandes multi-produits.
- Tests automatisés des endpoints.
- Gestion des paiements.
- Gestion des livraisons.
- Déploiement en production.

## 11. État du projet

Les six fonctionnalités principales de la Partie 3 ont été développées et testées :

- F1 : Catalogue.
- F2 : Recherche full-text.
- F3 : Détail produit et avis.
- F4 : Passation des commandes.
- F5 : Espace client.
- F6 : Tableau de bord vendeur.

Les fonctionnalités ont été vérifiées avec des tests API et des tests d'utilisation de l'interface.

---

**Medina Market – Application web de commerce électronique.**