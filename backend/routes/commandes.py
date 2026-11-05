from flask import Blueprint, Response
from bson.json_util import dumps
from backend.database import db

commandes_bp = Blueprint("commandes", __name__)

@commandes_bp.route("/api/commandes", methods=["GET"])
def get_commandes():
    commandes = list(db.commandes.find())

    return Response(
        dumps(commandes),
        mimetype="application/json"
    )