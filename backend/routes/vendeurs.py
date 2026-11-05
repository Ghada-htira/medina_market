
from flask import Blueprint, Response
from bson.json_util import dumps
from backend.database import db

vendeurs_bp = Blueprint("vendeurs", __name__)

@vendeurs_bp.route("/api/vendeurs", methods=["GET"])
def get_vendeurs():
    vendeurs = list(db.vendeurs.find())
    return Response(
        dumps(vendeurs),
        mimetype="application/json"
    )
