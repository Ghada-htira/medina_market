
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Package,
  Star,
} from 'lucide-react'
import api from '../services/api'
import type { Product } from '../types/product'
import './ProductDetailPage.css'

interface Review {
  _id: { $oid: string }
  produit_id: { $oid: string }
  client_id: string
  note: number
  titre: string
  commentaire: string
  date: { $date: string }
  achat_verifie: boolean
  votes_utiles: number
}

interface ReviewResponse {
  avis: Review[]
  total: number
  page: number
  limite: number
  pages: number
}

function formatDate(date?: string) {
  if (!date) return ''
  return new Date(date).toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}

function formatCaracteristique(value: string | number | boolean) {
  if (typeof value === 'boolean') return value ? 'Oui' : 'Non'
  return String(value)
}

export default function ProductDetailPage() {
  const { id } = useParams<{ id: string }>()

  const [product, setProduct] = useState<Product | null>(null)
  const [selectedImage, setSelectedImage] = useState(0)
  const [reviews, setReviews] = useState<ReviewResponse | null>(null)
  const [reviewPage, setReviewPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [reviewsLoading, setReviewsLoading] = useState(true)
  const [error, setError] = useState('')
  const [reviewsError, setReviewsError] = useState('')

  useEffect(() => {
    if (!id) return

    let active = true

    async function fetchProduct() {

      setLoading(true)
      setError('')

      try {
        const response = await api.get<Product>(`/produits/${id}`)

        if (active) {
          setProduct(response.data)
          setSelectedImage(0)
        }
      } catch {
        if (active) {
          setError('Produit introuvable ou impossible à charger.')
          setProduct(null)
        }
      } finally {
        if (active) setLoading(false)
      }
    }

    fetchProduct()

    return () => {
      active = false
    }
  }, [id])

  useEffect(() => {
    if (!id) return

    let active = true

    async function fetchReviews() {
      setReviewsLoading(true)
      setReviewsError('')

      try {
        const response = await api.get<ReviewResponse>(
          `/produits/${id}/avis`,
          {
            params: {
              page: reviewPage,
              limite: 5,
            },
          },
        )

        if (active) setReviews(response.data)
      } catch {
        if (active) {
          setReviewsError('Impossible de charger les avis.')
          setReviews(null)
        }
      } finally {
        if (active) setReviewsLoading(false)
      }
    }

    fetchReviews()

    return () => {
      active = false
    }
  }, [id, reviewPage])

  if (!id) {
    return (
        <main className="page-container">
        <div className="detail-error">
            <h1>Identifiant manquant</h1>
            <p>L'identifiant du produit est absent de l'adresse.</p>
            <Link to="/catalogue" className="detail-back-link">
            <ArrowLeft size={18} />
            Retour au catalogue
            </Link>
        </div>
        </main>
    )
    }

    if (loading) {
    return (
        <main className="page-container">
        <p className="detail-message">Chargement du produit...</p>
        </main>
    )
    }

  if (error || !product) {
    return (
      <main className="page-container">
        <div className="detail-error">
          <h1>Produit indisponible</h1>
          <p>{error || 'Ce produit est introuvable.'}</p>
          <Link to="/catalogue" className="detail-back-link">
            <ArrowLeft size={18} />
            Retour au catalogue
          </Link>
        </div>
      </main>
    )
  }

  const images = product.images?.filter(Boolean) ?? []
  const currentImage = images[selectedImage]
  const caracteristiques = Object.entries(product.caracteristiques ?? {})

  return (
    <main className="page-container product-detail-page">
      <Link to="/catalogue" className="detail-back-link">
        <ArrowLeft size={18} />
        Retour au catalogue
      </Link>

      <section className="product-detail">
        <div className="detail-gallery">
          <div className="detail-main-image">
            {currentImage ? (
              <img src={currentImage} alt={product.nom} />
            ) : (
              <div className="detail-image-placeholder">
                <Package size={48} />
                <span>Image non disponible</span>
              </div>
            )}

            {(product.promotion?.pourcentage ?? 0) > 0 && (
              <span className="detail-promotion">
                -{product.promotion?.pourcentage}%
              </span>
            )}
          </div>

          {images.length > 1 && (
            <div className="detail-thumbnails">
              {images.map((image, index) => (
                <button
                  type="button"
                  key={`${image}-${index}`}
                  className={`detail-thumbnail ${
                    selectedImage === index ? 'selected' : ''
                  }`}
                  onClick={() => setSelectedImage(index)}
                  aria-label={`Afficher l'image ${index + 1}`}
                >
                  <img src={image} alt={`${product.nom} ${index + 1}`} />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="detail-information">
          <div className="detail-breadcrumb">
            {product.categorie}
            {product.sous_categorie && ` / ${product.sous_categorie}`}
          </div>

          <h1>{product.nom}</h1>
          <p className="detail-sku">Référence : {product.sku}</p>

          <div className="detail-rating">
            <Star size={18} fill="currentColor" />
            <strong>
              {product.evaluation?.moyenne?.toFixed(1) ?? 'N/A'}
            </strong>
            <span>
              ({product.evaluation?.nb_avis ?? 0} avis)
            </span>
          </div>

          <div className="detail-price">
            {product.prix.toFixed(3)} TND
          </div>

          <div
            className={`detail-stock ${
              product.stock > 0 ? 'available' : 'unavailable'
            }`}
          >
            {product.stock > 0
              ? `En stock (${product.stock} disponible${product.stock > 1 ? 's' : ''})`
              : 'Actuellement épuisé'}
          </div>

          <div className="detail-description">
            <h2>Description</h2>
            <p>{product.description}</p>
          </div>

          {product.tags?.length > 0 && (
            <div className="detail-tags">
              {product.tags.map((tag) => (
                <span key={tag}>{tag}</span>
              ))}
            </div>
          )}

          <div className="detail-seller">
            Vendeur : <strong>{product.vendeur_id}</strong>
          </div>
        </div>
      </section>

      <section className="detail-characteristics">
        <h2>Caractéristiques du produit</h2>

        {caracteristiques.length > 0 ? (
          <div className="characteristics-list">
            {caracteristiques.map(([key, value]) => (
              <div className="characteristic-row" key={key}>
                <span>{key.replaceAll('_', ' ')}</span>
                <strong>{formatCaracteristique(value)}</strong>
              </div>
            ))}
          </div>
        ) : (
          <p>Aucune caractéristique renseignée pour ce produit.</p>
        )}
      </section>

      <section className="detail-reviews">
        <div className="reviews-heading">
          <div>
            <h2>Avis clients</h2>
            <p>
              {reviews?.total ?? product.evaluation?.nb_avis ?? 0} avis
              sur ce produit
            </p>
          </div>
        </div>

        {reviewsLoading ? (
          <p className="detail-message">Chargement des avis...</p>
        ) : reviewsError ? (
          <p className="detail-error-text">{reviewsError}</p>
        ) : reviews && reviews.avis.length > 0 ? (
          <>
            <div className="reviews-list">
              {reviews.avis.map((review) => (
                <article className="review-card" key={review._id.$oid}>
                  <div className="review-top">
                    <div>
                      <h3>{review.titre || 'Avis client'}</h3>
                      <span className="review-client">
                        Client {review.client_id}
                      </span>
                    </div>

                    <div className="review-stars" aria-label={`${review.note} sur 5`}>
                      {Array.from({ length: 5 }, (_, index) => (
                        <Star
                          key={index}
                          size={16}
                          fill={index < review.note ? 'currentColor' : 'none'}
                        />
                      ))}
                    </div>
                  </div>

                  <p className="review-comment">{review.commentaire}</p>

                  <div className="review-footer">
                    <span>{formatDate(review.date?.$date)}</span>
                    {review.achat_verifie && (
                      <span className="verified-purchase">
                        Achat vérifié
                      </span>
                    )}
                    <span>{review.votes_utiles} vote(s) utile(s)</span>
                  </div>
                </article>
              ))}
            </div>

            {reviews.pages > 1 && (
              <div className="reviews-pagination">
                <button
                  type="button"
                  onClick={() => setReviewPage((page) => page - 1)}
                  disabled={reviewPage <= 1}
                  aria-label="Page précédente"
                >
                  <ChevronLeft size={18} />
                  Précédent
                </button>

                <span>
                  Page {reviews.page} sur {reviews.pages}
                </span>

                <button
                  type="button"
                  onClick={() => setReviewPage((page) => page + 1)}
                  disabled={reviewPage >= reviews.pages}
                  aria-label="Page suivante"
                >
                  Suivant
                  <ChevronRight size={18} />
                </button>
              </div>
            )}
          </>
        ) : (
          <p>Aucun avis pour le moment.</p>
        )}
      </section>
    </main>
  )
}
