
import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import {
  Store,
  Wallet,
  Star,
  ShoppingBag,
  TrendingUp,
  RefreshCw,
} from 'lucide-react'
import api from '../services/api'
import './DashboardPage.css'

interface MonthlyRevenue {
  mois: string
  numero_mois: number
  chiffre_affaires: number
  quantite_vendue: number
}

interface BestProduct {
  _id: { $oid: string } | string
  nom: string
  quantite_vendue: number
  chiffre_affaires: number
}

interface DashboardData {
  vendeur: {
    id: string
    nom_boutique: string
  }
  annee: number
  chiffre_affaires_total: number
  chiffre_affaires_mensuel: MonthlyRevenue[]
  produits_plus_vendus: BestProduct[]
  note_moyenne: number
  nombre_avis: number
}

function formatPrice(value: number) {
  return `${Number(value).toLocaleString('fr-FR', {
    minimumFractionDigits: 3,
    maximumFractionDigits: 3,
  })} TND`
}

export default function DashboardPage() {
  const [sellerInput, setSellerInput] = useState('V042')
  const [sellerId, setSellerId] = useState('V042')
  const [yearInput, setYearInput] = useState('2026')
  const [year, setYear] = useState(2026)
  const [data, setData] = useState<DashboardData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true

    async function fetchDashboard() {
      setLoading(true)
      setError('')

      try {
        const response = await api.get<DashboardData>(
          `/vendeurs/${encodeURIComponent(sellerId)}/statistiques`,
          { params: { annee: year } }
        )

        if (active) {
          setData(response.data)
        }
      } catch (err: unknown) {
        if (active) {
          setData(null)

          if (
            typeof err === 'object' &&
            err !== null &&
            'response' in err &&
            err.response &&
            typeof err.response === 'object' &&
            'status' in err.response &&
            err.response.status === 404
          ) {
            setError('Vendeur introuvable. Vérifiez son identifiant.')
          } else {
            setError('Impossible de charger les statistiques. Vérifiez que le serveur est démarré.')
          }
        }
      } finally {
        if (active) setLoading(false)
      }
    }

    fetchDashboard()

    return () => {
      active = false
    }
  }, [sellerId, year])

  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const id = sellerInput.trim()
    const selectedYear = Number(yearInput)

    if (!id) {
      setError('Veuillez saisir un identifiant vendeur.')
      return
    }

    if (!/^\d{4}$/.test(yearInput) || selectedYear < 2000 || selectedYear > 2100) {
      setError('Veuillez saisir une année valide entre 2000 et 2100.')
      return
    }

    setSellerId(id)
    setYear(selectedYear)
  }

  const maxRevenue = Math.max(
    ...(data?.chiffre_affaires_mensuel.map(
      (item) => item.chiffre_affaires
    ) ?? [0]),
    1
  )

  return (
    <main className="page-container dashboard-page">
      <header className="dashboard-header">
        <div>
          <span className="dashboard-eyebrow">ESPACE PROFESSIONNEL</span>
          <h1>Dashboard vendeur</h1>
          <p>Suivez les performances de votre boutique.</p>
        </div>
        <div className="dashboard-header-icon">
          <Store size={28} />
        </div>
      </header>

      <form className="dashboard-filters" onSubmit={handleSearch}>
        <div className="dashboard-field">
          <label htmlFor="seller-id">Identifiant vendeur</label>
          <input
            id="seller-id"
            value={sellerInput}
            onChange={(event) => setSellerInput(event.target.value)}
            placeholder="Ex. V042"
          />
        </div>

        <div className="dashboard-field dashboard-year-field">
          <label htmlFor="dashboard-year">Année</label>
          <input
            id="dashboard-year"
            type="number"
            min="2000"
            max="2100"
            value={yearInput}
            onChange={(event) => setYearInput(event.target.value)}
          />
        </div>

        <button type="submit" className="dashboard-search-button">
          <RefreshCw size={17} />
          Actualiser
        </button>
      </form>

      {loading && (
        <div className="dashboard-message">
          Chargement des statistiques...
        </div>
      )}

      {!loading && error && (
        <div className="dashboard-error">{error}</div>
      )}

      {!loading && data && (
        <>
          <div className="dashboard-shop-info">
            <div>
              <span>Boutique</span>
              <h2>{data.vendeur.nom_boutique}</h2>
            </div>
            <span className="dashboard-seller-id">
              {data.vendeur.id}
            </span>
          </div>

          <section className="dashboard-stats">
            <article className="dashboard-stat-card">
              <div className="dashboard-stat-top">
                <span>Chiffre d'affaires</span>
                <Wallet size={21} />
              </div>
              <strong>{formatPrice(data.chiffre_affaires_total)}</strong>
              <small>Ventes livrées en {data.annee}</small>
            </article>

            <article className="dashboard-stat-card">
              <div className="dashboard-stat-top">
                <span>Note moyenne</span>
                <Star size={21} />
              </div>
              <strong>{data.note_moyenne.toFixed(2)} / 5</strong>
              <small>Sur {data.nombre_avis} avis</small>
            </article>

            <article className="dashboard-stat-card">
              <div className="dashboard-stat-top">
                <span>Produits vendus</span>
                <ShoppingBag size={21} />
              </div>
              <strong>
                {data.chiffre_affaires_mensuel.reduce(
                  (total, item) => total + item.quantite_vendue,
                  0
                )}
              </strong>
              <small>Unités vendues en {data.annee}</small>
            </article>
          </section>

          <section className="dashboard-panel">
            <div className="dashboard-panel-heading">
              <div>
                <h2>Évolution du chiffre d'affaires</h2>
                <p>Ventes mensuelles en TND — {data.annee}</p>
              </div>
              <TrendingUp size={23} />
            </div>

            <div className="revenue-chart">
              {data.chiffre_affaires_mensuel.map((item) => {
                const percentage =
                  (item.chiffre_affaires / maxRevenue) * 100

                return (
                  <div className="revenue-column" key={item.numero_mois}>
                    <span className="revenue-value">
                      {item.chiffre_affaires > 0
                        ? item.chiffre_affaires.toLocaleString('fr-FR', {
                            maximumFractionDigits: 0,
                          })
                        : '—'}
                    </span>
                    <div className="revenue-bar-area">
                      <div
                        className={`revenue-bar ${
                          item.chiffre_affaires === 0 ? 'empty' : ''
                        }`}
                        style={{
                          height: `${Math.max(percentage, item.chiffre_affaires > 0 ? 3 : 0)}%`,
                        }}
                        title={`${item.mois} : ${formatPrice(item.chiffre_affaires)}`}
                      />
                    </div>
                    <span className="revenue-month">
                      {item.mois.slice(0, 3)}
                    </span>
                  </div>
                )
              })}
            </div>
          </section>

          <section className="dashboard-panel">
            <div className="dashboard-panel-heading">
              <div>
                <h2>Produits les plus vendus</h2>
                <p>Top 5 de l'année {data.annee}</p>
              </div>
              <ShoppingBag size={23} />
            </div>

            {data.produits_plus_vendus.length === 0 ? (
              <p className="dashboard-no-data">
                Aucun produit vendu pour cette année.
              </p>
            ) : (
              <div className="dashboard-products">
                {data.produits_plus_vendus.map((product, index) => (
                  <article
                    className="dashboard-product-row"
                    key={
                      typeof product._id === 'object'
                        ? product._id.$oid
                        : product._id
                    }
                  >
                    <span className="product-rank">{index + 1}</span>
                    <div className="product-info">
                      <strong>{product.nom}</strong>
                      <span>{product.quantite_vendue} unités vendues</span>
                    </div>
                    <strong className="product-revenue">
                      {formatPrice(product.chiffre_affaires)}
                    </strong>
                  </article>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </main>
  )
}
