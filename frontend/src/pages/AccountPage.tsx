
import { useEffect, useState } from 'react'
import api from '../services/api'
import {
  ChevronLeft,
  ChevronRight,
  Package,
  Clock,
  Search,
  Truck,
} from 'lucide-react'
import './AccountPage.css'

interface OrderLine {
  produit_id: { $oid: string } | string
  nom: string
  sku: string
  quantite: number
  prix_unitaire: number
}

interface Order {
  numero: string
  client_id: string
  date_commande: string | { $date: string }
  lignes: OrderLine[]
  sous_total: number
  frais_livraison: number
  montant_total: number
  statut: string
}

interface OrderResponse {
  commandes: Order[]
  total: number
  page: number
  limite: number
  pages: number
}

interface StatusEntry {
  statut: string
  date: string | { $date: string }
}

interface TrackingResponse {
  numero: string
  statut_actuel: string
  historique_statuts: StatusEntry[]
}

function getDate(value?: string | { $date: string }) {
  if (!value) return 'Date non disponible'

  const dateValue = typeof value === 'object' ? value.$date : value
  if (!dateValue) return 'Date non disponible'

  const date = new Date(dateValue)

  if (Number.isNaN(date.getTime())) return 'Date non disponible'

  return date.toLocaleString('fr-FR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function formatPrice(value: number) {
  return `${Number(value).toFixed(3)} TND`
}

function statusLabel(status: string) {
  const labels: Record<string, string> = {
    en_attente: 'En attente',
    payee: 'Payée',
    expediee: 'Expédiée',
    livree: 'Livrée',
    annulee: 'Annulée',
    remboursee: 'Remboursée',
  }

  return labels[status] ?? status.replaceAll('_', ' ')
}

export default function AccountPage() {
  const [clientInput, setClientInput] = useState('C00001')
  const [clientId, setClientId] = useState('C00001')
  const [orders, setOrders] = useState<OrderResponse | null>(null)
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [tracking, setTracking] = useState<TrackingResponse | null>(null)
  const [trackingOrder, setTrackingOrder] = useState('')
  const [trackingLoading, setTrackingLoading] = useState(false)
  const [trackingError, setTrackingError] = useState('')

  useEffect(() => {
    let active = true

    async function fetchOrders() {
      setLoading(true)
      setError('')
      setTracking(null)
      setTrackingOrder('')

      try {
        const response = await api.get<OrderResponse>(
          `/clients/${encodeURIComponent(clientId)}/commandes`,
          {
            params: {
              page,
              limite: 5,
            },
          },
        )

        if (active) setOrders(response.data)
      } catch {
        if (active) {
          setOrders(null)
          setError('Impossible de charger les commandes. Vérifiez l’identifiant du client.')
        }
      } finally {
        if (active) setLoading(false)
      }
    }

    fetchOrders()

    return () => {
      active = false
    }
  }, [clientId, page])

  async function handleSearch(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const value = clientInput.trim()

    if (!value) {
      setError('Veuillez saisir un identifiant client.')
      return
    }

    setPage(1)
    setClientId(value)
  }

  async function handleTracking(numero: string) {
    if (trackingOrder === numero && tracking) {
      setTracking(null)
      setTrackingOrder('')
      return
    }

    setTrackingLoading(true)
    setTrackingError('')
    setTracking(null)
    setTrackingOrder(numero)

    try {
      const response = await api.get<TrackingResponse>(
        `/clients/${encodeURIComponent(clientId)}/commandes/${encodeURIComponent(numero)}/suivi`,
      )

      setTracking(response.data)
    } catch {
      setTrackingError('Impossible de charger le suivi de cette commande.')
    } finally {
      setTrackingLoading(false)
    }
  }

  return (
    <main className="page-container account-page">
      <div className="account-header">
        <div>
          <span className="account-eyebrow">ESPACE CLIENT</span>
          <h1>Mes commandes</h1>
          <p>Consultez vos achats et suivez vos livraisons.</p>
        </div>
        <div className="account-header-icon">
          <Package size={34} />
        </div>
      </div>

      <form className="account-search" onSubmit={handleSearch}>
        <div className="account-search-field">
          <label htmlFor="client-id">Identifiant client</label>
          <input
            id="client-id"
            value={clientInput}
            onChange={(event) => setClientInput(event.target.value)}
            placeholder="Exemple : C00001"
          />
        </div>
        <button type="submit">
          <Search size={18} />
          Consulter
        </button>
      </form>

      <section className="account-orders">
        <div className="account-section-heading">
          <div>
            <h2>Historique des commandes</h2>
            <p>Client : <strong>{clientId}</strong></p>
          </div>
          {orders && (
            <span className="account-order-count">
              {orders.total} commande(s)
            </span>
          )}
        </div>

        {loading ? (
          <div className="account-empty">
            <p>Chargement de vos commandes...</p>
          </div>
        ) : error ? (
          <div className="account-error">{error}</div>
        ) : orders && orders.commandes.length > 0 ? (
          <>
            <div className="account-order-list">
              {orders.commandes.map((order) => (
                <article className="account-order-card" key={order.numero}>
                  <div className="order-card-header">
                    <div>
                      <span className="order-reference">Commande</span>
                      <h3>{order.numero}</h3>
                      <span className="order-date">
                        <Clock size={14} />
                        {getDate(order.date_commande)}
                      </span>
                    </div>

                    <span className={`order-status status-${order.statut}`}>
                      {statusLabel(order.statut)}
                    </span>
                  </div>

                  <div className="order-lines">
                    {(order.lignes ?? []).map((line, index) => (
                      <div className="order-line" key={`${order.numero}-${index}`}>
                        <div className="order-line-icon">
                          <Package size={19} />
                        </div>
                        <div className="order-line-info">
                          <strong>{line.nom}</strong>
                          <span>
                            Réf. {line.sku} · Quantité : {line.quantite}
                          </span>
                        </div>
                        <strong className="order-line-price">
                          {formatPrice(line.prix_unitaire * line.quantite)}
                        </strong>
                      </div>
                    ))}
                  </div>

                  <div className="order-total">
                    <div>
                      <span>Sous-total</span>
                      <span>{formatPrice(order.sous_total)}</span>
                    </div>
                    <div>
                      <span>Livraison</span>
                      <span>{formatPrice(order.frais_livraison)}</span>
                    </div>
                    <div className="order-grand-total">
                      <strong>Total</strong>
                      <strong>{formatPrice(order.montant_total)}</strong>
                    </div>
                  </div>

                  <div className="order-card-footer">
                    <button
                      type="button"
                      className="tracking-button"
                      onClick={() => handleTracking(order.numero)}
                    >
                      <Truck size={17} />
                      {trackingOrder === order.numero && tracking
                        ? 'Masquer le suivi'
                        : 'Suivre ma commande'}
                    </button>
                  </div>

                  {trackingOrder === order.numero && (
                    <div className="order-tracking">
                      {trackingLoading ? (
                        <p>Chargement du suivi...</p>
                      ) : trackingError ? (
                        <p className="account-error">{trackingError}</p>
                      ) : tracking ? (
                        <>
                          <h4>Suivi de la commande</h4>
                          <p className="tracking-current">
                            Statut actuel : <strong>{statusLabel(tracking.statut_actuel)}</strong>
                          </p>

                          <div className="tracking-history">
                            {tracking.historique_statuts.map((entry, index) => (
                              <div className="tracking-entry" key={`${entry.statut}-${index}`}>
                                <span className="tracking-dot" />
                                <div>
                                  <strong>{statusLabel(entry.statut)}</strong>
                                  <span>{getDate(entry.date)}</span>
                                </div>
                              </div>
                            ))}
                          </div>
                        </>
                      ) : null}
                    </div>
                  )}
                </article>
              ))}
            </div>

            {orders.pages > 1 && (
              <div className="account-pagination">
                <button
                  type="button"
                  onClick={() => setPage((current) => current - 1)}
                  disabled={page <= 1}
                >
                  <ChevronLeft size={18} />
                  Précédent
                </button>

                <span>Page {orders.page} sur {orders.pages}</span>

                <button
                  type="button"
                  onClick={() => setPage((current) => current + 1)}
                  disabled={page >= orders.pages}
                >
                  Suivant
                  <ChevronRight size={18} />
                </button>
              </div>
            )}
          </>
        ) : (
          <div className="account-empty">
            <Package size={38} />
            <h3>Aucune commande trouvée</h3>
            <p>Ce client n'a pas encore passé de commande.</p>
          </div>
        )}
      </section>
    </main>
  )
}
