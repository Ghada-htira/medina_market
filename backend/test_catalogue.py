
import requests

BASE_URL = "http://127.0.0.1:5000/api/produits"

tests = [
    {
        "nom": "Tous les produits",
        "params": {}
    },
    {
        "nom": "Recherche par nom",
        "params": {"recherche": "chemise"}
    },
    {
        "nom": "Filtre par catégorie",
        "params": {"categorie": "Mode"}
    },
    {
        "nom": "Prix maximum",
        "params": {"prix_max": 60}
    },
    {
        "nom": "Tri par prix croissant",
        "params": {"tri": "prix_croissant"}
    },
    {
        "nom": "Pagination",
        "params": {"page": 1, "limite": 5}
    }
]

reussis = 0
echoues = 0

print("\n========== TESTS CATALOGUE MEDINA MARKET ==========\n")

for test in tests:
    nom = test["nom"]
    params = test["params"]

    try:
        response = requests.get(
            BASE_URL,
            params=params,
            timeout=10
        )

        response.raise_for_status()
        data = response.json()

        # Accepter les deux formats de réponse possibles
        if isinstance(data, list):
            produits = data
            total = len(produits)
            page = 1
            limite = len(produits)
            pages = 1 if total > 0 else 0

        elif isinstance(data, dict):
            produits = data.get("produits", [])
            total = data.get("total", 0)
            page = data.get("page", 1)
            limite = data.get("limite", 12)
            pages = data.get("pages", 0)

        else:
            raise AssertionError(
                "Format de réponse JSON inattendu."
            )

        # Vérifier la structure
        assert isinstance(produits, list), \
            "La liste des produits est invalide."

        assert isinstance(total, int), \
            "Le total doit être un entier."

        # Vérifier le filtre par catégorie
        if "categorie" in params:
            assert all(
                p.get("categorie") == params["categorie"]
                for p in produits
            ), "Certains produits ne correspondent pas à la catégorie."

        # Vérifier le prix maximum
        if "prix_max" in params:
            assert all(
                p.get("prix", 0) <= params["prix_max"]
                for p in produits
            ), "Un produit dépasse le prix maximum."

        # Vérifier le tri croissant
        if params.get("tri") == "prix_croissant":
            prix = [
                p["prix"]
                for p in produits
                if "prix" in p
            ]

            assert prix == sorted(prix), \
                "Les produits ne sont pas triés par prix croissant."

        # Vérifier la pagination
        if "limite" in params:
            assert len(produits) <= params["limite"], \
                "La limite de produits est dépassée."

        if isinstance(data, dict):
            assert page >= 1, "Numéro de page invalide."
            assert limite >= 1, "Limite invalide."
            assert pages >= 0, "Nombre de pages invalide."

        print(f"[PASS] {nom}")
        print(f"       Produits retournés : {len(produits)}")
        print(f"       Total : {total}")

        reussis += 1

    except Exception as error:
        print(f"[FAIL] {nom}")
        print(f"       Erreur : {error}")

        echoues += 1

print("\n========== FIN DES TESTS ==========")
print(f"Tests réussis : {reussis}")
print(f"Tests échoués : {echoues}")
print("===================================\n")
