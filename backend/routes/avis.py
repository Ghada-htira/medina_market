from flask import Blueprint, Response
from bson.json_util import dumps
from backend.database import db

avis_bp = Blueprint("avis", __name__)

@avis_bp.route("/api/avis", methods=["GET"])
def get_avis():
    avis = list(db.avis.find())

    return Response(
        dumps(avis),
        mimetype="application/json"
    )