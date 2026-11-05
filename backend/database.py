import os
from pathlib import Path

from dotenv import load_dotenv
from pymongo import MongoClient

# Charger le fichier .env situé à la racine
ROOT_DIR = Path(__file__).resolve().parent.parent
load_dotenv(ROOT_DIR / ".env")

MONGO_URI = os.getenv("MONGO_URI", "mongodb://localhost:27017/")
DATABASE_NAME = os.getenv("DATABASE_NAME", "medina")

# Connexion MongoDB
client = MongoClient(
    MONGO_URI,
    serverSelectionTimeoutMS=5000
)

db = client[DATABASE_NAME]


def test_connection():
    try:
        client.admin.command("ping")
        print("Connexion MongoDB réussie !")
        print(f"Base de données : {DATABASE_NAME}")
        return True

    except Exception as error:
        print(f"Erreur de connexion MongoDB : {error}")
        return False