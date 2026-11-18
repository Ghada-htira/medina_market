
import { Link, NavLink } from 'react-router-dom'
import { ShoppingBag, Search, Menu } from 'lucide-react'
import { useState } from 'react'

export default function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false)

  return (
    <header className="navbar">
      <div className="navbar-inner">
        <Link to="/" className="brand">
          <span className="brand-icon">M</span>
          <span>Medina<span className="brand-light">Market</span></span>
        </Link>

        <nav className={menuOpen ? 'nav-links open' : 'nav-links'}>
          <NavLink to="/">Accueil</NavLink>
          <NavLink to="/catalogue">Catalogue</NavLink>
          <NavLink to="/compte">Mon compte</NavLink>
          <NavLink to="/dashboard">Dashboard</NavLink>
        </nav>

        <div className="nav-actions">
          <Link to="/catalogue" aria-label="Rechercher">
            <Search size={20} />
          </Link>
          <Link to="/panier" aria-label="Panier">
            <ShoppingBag size={20} />
          </Link>
          <button
            className="menu-toggle"
            onClick={() => setMenuOpen(!menuOpen)}
            aria-label="Ouvrir le menu"
          >
            <Menu size={22} />
          </button>
        </div>
      </div>
    </header>
  )
}
