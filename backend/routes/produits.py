
import math

from flask import Blueprint, request, Response, jsonify
from bson import ObjectId
from bson.json_util import dumps
from pymongo.errors import PyMongoError

from backend.database import db


produits_bp = Blueprint("produits", __name__)


def get_parametre(nom, valeur_defaut=""):
    """
    Récupère un paramètre GET simple.
    Refuse les paramètres répétés pour éviter les valeurs ambiguës.
    """
    valeurs = request.args.getlist(nom)

    if len(valeurs) > 1:
        raise ValueError(f"Paramètre répété : {nom}")

    return valeurs[0].strip() if valeurs else valeur_defaut


@produits_bp.route("/api/produits", methods=["GET"])
def get_produits():

    try:
        # =================================================
        # 1. RÉCUPÉRATION DES PARAMÈTRES
        # =================================================

        recherche = get_parametre("recherche")
        categorie = get_parametre("categorie")
        tag = get_parametre("tag")
        tri = get_parametre("tri", "recent")
        en_stock = get_parametre("en_stock").lower()

        # =================================================
        # 2. VALIDATION DES PARAMÈTRES NUMÉRIQUES
        # =================================================

        page = int(get_parametre("page", "1"))
        limite = int(get_parametre("limite", "12"))

        prix_min = (
            float(get_parametre("prix_min"))
            if "prix_min" in request.args else None
        )

        prix_max = (
            float(get_parametre("prix_max"))
            if "prix_max" in request.args else None
        )

        if page < 1 or page > 100000:
            return jsonify({
                "erreur": "Numéro de page invalide"
            }), 400

        if limite < 1:
            return jsonify({
                "erreur": "La limite doit être supérieure à 0"
            }), 400

        limite = min(limite, 100)

        if prix_min is not None and (
            not math.isfinite(prix_min) or prix_min < 0
        ):
            return jsonify({
                "erreur": "Prix minimum invalide"
            }), 400

        if prix_max is not None and (
            not math.isfinite(prix_max) or prix_max < 0
        ):
            return jsonify({
                "erreur": "Prix maximum invalide"
            }), 400

        if (
            prix_min is not None
            and prix_max is not None
            and prix_min > prix_max
        ):
            return jsonify({
                "erreur": "Le prix minimum dépasse le prix maximum"
            }), 400

        if en_stock not in ("", "true", "false"):
            return jsonify({
                "erreur": "Valeur en_stock invalide"
            }), 400

        # =================================================
        # 3. VALIDATION DES CHAÎNES
        # =================================================

        if len(recherche) > 100:
            return jsonify({
                "erreur": "Recherche trop longue (100 caractères maximum)"
            }), 400

        if len(categorie) > 100 or len(tag) > 100:
            return jsonify({
                "erreur": "Catégorie ou tag trop long"
            }), 400

        # =================================================
        # 4. VALIDATION DU TRI
        # =================================================

        tris = {
            "prix_croissant": ("prix", 1),
            "prix_decroissant": ("prix", -1),
            "nom": ("nom", 1),
            "recent": ("date_ajout", -1)
        }

        if tri not in tris:
            return jsonify({
                "erreur": "Critère de tri invalide"
            }), 400

        champ_tri, ordre = tris[tri]

        # =================================================
        # 5. CONSTRUCTION DES FILTRES MONGODB
        # =================================================

        filtres = {
            "actif": True
        }

        if recherche:
            filtres["$text"] = {
                "$search": recherche
            }

        if categorie:
            filtres["categorie"] = categorie

        if tag:
            filtres["tags"] = tag

        if prix_min is not None or prix_max is not None:

            filtres["prix"] = {}

            if prix_min is not None:
                filtres["prix"]["$gte"] = prix_min

            if prix_max is not None:
                filtres["prix"]["$lte"] = prix_max

        if en_stock == "true":
            filtres["stock"] = {
                "$gt": 0
            }

        # =================================================
        # 6. PAGINATION ET RÉCUPÉRATION
        # =================================================

        collection = db["produits"]

        debut = (page - 1) * limite

        total = collection.count_documents(filtres)

        if recherche:

            projection = {
                "score": {
                    "$meta": "textScore"
                }
            }

            produits = list(
                collection.find(filtres, projection)
                .sort([
                    ("score", {"$meta": "textScore"}),
                    (champ_tri, ordre),
                    ("_id", 1)
                ])
                .skip(debut)
                .limit(limite)
            )

        else:

            produits = list(
                collection.find(filtres)
                .sort([
                    (champ_tri, ordre),
                    ("_id", 1)
                ])
                .skip(debut)
                .limit(limite)
            )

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
        ), 200

    except ValueError as error:
        return jsonify({
            "erreur": str(error) or "Paramètre invalide"
        }), 400

    except PyMongoError:
        return jsonify({
            "erreur": "Erreur lors de la consultation des produits"
        }), 500


# =====================================================
# 7. DÉTAIL D'UN PRODUIT
# =====================================================

@produits_bp.route("/api/produits/<string:produit_id>", methods=["GET"])
def get_produit(produit_id):

    if not ObjectId.is_valid(produit_id):
        return jsonify({
            "erreur": "Identifiant de produit invalide"
        }), 400

    try:
        produit = db["produits"].find_one({
            "_id": ObjectId(produit_id),
            "actif": True
        })

        if produit is None:
            return jsonify({
                "erreur": "Produit introuvable"
            }), 404

        return Response(
            dumps(produit),
            mimetype="application/json"
        ), 200

    except PyMongoError:
        return jsonify({
            "erreur": "Erreur lors de la consultation du produit"
        }), 500


# =====================================================
# 8. LISTE DYNAMIQUE DES CATÉGORIES
# =====================================================

@produits_bp.route("/api/categories", methods=["GET"])
def get_categories():

    try:
        categories = db["produits"].distinct(
            "categorie",
            {"actif": True}
        )

        return jsonify(sorted(categories)), 200

    except PyMongoError:
        return jsonify({
            "erreur": "Impossible de récupérer les catégories"
        }), 500


# =====================================================
# 9. LISTE DYNAMIQUE DES TAGS
# =====================================================

@produits_bp.route("/api/tags", methods=["GET"])
def get_tags():

    try:
        tags = db["produits"].distinct(
            "tags",
            {"actif": True}
        )

        return jsonify(sorted(tags)), 200

    except PyMongoError:
        return jsonify({
            "erreur": "Impossible de récupérer les tags"
        }), 500
