
db = db.getSiblingDB("medina");

function titre(id, texte) { print("\n----- " + id + " : " + texte); }
function montrer(docs, n = 5) {
  docs.slice(0, n).forEach(d => print("   ", JSON.stringify(d)));
  if (docs.length > n) print(`   ... (${docs.length} résultats au total, ${n} affichés)`);
}
function unefois(id, fn) {
  if (db.journal_maj.findOne({ _id: id })) { print("   (déjà exécutée, ignorée pour ne pas la rejouer)"); return; }
  fn(); db.journal_maj.insertOne({ _id: id, date: new Date() });
}

// Index nécessaires aux $lookup et aux recherches par client / par produit
db.commandes.createIndex({ client_id: 1, date_commande: -1 }, { name: "idx_client_date" });
db.avis.createIndex({ produit_id: 1, date: -1 }, { name: "idx_avis_produit" });

// =====================================================================
// NIVEAU 1 - RECHERCHE
// =====================================================================

// R1 - 10 produits d'artisanat actifs les plus chers (nom, sous-catégorie, prix)
// find + filtre sur categorie/actif, projection des 3 champs, tri décroissant, limit 10.
titre("R1", "10 produits d'artisanat actifs les plus chers");
montrer(db.produits.find({ categorie: "Artisanat", actif: true },
  { nom: 1, sous_categorie: 1, prix: 1, _id: 0 }).sort({ prix: -1 }).limit(10).toArray(), 10);

// R2 - Nombre de clients ayant au moins une adresse à Sfax
// "adresses.ville" est un tableau : la condition est vraie si UNE adresse correspond.
// countDocuments compte des clients (pas des adresses).
titre("R2", "clients avec au moins une adresse à Sfax");
print("   résultat :", db.clients.countDocuments({ "adresses.ville": "Sfax" }));

// R3 - Produits en stock, 50 à 150 DT, tag "fait main", du moins cher au plus cher
titre("R3", "produits en stock, 50-150 DT, tag fait main, prix croissant");
const r3 = db.produits.find({ stock: { $gt: 0 }, prix: { $gte: 50, $lte: 150 }, tags: "fait main" },
  { nom: 1, prix: 1, stock: 1, _id: 0 }).sort({ prix: 1 }).toArray();
montrer(r3);

// R4 - Commandes livrées passées en décembre 2025
// Intervalle semi-ouvert [1er déc, 1er janv[ : évite d'oublier le 31 décembre après minuit.
titre("R4", "commandes livrées en décembre 2025");
print("   résultat :", db.commandes.countDocuments({ statut: "livree",
  date_commande: { $gte: ISODate("2025-12-01"), $lt: ISODate("2026-01-01") } }));

// R5 - Articles de mode disponibles en XL avec au moins 5 pièces, variante concernée seule
// $elemMatch : taille ET stock doivent être vrais pour la MÊME variante.
// "variantes.$" : projection de la seule variante qui a satisfait la condition.
titre("R5", "mode, taille XL, stock >= 5, seule la variante XL affichée");
const r5 = db.produits.find({ categorie: "Mode", actif: true,
  variantes: { $elemMatch: { taille: "XL", stock: { $gte: 5 } } } },
  { nom: 1, "variantes.$": 1 }).toArray();
montrer(r5);

// R6 - Produits portant à la fois les tags "fait main" et "cadeau" ($all = les deux)
titre("R6", "produits avec les tags fait main ET cadeau");
print("   résultat :", db.produits.countDocuments({ tags: { $all: ["fait main", "cadeau"] } }));

// R7 - Clients sans numéro de téléphone
// $in [null, ""] couvre le champ absent, null et chaîne vide.
titre("R7", "clients sans téléphone");
print("   résultat :", db.clients.countDocuments({ telephone: { $in: [null, ""] } }));

// R8 - Produits dont le nom contient "kilim", sans tenir compte de la casse
titre("R8", "produits dont le nom contient kilim");
const r8 = db.produits.find({ nom: { $regex: "kilim", $options: "i" } }, { nom: 1, prix: 1, _id: 0 }).toArray();
montrer(r8);

// R9 - Commandes comportant au moins 4 lignes
// "lignes.3" existe <=> le tableau a un 4e élément (indice 3). Évite $size / $expr.
titre("R9", "commandes avec au moins 4 lignes");
print("   résultat :", db.commandes.countDocuments({ "lignes.3": { $exists: true } }));

// R10 - 5 clients niveau "or", abonnés à la newsletter, avec le plus de points
titre("R10", "5 clients or abonnés newsletter avec le plus de points");
montrer(db.clients.find({ "fidelite.niveau": "or", "preferences.newsletter": true },
  { nom: 1, prenom: 1, "fidelite.points": 1 }).sort({ "fidelite.points": -1 }).limit(5).toArray(), 5);

// =====================================================================
// NIVEAU 2 - MISES À JOUR
// =====================================================================

// U1 - +5 % sur le prix de tous les produits de la marque Samsung
// La marque est dans caracteristiques.marque. Mise à jour par pipeline pour arrondir
// à 3 décimales (le millime tunisien). Exécutée une seule fois (journal).
titre("U1", "+5 % sur les produits Samsung");
unefois("U1", () => {
  const avant = db.produits.find({ "caracteristiques.marque": "Samsung" }, { sku: 1, prix: 1, _id: 0 }).limit(3).toArray();
  print("   avant :", JSON.stringify(avant));
  const r = db.produits.updateMany({ "caracteristiques.marque": "Samsung" },
    [{ $set: { prix: { $round: [{ $multiply: ["$prix", 1.05] }, 3] } } }]);
  print("   trouvés :", r.matchedCount, "- modifiés :", r.modifiedCount);
  const apres = db.produits.find({ sku: { $in: avant.map(a => a.sku) } }, { sku: 1, prix: 1, _id: 0 }).toArray();
  print("   après :", JSON.stringify(apres));
});

// U2 - Tag "promo-ete" sur les produits remisés d'au moins 30 %, sans doublon
// $addToSet n'ajoute la valeur que si elle est absente : la requête est rejouable.
titre("U2", "tag promo-ete sur les produits remisés >= 30 %");
const u2 = db.produits.updateMany({ "promotion.pourcentage": { $gte: 30 } }, { $addToSet: { tags: "promo-ete" } });
print("   trouvés :", u2.matchedCount, "- modifiés :", u2.modifiedCount);

// U3 - Annuler les commandes en attente depuis plus de 30 jours (référence 30/06/2026)
// 30/06/2026 - 30 jours = 31/05/2026. L'événement est ajouté à historique_statuts.
titre("U3", "annulation des commandes en attente depuis plus de 30 jours");
const u3 = db.commandes.updateMany({ statut: "en_attente", date_commande: { $lt: ISODate("2026-05-31") } },
  { $set: { statut: "annulee" }, $push: { historique_statuts: { statut: "annulee", date: ISODate("2026-06-30") } } });
print("   trouvées :", u3.matchedCount, "- modifiées :", u3.modifiedCount);

// U4 - Créer le vendeur V061 s'il n'existe pas, le mettre à jour sinon, en une requête
// updateOne avec upsert:true. $set s'applique dans les deux cas, $setOnInsert seulement
// à la création. On l'exécute deux fois pour montrer création puis mise à jour.
titre("U4", "upsert du vendeur V061");
function majV061(taux) {
  return db.vendeurs.updateOne({ _id: "V061" }, {
    $set: { nom_boutique: "Atelier de la Médina", categories: ["Artisanat", "Maison"], certifie: false,
      taux_commission: taux,
      adresse: { rue: "12 rue de la Kasbah", ville: "Tunis", gouvernorat: "Tunis", code_postal: "1000",
        localisation: { type: "Point", coordinates: [10.1658, 36.8002] } },   // [longitude, latitude]
      contact: { email: "contact@atelier-medina.tn", telephone: "+21620123456" } },
    $setOnInsert: { date_inscription: new Date("2026-06-30") }
  }, { upsert: true });
}
let u4 = majV061(0.10);
print("   1er appel : créé =", u4.upsertedCount, "- modifié =", u4.modifiedCount);
u4 = majV061(0.12);
print("   2e appel  : créé =", u4.upsertedCount, "- modifié =", u4.modifiedCount);
print("   document :", JSON.stringify(db.vendeurs.findOne({ _id: "V061" }, { nom_boutique: 1, taux_commission: 1, date_inscription: 1 })));

// U5 - Retirer les promotions expirées au 30/06/2026 ($unset de l'objet promotion)
titre("U5", "suppression des promotions expirées");
const u5 = db.produits.updateMany({ "promotion.date_fin": { $lt: ISODate("2026-06-30") } }, { $unset: { promotion: "" } });
print("   trouvés :", u5.matchedCount, "- modifiés :", u5.modifiedCount);

// U6 - Retirer 1 pièce du stock de la variante M d'un article de mode et du stock total, en une requête
// Le filtre exige variante M avec stock >= 1 (pas de stock négatif) ; "$" désigne la
// variante trouvée par le filtre ; $inc modifie les deux compteurs de façon atomique.
titre("U6", "décrément atomique du stock (variante M + stock total)");
unefois("U6", () => {
  const cond = { taille: "M", stock: { $gte: 1 } };
  const p = db.produits.findOne({ categorie: "Mode", actif: true, variantes: { $elemMatch: cond } });
  print("   avant :", JSON.stringify({ sku: p.sku, stock: p.stock, variantes: p.variantes.filter(v => v.taille === "M") }));
  const r = db.produits.updateOne({ _id: p._id, variantes: { $elemMatch: cond } },
    { $inc: { "variantes.$.stock": -1, stock: -1 } });
  const q = db.produits.findOne({ _id: p._id });
  print("   modifié :", r.modifiedCount);
  print("   après :", JSON.stringify({ sku: q.sku, stock: q.stock, variantes: q.variantes.filter(v => v.taille === "M") }));
});

// =====================================================================
// NIVEAU 3 - AGRÉGATIONS
// =====================================================================

// A1 - Nombre de produits et prix moyen par catégorie
titre("A1", "nombre de produits et prix moyen par catégorie");
montrer(db.produits.aggregate([
  { $group: { _id: "$categorie", nb_produits: { $sum: 1 }, prix_moyen: { $avg: "$prix" } } },
  { $project: { nb_produits: 1, prix_moyen: { $round: ["$prix_moyen", 2] } } },
  { $sort: { nb_produits: -1 } }]).toArray(), 10);

// A2 - Chiffre d'affaires mensuel 2025 (commandes livrées)
titre("A2", "CA mensuel 2025, commandes livrées");
montrer(db.commandes.aggregate([
  { $match: { statut: "livree", date_commande: { $gte: ISODate("2025-01-01"), $lt: ISODate("2026-01-01") } } },
  { $group: { _id: { $dateToString: { format: "%Y-%m", date: "$date_commande" } }, ca: { $sum: "$montant_total" }, nb_commandes: { $sum: 1 } } },
  { $project: { ca: { $round: ["$ca", 2] }, nb_commandes: 1 } },
  { $sort: { _id: 1 } }]).toArray(), 12);

// A3 - Top 10 des produits les plus vendus en quantité
// $unwind sur lignes : un document par ligne. Ventes = commandes non annulées.
titre("A3", "top 10 des produits les plus vendus (quantité)");
montrer(db.commandes.aggregate([
  { $match: { statut: { $ne: "annulee" } } }, { $unwind: "$lignes" },
  { $group: { _id: "$lignes.produit_id", sku: { $first: "$lignes.sku" }, nom: { $first: "$lignes.nom" }, quantite: { $sum: "$lignes.quantite" } } },
  { $sort: { quantite: -1 } }, { $limit: 10 }]).toArray(), 10);

// A4 - CA et commission de la plateforme pour les 5 meilleurs vendeurs (avec nom de boutique)
// CA = somme(quantité x prix_unitaire) des lignes des commandes livrées, par vendeur_id.
// Commission = CA x taux_commission du vendeur (entre 0,08 et 0,15).
titre("A4", "CA et commission des 5 meilleurs vendeurs");
montrer(db.commandes.aggregate([
  { $match: { statut: "livree" } }, { $unwind: "$lignes" },
  { $group: { _id: "$lignes.vendeur_id", ca: { $sum: { $multiply: ["$lignes.quantite", "$lignes.prix_unitaire"] } } } },
  { $sort: { ca: -1 } }, { $limit: 5 },
  { $lookup: { from: "vendeurs", localField: "_id", foreignField: "_id", as: "v" } }, { $unwind: "$v" },
  { $project: { boutique: "$v.nom_boutique", taux: "$v.taux_commission", ca: { $round: ["$ca", 2] },
      commission: { $round: [{ $multiply: ["$ca", "$v.taux_commission"] }, 2] } } }]).toArray(), 5);

// A5 - Panier moyen par niveau de fidélité (commandes non annulées)
titre("A5", "panier moyen par niveau de fidélité");
montrer(db.commandes.aggregate([
  { $match: { statut: { $ne: "annulee" } } },
  { $lookup: { from: "clients", localField: "client_id", foreignField: "_id", as: "c" } }, { $unwind: "$c" },
  { $group: { _id: "$c.fidelite.niveau", panier_moyen: { $avg: "$montant_total" }, nb_commandes: { $sum: 1 } } },
  { $project: { panier_moyen: { $round: ["$panier_moyen", 2] }, nb_commandes: 1 } },
  { $sort: { panier_moyen: -1 } }]).toArray(), 5);

// A6 - Note moyenne et nombre d'avis par catégorie de produit
titre("A6", "note moyenne et nombre d'avis par catégorie");
montrer(db.avis.aggregate([
  { $lookup: { from: "produits", localField: "produit_id", foreignField: "_id", as: "p" } }, { $unwind: "$p" },
  { $group: { _id: "$p.categorie", note_moyenne: { $avg: "$note" }, nb_avis: { $sum: 1 } } },
  { $project: { note_moyenne: { $round: ["$note_moyenne", 2] }, nb_avis: 1 } },
  { $sort: { note_moyenne: -1 } }]).toArray(), 10);

// A7 - Délai moyen de livraison en jours par transporteur (commandes livrées)
// delai_total = commande -> livraison ; delai_transport = expédition -> livraison.
titre("A7", "délai moyen de livraison par transporteur (jours)");
montrer(db.commandes.aggregate([
  { $match: { statut: "livree", "livraison.date_livraison": { $type: "date" }, "livraison.transporteur": { $exists: true } } },
  { $group: { _id: "$livraison.transporteur", nb: { $sum: 1 },
      delai_total: { $avg: { $dateDiff: { startDate: "$date_commande", endDate: "$livraison.date_livraison", unit: "day" } } },
      delai_transport: { $avg: { $dateDiff: { startDate: "$livraison.date_expedition", endDate: "$livraison.date_livraison", unit: "day" } } } } },
  { $project: { nb: 1, delai_total: { $round: ["$delai_total", 2] }, delai_transport: { $round: ["$delai_transport", 2] } } },
  { $sort: { delai_total: 1 } }]).toArray(), 10);

// A8 - Répartition des produits par tranche de prix
// $bucket : bornes inférieures incluses, supérieures exclues ; "default" = tout ce qui est >= 1000.
titre("A8", "répartition par tranche de prix");
montrer(db.produits.aggregate([
  { $bucket: { groupBy: "$prix", boundaries: [0, 50, 100, 250, 500, 1000], default: "1000 et plus", output: { nb: { $sum: 1 } } } }]).toArray(), 10);

// A9 - Produits "cadeau" actifs, en UNE requête : total, par catégorie, par tranche de prix
// $facet exécute plusieurs sous-pipelines sur le même ensemble filtré.
titre("A9", "produits cadeau actifs : total, par catégorie, par tranche de prix");
print("   ", JSON.stringify(db.produits.aggregate([
  { $match: { actif: true, tags: "cadeau" } },
  { $facet: {
      total: [{ $count: "n" }],
      par_categorie: [{ $group: { _id: "$categorie", nb: { $sum: 1 } } }, { $sort: { nb: -1 } }],
      par_tranche: [{ $bucket: { groupBy: "$prix", boundaries: [0, 50, 100, 250, 500, 1000], default: "1000 et plus", output: { nb: { $sum: 1 } } } }] } }]).toArray()[0]));

// A10 - Clients qui n'ont jamais commandé (lookup vers commandes, tableau vide)
titre("A10", "clients n'ayant jamais commandé");
print("   résultat :", JSON.stringify(db.clients.aggregate([
  { $lookup: { from: "commandes", localField: "_id", foreignField: "client_id", as: "cmd" } },
  { $match: { cmd: { $size: 0 } } }, { $count: "jamais_commande" }]).toArray()));

// A11 - Taux d'annulation par mode de paiement
// Conclusion à rédiger d'après les chiffres obtenus (voir le rapport).
titre("A11", "taux d'annulation par mode de paiement");
montrer(db.commandes.aggregate([
  { $group: { _id: "$paiement.mode", total: { $sum: 1 },
      annulees: { $sum: { $cond: [{ $eq: ["$statut", "annulee"] }, 1, 0] } },
      retournees: { $sum: { $cond: [{ $eq: ["$statut", "retournee"] }, 1, 0] } } } },
  { $project: { total: 1, annulees: 1, retournees: 1,
      taux_annulation_pct: { $round: [{ $multiply: [{ $divide: ["$annulees", "$total"] }, 100] }, 2] } } },
  { $sort: { taux_annulation_pct: -1 } }]).toArray(), 10);

// A12 - Vérification : la note moyenne et le nb d'avis stockés dans chaque produit
// correspondent-ils aux avis réels ? Comparaison depuis les produits (couvre aussi les
// produits sans avis, dont la moyenne vaut null). Tolérance 0,05 sur la moyenne
// (adapter si la moyenne stockée est arrondie plus grossièrement).
titre("A12", "cohérence evaluation (stockée) vs avis réels");
const a12base = [
  { $lookup: { from: "avis", localField: "_id", foreignField: "produit_id", as: "a" } },
  { $project: { sku: 1, stock_moy: "$evaluation.moyenne", stock_nb: "$evaluation.nb_avis",
      reel_nb: { $size: "$a" }, reel_moy: { $avg: "$a.note" } } },
  { $addFields: { ecart_moy: { $cond: [{ $and: [{ $ne: ["$stock_moy", null] }, { $ne: ["$reel_moy", null] }] },
      { $abs: { $subtract: ["$stock_moy", "$reel_moy"] } }, null] } } },
  { $match: { $expr: { $or: [
      { $ne: ["$stock_nb", "$reel_nb"] },
      { $ne: [{ $type: "$stock_moy" }, { $type: "$reel_moy" }] },
      { $gt: [{ $ifNull: ["$ecart_moy", 0] }, 0.05] }] } } }];
const a12 = db.produits.aggregate(a12base).toArray();
print("   produits incohérents :", a12.length, "sur", db.produits.countDocuments());
montrer(a12, 5);

// A13 - 3 mois les plus actifs de l'année, toutes années confondues (nombre de commandes)
titre("A13", "3 mois les plus actifs, toutes années confondues");
montrer(db.commandes.aggregate([
  { $group: { _id: { $month: "$date_commande" }, nb_commandes: { $sum: 1 } } },
  { $sort: { nb_commandes: -1 } }, { $limit: 3 }]).toArray(), 3);

// =====================================================================
// EXPLAIN : requêtes sans index (COLLSCAN) puis avec index (IXSCAN)
// À mettre en capture pour le jalon 2.
// =====================================================================
print("\n\n=============== EXPLAIN : avant / après index ===============");
function plan(label, curseur) {
  const e = curseur.explain("executionStats");
  const stages = (JSON.stringify(e.queryPlanner.winningPlan).match(/"stage":"[A-Z_]+"/g) || []).map(s => s.slice(9, -1));
  const es = e.executionStats;
  print(`   ${label}\n      plan : ${stages.join(" > ")} | docs examinés : ${es.totalDocsExamined} | clés examinées : ${es.totalKeysExamined} | retournés : ${es.nReturned} | ${es.executionTimeMillis} ms`);
}
function comparer(label, coll, nom, spec, requete) {
  try { db[coll].dropIndex(nom); } catch (e) { }
  plan(label + " - SANS index", requete());
  db[coll].createIndex(spec, { name: nom });
  plan(label + " - AVEC index " + JSON.stringify(spec), requete());
}
comparer("R1 artisanat les plus chers", "produits", "idx_cat_actif_prix", { categorie: 1, actif: 1, prix: -1 },
  () => db.produits.find({ categorie: "Artisanat", actif: true }).sort({ prix: -1 }).limit(10));
comparer("R2 clients à Sfax", "clients", "idx_adresses_ville", { "adresses.ville": 1 },
  () => db.clients.find({ "adresses.ville": "Sfax" }));
comparer("R4 livrées en décembre 2025", "commandes", "idx_statut_date", { statut: 1, date_commande: 1 },
  () => db.commandes.find({ statut: "livree", date_commande: { $gte: ISODate("2025-12-01"), $lt: ISODate("2026-01-01") } }));
comparer("R6 tags fait main + cadeau", "produits", "idx_tags", { tags: 1 },
  () => db.produits.find({ tags: { $all: ["fait main", "cadeau"] } }));
comparer("Historique d'un client", "commandes", "idx_client_date", { client_id: 1, date_commande: -1 },
  () => db.commandes.find({ client_id: "C00538" }).sort({ date_commande: -1 }));

print("\nTerminé.");
