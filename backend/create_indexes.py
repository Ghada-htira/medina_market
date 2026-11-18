
from backend.database import db


def create_index_if_missing(collection, keys, name, unique=False):
    """
    Crée un index uniquement s'il n'existe pas déjà
    avec les mêmes champs et les mêmes options.
    """

    existing_indexes = collection.index_information()

    expected_keys = (
        list(keys)
        if isinstance(keys, list)
        else [(keys, 1)]
    )

    for index_name, info in existing_indexes.items():
        existing_keys = info["key"]

        if (
            existing_keys == expected_keys
            and info.get("unique", False) == unique
        ):
            print(f"Index déjà existant : {index_name}")
            return

    collection.create_index(
        keys,
        name=name,
        unique=unique
    )

    print(f"Index créé : {name}")


def create_indexes():

    print("Vérification et création des index MongoDB...\n")

    # =====================================================
    # 1. INDEX PRODUITS : CATALOGUE
    # =====================================================

    produits = db["produits"]

    # Catégorie et prix
    create_index_if_missing(
        produits,
        [
            ("actif", 1),
            ("categorie", 1),
            ("prix", 1)
        ],
        "idx_catalogue_categorie_prix"
    )

    # Produits récents
    create_index_if_missing(
        produits,
        [
            ("actif", 1),
            ("date_ajout", -1)
        ],
        "idx_catalogue_recent"
    )

    # Disponibilité en stock
    create_index_if_missing(
        produits,
        [
            ("actif", 1),
            ("stock", 1)
        ],
        "idx_catalogue_stock"
    )

    # Tags
    create_index_if_missing(
        produits,
        "tags",
        "idx_produits_tags"
    )

    # SKU unique
    create_index_if_missing(
        produits,
        "sku",
        "idx_produits_sku",
        unique=True
    )

    # =====================================================
    # 2. INDEX FULL-TEXT : RECHERCHE
    # =====================================================

    existing_indexes = produits.index_information()

    text_index_exists = any(
        any(
            key[0] == "_fts"
            for key in info["key"]
        )
        for info in existing_indexes.values()
    )

    if text_index_exists:
        print("Index full-text déjà existant.")
        print(
            "Vérifie qu'il utilise bien les champs "
            "nom, description, sku et tags."
        )
    else:
        produits.create_index(
            [
                ("nom", "text"),
                ("description", "text"),
                ("sku", "text"),
                ("tags", "text")
            ],
            name="idx_produits_text",
            default_language="french",
            weights={
                "nom": 10,
                "sku": 8,
                "tags": 5,
                "description": 2
            }
        )

        print("Index full-text créé : idx_produits_text")

    # =====================================================
    # 3. INDEX AVIS
    # =====================================================

    avis = db["avis"]

    create_index_if_missing(
        avis,
        [
            ("produit_id", 1),
            ("date", -1)
        ],
        "idx_avis_produit_date"
    )

    # =====================================================
    # 4. INDEX COMMANDES
    # =====================================================

    commandes = db["commandes"]

    # Numéro de commande unique
    create_index_if_missing(
        commandes,
        "numero",
        "idx_commandes_numero",
        unique=True
    )

    # Historique des commandes d'un client
    create_index_if_missing(
        commandes,
        [
            ("client_id", 1),
            ("date_commande", -1)
        ],
        "idx_commandes_client_date"
    )

    # Statistiques vendeur et suivi des commandes
    create_index_if_missing(
        commandes,
        [
            ("statut", 1),
            ("date_commande", 1)
        ],
        "idx_commandes_statut_date"
    )

    # =====================================================
    # 5. AFFICHAGE DES INDEX
    # =====================================================

    print("\nTous les index ont été vérifiés !")

    for collection_name in [
        "produits",
        "avis",
        "commandes"
    ]:

        print(f"\nIndex de la collection : {collection_name}")

        collection = db[collection_name]

        for index_name, informations in collection.index_information().items():

            print(
                f"- {index_name} : "
                f"{informations['key']}"
            )


if __name__ == "__main__":
    create_indexes()
