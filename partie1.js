
const CORRIGER = false;

// À ADAPTER après lecture de la section "Objets imbriqués" (noms réels)
const CH_PROMO_PCT = "promotion.pourcentage";   // pourcentage de remise
const CH_FID_POINTS = "fidelite.points";        // points de fidélité
const CH_NOTE_MOY = "evaluation.moyenne";       // note moyenne dénormalisée

db = db.getSiblingDB("medina");
const COLLECTIONS = ["vendeurs", "produits", "clients", "commandes", "avis"];
const FIN_DONNEES = ISODate("2026-07-01");

function titre(t) { print("\n=============== " + t + " ==============="); }

function verifier(coll, chemin) {
  if (db[coll].countDocuments({ [chemin]: { $exists: true } }) === 0)
    print(`   ATTENTION : le champ ${coll}.${chemin} n'existe pas -> adapter la constante en haut du fichier`);
}

// Détecte, affiche le compte (et des exemples) ; si CORRIGER, corrige puis recompte
function anomalie(nom, detecter, corriger, exemples) {
  const avant = detecter();
  print(`[${nom}] documents concernés : ${avant}`);
  if (avant > 0 && exemples) { print("   exemples :"); exemples().forEach(d => print("   ", JSON.stringify(d))); }
  if (CORRIGER && avant > 0 && corriger) {
    corriger();
    print(`[${nom}] après correction : ${detecter()}`);
  }
}

// Sous-clés (nom, type, nombre) d'un objet imbriqué ou d'un tableau d'objets
function cles(coll, chemin, tableau) {
  const etapes = [{ $match: { [chemin]: { $exists: true } } }];
  if (tableau) etapes.push({ $unwind: "$" + chemin });
  etapes.push(
    { $project: { kv: { $cond: [{ $eq: [{ $type: "$" + chemin }, "object"] }, { $objectToArray: "$" + chemin }, []] } } },
    { $unwind: "$kv" },
    { $group: { _id: { k: "$kv.k", t: { $type: "$kv.v" } }, n: { $sum: 1 } } },
    { $sort: { "_id.k": 1 } });
  print(`\n  ${coll}.${chemin}${tableau ? "[]" : ""}`);
  db[coll].aggregate(etapes).forEach(r => print("    ", String(r._id.k).padEnd(20), String(r._id.t).padEnd(10), r.n));
}

// ---------------------------------------------------------------------
// 1.1 IMPORT
// ---------------------------------------------------------------------
titre("1.1 Nombre de documents");
let total = 0;
COLLECTIONS.forEach(c => { const n = db[c].countDocuments(); total += n; print(c.padEnd(10), n); });
print("TOTAL".padEnd(10), total, "(attendu : 17861)");

// ---------------------------------------------------------------------
// 1.2 STRUCTURE
// ---------------------------------------------------------------------
titre("1.2 Structure des collections (champ, type, nombre de documents)");
COLLECTIONS.forEach(c => {
  const nTotal = db[c].countDocuments();
  print(`\n--- ${c} (${nTotal} documents) ---`);
  db[c].aggregate([
    { $project: { kv: { $objectToArray: "$$ROOT" } } },
    { $unwind: "$kv" },
    { $group: { _id: { champ: "$kv.k", type: { $type: "$kv.v" } }, n: { $sum: 1 } } },
    { $sort: { "_id.champ": 1 } }
  ]).forEach(r => print(
    String(r._id.champ).padEnd(22), String(r._id.type).padEnd(10), r.n,
    r.n === nTotal ? "(obligatoire)" : "(facultatif)"));
});

titre("1.2 Objets imbriqués et tableaux (sous-champs)");
cles("vendeurs", "adresse"); cles("vendeurs", "contact"); cles("vendeurs", "reseaux_sociaux");
cles("produits", "promotion"); cles("produits", "evaluation");
cles("produits", "variantes", true);
cles("clients", "fidelite"); cles("clients", "preferences"); cles("clients", "adresses", true);
cles("commandes", "paiement"); cles("commandes", "livraison"); cles("commandes", "livraison.adresse");
cles("commandes", "lignes", true); cles("commandes", "historique_statuts", true);
cles("avis", "reponse_vendeur");

titre("1.2 Champs facultatifs (présents / total)");
[["produits", "promotion"], ["produits", "images"], ["produits", "variantes"],
 ["produits", "caracteristiques.marque"], ["clients", "telephone"],
 ["commandes", "code_promo"], ["commandes", "remise"],
 ["avis", "reponse_vendeur"], ["vendeurs", "reseaux_sociaux"]]
  .forEach(([c, f]) => print(`${c}.${f}`.padEnd(34),
    db[c].countDocuments({ [f]: { $exists: true } }), "/", db[c].countDocuments()));

titre("1.2 Valeurs distinctes");
print("categorie            :", db.produits.distinct("categorie"));
print("statut commande      :", db.commandes.distinct("statut"));
print("mode de paiement     :", db.commandes.distinct("paiement.mode"));
print("transporteur         :", db.commandes.distinct("livraison.transporteur"));
print("niveau de fidélité   :", db.clients.distinct("fidelite.niveau"));
print("taille (variantes)   :", db.produits.distinct("variantes.taille"));
print("marques électronique :", db.produits.distinct("caracteristiques.marque"));
print("tags                 :", db.produits.distinct("tags"));

titre("1.2 Clés de 'caracteristiques' par catégorie");
db.produits.aggregate([
  { $project: { categorie: 1, k: { $map: { input: { $objectToArray: { $ifNull: ["$caracteristiques", {}] } }, in: "$$this.k" } } } },
  { $unwind: "$k" },
  { $group: { _id: "$categorie", cles: { $addToSet: "$k" } } }
]).forEach(r => print(r._id, "->", r.cles.join(", ")));

// Villes avec leur nombre : repérer visuellement les variantes (casse, espaces, fautes)
titre("1.2 Villes des clients (à lire pour repérer les variantes)");
db.clients.aggregate([{ $unwind: "$adresses" }, { $group: { _id: "$adresses.ville", n: { $sum: 1 } } }, { $sort: { _id: 1 } }])
  .forEach(r => print(JSON.stringify(r._id).padEnd(24), r.n));

// Ordres de grandeur : repérer les valeurs aberrantes
titre("1.2 Statistiques (min / max / moyenne)");
db.produits.aggregate([{ $match: { prix: { $type: "number" } } },
  { $group: { _id: "$categorie", min: { $min: "$prix" }, max: { $max: "$prix" }, moy: { $avg: "$prix" }, stockMin: { $min: "$stock" }, stockMax: { $max: "$stock" } } }])
  .forEach(r => print(JSON.stringify(r)));
db.vendeurs.aggregate([{ $group: { _id: null, min: { $min: "$taux_commission" }, max: { $max: "$taux_commission" } } }])
  .forEach(r => print("taux_commission", JSON.stringify(r)));
db.commandes.aggregate([{ $group: { _id: null, min: { $min: "$date_commande" }, max: { $max: "$date_commande" }, totMin: { $min: "$montant_total" }, totMax: { $max: "$montant_total" } } }])
  .forEach(r => print("commandes", JSON.stringify(r)));
db.clients.aggregate([{ $group: { _id: null, nMin: { $min: "$date_naissance" }, nMax: { $max: "$date_naissance" } } }])
  .forEach(r => print("date_naissance", JSON.stringify(r)));

// ---------------------------------------------------------------------
// SAUVEGARDE avant toute correction
// ---------------------------------------------------------------------
if (CORRIGER) {
  titre("Sauvegarde");
  const existantes = db.getCollectionNames();
  COLLECTIONS.forEach(c => {
    if (!existantes.includes(c + "_backup")) {
      db[c].aggregate([{ $match: {} }, { $out: c + "_backup" }]);
      print("sauvegarde créée :", c + "_backup");
    } else print("sauvegarde déjà présente :", c + "_backup");
  });
}

// ---------------------------------------------------------------------
// 1.3 ANOMALIES
// ---------------------------------------------------------------------
titre("1.3 Anomalies");

// ===== TYPE 1 : types incorrects ====================================
print("\n--- Type 1 : types incorrects ---");
anomalie("T1a prix produit stocké en texte",
  () => db.produits.countDocuments({ prix: { $type: "string" } }),
  () => db.produits.updateMany({ prix: { $type: "string" } },
    // les prix texte utilisent la virgule décimale ("103,0") : remplacer "," par "." avant conversion
    [{ $set: { prix: { $toDouble: { $replaceOne: { input: { $trim: { input: "$prix" } }, find: ",", replacement: "." } } } } }]),
  () => db.produits.find({ prix: { $type: "string" } }, { sku: 1, nom: 1, prix: 1, _id: 0 }).limit(3).toArray());

anomalie("T1b date_commande non date",
  () => db.commandes.countDocuments({ date_commande: { $not: { $type: "date" } } }), null);

// ===== TYPE 2 : valeurs impossibles =================================
print("\n--- Type 2 : valeurs impossibles ---");
anomalie("T2a prix produit <= 0",
  () => db.produits.countDocuments({ prix: { $type: "number", $lte: 0 } }), null);

// NB : le champ de stock s'appelle "stock" (et variantes.stock), pas "stock_total"
anomalie("T2b stock négatif (produit ou variante)",
  () => db.produits.countDocuments({ $or: [{ stock: { $lt: 0 } }, { "variantes.stock": { $lt: 0 } }] }),
  () => {
    db.produits.updateMany({ stock: { $lt: 0 } }, { $set: { stock: 0 } });
    db.produits.updateMany({ "variantes.stock": { $lt: 0 } }, { $set: { "variantes.$[v].stock": 0 } }, { arrayFilters: [{ "v.stock": { $lt: 0 } }] });
  },
  () => db.produits.find({ $or: [{ stock: { $lt: 0 } }, { "variantes.stock": { $lt: 0 } }] }, { sku: 1, nom: 1, stock: 1, _id: 0 }).toArray());

anomalie("T2c note d'avis hors de 1..5",
  () => db.avis.countDocuments({ $or: [{ note: { $lt: 1 } }, { note: { $gt: 5 } }] }),
  () => db.avis.deleteMany({ $or: [{ note: { $lt: 1 } }, { note: { $gt: 5 } }] }));

verifier("produits", CH_PROMO_PCT);
anomalie("T2d promotion hors de 0..100 %",
  () => db.produits.countDocuments({ $or: [{ [CH_PROMO_PCT]: { $lt: 0 } }, { [CH_PROMO_PCT]: { $gt: 100 } }] }), null);

anomalie("T2e quantité de ligne <= 0",
  () => db.commandes.countDocuments({ "lignes.quantite": { $lte: 0 } }), null);

verifier("clients", CH_FID_POINTS);
anomalie("T2f points de fidélité négatifs",
  () => db.clients.countDocuments({ [CH_FID_POINTS]: { $lt: 0 } }), null);

anomalie("T2g date de naissance impossible (avant 1900 ou dans le futur)",
  () => db.clients.countDocuments({ $or: [{ date_naissance: { $lt: ISODate("1900-01-01") } }, { date_naissance: { $gt: FIN_DONNEES } }] }), null);

anomalie("T2h date de commande dans le futur (après juin 2026)",
  () => db.commandes.countDocuments({ date_commande: { $gte: FIN_DONNEES } }), null);

anomalie("T2i taux de commission hors de 0..1 (adapter si exprimé en %)",
  () => db.vendeurs.countDocuments({ $or: [{ taux_commission: { $lt: 0 } }, { taux_commission: { $gt: 1 } }] }), null);

verifier("produits", CH_NOTE_MOY);
anomalie("T2j note moyenne produit hors de 0..5",
  () => db.produits.countDocuments({ $or: [{ [CH_NOTE_MOY]: { $lt: 0 } }, { [CH_NOTE_MOY]: { $gt: 5 } }] }), null);

// ===== TYPE 3 : saisies incohérentes ================================
print("\n--- Type 3 : saisies incohérentes ---");
const norm = s => typeof s !== "string" ? s :
  s.trim().replace(/\s+/g, " ").toLowerCase().replace(/(^|[\s-])(\p{L})/gu, (m, a, b) => a + b.toUpperCase());

anomalie("T3a ville de client mal saisie (casse/espaces)",
  () => { let n = 0; db.clients.find({}, { adresses: 1 }).forEach(c =>
      (c.adresses || []).forEach(a => { if (a.ville !== norm(a.ville)) n++; })); return n; },
  () => db.clients.find({}, { adresses: 1 }).forEach(c => {
      const adr = (c.adresses || []).map(a => ({ ...a, ville: norm(a.ville) }));
      db.clients.updateOne({ _id: c._id }, { $set: { adresses: adr } }); }),
  () => { const ex = []; db.clients.find({}, { adresses: 1 }).forEach(c =>
      (c.adresses || []).forEach(a => { if (a.ville !== norm(a.ville) && ex.length < 5) ex.push({ client: c._id, ville: a.ville, corrigee: norm(a.ville) }); })); return ex; });

anomalie("T3b gouvernorat de livraison mal saisi",
  () => { let n = 0; db.commandes.find({}, { "livraison.adresse": 1 }).forEach(c => {
      const g = c.livraison && c.livraison.adresse && c.livraison.adresse.gouvernorat; if (g !== norm(g)) n++; }); return n; },
  null);

// Statuts réels : annulee, en_attente, expediee, livree, payee, retournee
anomalie("T3c statut de commande hors des 6 valeurs réelles",
  () => db.commandes.countDocuments({ statut: { $nin: ["annulee", "en_attente", "expediee", "livree", "payee", "retournee"] } }), null);

anomalie("T3d e-mail client mal formé ou avec majuscules/espaces",
  () => db.clients.countDocuments({ $or: [{ email: { $not: /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/ } }] }),
  () => db.clients.updateMany({}, [{ $set: { email: { $toLower: { $trim: { input: "$email" } } } } }]),
  () => db.clients.find({ email: { $not: /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/ } }, { email: 1 }).limit(3).toArray());

// ===== TYPE 4 : doublons ============================================
print("\n--- Type 4 : doublons ---");
function doublons(coll, cle) {
  return db[coll].aggregate([
    { $group: { _id: cle, ids: { $push: "$_id" } } },
    { $match: { "ids.1": { $exists: true } } }]);
}
function supprimerDoublons(coll, cle) {
  doublons(coll, cle).forEach(g => { g.ids.shift(); db[coll].deleteMany({ _id: { $in: g.ids } }); });
}
anomalie("T4a SKU produit en double",
  () => doublons("produits", "$sku").toArray().length, () => supprimerDoublons("produits", "$sku"));
anomalie("T4b numéro de commande en double",
  () => doublons("commandes", "$numero").toArray().length, () => supprimerDoublons("commandes", "$numero"));
anomalie("T4c avis en double (même client, produit, commande)",
  () => doublons("avis", { p: "$produit_id", c: "$client_id", cmd: "$commande_id" }).toArray().length,
  () => supprimerDoublons("avis", { p: "$produit_id", c: "$client_id", cmd: "$commande_id" }));
anomalie("T4d même e-mail pour plusieurs clients",
  () => doublons("clients", { $toLower: "$email" }).toArray().length,
  // fusion : on garde le plus petit identifiant, on rattache commandes et avis du doublon, puis on le supprime
  () => doublons("clients", { $toLower: "$email" }).toArray().forEach(g => {
    g.ids.sort(); const garde = g.ids[0];
    g.ids.slice(1).forEach(x => {
      db.commandes.updateMany({ client_id: x }, { $set: { client_id: garde } });
      db.avis.updateMany({ client_id: x }, { $set: { client_id: garde } });
      db.clients.deleteOne({ _id: x });
    });
  }),
  () => doublons("clients", { $toLower: "$email" }).toArray().slice(0, 3));
anomalie("T4e (information) même nom + vendeur sous plusieurs SKU : probablement des variantes de catalogue, pas une anomalie",
  () => doublons("produits", { n: "$nom", v: "$vendeur_id" }).toArray().length, null,
  () => doublons("produits", { n: "$nom", v: "$vendeur_id" }).toArray().slice(0, 3));
anomalie("T4f même client a donné plusieurs avis sur le même produit",
  () => doublons("avis", { p: "$produit_id", c: "$client_id" }).toArray().length, null);

// ===== TYPE 5 : documents contradictoires ===========================
print("\n--- Type 5 : documents contradictoires ---");
const sommeLignes = { $sum: { $map: { input: "$lignes", as: "l", in: { $multiply: ["$$l.quantite", "$$l.prix_unitaire"] } } } };
// Le total attendu tient compte de la remise (présente sur 1172 commandes)
const totalAttendu = { $subtract: [{ $add: ["$sous_total", "$frais_livraison"] }, { $ifNull: ["$remise", 0] }] };
const ecartTotal = { $expr: { $gt: [{ $abs: { $subtract: ["$montant_total", totalAttendu] } }, 0.01] } };

anomalie("T5a sous_total différent de la somme des lignes",
  () => db.commandes.countDocuments({ $expr: { $gt: [{ $abs: { $subtract: [sommeLignes, "$sous_total"] } }, 0.01] } }), null);

anomalie("T5b montant_total != sous_total + frais - remise",
  () => db.commandes.countDocuments(ecartTotal),
  () => db.commandes.updateMany(ecartTotal, [{ $set: { montant_total: totalAttendu } }]),
  () => db.commandes.find(ecartTotal, { numero: 1, sous_total: 1, frais_livraison: 1, remise: 1, montant_total: 1, _id: 0 }).limit(4).toArray());

const livAvantCmd = { "livraison.date_livraison": { $type: "date" }, $expr: { $lt: ["$livraison.date_livraison", "$date_commande"] } };
anomalie("T5c date de livraison antérieure à la commande",
  () => db.commandes.countDocuments(livAvantCmd), null,
  () => db.commandes.find(livAvantCmd, { numero: 1, date_commande: 1, "livraison.date_livraison": 1, _id: 0 }).limit(3).toArray());

anomalie("T5d statut 'livree' sans date de livraison",
  () => db.commandes.countDocuments({ statut: "livree", "livraison.date_livraison": { $not: { $type: "date" } } }),
  // la date de passage à "livree" est dans l'historique : on la reprend comme date de livraison
  () => db.commandes.updateMany({ statut: "livree", "livraison.date_livraison": { $not: { $type: "date" } } },
    [{ $set: { "livraison.date_livraison": { $let: {
      vars: { h: { $filter: { input: "$historique_statuts", cond: { $eq: ["$$this.statut", "livree"] } } } },
      in: { $arrayElemAt: ["$$h.date", 0] } } } } }]),
  () => db.commandes.find({ statut: "livree", "livraison.date_livraison": { $not: { $type: "date" } } }, { numero: 1, livraison: 1 }).limit(5).toArray());

anomalie("T5e statut courant != dernier statut de l'historique",
  () => db.commandes.countDocuments({ $expr: { $ne: ["$statut", { $arrayElemAt: ["$historique_statuts.statut", -1] }] } }), null);

anomalie("T5f date de livraison présente alors que la commande n'est ni livrée ni retournée",
  () => db.commandes.countDocuments({ statut: { $in: ["en_attente", "payee", "annulee"] }, "livraison.date_livraison": { $type: "date" } }), null);

anomalie("T5g commande passée avant l'inscription du client",
  () => db.commandes.aggregate([
    { $lookup: { from: "clients", localField: "client_id", foreignField: "_id", as: "c" } }, { $unwind: "$c" },
    { $match: { $expr: { $lt: ["$date_commande", "$c.date_inscription"] } } }, { $count: "n" }]).toArray().map(r => r.n)[0] || 0, null);

anomalie("T5h avis daté avant la commande associée",
  () => db.avis.aggregate([
    { $lookup: { from: "commandes", localField: "commande_id", foreignField: "_id", as: "c" } }, { $unwind: "$c" },
    { $match: { $expr: { $lt: ["$date", "$c.date_commande"] } } }, { $count: "n" }]).toArray().map(r => r.n)[0] || 0, null);

anomalie("T5i stock du produit différent de la somme des stocks de ses variantes",
  () => db.produits.countDocuments({ variantes: { $exists: true }, $expr: { $ne: ["$stock", { $sum: "$variantes.stock" }] } }), null,
  () => db.produits.find({ variantes: { $exists: true }, $expr: { $ne: ["$stock", { $sum: "$variantes.stock" }] } }, { sku: 1, stock: 1, "variantes.stock": 1, _id: 0 }).limit(3).toArray());

anomalie("T5j évaluation incohérente (moyenne nulle avec des avis, ou moyenne sans avis)",
  () => db.produits.countDocuments({ $or: [{ "evaluation.moyenne": null, "evaluation.nb_avis": { $gt: 0 } }, { "evaluation.moyenne": { $ne: null }, "evaluation.nb_avis": 0 }] }), null);

// ===== TYPE 6 : références orphelines ===============================
print("\n--- Type 6 : références orphelines ---");
function orphelins(coll, champ, cible) {
  return db[coll].aggregate([
    { $lookup: { from: cible, localField: champ, foreignField: "_id", as: "x" } },
    { $match: { x: { $size: 0 } } }, { $project: { _id: 1 } }]).toArray();
}
anomalie("T6a commandes avec client inexistant", () => orphelins("commandes", "client_id", "clients").length, null);
anomalie("T6b avis avec produit inexistant", () => orphelins("avis", "produit_id", "produits").length, null);
anomalie("T6c avis avec client inexistant", () => orphelins("avis", "client_id", "clients").length, null);
anomalie("T6d produits avec vendeur inexistant", () => orphelins("produits", "vendeur_id", "vendeurs").length, null);
anomalie("T6e avis avec commande inexistante", () => orphelins("avis", "commande_id", "commandes").length, null);

// ---------------------------------------------------------------------
if (CORRIGER) {
  titre("Index uniques");
  db.produits.createIndex({ sku: 1 }, { unique: true });
  db.commandes.createIndex({ numero: 1 }, { unique: true });
  print("index uniques créés sur produits.sku et commandes.numero");
}
print("\nTerminé. CORRIGER =", CORRIGER);
