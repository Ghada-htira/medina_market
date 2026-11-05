from flask import Flask, jsonify
from flask_cors import CORS

from backend.database import db, test_connection

from backend.routes.produits import produits_bp
from backend.routes.vendeurs import vendeurs_bp
from backend.routes.clients import clients_bp
from backend.routes.commandes import commandes_bp
from backend.routes.avis import avis_bp

app = Flask(__name__)
CORS(app)

# Enregistrement des routes
app.register_blueprint(produits_bp)
app.register_blueprint(vendeurs_bp)
app.register_blueprint(clients_bp)
app.register_blueprint(commandes_bp)
app.register_blueprint(avis_bp)


@app.route("/")
def home():
    return jsonify({
        "message": "Bienvenue dans l'API Medina Market",
        "status": "success"
    })


@app.route("/api/health")
def health():
    if test_connection():
        return jsonify({
            "status": "success",
            "message": "API connectée à MongoDB",
            "database": db.name
        }), 200

    return jsonify({
        "status": "error",
        "message": "Impossible de se connecter à MongoDB"
    }), 500


if __name__ == "__main__":
    app.run(
        host="127.0.0.1",
        port=5000,
        debug=True
    )