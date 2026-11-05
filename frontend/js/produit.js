
const API_URL = "http://127.0.0.1:5000/api/produits";

const productDetail = document.getElementById("productDetail");
const detailError = document.getElementById("detailError");

// Récupérer l'identifiant du produit depuis l'URL
const params = new URLSearchParams(window.location.search);
const produitId = params.get("id");

// Créer un élément HTML sans interpréter les données comme du HTML
function createElement(tag, className, content) {
    const element = document.createElement(tag);
    element.className = className;
    element.textContent = content;
    return element;
}

// Afficher les caractéristiques du produit
function displayCharacteristics(characteristiques) {
    const section = document.createElement("section");
    section.className = "detail-section";

    section.appendChild(
        createElement("h3", "detail-subtitle", "Caractéristiques")
    );

    if (!characteristiques || Object.keys(characteristiques).length === 0) {
        section.appendChild(
            createElement("p", "detail-muted", "Aucune caractéristique disponible.")
        );
        return section;
    }

    const list = document.createElement("ul");
    list.className = "characteristics-list";

    Object.entries(characteristiques).forEach(([key, value]) => {
        const item = document.createElement("li");
        const label = document.createElement("strong");

        label.textContent = `${key} : `;
        item.append(label, document.createTextNode(String(value)));

        list.appendChild(item);
    });

    section.appendChild(list);
    return section;
}

// Afficher les variantes du produit
function displayVariants(variantes) {
    const section = document.createElement("section");
    section.className = "detail-section";

    section.appendChild(
        createElement("h3", "detail-subtitle", "Variantes disponibles")
    );

    if (!Array.isArray(variantes) || variantes.length === 0) {
        section.appendChild(
            createElement("p", "detail-muted", "Aucune variante disponible.")
        );
        return section;
    }

    const list = document.createElement("div");
    list.className = "variants-list";

    variantes.forEach(variante => {
        const item = document.createElement("div");
        item.className = "variant-item";

        const details = [
            variante.taille ? `Taille : ${variante.taille}` : "",
            variante.couleur ? `Couleur : ${variante.couleur}` : "",
            variante.stock !== undefined ? `Stock : ${variante.stock}` : ""
        ].filter(Boolean);

        item.textContent = details.join(" | ") || "Variante";
        list.appendChild(item);
    });

    section.appendChild(list);
    return section;
}

// Afficher le produit
function displayProduct(product) {
    productDetail.innerHTML = "";

    const layout = document.createElement("div");
    layout.className = "product-detail-layout";

    // Galerie d'images
    const gallery = document.createElement("div");
    gallery.className = "detail-gallery";

    const mainImage = document.createElement("img");
    mainImage.className = "detail-main-image";
    mainImage.alt = product.nom || "Image du produit";

    const imageUrl = Array.isArray(product.images) ? product.images[0] : "";

    if (imageUrl) {
        mainImage.src = imageUrl;
        mainImage.onerror = () => {
            mainImage.removeAttribute("src");
            mainImage.alt = "Image non disponible";
        };
    }

    gallery.appendChild(mainImage);

    // Informations principales
    const info = document.createElement("div");
    info.className = "detail-info";

    info.appendChild(
        createElement("p", "product-category", product.categorie || "Autre")
    );

    info.appendChild(
        createElement("h1", "detail-title", product.nom || "Produit sans nom")
    );

    info.appendChild(
        createElement("p", "detail-description",
            product.description || "Aucune description disponible."
        )
    );

    info.appendChild(
        createElement("p", "detail-price",
            `${Number(product.prix || 0).toFixed(2)} TND`
        )
    );

    const stock = Number(product.stock || 0);
    const stockText = stock > 0
        ? `${stock} unité(s) disponible(s)`
        : "Rupture de stock";

    info.appendChild(
        createElement(
            "p",
            stock > 0 ? "stock-available" : "stock-unavailable",
            stockText
        )
    );

    // Informations complémentaires
    const metadata = document.createElement("div");
    metadata.className = "detail-metadata";

    if (product.sku) {
        metadata.appendChild(
            createElement("p", "", `Référence : ${product.sku}`)
        );
    }

    if (product.sous_categorie) {
        metadata.appendChild(
            createElement("p", "", `Sous-catégorie : ${product.sous_categorie}`)
        );
    }

    if (product.vendeur_id) {
        metadata.appendChild(
            createElement("p", "", `Vendeur : ${product.vendeur_id}`)
        );
    }

    info.appendChild(metadata);

    // Évaluation
    if (product.evaluation) {
        const evaluation = document.createElement("div");
        evaluation.className = "detail-rating";

        const moyenne = Number(product.evaluation.moyenne || 0).toFixed(2);
        const nombreAvis = product.evaluation.nb_avis || 0;

        evaluation.textContent =
            `Évaluation : ${moyenne} / 5 (${nombreAvis} avis)`;

        info.appendChild(evaluation);
    }

    layout.append(gallery, info);
    productDetail.appendChild(layout);

    // Sections complémentaires
    productDetail.appendChild(
        displayCharacteristics(product.caracteristiques)
    );

    productDetail.appendChild(
        displayVariants(product.variantes)
    );

    // Tags
    if (Array.isArray(product.tags) && product.tags.length > 0) {
        const tagsSection = document.createElement("section");
        tagsSection.className = "detail-section";

        tagsSection.appendChild(
            createElement("h3", "detail-subtitle", "Tags")
        );

        const tagsList = document.createElement("div");
        tagsList.className = "tags-list";

        product.tags.forEach(tag => {
            tagsList.appendChild(
                createElement("span", "product-tag", tag)
            );
        });

        tagsSection.appendChild(tagsList);
        productDetail.appendChild(tagsSection);
    }
}

// Charger le produit depuis l'API
async function loadProduct() {
    if (!produitId) {
        detailError.textContent = "Aucun identifiant de produit fourni.";
        productDetail.innerHTML = "";
        return;
    }

    try {
        const response = await fetch(
            `${API_URL}/${encodeURIComponent(produitId)}`
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.erreur || "Produit introuvable.");
        }

        displayProduct(data);

        document.title = `${data.nom} | Medina Market`;

    } catch (error) {
        console.error(error);
        productDetail.innerHTML = "";
        detailError.textContent = error.message;
    }
}

loadProduct();
