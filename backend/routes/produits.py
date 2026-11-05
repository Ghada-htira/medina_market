
import re

from flask import Blueprint, request, Response, jsonify
from bson.json_util import dumps

from backend.database import db
from bson import ObjectId


produits_bp = Blueprint("produits", __name__)


@produits_bp.route("/api/produits", methods=["GET"])
def get_produits():

    # 1. Récupération des paramètres
    recherche = request.args.get("recherche", "").strip()
    categorie = request.args.get("categorie", "").strip()
    tri = request.args.get("tri", "recent")

    prix_min = request.args.get("prix_min", type=float)
    prix_max = request.args.get("prix_max", type=float)

    page = request.args.get("page", default=1, type=int)
    limite = request.args.get("limite", default=12, type=int)

    # 2. Validation des paramètres
    if page < 1:
        return jsonify({"erreur": "La page doit être supérieure à 0"}), 400

    if limite < 1:
        return jsonify({"erreur": "La limite doit être supérieure à 0"}), 400

    limite = min(limite, 100)

    if prix_min is not None and prix_min < 0:
        return jsonify({"erreur": "Le prix minimum ne peut pas être négatif"}), 400

    if prix_max is not None and prix_max < 0:
        return jsonify({"erreur": "Le prix maximum ne peut pas être négatif"}), 400

    if prix_min is not None and prix_max is not None:
        if prix_min > prix_max:
            return jsonify({"erreur": "Le prix minimum dépasse le prix maximum"}), 400

    # 3. Construction des filtres MongoDB
    filtres = {
        "actif": True
    }

    # Recherche par nom, description, SKU ou tags
    if recherche:
        terme = re.escape(recherche)

        filtres["$or"] = [
            {"nom": {"$regex": terme, "$options": "i"}},
            {"description": {"$regex": terme, "$options": "i"}},
            {"sku": {"$regex": terme, "$options": "i"}},
            {"tags": {"$regex": terme, "$options": "i"}}
        ]

    # Filtre par catégorie
    if categorie:
        filtres["categorie"] = categorie

    # Filtre par intervalle de prix
    if prix_min is not None or prix_max is not None:

        filtres["prix"] = {}

        if prix_min is not None:
            filtres["prix"]["$gte"] = prix_min

        if prix_max is not None:
            filtres["prix"]["$lte"] = prix_max

    # 4. Tri des produits
    tris = {
        "prix_croissant": ("prix", 1),
        "prix_decroissant": ("prix", -1),
        "nom": ("nom", 1),
        "recent": ("date_ajout", -1)
    }

    champ_tri, ordre = tris.get(
        tri,
        ("date_ajout", -1)
    )

    # 5. Pagination
    debut = (page - 1) * limite

    collection = db["produits"]

    # Nombre total de produits correspondant aux filtres
    total = collection.count_documents(filtres)

    # Récupération des produits
    produits = list(
        collection.find(filtres)
        .sort(champ_tri, ordre)
        .skip(debut)
        .limit(limite)
    )

    # 6. Préparation de la réponse
    resultat = {
        "produits": produits,
        "total": total,
        "page": page,
        "limite": limite,
        "pages": (total + limite - 1) // limite
    }

    return Response(
        dumps(resultat),
        mimetype="application/json"
    )

@produits_bp.route("/api/produits/<string:produit_id>", methods=["GET"])
def get_produit(produit_id):

    # Vérifier que l'identifiant est un ObjectId valide
    if not ObjectId.is_valid(produit_id):
        return jsonify({
            "erreur": "Identifiant de produit invalide"
        }), 400

    # Rechercher le produit dans MongoDB
    produit = db["produits"].find_one({
        "_id": ObjectId(produit_id),
        "actif": True
    })

    # Vérifier si le produit existe
    if produit is None:
        return jsonify({
            "erreur": "Produit introuvable"
        }), 404

    # Retourner le produit
    return Response(
        dumps(produit),
        mimetype="application/json"
    )