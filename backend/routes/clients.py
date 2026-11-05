from flask import Blueprint, Response
from bson.json_util import dumps
from backend.database import db

clients_bp = Blueprint("clients", __name__)

@clients_bp.route("/api/clients", methods=["GET"])
def get_clients():
    clients = list(db.clients.find(
        {},
        {
            "password": 0,
            "mot_de_passe": 0,
            "token": 0
        }
    ))

    return Response(
        dumps(clients),
        mimetype="application/json"
    )