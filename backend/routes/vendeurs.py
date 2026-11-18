
from datetime import datetime
from flask import Blueprint, Response, request
from bson.json_util import dumps
from backend.database import db

vendeurs_bp = Blueprint("vendeurs", __name__)


def json_response(data, status=200):
    return Response(
        dumps(data),
        status=status,
        mimetype="application/json"
    )


@vendeurs_bp.route("/api/vendeurs", methods=["GET"])
def get_vendeurs():
    vendeurs = list(db.vendeurs.find())
    return json_response(vendeurs)


@vendeurs_bp.route(
    "/api/vendeurs/<string:vendeur_id>/statistiques",
    methods=["GET"]
)
def get_statistiques_vendeur(vendeur_id):

    # Vérifier que le vendeur existe
    vendeur = db.vendeurs.find_one({"_id": vendeur_id})

    if not vendeur:
        return json_response(
            {"erreur": "Vendeur introuvable."},
            404
        )

    # Vérifier l'année demandée
    try:
        annee = int(request.args.get("annee", datetime.now().year))
    except (TypeError, ValueError):
        return json_response(
            {"erreur": "L'année doit être un nombre entier."},
            400
        )

    if annee < 2000 or annee > 2100:
        return json_response(
            {"erreur": "L'année doit être comprise entre 2000 et 2100."},
            400
        )

    debut = datetime(annee, 1, 1)
    fin = datetime(annee + 1, 1, 1)

    # --------------------------------------------------
    # 1. CHIFFRE D'AFFAIRES MENSUEL
    # --------------------------------------------------

    pipeline_ca = [
        {
            "$match": {
                "statut": "livree",
                "date_commande": {
                    "$gte": debut,
                    "$lt": fin
                }
            }
        },
        {"$unwind": "$lignes"},
        {
            "$match": {
                "lignes.vendeur_id": vendeur_id
            }
        },
        {
            "$group": {
                "_id": {
                    "$month": "$date_commande"
                },
                "chiffre_affaires": {
                    "$sum": {
                        "$multiply": [
                            "$lignes.quantite",
                            "$lignes.prix_unitaire"
                        ]
                    }
                },
                "quantite_vendue": {
                    "$sum": "$lignes.quantite"
                }
            }
        },
        {"$sort": {"_id": 1}}
    ]

    resultats_ca = list(
        db.commandes.aggregate(pipeline_ca)
    )

    # Préparer les 12 mois, même ceux sans ventes
    noms_mois = [
        "Janvier", "Février", "Mars", "Avril",
        "Mai", "Juin", "Juillet", "Août",
        "Septembre", "Octobre", "Novembre", "Décembre"
    ]

    ca_par_mois = {
        resultat["_id"]: resultat
        for resultat in resultats_ca
    }

    chiffre_affaires_mensuel = []

    for numero_mois in range(1, 13):
        resultat = ca_par_mois.get(numero_mois, {})

        chiffre_affaires_mensuel.append({
            "mois": noms_mois[numero_mois - 1],
            "numero_mois": numero_mois,
            "chiffre_affaires": round(
                resultat.get("chiffre_affaires", 0),
                3
            ),
            "quantite_vendue": resultat.get(
                "quantite_vendue", 0
            )
        })

    chiffre_affaires_total = round(
        sum(
            mois["chiffre_affaires"]
            for mois in chiffre_affaires_mensuel
        ),
        3
    )

    # --------------------------------------------------
    # 2. PRODUITS LES PLUS VENDUS
    # --------------------------------------------------

    pipeline_produits = [
        {"$match": {
            "statut": "livree",
            "date_commande": {
                "$gte": debut,
                "$lt": fin
            }
        }},
        {"$unwind": "$lignes"},
        {"$match": {
            "lignes.vendeur_id": vendeur_id
        }},
        {
            "$group": {
                "_id": "$lignes.produit_id",
                "nom": {"$first": "$lignes.nom"},
                "quantite_vendue": {
                    "$sum": "$lignes.quantite"
                },
                "chiffre_affaires": {
                    "$sum": {
                        "$multiply": [
                            "$lignes.quantite",
                            "$lignes.prix_unitaire"
                        ]
                    }
                }
            }
        },
        {"$sort": {"quantite_vendue": -1}},
        {"$limit": 5}
    ]

    produits_plus_vendus = list(
        db.commandes.aggregate(pipeline_produits)
    )

    # --------------------------------------------------
    # 3. NOTE MOYENNE DES PRODUITS DU VENDEUR
    # --------------------------------------------------

    pipeline_notes = [
        {"$match": {
            "vendeur_id": vendeur_id
        }},
        {
            "$lookup": {
                "from": "avis",
                "localField": "_id",
                "foreignField": "produit_id",
                "as": "avis"
            }
        },
        {"$unwind": "$avis"},
        {
            "$group": {
                "_id": None,
                "note_moyenne": {
                    "$avg": "$avis.note"
                },
                "nombre_avis": {
                    "$sum": 1
                }
            }
        }
    ]

    resultats_notes = list(
        db.produits.aggregate(pipeline_notes)
    )

    if resultats_notes:
        note_moyenne = round(
            resultats_notes[0]["note_moyenne"],
            2
        )
        nombre_avis = resultats_notes[0]["nombre_avis"]
    else:
        note_moyenne = 0
        nombre_avis = 0

    # --------------------------------------------------
    # RÉPONSE FINALE
    # --------------------------------------------------

    statistiques = {
        "vendeur": {
            "id": vendeur_id,
            "nom_boutique": vendeur.get("nom_boutique")
        },
        "annee": annee,
        "chiffre_affaires_total": chiffre_affaires_total,
        "chiffre_affaires_mensuel": chiffre_affaires_mensuel,
        "produits_plus_vendus": produits_plus_vendus,
        "note_moyenne": note_moyenne,
        "nombre_avis": nombre_avis
    }

    return json_response(statistiques)
