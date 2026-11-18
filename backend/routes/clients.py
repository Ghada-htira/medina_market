
import math

from flask import Blueprint, Response, request
from bson.json_util import dumps
from backend.database import db

clients_bp = Blueprint("clients", __name__)


def json_response(data, status=200):
    return Response(
        dumps(data),
        status=status,
        mimetype="application/json"
    )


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

    return json_response(clients)


@clients_bp.route("/api/clients/<string:client_id>/commandes", methods=["GET"])
def get_historique_commandes(client_id):
    # Vérifier que le client existe.
    client = db.clients.find_one({"_id": client_id})

    if not client:
        return json_response(
            {"erreur": "Client introuvable."},
            404
        )

    # Validation de la pagination.
    try:
        page = int(request.args.get("page", 1))
        limite = int(request.args.get("limite", 10))
    except (TypeError, ValueError):
        return json_response(
            {"erreur": "Les paramètres page et limite doivent être des entiers."},
            400
        )

    if page < 1:
        return json_response(
            {"erreur": "Le numéro de page doit être supérieur ou égal à 1."},
            400
        )

    if limite < 1 or limite > 50:
        return json_response(
            {"erreur": "La limite doit être comprise entre 1 et 50."},
            400
        )

    filtres = {"client_id": client_id}

    total = db.commandes.count_documents(filtres)

    commandes = list(
        db.commandes.find(filtres)
        .sort([
            ("date_commande", -1),
            ("_id", -1)
        ])
        .skip((page - 1) * limite)
        .limit(limite)
    )

    return json_response({
        "commandes": commandes,
        "total": total,
        "page": page,
        "limite": limite,
        "pages": math.ceil(total / limite) if total else 0
    })


@clients_bp.route(
    "/api/clients/<string:client_id>/commandes/<string:numero>/suivi",
    methods=["GET"]
)
def get_suivi_commande(client_id, numero):
    # La recherche utilise les deux identifiants pour vérifier
    # que la commande appartient bien au client.
    commande = db.commandes.find_one({
        "numero": numero,
        "client_id": client_id
    })

    if not commande:
        return json_response(
            {"erreur": "Commande introuvable pour ce client."},
            404
        )

    return json_response({
        "numero": commande.get("numero"),
        "client_id": commande.get("client_id"),
        "date_commande": commande.get("date_commande"),
        "statut_actuel": commande.get("statut"),
        "historique_statuts": commande.get("historique_statuts", [])
    })
