// Logique PURE de l'estimation ACM V2 — balance à 3 familles de comparables :
//  • VENDU   (DVF) : ventes réellement conclues → référence de prix payé.
//  • À VENDRE        : concurrents directs actuellement en ligne.
//  • INVENDU (>3 mois en ligne) : preuve d'un prix trop haut → PLAFOND.
// Le prix d'équilibre se calcule entre Vendus et À vendre (deux plateaux
// pondérés) ; les Invendus posent une ligne rouge à ne pas atteindre.

import type { BienCriteres } from "./matching";

export type CatComp = "vendu" | "avendre" | "invendu";

export const CATS: { id: CatComp; label: string; court: string; couleur: string }[] = [
  { id: "vendu", label: "Vendu (DVF) — référence", court: "Vendu", couleur: "emerald" },
  { id: "avendre", label: "À vendre — concurrent direct", court: "À vendre", couleur: "amber" },
  { id: "invendu", label: "Invendu +3 mois — prix trop haut", court: "Invendu", couleur: "rose" },
];

export interface Comparable {
  id: string;
  categorie: CatComp;
  libelle: string;
  prix: number | null;
  surface: number | null;
  prixM2Saisi: number | null; // €/m² renseigné directement (import)
  poids: number; // 1..5 (sert aux plateaux Vendu / À vendre)
  descriptif?: string;
  photo?: string;
  url?: string;
  ancienneteJours?: number; // pour les invendus
}

export interface BienAcm {
  clientCivilite: string; clientNom: string; clientPrenom: string;
  negociateur: string; negociateurTel: string; negociateurEmail: string;
  adresse: string; codePostal: string; ville: string; quartier: string;
  typeBien: string; surface: number | null; surfaceTerrain: number | null;
  pieces: number | null; chambres: number | null; sallesDeBain: number | null;
  etage: string; ascenseur: boolean; anneeConstruction: string;
  dpe: string; ges: string; etat: string; chauffage: string; travaux: string;
  exposition: string; exterieurs: string[]; stationnement: string; cave: boolean;
  vue: string; environnement: string; luminosite: string; cuisine: string;
  menuiseries: string; mitoyennete: string; equipements: string; dependances: string;
  // Surfaces & configuration détaillées
  surfaceCarrez: number | null; niveaux: string; sallesEau: number | null; wc: string; nbEtagesImmeuble: string;
  // Énergie & diagnostics
  dpeConso: string; dpeEmission: string; dpeDate: string; eauChaude: string;
  climatisation: boolean; fibre: boolean; assainissement: string; diagnostics: string;
  // Atouts complémentaires
  piscine: boolean; nbStationnements: string; combles: boolean; securite: string; proximites: string;
  // Copropriété & juridique
  regimeJuridique: string; nomCopro: string; nbLotsCopro: number | null; syndic: string; proceduresCopro: string;
  // Fiscalité & occupation
  chargesCopro: number | null; taxeFonciere: number | null; taxeHabitation: number | null;
  occupation: string; loyerActuel: number | null;
  description: string; pointsForts: string; pointsFaibles: string;
  specificites: string; commentaires: string; positionnement: string;
  photos: string[]; // data URLs (JPEG) — bien en images
}

export const EXTERIEURS_ACM = ["terrasse", "balcon", "jardin"] as const;
export const TYPES_BIEN_ACM = ["appartement", "maison", "terrain", "immeuble", "local"] as const;

// Listes de valeurs pour les caractéristiques techniques (menus déroulants).
export const OPT_DPE = ["A", "B", "C", "D", "E", "F", "G", "Vierge"];
export const OPT_NIVEAUX = ["Plain-pied", "1", "2", "3", "Duplex", "Triplex"];
export const OPT_WC = ["Séparé", "Dans salle de bain", "1 séparé", "2 dont 1 séparé", "2 séparés"];
export const OPT_CHAUFFAGE = ["Gaz individuel", "Gaz collectif", "Électrique", "Fioul", "Pompe à chaleur", "Climatisation réversible", "Bois / granulés", "Collectif", "Autre"];
export const OPT_EAU_CHAUDE = ["Ballon électrique", "Gaz", "Collective", "Solaire", "Thermodynamique", "Autre"];
export const OPT_ASSAINISSEMENT = ["Tout-à-l'égout", "Fosse septique", "Micro-station", "Assainissement collectif", "Autre"];
export const OPT_ETAT = ["Neuf", "Excellent", "Bon", "À rafraîchir", "À rénover", "À réhabiliter"];
export const OPT_EXPOSITION = ["Nord", "Sud", "Est", "Ouest", "Nord-Est", "Nord-Ouest", "Sud-Est", "Sud-Ouest", "Traversant"];
export const OPT_STATIONNEMENT = ["Garage", "Box", "Parking privatif", "Place extérieure", "Carport", "Aucun"];
export const OPT_VUE = ["Dégagée", "Mer", "Canal", "Étang", "Ville", "Jardin", "Montagne", "Vis-à-vis"];
export const OPT_LUMINOSITE = ["Très lumineux", "Lumineux", "Correcte", "Peu lumineux"];
export const OPT_CUISINE = ["Équipée et aménagée", "Équipée", "Aménagée", "Semi-équipée", "Ouverte / américaine", "À équiper"];
export const OPT_MENUISERIES = ["PVC double vitrage", "Alu double vitrage", "Bois double vitrage", "Double vitrage", "Simple vitrage", "Mixte"];
export const OPT_MITOYENNETE = ["Non mitoyen", "Mitoyen 1 côté", "Mitoyen 2 côtés", "Appartement"];
export const OPT_SECURITE = ["Interphone", "Vidéophone", "Digicode", "Gardien", "Résidence sécurisée", "Portail électrique", "Aucun"];
export const OPT_ENVIRONNEMENT = ["Calme", "Résidentiel", "Centre-ville", "Proche commerces", "Campagne", "Bord de mer", "Proche écoles"];

export function bienAcmVide(): BienAcm {
  return {
    clientCivilite: "", clientNom: "", clientPrenom: "",
    negociateur: "", negociateurTel: "", negociateurEmail: "",
    adresse: "", codePostal: "", ville: "Martigues", quartier: "",
    typeBien: "appartement", surface: null, surfaceTerrain: null,
    pieces: null, chambres: null, sallesDeBain: null, etage: "", ascenseur: false, anneeConstruction: "",
    dpe: "", ges: "", etat: "", chauffage: "", travaux: "",
    exposition: "", exterieurs: [], stationnement: "", cave: false,
    vue: "", environnement: "", luminosite: "", cuisine: "", menuiseries: "", mitoyennete: "", equipements: "", dependances: "",
    surfaceCarrez: null, niveaux: "", sallesEau: null, wc: "", nbEtagesImmeuble: "",
    dpeConso: "", dpeEmission: "", dpeDate: "", eauChaude: "", climatisation: false, fibre: false, assainissement: "", diagnostics: "",
    piscine: false, nbStationnements: "", combles: false, securite: "", proximites: "",
    regimeJuridique: "", nomCopro: "", nbLotsCopro: null, syndic: "", proceduresCopro: "",
    chargesCopro: null, taxeFonciere: null, taxeHabitation: null, occupation: "", loyerActuel: null,
    description: "", pointsForts: "", pointsFaibles: "", specificites: "", commentaires: "", positionnement: "",
    photos: [],
  };
}

export const prixM2De = (c: Comparable): number | null => {
  if (c.prixM2Saisi && c.prixM2Saisi > 0) return c.prixM2Saisi;
  if (c.prix && c.surface && c.surface > 0) return Math.round(c.prix / c.surface);
  return null;
};

// Moyenne pondérée des €/m². Avec `cap`, chaque comparable au-dessus du plafond
// est écrêté à ce plafond (affinage : un prix au m² ne peut pas dépasser le
// seuil des invendus, sinon il fausse l'estimation — souvent l'effet terrain).
export function moyenne(comps: Comparable[], cap?: number | null): { valeur: number; poids: number; n: number } {
  let somme = 0, poids = 0, n = 0;
  for (const c of comps) {
    let pm2 = prixM2De(c);
    if (pm2 == null) continue;
    if (cap != null && cap > 0 && pm2 > cap) pm2 = cap;
    somme += pm2 * c.poids; poids += c.poids; n += 1;
  }
  return { valeur: poids > 0 ? somme / poids : 0, poids, n };
}

export const parCategorie = (comps: Comparable[], cat: CatComp) => comps.filter((c) => c.categorie === cat);

export interface CalcAcm {
  surface: number | null;
  vVendu: number; vAvendre: number; vInvendu: number;
  pVendu: number; pAvendre: number;
  nVendu: number; nAvendre: number; nInvendu: number;
  ratio: number; // part du plateau À VENDRE dans l'équilibre
  prixM2: number | null; prix: number | null; prixBas: number | null; prixHaut: number | null;
  plafondM2: number | null; prixPlafond: number | null; alerte: boolean;
  avendreAlerte: number; // nb de biens à vendre dont le €/m² dépasse le plafond invendus
  incoherence: boolean; // affinage appliqué : des vendus au-dessus du plafond ont été écrêtés (non bloquant)
}

// Fourchette d'estimation : écart fixe de 20 000 € (±10 000 € autour de l'équilibre),
// pour garder une marge de manœuvre lors de la présentation au client.
export const DEMI_FOURCHETTE = 10000;

export function calcEquilibre(surfaceIn: number | null, comps: Comparable[]): CalcAcm {
  const surface = surfaceIn && surfaceIn > 0 ? surfaceIn : null;
  // Plafond invendus = le PLUS BAS €/m² parmi les invendus : c'est le seuil à
  // partir duquel les biens cessent de se vendre (le moins cher qui ne part pas).
  const invendus = parCategorie(comps, "invendu");
  const invM2 = invendus.map((c) => prixM2De(c)).filter((x): x is number => x != null);
  const plafondM2 = invM2.length > 0 ? Math.min(...invM2) : null;
  // AFFINAGE : on écrête les vendus / à-vendre au plafond (un €/m² au-dessus du
  // seuil des invendus est aberrant — souvent l'effet terrain sur une maison —
  // et ne doit pas tirer l'estimation vers le haut). Sans bloquer l'estimation.
  const vBrut = moyenne(parCategorie(comps, "vendu"));
  const v = moyenne(parCategorie(comps, "vendu"), plafondM2);
  const a = moyenne(parCategorie(comps, "avendre"), plafondM2);
  const vVendu = v.valeur, vAvendre = a.valeur, pVendu = v.poids, pAvendre = a.poids;
  let prixM2: number | null = null, ratio = 0.5;
  if (pVendu > 0 && pAvendre > 0) { ratio = pAvendre / (pVendu + pAvendre); prixM2 = vVendu + (vAvendre - vVendu) * ratio; }
  else if (pVendu > 0) { prixM2 = vVendu; ratio = 0; }
  else if (pAvendre > 0) { prixM2 = vAvendre; ratio = 1; }
  const prix = prixM2 != null && surface != null ? prixM2 * surface : null;
  const prixArrondi = prix != null ? Math.round(prix / 1000) * 1000 : null;
  const borneBasM2 = Math.min(vVendu || vAvendre, vAvendre || vVendu);
  const borneHautM2 = Math.max(vVendu || vAvendre, vAvendre || vVendu);

  // Fourchette d'estimation : TOUJOURS 20 000 € d'écart (équilibre ± 10 000 €),
  // pour garder une marge de manœuvre dans le rendu d'estimation.
  void borneBasM2; void borneHautM2;
  let prixBas: number | null = null, prixHaut: number | null = null;
  if (prixArrondi != null) {
    prixBas = prixArrondi - DEMI_FOURCHETTE;
    prixHaut = prixArrondi + DEMI_FOURCHETTE;
  }

  // Règle : un bien en concurrence (à vendre) ne doit pas être plus cher au m²
  // qu'un invendu. On compte ceux qui dépassent le plafond (à écarter/vérifier).
  const avM2 = parCategorie(comps, "avendre").map((c) => prixM2De(c)).filter((x): x is number => x != null);
  const avendreAlerte = plafondM2 != null ? avM2.filter((x) => x >= plafondM2).length : 0;

  // Affinage appliqué : les VENDUS bruts dépassaient le plafond des invendus
  // (ordre illogique) et ont été écrêtés. Simple information, non bloquante.
  const incoherence = plafondM2 != null && vBrut.n > 0 && vBrut.valeur > plafondM2 * 1.02;

  return {
    surface, vVendu, vAvendre, vInvendu: plafondM2 ?? 0, pVendu, pAvendre,
    nVendu: v.n, nAvendre: a.n, nInvendu: invendus.length, ratio,
    prixM2: prixM2 != null ? Math.round(prixM2) : null,
    prix: prixArrondi,
    prixBas, prixHaut,
    plafondM2,
    prixPlafond: plafondM2 != null && surface != null ? Math.round((plafondM2 * surface) / 1000) * 1000 : null,
    alerte: prixM2 != null && plafondM2 != null && plafondM2 > 0 && prixM2 >= plafondM2 * 0.98,
    avendreAlerte,
    incoherence,
  };
}

export function typeLabelAcm(b: BienAcm): string {
  if (b.typeBien === "appartement" && b.pieces) return `Appartement T${b.pieces}`;
  const t = b.typeBien.charAt(0).toUpperCase() + b.typeBien.slice(1);
  return t + (b.pieces ? ` ${b.pieces} pièces` : "");
}

export function specsAcm(b: BienAcm): [string, string][] {
  const out: ([string, string] | null)[] = [
    ["Type", typeLabelAcm(b)],
    b.surface ? ["Surface habitable", `${b.surface} m²`] : null,
    b.surfaceCarrez ? ["Surface Carrez", `${b.surfaceCarrez} m²`] : null,
    b.surfaceTerrain ? ["Terrain", `${b.surfaceTerrain} m²`] : null,
    b.pieces ? ["Pièces", String(b.pieces)] : null,
    b.chambres ? ["Chambres", String(b.chambres)] : null,
    b.sallesDeBain ? ["Salles de bain", String(b.sallesDeBain)] : null,
    b.sallesEau ? ["Salles d'eau", String(b.sallesEau)] : null,
    b.wc ? ["WC", b.wc] : null,
    b.etage ? ["Étage", b.etage + (b.ascenseur ? " (avec asc.)" : "")] : (b.ascenseur ? ["Ascenseur", "Oui"] : null),
    b.niveaux ? ["Niveaux", b.niveaux] : null,
    b.nbEtagesImmeuble ? ["Étages de l'immeuble", b.nbEtagesImmeuble] : null,
    b.anneeConstruction ? ["Année de construction", b.anneeConstruction] : null,
    (b.dpe || b.ges) ? ["DPE / GES", `${b.dpe || "—"}${b.ges ? ` / ${b.ges}` : ""}`] : null,
    b.dpeConso ? ["Conso. énergie", `${b.dpeConso} kWh/m²/an`] : null,
    b.dpeEmission ? ["Émissions GES", `${b.dpeEmission} kg CO₂/m²/an`] : null,
    b.dpeDate ? ["Date du DPE", b.dpeDate] : null,
    b.chauffage ? ["Chauffage", b.chauffage] : null,
    b.eauChaude ? ["Eau chaude", b.eauChaude] : null,
    b.climatisation ? ["Climatisation", "Oui"] : null,
    b.exposition ? ["Exposition", b.exposition] : null,
    b.exterieurs.length ? ["Extérieur", b.exterieurs.join(", ")] : null,
    b.stationnement ? ["Stationnement", b.stationnement] : null,
    b.nbStationnements ? ["Nb. stationnements", b.nbStationnements] : null,
    b.cave ? ["Cave", "Oui"] : null,
    b.combles ? ["Combles / grenier", "Oui"] : null,
    b.piscine ? ["Piscine", "Oui"] : null,
    b.vue ? ["Vue", b.vue] : null,
    b.luminosite ? ["Luminosité", b.luminosite] : null,
    b.cuisine ? ["Cuisine", b.cuisine] : null,
    b.menuiseries ? ["Menuiseries", b.menuiseries] : null,
    b.fibre ? ["Fibre optique", "Oui"] : null,
    b.securite ? ["Sécurité / accès", b.securite] : null,
    b.mitoyennete ? ["Mitoyenneté", b.mitoyennete] : null,
    b.assainissement ? ["Assainissement", b.assainissement] : null,
    b.environnement ? ["Environnement", b.environnement] : null,
    b.proximites ? ["Proximités", b.proximites] : null,
    b.equipements ? ["Équipements", b.equipements] : null,
    b.dependances ? ["Dépendances", b.dependances] : null,
    b.diagnostics ? ["Diagnostics", b.diagnostics] : null,
    b.travaux ? ["Travaux à prévoir", b.travaux] : null,
    b.etat ? ["État général", b.etat] : null,
    b.regimeJuridique ? ["Régime juridique", b.regimeJuridique] : null,
    b.nomCopro ? ["Copropriété", b.nomCopro] : null,
    b.nbLotsCopro ? ["Nombre de lots", String(b.nbLotsCopro)] : null,
    b.syndic ? ["Syndic", b.syndic] : null,
    b.proceduresCopro ? ["Procédures copro.", b.proceduresCopro] : null,
    b.occupation ? ["Occupation", b.occupation] : null,
    b.loyerActuel ? ["Loyer actuel", `${new Intl.NumberFormat("fr-FR").format(b.loyerActuel)} € / mois`] : null,
    b.chargesCopro ? ["Charges de copropriété", `${new Intl.NumberFormat("fr-FR").format(b.chargesCopro)} € / an`] : null,
    b.taxeFonciere ? ["Taxe foncière", `${new Intl.NumberFormat("fr-FR").format(b.taxeFonciere)} €`] : null,
    b.taxeHabitation ? ["Taxe d'habitation", `${new Intl.NumberFormat("fr-FR").format(b.taxeHabitation)} €`] : null,
  ];
  return out.filter(Boolean) as [string, string][];
}

// Fiche synthétique du bien, à donner à Claude (Projet ACM) pour l'étude de marché.
export function genererFiche(b: BienAcm): string {
  const specs = specsAcm(b).map(([k, v]) => `- ${k} : ${v}`).join("\n");
  const lieu = [b.adresse, [b.codePostal, b.ville].filter(Boolean).join(" ")].filter(Boolean).join(", ") + (b.quartier ? ` (${b.quartier})` : "");
  return [
    "FICHE BIEN — étude de marché ACM",
    `Adresse : ${lieu}`,
    "",
    "Caractéristiques :",
    specs,
    b.description ? `\nDescription : ${b.description}` : "",
    b.specificites ? `Spécificités : ${b.specificites}` : "",
    "",
    "Réalise l'étude de marché pour ce bien avec le connecteur Cadastre.com et renvoie le BLOC D'IMPORT contenant :",
    "- 4 biens VENDUS comparables (DVF) — références de ventes réelles,",
    "- 4 biens À VENDRE comparables (annonces en ligne) — concurrents directs,",
    "- 4 biens INVENDUS en ligne depuis PLUS DE 3 MOIS — repères de prix trop haut.",
    b.photos.length > 0
      ? `(Je joins les ${b.photos.length} photo${b.photos.length > 1 ? "s" : ""} du bien à ce message pour le contexte — voir ci-dessous dans la fiche.)`
      : "(Pensez à joindre les photos du bien à ce message pour le contexte.)",
  ].filter((x) => x !== "").join("\n");
}

// Critères de rapprochement acquéreurs à partir du bien ACM + prix d'équilibre.
export function criteresDepuisAcm(b: BienAcm, prix: number | null): BienCriteres {
  const etageNum = parseInt((b.etage || "").replace(/[^0-9]/g, ""), 10);
  const stat = (b.stationnement || "").toLowerCase();
  const statPlus = (b.nbStationnements || "").toLowerCase();
  return {
    ville: b.ville || "", codePostal: b.codePostal || "", quartier: b.quartier || "",
    typeBien: b.typeBien || "appartement",
    prix: prix ?? null,
    surface: b.surface ?? null, nbPieces: b.pieces ?? null, nbChambres: b.chambres ?? null,
    etage: Number.isFinite(etageNum) ? etageNum : null,
    ascenseur: !!b.ascenseur,
    exterieurs: b.exterieurs ?? [],
    garage: /garage|box/.test(stat) || /garage|box/.test(statPlus),
    stationnement: (!!stat && stat !== "aucun" && stat !== "non") || !!statPlus,
    cave: !!b.cave,
    dpe: (b.dpe || "").toUpperCase().slice(0, 1),
    travaux: !!(b.travaux && b.travaux.trim()) || /rénov|travaux|rafraîch|réhab/i.test(b.etat || ""),
  };
}

// --- Import du bloc ACM (entre les marqueurs) ---
export interface AcmImport {
  bien?: { adresse?: string; codePostal?: string; ville?: string; typeBien?: string; surface?: number; pieces?: number; chambres?: number; dpe?: string };
  prixM2Secteur?: { bas?: number; moyen?: number; haut?: number };
  dvf?: { date?: string; prix?: number; surface?: number; prixM2?: number; pieces?: number; adresse?: string; url?: string }[];
  aVendre?: { titre?: string; prix?: number; surface?: number; prixM2?: number; pieces?: number; chambres?: number; dpe?: string; etage?: string; descriptif?: string; photo?: string; url?: string; source?: string }[];
  annonces?: AcmImport["aVendre"]; // compat ancien format
  invendus?: { titre?: string; prix?: number; surface?: number; prixM2?: number; pieces?: number; chambres?: number; dpe?: string; etage?: string; ancienneteJours?: number; descriptif?: string; photo?: string; url?: string; source?: string }[];
  fourchette?: { bas?: number; optimal?: number; haut?: number; prixM2Retenu?: number; argumentaire?: string };
}
export function parseAcm(texte: string): AcmImport | null {
  let s = texte;
  const d = texte.indexOf("===ACM-IMPORT-DEBUT===");
  const f = texte.indexOf("===ACM-IMPORT-FIN===");
  if (d >= 0 && f > d) s = texte.slice(d + "===ACM-IMPORT-DEBUT===".length, f);
  const a = s.indexOf("{"), b = s.lastIndexOf("}");
  if (a < 0 || b <= a) return null;
  try { return JSON.parse(s.slice(a, b + 1)) as AcmImport; } catch { return null; }
}
