
import os
from pathlib import Path

from dotenv import load_dotenv
from pymongo import MongoClient
from pymongo.errors import PyMongoError


# ============================================================
# CONFIGURATION DU PROJET
# ============================================================

# Racine du projet : medina_market/
ROOT_DIR = Path(__file__).resolve().parent.parent

# Fichier de configuration : medina_market/scripts/.env
ENV_FILE = ROOT_DIR / "scripts" / ".env"

# Charger les variables d'environnement
load_dotenv(dotenv_path=ENV_FILE)


# ============================================================
# VARIABLES D'ENVIRONNEMENT
# ============================================================

MONGO_URI = os.getenv("MONGO_URI")
DATABASE_NAME = os.getenv("DATABASE_NAME", "medina")

# Vérifier la présence de l'URI MongoDB
if not MONGO_URI:
    raise RuntimeError(
        f"La variable MONGO_URI est absente. "
        f"Vérifie le fichier : {ENV_FILE}"
    )

if not DATABASE_NAME:
    raise RuntimeError(
        "La variable DATABASE_NAME est absente ou invalide."
    )


# ============================================================
# CONNEXION MONGODB
# ============================================================

client = MongoClient(
    MONGO_URI,
    serverSelectionTimeoutMS=5000,
    connectTimeoutMS=5000,
)

# Sélection de la base de données
db = client[DATABASE_NAME]


# ============================================================
# TEST DE CONNEXION
# ============================================================

def test_connection():
    """
    Vérifie la disponibilité du serveur MongoDB.
    Retourne True si la connexion fonctionne, False sinon.
    """

    try:
        client.admin.command("ping")

        print("Connexion MongoDB réussie !")
        print(f"Base de données : {DATABASE_NAME}")

        return True

    except PyMongoError as error:
        print(f"Erreur de connexion MongoDB : {error}")

        return False


# ============================================================
# FERMETURE DE LA CONNEXION
# ============================================================

def close_connection():
    """
    Ferme proprement la connexion MongoDB.
    """

    client.close()
    print("Connexion MongoDB fermée.")
