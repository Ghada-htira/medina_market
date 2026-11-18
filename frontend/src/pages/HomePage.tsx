
import { Link } from 'react-router-dom'
import { ArrowRight, ShoppingBag, Leaf, Award } from 'lucide-react'

export default function HomePage() {
  return (
    <main>
      <section className="home-hero">
        <div className="hero-content">
          <span className="eyebrow">BIENVENUE À MEDINA MARKET</span>
          <h1>Le meilleur du terroir tunisien, chez vous.</h1>
          <p>
            Explorez une sélection de produits authentiques,
            d'artisanat local et de créations uniques.
          </p>
          <Link to="/catalogue" className="primary-button">
            Découvrir le catalogue <ArrowRight size={18} />
          </Link>
        </div>

        <div className="hero-decoration">
          <span className="hero-letter">م</span>
          <span>Authenticité · Tradition · Qualité</span>
        </div>
      </section>

      <section className="benefits">
        <div>
          <Leaf size={25} />
          <h3>Produits authentiques</h3>
          <p>Une sélection de produits locaux.</p>
        </div>
        <div>
          <ShoppingBag size={25} />
          <h3>Achat simplifié</h3>
          <p>Découvrez et commandez facilement.</p>
        </div>
        <div>
          <Award size={25} />
          <h3>Savoir-faire local</h3>
          <p>Valorisons les vendeurs tunisiens.</p>
        </div>
      </section>

      <section className="home-cta">
        <div>
          <span className="eyebrow">NOTRE COLLECTION</span>
          <h2>Découvrez nos produits</h2>
          <p>Des produits soigneusement sélectionnés pour vous.</p>
        </div>
        <Link to="/catalogue" className="text-link">
          Voir le catalogue <ArrowRight size={17} />
        </Link>
      </section>
    </main>
  )
}
