
export interface Product {
  _id: {
    $oid: string
  }
  sku: string
  nom: string
  description: string
  categorie: string
  sous_categorie?: string
  prix: number
  stock: number
  vendeur_id: string
  tags: string[]
  caracteristiques: Record<string, string | number | boolean>
  date_ajout: {
    $date: string
  }
  actif: boolean
  promotion?: {
    pourcentage: number
    date_fin: {
      $date: string
    }
  }
  images: string[]
  evaluation?: {
    moyenne: number
    nb_avis: number
  }
}

export interface ProductResponse {
  produits: Product[]
  total: number
  page: number
  limite: number
  pages: number
}
