const API_URL = "http://127.0.0.1:5000/api/produits";

const productsContainer = document.getElementById("productsContainer");
const searchInput = document.getElementById("searchInput");
const categoryFilter = document.getElementById("categoryFilter");
const minPriceInput = document.getElementById("minPrice");
const maxPriceInput = document.getElementById("maxPrice");
const sortFilter = document.getElementById("sortFilter");

const resultsInfo = document.getElementById("resultsInfo");
const errorMessage = document.getElementById("errorMessage");
const pageInfo = document.getElementById("pageInfo");

const previousButton = document.getElementById("previousButton");
const nextButton = document.getElementById("nextButton");

let currentPage = 1;
const productsPerPage = 12;
let totalPages = 1;

// Charger les catégories disponibles depuis l'API
async function loadCategories() {
    try {
        const response = await fetch(`${API_URL}?limite=100`);
        if (!response.ok) {
            throw new Error("Impossible de charger les catégories.");
        }

        const data = await response.json();
        const products = data.produits || [];

        const categories = [
            ...new Set(products.map(product => product.categorie).filter(Boolean))
        ].sort();

        categories.forEach(category => {
            const option = document.createElement("option");
            option.value = category;
            option.textContent = category;
            categoryFilter.appendChild(option);
        });

    } catch (error) {
        console.error(error);
    }
}

// Afficher les produits dans la page
function displayProducts(products) {
    productsContainer.innerHTML = "";

    if (!products || products.length === 0) {
        productsContainer.innerHTML =
            '<p class="empty-message">Aucun produit ne correspond à votre recherche.</p>';
        return;
    }

    products.forEach(product => {
        const card = document.createElement("article");
        card.className = "product-card";
        card.tabIndex = 0;
        card.setAttribute("role", "link");
        card.setAttribute("aria-label", `Voir le produit ${product.nom}`);

        const produitId = product._id?.$oid || product._id;

        card.addEventListener("click", () => {
            if (produitId) {
                window.location.href =
                    `produit.html?id=${encodeURIComponent(produitId)}`;
            }
        });

        card.addEventListener("keydown", event => {
            if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();

                if (produitId) {
                    window.location.href =
                        `produit.html?id=${encodeURIComponent(produitId)}`;
                }
            }
        });

        const image = document.createElement("img");
        image.className = "product-image";
        image.alt = product.nom || "Produit Medina Market";
        image.loading = "lazy";

        const imageUrl = Array.isArray(product.images)
            ? product.images[0]
            : "";

        if (imageUrl) {
            image.src = imageUrl;
            image.onerror = () => {
                image.removeAttribute("src");
                image.alt = "Image non disponible";
                image.style.display = "none";
            };
        } else {
            image.style.display = "none";
        }

        const details = document.createElement("div");
        details.className = "product-details";

        const category = document.createElement("p");
        category.className = "product-category";
        category.textContent = product.categorie || "Autre";

        const name = document.createElement("h3");
        name.className = "product-name";
        name.textContent = product.nom || "Produit sans nom";

        const description = document.createElement("p");
        description.className = "product-description";
        description.textContent = product.description || "Aucune description disponible.";

        const bottom = document.createElement("div");
        bottom.className = "product-bottom";

        const price = document.createElement("span");
        price.className = "product-price";
        price.textContent = `${Number(product.prix || 0).toFixed(2)} TND`;

        const stock = document.createElement("span");
        stock.className = "product-stock";
        stock.textContent = `Stock : ${product.stock ?? 0}`;

        bottom.append(price, stock);
        details.append(category, name, description, bottom);
        card.append(image, details);

        productsContainer.appendChild(card);
    });
}

// Récupérer les produits avec les filtres sélectionnés
async function loadProducts() {
    errorMessage.textContent = "";
    resultsInfo.textContent = "Chargement des produits...";
    productsContainer.innerHTML = "";

    const params = new URLSearchParams();

    params.set("page", currentPage);
    params.set("limite", productsPerPage);

    if (searchInput.value.trim()) {
        params.set("recherche", searchInput.value.trim());
    }

    if (categoryFilter.value) {
        params.set("categorie", categoryFilter.value);
    }

    if (minPriceInput.value !== "") {
        params.set("prix_min", minPriceInput.value);
    }

    if (maxPriceInput.value !== "") {
        params.set("prix_max", maxPriceInput.value);
    }

    if (sortFilter.value) {
        params.set("tri", sortFilter.value);
    }

    try {
        const response = await fetch(`${API_URL}?${params.toString()}`);

        if (!response.ok) {
            throw new Error("Erreur lors de la récupération des produits.");
        }

        const data = await response.json();

        displayProducts(data.produits);

        const total = data.total || 0;
        totalPages = data.pages || 1;

        resultsInfo.textContent = `${total} produit(s) trouvé(s)`;
        pageInfo.textContent = `Page ${data.page} / ${totalPages}`;

        previousButton.disabled = currentPage <= 1;
        nextButton.disabled = currentPage >= totalPages;

    } catch (error) {
        console.error(error);
        resultsInfo.textContent = "";
        errorMessage.textContent =
            "Impossible de contacter le serveur. Vérifiez que Flask et MongoDB sont démarrés.";
    }
}

// Appliquer les filtres
document.getElementById("filterButton").addEventListener("click", () => {
    currentPage = 1;
    loadProducts();
});

// Réinitialiser les filtres
document.getElementById("resetButton").addEventListener("click", () => {
    searchInput.value = "";
    categoryFilter.value = "";
    minPriceInput.value = "";
    maxPriceInput.value = "";
    sortFilter.value = "";

    currentPage = 1;
    loadProducts();
});

// Recherche avec la touche Entrée
searchInput.addEventListener("keydown", event => {
    if (event.key === "Enter") {
        currentPage = 1;
        loadProducts();
    }
});

// Pagination
previousButton.addEventListener("click", () => {
    if (currentPage > 1) {
        currentPage--;
        loadProducts();
    }
});

nextButton.addEventListener("click", () => {
    if (currentPage < totalPages) {
        currentPage++;
        loadProducts();
    }
});

// Démarrage de l'application
async function init() {
    await loadCategories();
    await loadProducts();
}

init();