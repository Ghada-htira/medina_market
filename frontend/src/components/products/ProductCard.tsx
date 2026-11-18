
import { Link } from 'react-router-dom'
import { ShoppingBag, Star } from 'lucide-react'
import type { Product } from '../../types/product'

interface Props {
  product: Product
}

export default function ProductCard({ product }: Props) {
  const image = product.images?.[0]

  return (
    <article className="product-card">
      <Link to={`/produit/${product._id.$oid}`}>
        <div className="product-image">
          {image ? (
            <img
              src={image}
              alt={product.nom}
              loading="lazy"
              onError={(event) => {
                event.currentTarget.style.display = 'none'
              }}
            />
          ) : (
            <span className="image-placeholder">Medina Market</span>
          )}

          {(product.promotion?.pourcentage ?? 0) > 0 && (
            <span className="product-badge">
                -{product.promotion?.pourcentage}%
            </span>
            )}
        </div>
      </Link>

      <div className="product-info">
        <span className="product-category">{product.categorie}</span>

        <Link to={`/produit/${product._id.$oid}`}>
          <h3>{product.nom}</h3>
        </Link>

        <div className="product-rating">
          <Star size={15} fill="currentColor" />
          <span>{product.evaluation?.moyenne?.toFixed(1) ?? 'N/A'}</span>
          <span className="review-count">
            ({product.evaluation?.nb_avis ?? 0} avis)
          </span>
        </div>

        <div className="product-card-bottom">
          <div>
            <strong>{product.prix.toFixed(3)} TND</strong>
            <span className={product.stock > 0 ? 'in-stock' : 'out-stock'}>
              {product.stock > 0 ? 'En stock' : 'Épuisé'}
            </span>
          </div>

          <Link
            to={`/produit/${product._id.$oid}`}
            className="product-action"
            aria-label={`Voir ${product.nom}`}
          >
            <ShoppingBag size={18} />
          </Link>
        </div>
      </div>
    </article>
  )
}
