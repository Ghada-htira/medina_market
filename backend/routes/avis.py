
from flask import Blueprint, request, Response, jsonify
from bson import ObjectId
from bson.json_util import dumps

from backend.database import db


avis_bp = Blueprint("avis", __name__)


@avis_bp.route("/api/avis", methods=["GET"])
def get_avis():
    """Liste générale des avis avec pagination."""

    try:
        page = int(request.args.get("page", 1))
        limite = int(request.args.get("limite", 10))
    except (ValueError, TypeError):
        return jsonify({"erreur": "Paramètres de pagination invalides"}), 400

    if page < 1 or limite < 1:
        return jsonify({"erreur": "Page et limite doivent être positives"}), 400

    limite = min(limite, 50)
    debut = (page - 1) * limite

    collection = db["avis"]
    total = collection.count_documents({})

    avis = list(
        collection.find({})
        .sort([("date", -1), ("_id", -1)])
        .skip(debut)
        .limit(limite)
    )

    resultat = {
        "avis": avis,
        "total": total,
        "page": page,
        "limite": limite,
        "pages": (total + limite - 1) // limite
    }

    return Response(dumps(resultat), mimetype="application/json"), 200


@avis_bp.route(
    "/api/produits/<string:produit_id>/avis",
    methods=["GET"]
)
def get_avis_produit(produit_id):
    """Retourne les avis paginés d'un produit."""

    if not ObjectId.is_valid(produit_id):
        return jsonify({
            "erreur": "Identifiant de produit invalide"
        }), 400

    produit_object_id = ObjectId(produit_id)

    produit = db["produits"].find_one({
        "_id": produit_object_id,
        "actif": True
    })

    if produit is None:
        return jsonify({
            "erreur": "Produit introuvable"
        }), 404

    try:
        page = int(request.args.get("page", 1))
        limite = int(request.args.get("limite", 5))
    except (ValueError, TypeError):
        return jsonify({
            "erreur": "Paramètres de pagination invalides"
        }), 400

    if page < 1 or limite < 1:
        return jsonify({
            "erreur": "Page et limite doivent être positives"
        }), 400

    limite = min(limite, 50)
    debut = (page - 1) * limite

    filtres = {"produit_id": produit_object_id}

    collection = db["avis"]
    total = collection.count_documents(filtres)

    avis = list(
        collection.find(filtres)
        .sort([("date", -1), ("_id", -1)])
        .skip(debut)
        .limit(limite)
    )

    resultat = {
        "avis": avis,
        "total": total,
        "page": page,
        "limite": limite,
        "pages": (total + limite - 1) // limite
    }

    return Response(
        dumps(resultat),
        mimetype="application/json"
    ), 200
