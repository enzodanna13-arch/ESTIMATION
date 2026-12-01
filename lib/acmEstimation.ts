// Logique PURE de l'estimation ACM V2 (balance à deux plateaux). Partagé entre
// la page de saisie et le dossier imprimable. Aucune dépendance serveur.

export type Cote = "bas" | "haut";

export interface Comparable {
  id: string;
  source: "dvf" | "annonce" | "manuel";
  libelle: string;
  prix: number | null;
  surface: number | null;
  prixM2Saisi: number | null; // €/m² renseigné directement (import)
  cote: Cote;
  poids: number; // 1..5
  descriptif?: string;
  photo?: string;
  url?: string;
}

export interface BienAcm {
  // Client & négociateur (couverture)
  clientCivilite: string; clientNom: string; clientPrenom: string;
  negociateur: string; negociateurTel: string; negociateurEmail: string;
  // Localisation
  adresse: string; codePostal: string; ville: string; quartier: string;
  // Caractéristiques
  typeBien: string; surface: number | null; surfaceTerrain: number | null;
  pieces: number | null; chambres: number | null; sallesDeBain: number | null;
  etage: string; ascenseur: boolean; anneeConstruction: string;
  // État & énergie
  dpe: string; ges: string; etat: string; chauffage: string; travaux: string;
  // Atouts & environnement
  exposition: string; exterieurs: string[]; stationnement: string; cave: boolean;
  vue: string; environnement: string; luminosite: string; cuisine: string;
  menuiseries: string; mitoyennete: string; equipements: string; dependances: string;
  // Charges & fiscalité
  chargesCopro: number | null; taxeFonciere: number | null;
  // Contenu du dossier
  description: string; pointsForts: string; pointsFaibles: string;
  specificites: string; commentaires: string; positionnement: string;
}

export const EXTERIEURS_ACM = ["terrasse", "balcon", "jardin"] as const;
export const TYPES_BIEN_ACM = ["appartement", "maison", "terrain", "immeuble", "local"] as const;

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
    chargesCopro: null, taxeFonciere: null,
    description: "", pointsForts: "", pointsFaibles: "", specificites: "", commentaires: "", positionnement: "",
  };
}

export const prixM2De = (c: Comparable): number | null => {
  if (c.prixM2Saisi && c.prixM2Saisi > 0) return c.prixM2Saisi;
  if (c.prix && c.surface && c.surface > 0) return Math.round(c.prix / c.surface);
  return null;
};

export function moyennePlateau(comps: Comparable[]): { valeur: number; poids: number; n: number } {
  let somme = 0, poids = 0, n = 0;
  for (const c of comps) {
    const pm2 = prixM2De(c);
    if (pm2 == null) continue;
    somme += pm2 * c.poids; poids += c.poids; n += 1;
  }
  return { valeur: poids > 0 ? somme / poids : 0, poids, n };
}

export interface CalcAcm {
  surface: number | null;
  vBas: number; vHaut: number; pBas: number; pHaut: number; nBas: number; nHaut: number;
  ratio: number; // part du plateau HAUT dans l'équilibre
  prixM2: number | null; prix: number | null; prixBas: number | null; prixHaut: number | null;
}

export function calcEquilibre(surfaceIn: number | null, compsBas: Comparable[], compsHaut: Comparable[]): CalcAcm {
  const bas = moyennePlateau(compsBas);
  const haut = moyennePlateau(compsHaut);
  const surface = surfaceIn && surfaceIn > 0 ? surfaceIn : null;
  const vBas = bas.valeur, vHaut = haut.valeur, pBas = bas.poids, pHaut = haut.poids;
  let prixM2: number | null = null, ratio = 0.5;
  if (pBas > 0 && pHaut > 0) { ratio = pHaut / (pBas + pHaut); prixM2 = vBas + (vHaut - vBas) * ratio; }
  else if (pBas > 0) { prixM2 = vBas; ratio = 0; }
  else if (pHaut > 0) { prixM2 = vHaut; ratio = 1; }
  const prix = prixM2 != null && surface != null ? prixM2 * surface : null;
  const borneBasM2 = Math.min(vBas || vHaut, vHaut || vBas);
  const borneHautM2 = Math.max(vBas || vHaut, vHaut || vBas);
  return {
    surface, vBas, vHaut, pBas, pHaut, nBas: bas.n, nHaut: haut.n, ratio,
    prixM2: prixM2 != null ? Math.round(prixM2) : null,
    prix: prix != null ? Math.round(prix / 1000) * 1000 : null,
    prixBas: surface != null && borneBasM2 > 0 ? Math.round((borneBasM2 * surface) / 1000) * 1000 : null,
    prixHaut: surface != null && borneHautM2 > 0 ? Math.round((borneHautM2 * surface) / 1000) * 1000 : null,
  };
}

export function typeLabelAcm(b: BienAcm): string {
  if (b.typeBien === "appartement" && b.pieces) return `Appartement T${b.pieces}`;
  const t = b.typeBien.charAt(0).toUpperCase() + b.typeBien.slice(1);
  return t + (b.pieces ? ` ${b.pieces} pièces` : "");
}

// Liste des caractéristiques affichées dans le dossier (même présentation que
// l'estimation : libellé → valeur). Seules les lignes renseignées apparaissent.
export function specsAcm(b: BienAcm): [string, string][] {
  const out: ([string, string] | null)[] = [
    ["Type", typeLabelAcm(b)],
    b.surface ? ["Surface habitable", `${b.surface} m²`] : null,
    b.surfaceTerrain ? ["Terrain", `${b.surfaceTerrain} m²`] : null,
    b.pieces ? ["Pièces", String(b.pieces)] : null,
    b.chambres ? ["Chambres", String(b.chambres)] : null,
    b.sallesDeBain ? ["Salles de bain", String(b.sallesDeBain)] : null,
    b.etage ? ["Étage / niveaux", b.etage + (b.ascenseur ? " (avec asc.)" : "")] : (b.ascenseur ? ["Ascenseur", "Oui"] : null),
    b.anneeConstruction ? ["Année de construction", b.anneeConstruction] : null,
    (b.dpe || b.ges) ? ["DPE / GES", `${b.dpe || "—"}${b.ges ? ` / ${b.ges}` : ""}`] : null,
    b.chauffage ? ["Chauffage", b.chauffage] : null,
    b.exposition ? ["Exposition", b.exposition] : null,
    b.exterieurs.length ? ["Extérieur", b.exterieurs.join(", ")] : null,
    b.stationnement ? ["Stationnement", b.stationnement] : null,
    b.cave ? ["Cave", "Oui"] : null,
    b.vue ? ["Vue", b.vue] : null,
    b.luminosite ? ["Luminosité", b.luminosite] : null,
    b.cuisine ? ["Cuisine", b.cuisine] : null,
    b.menuiseries ? ["Menuiseries", b.menuiseries] : null,
    b.mitoyennete ? ["Mitoyenneté", b.mitoyennete] : null,
    b.environnement ? ["Environnement", b.environnement] : null,
    b.equipements ? ["Équipements", b.equipements] : null,
    b.dependances ? ["Dépendances", b.dependances] : null,
    b.travaux ? ["Travaux à prévoir", b.travaux] : null,
    b.etat ? ["État général", b.etat] : null,
    b.chargesCopro ? ["Charges de copropriété", `${new Intl.NumberFormat("fr-FR").format(b.chargesCopro)} € / an`] : null,
    b.taxeFonciere ? ["Taxe foncière", `${new Intl.NumberFormat("fr-FR").format(b.taxeFonciere)} €`] : null,
  ];
  return out.filter(Boolean) as [string, string][];
}

// --- Import du bloc ACM (entre les marqueurs) ---
export interface AcmImport {
  bien?: { adresse?: string; codePostal?: string; ville?: string; typeBien?: string; surface?: number; pieces?: number; chambres?: number; dpe?: string };
  prixM2Secteur?: { bas?: number; moyen?: number; haut?: number };
  dvf?: { date?: string; prix?: number; surface?: number; prixM2?: number; pieces?: number; adresse?: string; url?: string }[];
  annonces?: { titre?: string; prix?: number; surface?: number; prixM2?: number; pieces?: number; chambres?: number; dpe?: string; etage?: string; descriptif?: string; photo?: string; url?: string; source?: string }[];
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
