
import { Link } from 'react-router-dom'

export default function Footer() {
  return (
    <footer className="footer">
      <div className="footer-inner">
        <div>
          <h3>Medina Market</h3>
          <p>Découvrez la richesse des produits et du savoir-faire tunisien.</p>
        </div>

        <div className="footer-links">
          <Link to="/">Accueil</Link>
          <Link to="/catalogue">Catalogue</Link>
          <Link to="/compte">Mon compte</Link>
        </div>
      </div>

      <div className="footer-bottom">
        © 2026 Medina Market. Tous droits réservés.
      </div>
    </footer>
  )
}
