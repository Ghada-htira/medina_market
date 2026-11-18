
from datetime import datetime, timezone
from uuid import uuid4

from flask import Blueprint, Response, request
from bson import ObjectId
from bson.json_util import dumps
from backend.database import db

commandes_bp = Blueprint("commandes", __name__)

# Frais de livraison appliqués à chaque commande.
FRAIS_LIVRAISON = 8.0


@commandes_bp.route("/api/commandes", methods=["GET"])
def get_commandes():
    commandes = list(db.commandes.find())

    return Response(
        dumps(commandes),
        mimetype="application/json"
    )


@commandes_bp.route("/api/commandes", methods=["POST"])
def creer_commande():
    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return Response(
            dumps({"erreur": "Corps JSON invalide."}),
            status=400,
            mimetype="application/json"
        )

    client_id = data.get("client_id")
    lignes = data.get("lignes")
    mode_paiement = data.get("mode_paiement", "non_renseigne")

    # Validation du client
    if not isinstance(client_id, str) or not client_id.strip():
        return Response(
            dumps({"erreur": "client_id est obligatoire."}),
            status=400,
            mimetype="application/json"
        )

    client_id = client_id.strip()

    client = db.clients.find_one({"_id": client_id})

    if not client:
        return Response(
            dumps({"erreur": "Client introuvable."}),
            status=404,
            mimetype="application/json"
        )

    # Validation des lignes de commande
    if not isinstance(lignes, list) or not lignes or len(lignes) > 50:
        return Response(
            dumps({
                "erreur": "La commande doit contenir entre 1 et 50 lignes."
            }),
            status=400,
            mimetype="application/json"
        )

    if not isinstance(mode_paiement, str) or len(mode_paiement) > 40:
        return Response(
            dumps({"erreur": "Mode de paiement invalide."}),
            status=400,
            mimetype="application/json"
        )

    # Regrouper les lignes qui concernent le même produit.
    quantites = {}

    for ligne in lignes:
        if not isinstance(ligne, dict):
            return Response(
                dumps({"erreur": "Format de ligne invalide."}),
                status=400,
                mimetype="application/json"
            )

        produit_id = ligne.get("produit_id")
        quantite = ligne.get("quantite")

        if not isinstance(produit_id, str) or not ObjectId.is_valid(produit_id):
            return Response(
                dumps({"erreur": "Identifiant de produit invalide."}),
                status=400,
                mimetype="application/json"
            )

        # bool est un sous-type de int en Python : on le refuse explicitement.
        if isinstance(quantite, bool) or not isinstance(quantite, int) or quantite <= 0:
            return Response(
                dumps({"erreur": "Chaque quantité doit être un entier positif."}),
                status=400,
                mimetype="application/json"
            )

        produit_id = ObjectId(produit_id)
        quantites[produit_id] = quantites.get(produit_id, 0) + quantite

    # Vérifier les produits et préparer les lignes avec les prix de la base.
    lignes_commande = []
    produits_a_decrementer = []
    sous_total = 0.0

    for produit_id, quantite in quantites.items():
        produit = db.produits.find_one({
            "_id": produit_id,
            "actif": True
        })

        if not produit:
            return Response(
                dumps({"erreur": f"Produit introuvable ou inactif : {produit_id}"}),
                status=404,
                mimetype="application/json"
            )

        if produit.get("stock", 0) < quantite:
            return Response(
                dumps({
                    "erreur": f"Stock insuffisant pour le produit {produit.get('nom')}."
                }),
                status=409,
                mimetype="application/json"
            )

        prix_unitaire = float(produit["prix"])
        montant_ligne = prix_unitaire * quantite
        sous_total += montant_ligne

        lignes_commande.append({
            "produit_id": produit_id,
            "sku": produit.get("sku", ""),
            "nom": produit.get("nom", ""),
            "categorie": produit.get("categorie", ""),
            "vendeur_id": produit.get("vendeur_id", ""),
            "quantite": quantite,
            "prix_unitaire": prix_unitaire
        })

        produits_a_decrementer.append((produit_id, quantite))

    # Utiliser l'adresse par défaut du client, ou sa première adresse.
    adresses = client.get("adresses", [])
    adresse = next(
        (a for a in adresses if a.get("par_defaut") is True),
        adresses[0] if adresses else None
    )

    if not adresse:
        return Response(
            dumps({"erreur": "Le client ne possède aucune adresse de livraison."}),
            status=400,
            mimetype="application/json"
        )

    # Décrémentation conditionnelle et atomique du stock.
    decrements_effectues = []

    for produit_id, quantite in produits_a_decrementer:
        resultat = db.produits.update_one(
            {
                "_id": produit_id,
                "actif": True,
                "stock": {"$gte": quantite}
            },
            {
                "$inc": {"stock": -quantite}
            }
        )

        if resultat.modified_count != 1:
            # Annuler les décréments déjà effectués si une ligne échoue.
            for id_annulation, qte_annulation in decrements_effectues:
                db.produits.update_one(
                    {"_id": id_annulation},
                    {"$inc": {"stock": qte_annulation}}
                )

            return Response(
                dumps({
                    "erreur": "Stock insuffisant ou modifié entre-temps. Réessayez."
                }),
                status=409,
                mimetype="application/json"
            )

        decrements_effectues.append((produit_id, quantite))

    # Préparer et enregistrer la commande.
    maintenant = datetime.now(timezone.utc)
    numero = f"CMD-{maintenant.year}-{uuid4().hex[:8].upper()}"

    commande = {
        "numero": numero,
        "client_id": client_id,
        "date_commande": maintenant,
        "lignes": lignes_commande,
        "sous_total": round(sous_total, 3),
        "frais_livraison": FRAIS_LIVRAISON,
        "montant_total": round(sous_total + FRAIS_LIVRAISON, 3),
        "statut": "en_attente",
        "historique_statuts": [
            {
                "statut": "en_attente",
                "date": maintenant
            }
        ],
        "paiement": {
            "mode": mode_paiement,
            "date": None
        },
        "livraison": {
            "adresse": adresse
        }
    }

    try:
        resultat = db.commandes.insert_one(commande)
        commande["_id"] = resultat.inserted_id

    except Exception:
        # Si l'enregistrement échoue, restituer les stocks.
        for produit_id, quantite in decrements_effectues:
            db.produits.update_one(
                {"_id": produit_id},
                {"$inc": {"stock": quantite}}
            )

        return Response(
            dumps({"erreur": "Impossible d'enregistrer la commande."}),
            status=500,
            mimetype="application/json"
        )

    return Response(
        dumps({
            "message": "Commande créée avec succès.",
            "commande": commande
        }),
        status=201,
        mimetype="application/json"
    )
