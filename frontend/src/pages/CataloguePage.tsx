
import { useEffect, useState } from 'react'
import { Search, SlidersHorizontal } from 'lucide-react'
import api from '../services/api'
import ProductCard from '../components/products/ProductCard'
import type { Product, ProductResponse } from '../types/product'

export default function CataloguePage() {
  const [products, setProducts] = useState<Product[]>([])
  const [categories, setCategories] = useState<string[]>([])
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('')
  const [tag, setTag] = useState('')
  const [minPrice, setMinPrice] = useState('')
  const [maxPrice, setMaxPrice] = useState('')
  const [inStock, setInStock] = useState(false)
  const [sort, setSort] = useState('recent')
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(0)
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    api.get<string[]>('/categories')
      .then((response) => setCategories(response.data))
      .catch(() => setError('Impossible de charger les catégories.'))
  }, [])

  useEffect(() => {
    let cancelled = false

    async function fetchProducts() {
      setLoading(true)
      setError('')

      try {
        const params: Record<string, string | number> = {
          page,
          limite: 12,
          tri: sort,
        }

        if (search.trim()) params.recherche = search.trim()
        if (category) params.categorie = category
        if (tag.trim()) params.tag = tag.trim()
        if (minPrice) params.prix_min = minPrice
        if (maxPrice) params.prix_max = maxPrice
        if (inStock) params.en_stock = 'true'

        const response = await api.get<ProductResponse>('/produits', {
          params,
        })

        if (!cancelled) {
          setProducts(response.data.produits)
          setTotal(response.data.total)
          setTotalPages(response.data.pages)
        }
      } catch {
        if (!cancelled) {
          setError('Impossible de charger les produits. Vérifiez que Flask est démarré.')
          setProducts([])
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    fetchProducts()

    return () => {
      cancelled = true
    }
  }, [page, search, category, tag, minPrice, maxPrice, inStock, sort])

  function resetFilters() {
    setSearch('')
    setCategory('')
    setTag('')
    setMinPrice('')
    setMaxPrice('')
    setInStock(false)
    setSort('recent')
    setPage(1)
  }

  return (
    <main className="catalogue-page">
      <section className="catalogue-heading">
        <span className="eyebrow">NOTRE SÉLECTION</span>
        <h1>Explorez notre catalogue</h1>
        <p>Des produits authentiques sélectionnés auprès de vendeurs locaux.</p>
      </section>

      <form
        className="search-bar"
        onSubmit={(event) => {
          event.preventDefault()
          setPage(1)
        }}
      >
        <Search size={20} />
        <input
          value={search}
          onChange={(event) => {
            setSearch(event.target.value)
            setPage(1)
          }}
          placeholder="Rechercher un produit..."
        />
      </form>

      <div className="catalogue-layout">
        <aside className="filters">
          <div className="filter-title">
            <SlidersHorizontal size={19} />
            <h2>Filtres</h2>
          </div>

          <div className="filter-group">
            <label htmlFor="category">Catégorie</label>
            <select
              id="category"
              value={category}
              onChange={(event) => {
                setCategory(event.target.value)
                setPage(1)
              }}
            >
              <option value="">Toutes les catégories</option>
              {categories.map((item) => (
                <option key={item} value={item}>{item}</option>
              ))}
            </select>
          </div>

          <div className="filter-group">
            <label htmlFor="tag">Tag</label>
            <input
              id="tag"
              value={tag}
              onChange={(event) => {
                setTag(event.target.value)
                setPage(1)
              }}
              placeholder="Ex : artisan local"
            />
          </div>

          <div className="filter-group">
            <label>Fourchette de prix (TND)</label>
            <div className="price-inputs">
              <input
                type="number"
                min="0"
                step="0.001"
                placeholder="Min"
                value={minPrice}
                onChange={(event) => {
                  setMinPrice(event.target.value)
                  setPage(1)
                }}
              />
              <input
                type="number"
                min="0"
                step="0.001"
                placeholder="Max"
                value={maxPrice}
                onChange={(event) => {
                  setMaxPrice(event.target.value)
                  setPage(1)
                }}
              />
            </div>
          </div>

          <label className="stock-filter">
            <input
              type="checkbox"
              checked={inStock}
              onChange={(event) => {
                setInStock(event.target.checked)
                setPage(1)
              }}
            />
            Produits en stock uniquement
          </label>

          <button className="reset-button" onClick={resetFilters} type="button">
            Réinitialiser les filtres
          </button>
        </aside>

        <section className="products-section">
          <div className="products-toolbar">
            <p>{total} produit(s) trouvé(s)</p>

            <select
              aria-label="Trier les produits"
              value={sort}
              onChange={(event) => {
                setSort(event.target.value)
                setPage(1)
              }}
            >
              <option value="recent">Plus récents</option>
              <option value="prix_croissant">Prix croissant</option>
              <option value="prix_decroissant">Prix décroissant</option>
              <option value="nom">Nom</option>
            </select>
          </div>

          {loading ? (
            <p className="status-message">Chargement des produits...</p>
          ) : error ? (
            <p className="error-message">{error}</p>
          ) : products.length === 0 ? (
            <p className="status-message">Aucun produit trouvé.</p>
          ) : (
            <div className="products-grid">
              {products.map((product) => (
                <ProductCard key={product._id.$oid} product={product} />
              ))}
            </div>
          )}

          {totalPages > 1 && (
            <div className="pagination">
              <button
                disabled={page <= 1}
                onClick={() => setPage((current) => current - 1)}
              >
                Précédent
              </button>

              <span>Page {page} sur {totalPages}</span>

              <button
                disabled={page >= totalPages}
                onClick={() => setPage((current) => current + 1)}
              >
                Suivant
              </button>
            </div>
          )}
        </section>
      </div>
    </main>
  )
}
