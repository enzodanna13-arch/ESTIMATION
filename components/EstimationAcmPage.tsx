"use client";

import { useMemo, useState } from "react";
import { NEGOCIATEURS } from "@/lib/equipe";

// ESTIMATION V2 — ACM manuelle avec BALANCE À DEUX PLATEAUX.
// Le négociateur saisit le bien et ses comparables (à la main ou en important
// le bloc ACM produit par le Projet Claude / Cadastre.com). Chaque comparable
// est placé sur un plateau — BAS (ventes DVF / vente rapide) ou HAUT (prix
// affichés / haut de gamme) — avec un poids. Le prix d'équilibre se calcule en
// direct et la balance penche du côté le plus « lourd ».

const euro = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
const m2fmt = (n: number) => `${new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 }).format(Math.round(n))} €/m²`;
const inputCls = "w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm focus:border-copper focus:outline-none";
const rid = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

type Cote = "bas" | "haut";
interface Comparable {
  id: string;
  source: "dvf" | "annonce" | "manuel";
  libelle: string;
  prix: number | null;
  surface: number | null;
  prixM2Saisi: number | null; // si renseigné directement (import)
  cote: Cote;
  poids: number; // 1..5
  descriptif?: string;
  photo?: string;
  url?: string;
}

interface Bien {
  adresse: string; codePostal: string; ville: string;
  typeBien: string; surface: number | null; pieces: number | null; chambres: number | null;
  dpe: string; etat: string; negociateur: string;
}

const bienVide: Bien = { adresse: "", codePostal: "", ville: "Martigues", typeBien: "appartement", surface: null, pieces: null, chambres: null, dpe: "", etat: "", negociateur: "" };

const prixM2De = (c: Comparable): number | null => {
  if (c.prixM2Saisi && c.prixM2Saisi > 0) return c.prixM2Saisi;
  if (c.prix && c.surface && c.surface > 0) return Math.round(c.prix / c.surface);
  return null;
};

// Moyenne pondérée des €/m² d'un plateau
function moyennePlateau(comps: Comparable[]): { valeur: number; poids: number; n: number } {
  let somme = 0, poids = 0, n = 0;
  for (const c of comps) {
    const pm2 = prixM2De(c);
    if (pm2 == null) continue;
    somme += pm2 * c.poids; poids += c.poids; n += 1;
  }
  return { valeur: poids > 0 ? somme / poids : 0, poids, n };
}

// --- Parse du bloc d'import ACM (entre les marqueurs) ---
interface AcmImport {
  bien?: { adresse?: string; codePostal?: string; ville?: string; typeBien?: string; surface?: number; pieces?: number; chambres?: number; dpe?: string };
  prixM2Secteur?: { bas?: number; moyen?: number; haut?: number };
  dvf?: { date?: string; prix?: number; surface?: number; prixM2?: number; pieces?: number; adresse?: string; url?: string }[];
  annonces?: { titre?: string; prix?: number; surface?: number; prixM2?: number; pieces?: number; chambres?: number; dpe?: string; etage?: string; descriptif?: string; photo?: string; url?: string; source?: string }[];
  fourchette?: { bas?: number; optimal?: number; haut?: number; prixM2Retenu?: number; argumentaire?: string };
}
function parseAcm(texte: string): AcmImport | null {
  let s = texte;
  const d = texte.indexOf("===ACM-IMPORT-DEBUT===");
  const f = texte.indexOf("===ACM-IMPORT-FIN===");
  if (d >= 0 && f > d) s = texte.slice(d + "===ACM-IMPORT-DEBUT===".length, f);
  const a = s.indexOf("{"), b = s.lastIndexOf("}");
  if (a < 0 || b <= a) return null;
  try { return JSON.parse(s.slice(a, b + 1)) as AcmImport; } catch { return null; }
}

export default function EstimationAcmPage({ onRetour }: { onRetour: () => void }) {
  const [bien, setBien] = useState<Bien>({ ...bienVide });
  const [comps, setComps] = useState<Comparable[]>([]);
  const [importTexte, setImportTexte] = useState("");
  const [importOuvert, setImportOuvert] = useState(false);
  const [refSecteur, setRefSecteur] = useState<{ bas?: number; moyen?: number; haut?: number } | null>(null);
  const [refClaude, setRefClaude] = useState<{ bas?: number; optimal?: number; haut?: number; argumentaire?: string } | null>(null);
  const [msg, setMsg] = useState("");
  const [notes, setNotes] = useState("");

  const setB = (champs: Partial<Bien>) => setBien((b) => ({ ...b, ...champs }));
  const majComp = (id: string, champs: Partial<Comparable>) => setComps((cs) => cs.map((c) => (c.id === id ? { ...c, ...champs } : c)));
  const retirer = (id: string) => setComps((cs) => cs.filter((c) => c.id !== id));
  const ajouter = (cote: Cote) => setComps((cs) => [...cs, { id: rid(), source: "manuel", libelle: "", prix: null, surface: null, prixM2Saisi: null, cote, poids: 3 }]);

  const importer = () => {
    const acm = parseAcm(importTexte);
    if (!acm) { setMsg("Bloc ACM introuvable ou illisible. Collez le texte entre ===ACM-IMPORT-DEBUT=== et ===ACM-IMPORT-FIN===."); return; }
    if (acm.bien) setBien((b) => ({
      ...b,
      adresse: acm.bien!.adresse || b.adresse,
      codePostal: acm.bien!.codePostal || b.codePostal,
      ville: acm.bien!.ville || b.ville,
      typeBien: acm.bien!.typeBien || b.typeBien,
      surface: acm.bien!.surface ?? b.surface,
      pieces: acm.bien!.pieces ?? b.pieces,
      chambres: acm.bien!.chambres ?? b.chambres,
      dpe: acm.bien!.dpe || b.dpe,
    }));
    const nouveaux: Comparable[] = [];
    for (const v of acm.dvf ?? []) {
      nouveaux.push({ id: rid(), source: "dvf", libelle: [v.date, v.adresse].filter(Boolean).join(" · ") || "Vente DVF", prix: v.prix ?? null, surface: v.surface ?? null, prixM2Saisi: v.prixM2 ?? null, cote: "bas", poids: 3, url: v.url });
    }
    for (const a of acm.annonces ?? []) {
      nouveaux.push({ id: rid(), source: "annonce", libelle: a.titre || "Annonce en ligne", prix: a.prix ?? null, surface: a.surface ?? null, prixM2Saisi: a.prixM2 ?? null, cote: "haut", poids: 3, descriptif: a.descriptif, photo: a.photo, url: a.url });
    }
    setComps((cs) => [...cs, ...nouveaux]);
    setRefSecteur(acm.prixM2Secteur ?? null);
    setRefClaude(acm.fourchette ?? null);
    setMsg(`✓ ${nouveaux.length} comparable(s) importé(s) (${(acm.dvf ?? []).length} DVF, ${(acm.annonces ?? []).length} annonces).`);
    setImportTexte(""); setImportOuvert(false);
  };

  // --- Calculs de la balance ---
  const compsBas = comps.filter((c) => c.cote === "bas");
  const compsHaut = comps.filter((c) => c.cote === "haut");
  const bas = moyennePlateau(compsBas);
  const haut = moyennePlateau(compsHaut);

  const calc = useMemo(() => {
    const surface = bien.surface && bien.surface > 0 ? bien.surface : null;
    const vBas = bas.valeur, vHaut = haut.valeur;
    const pBas = bas.poids, pHaut = haut.poids;
    let prixM2: number | null = null;
    let ratio = 0.5; // part du plateau HAUT dans l'équilibre
    if (pBas > 0 && pHaut > 0) {
      ratio = pHaut / (pBas + pHaut);
      prixM2 = vBas + (vHaut - vBas) * ratio;
    } else if (pBas > 0) { prixM2 = vBas; ratio = 0; }
    else if (pHaut > 0) { prixM2 = vHaut; ratio = 1; }
    const prix = prixM2 != null && surface != null ? prixM2 * surface : null;
    const borneBasM2 = Math.min(vBas || vHaut, vHaut || vBas);
    const borneHautM2 = Math.max(vBas || vHaut, vHaut || vBas);
    return {
      surface, vBas, vHaut, pBas, pHaut, ratio,
      prixM2: prixM2 != null ? Math.round(prixM2) : null,
      prix: prix != null ? Math.round(prix / 1000) * 1000 : null,
      prixBas: surface != null && borneBasM2 > 0 ? Math.round((borneBasM2 * surface) / 1000) * 1000 : null,
      prixHaut: surface != null && borneHautM2 > 0 ? Math.round((borneHautM2 * surface) / 1000) * 1000 : null,
    };
  }, [bas, haut, bien.surface]);

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-navy">⚖️ Estimation ACM — balance</h2>
          <p className="text-sm text-slate-500">Vous saisissez le bien et ses comparables (ou importez l&apos;étude ACM), vous les posez sur les deux plateaux, et le prix d&apos;équilibre se calcule en direct.</p>
        </div>
        <button onClick={onRetour} className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-600 hover:bg-slate-100">← Retour</button>
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,420px)]">
        {/* Colonne gauche : saisie */}
        <div className="space-y-5">
          {/* Le bien */}
          <section className="rounded-xl border border-slate-200 bg-white p-4">
            <h3 className="mb-3 text-sm font-bold text-slate-700">Le bien à estimer</h3>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              <L label="Adresse" className="sm:col-span-2"><input className={inputCls} value={bien.adresse} onChange={(e) => setB({ adresse: e.target.value })} /></L>
              <L label="Ville"><input className={inputCls} value={bien.ville} onChange={(e) => setB({ ville: e.target.value })} /></L>
              <L label="Type"><select className={inputCls} value={bien.typeBien} onChange={(e) => setB({ typeBien: e.target.value })}>{["appartement", "maison", "terrain", "immeuble", "local"].map((t) => <option key={t} value={t}>{t}</option>)}</select></L>
              <L label="Surface (m²) ★"><input type="number" className={inputCls} value={bien.surface ?? ""} onChange={(e) => setB({ surface: e.target.value ? Number(e.target.value) : null })} placeholder="65" /></L>
              <L label="Pièces"><input type="number" className={inputCls} value={bien.pieces ?? ""} onChange={(e) => setB({ pieces: e.target.value ? Number(e.target.value) : null })} /></L>
              <L label="Chambres"><input type="number" className={inputCls} value={bien.chambres ?? ""} onChange={(e) => setB({ chambres: e.target.value ? Number(e.target.value) : null })} /></L>
              <L label="DPE"><input className={inputCls} value={bien.dpe} onChange={(e) => setB({ dpe: e.target.value.toUpperCase().slice(0, 1) })} /></L>
              <L label="État"><input className={inputCls} value={bien.etat} onChange={(e) => setB({ etat: e.target.value })} placeholder="bon / à rafraîchir…" /></L>
              <L label="Négociateur"><select className={inputCls} value={bien.negociateur} onChange={(e) => setB({ negociateur: e.target.value })}><option value="">—</option>{NEGOCIATEURS.map((n) => <option key={n}>{n}</option>)}</select></L>
            </div>
            {!bien.surface && <p className="mt-2 text-xs text-amber-600">★ La surface est nécessaire pour convertir les €/m² en prix.</p>}
          </section>

          {/* Import ACM */}
          <section className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-700">Comparables</h3>
              <button onClick={() => setImportOuvert((o) => !o)} className="rounded-lg border border-copper/50 bg-copper/5 px-3 py-1 text-xs font-semibold text-copper hover:bg-copper/10">📥 {importOuvert ? "Fermer" : "Importer l'étude ACM"}</button>
            </div>
            {importOuvert && (
              <div className="mt-3">
                <p className="mb-1 text-xs text-slate-500">Collez le bloc produit par le Projet Claude (entre les marqueurs <code>===ACM-IMPORT-DEBUT===</code> et <code>===ACM-IMPORT-FIN===</code>).</p>
                <textarea rows={5} className={`${inputCls} font-mono text-xs`} value={importTexte} onChange={(e) => setImportTexte(e.target.value)} placeholder="===ACM-IMPORT-DEBUT===&#10;{ ... }&#10;===ACM-IMPORT-FIN===" />
                <button onClick={importer} className="mt-2 rounded-lg bg-copper px-4 py-1.5 text-sm font-bold text-white hover:brightness-110">Importer</button>
              </div>
            )}
            {msg && <p className="mt-2 text-xs text-emerald-700">{msg}</p>}

            {(refSecteur || refClaude) && (
              <div className="mt-3 flex flex-wrap gap-2 text-xs">
                {refSecteur?.moyen ? <span className="rounded-full bg-slate-100 px-2 py-0.5 text-slate-600">Secteur : {m2fmt(refSecteur.bas ?? 0)} → {m2fmt(refSecteur.haut ?? refSecteur.moyen)}</span> : null}
                {refClaude?.optimal ? <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-indigo-700">Suggestion Claude : {euro.format(refClaude.optimal)}</span> : null}
              </div>
            )}

            {/* Tables par plateau */}
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              <PlateauTable titre="Plateau BAS — ventes DVF / vente rapide" couleur="emerald" comps={compsBas} onAdd={() => ajouter("bas")} onMaj={majComp} onRetirer={retirer} />
              <PlateauTable titre="Plateau HAUT — prix affichés / haut de gamme" couleur="amber" comps={compsHaut} onAdd={() => ajouter("haut")} onMaj={majComp} onRetirer={retirer} />
            </div>
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-4">
            <L label="Notes / argumentaire (pour le vendeur)"><textarea rows={3} className={inputCls} value={notes} onChange={(e) => setNotes(e.target.value)} /></L>
          </section>
        </div>

        {/* Colonne droite : balance + résultat (sticky) */}
        <div className="lg:sticky lg:top-4 lg:self-start">
          <section className="rounded-xl border border-slate-200 bg-white p-4">
            <h3 className="mb-2 text-sm font-bold text-slate-700">La balance</h3>
            <Balance ratio={calc.ratio} vBas={calc.vBas} vHaut={calc.vHaut} pBas={calc.pBas} pHaut={calc.pHaut} nBas={bas.n} nHaut={haut.n} />
            <div className="mt-4 rounded-xl bg-navy p-4 text-center text-white">
              <div className="text-xs uppercase tracking-wide text-white/60">Prix d&apos;équilibre conseillé</div>
              <div className="text-3xl font-bold">{calc.prix != null ? euro.format(calc.prix) : "—"}</div>
              {calc.prixM2 != null && <div className="text-sm text-white/70">{m2fmt(calc.prixM2)}{bien.surface ? ` · ${bien.surface} m²` : ""}</div>}
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2 text-center text-sm">
              <div className="rounded-lg bg-emerald-50 p-2"><div className="text-[11px] uppercase text-emerald-600">Fourchette basse</div><div className="font-bold text-slate-800">{calc.prixBas != null ? euro.format(calc.prixBas) : "—"}</div></div>
              <div className="rounded-lg bg-amber-50 p-2"><div className="text-[11px] uppercase text-amber-600">Fourchette haute</div><div className="font-bold text-slate-800">{calc.prixHaut != null ? euro.format(calc.prixHaut) : "—"}</div></div>
            </div>
            {comps.length === 0 && <p className="mt-3 text-center text-xs text-slate-400">Ajoutez des comparables sur les plateaux pour faire pencher la balance.</p>}
            <p className="mt-3 text-[11px] leading-snug text-slate-400">La balance penche vers le plateau le plus « lourd » (somme des poids). Plus le plateau HAUT pèse, plus le prix se rapproche des prix affichés ; plus le BAS pèse, plus il se rapproche des ventes réelles.</p>
          </section>
          <button onClick={() => window.print()} className="mt-3 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 print:hidden">🖨️ Imprimer la synthèse</button>
        </div>
      </div>
    </div>
  );
}

// --- Tableau d'un plateau ---
function PlateauTable({ titre, couleur, comps, onAdd, onMaj, onRetirer }: {
  titre: string; couleur: "emerald" | "amber"; comps: Comparable[];
  onAdd: () => void; onMaj: (id: string, c: Partial<Comparable>) => void; onRetirer: (id: string) => void;
}) {
  const bord = couleur === "emerald" ? "border-emerald-200" : "border-amber-200";
  const tete = couleur === "emerald" ? "text-emerald-700" : "text-amber-700";
  return (
    <div className={`rounded-lg border ${bord} p-2.5`}>
      <div className={`mb-2 text-xs font-bold ${tete}`}>{titre}</div>
      <div className="space-y-2">
        {comps.map((c) => {
          const pm2 = prixM2De(c);
          return (
            <div key={c.id} className="rounded-lg bg-slate-50 p-2">
              <div className="flex items-start gap-2">
                {c.photo ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={c.photo} alt="" className="h-10 w-10 shrink-0 rounded object-cover" referrerPolicy="no-referrer" /> : null}
                <input className="min-w-0 flex-1 rounded border border-slate-200 bg-white px-2 py-1 text-xs" value={c.libelle} onChange={(e) => onMaj(c.id, { libelle: e.target.value })} placeholder={c.source === "dvf" ? "Vente DVF" : c.source === "annonce" ? "Annonce" : "Comparable"} />
                <button onClick={() => onRetirer(c.id)} className="shrink-0 text-slate-300 hover:text-red-500" title="Retirer">✕</button>
              </div>
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs">
                <input type="number" className="w-20 rounded border border-slate-200 px-1.5 py-1 text-right" value={c.prix ?? ""} onChange={(e) => onMaj(c.id, { prix: e.target.value ? Number(e.target.value) : null, prixM2Saisi: null })} placeholder="prix €" />
                <input type="number" className="w-14 rounded border border-slate-200 px-1.5 py-1 text-right" value={c.surface ?? ""} onChange={(e) => onMaj(c.id, { surface: e.target.value ? Number(e.target.value) : null, prixM2Saisi: null })} placeholder="m²" />
                <span className="rounded bg-white px-1.5 py-1 font-semibold text-slate-600">{pm2 != null ? m2fmt(pm2) : "€/m² ?"}</span>
                <label className="flex items-center gap-1 text-[11px] text-slate-500">poids
                  <input type="range" min={1} max={5} value={c.poids} onChange={(e) => onMaj(c.id, { poids: Number(e.target.value) })} className="w-16 accent-copper" />
                  <b>{c.poids}</b>
                </label>
                <button onClick={() => onMaj(c.id, { cote: c.cote === "bas" ? "haut" : "bas" })} className="rounded border border-slate-200 bg-white px-1.5 py-1 text-[11px] text-slate-500 hover:bg-slate-100" title="Changer de plateau">⇄ plateau</button>
              </div>
            </div>
          );
        })}
      </div>
      <button onClick={onAdd} className="mt-2 w-full rounded-lg border border-dashed border-slate-300 py-1.5 text-xs font-semibold text-slate-500 hover:border-copper hover:text-copper">+ comparable</button>
    </div>
  );
}

// --- Balance visuelle à deux plateaux (SVG) ---
function Balance({ ratio, vBas, vHaut, pBas, pHaut, nBas, nHaut }: {
  ratio: number; vBas: number; vHaut: number; pBas: number; pHaut: number; nBas: number; nHaut: number;
}) {
  // ratio = part du plateau HAUT (0 = tout BAS, 1 = tout HAUT). Angle du fléau :
  // >0.5 (HAUT plus lourd) → le plateau HAUT (droite) descend.
  const total = pBas + pHaut;
  const angle = total > 0 ? (ratio - 0.5) * 2 * 22 : 0; // -22°..+22°
  const cx = 210, cy = 70, L = 150;
  const rad = (angle * Math.PI) / 180;
  const lx = cx - L * Math.cos(rad), ly = cy - L * Math.sin(rad); // plateau BAS (gauche)
  const rx = cx + L * Math.cos(rad), ry = cy + L * Math.sin(rad); // plateau HAUT (droite)
  const Plateau = ({ x, y, couleur, label, valeur, n, poids }: { x: number; y: number; couleur: string; label: string; valeur: number; n: number; poids: number }) => (
    <g>
      <line x1={x} y1={y} x2={x} y2={y + 34} stroke="#94a3b8" strokeWidth={1.5} />
      <ellipse cx={x} cy={y + 46} rx={46} ry={11} fill={couleur} opacity={0.18} />
      <path d={`M ${x - 46} ${y + 46} A 46 11 0 0 0 ${x + 46} ${y + 46}`} fill="none" stroke={couleur} strokeWidth={2} />
      <text x={x} y={y + 40} textAnchor="middle" fontSize="11" fontWeight="700" fill={couleur}>{n > 0 ? `${new Intl.NumberFormat("fr-FR").format(Math.round(valeur))} €/m²` : "—"}</text>
      <text x={x} y={y + 64} textAnchor="middle" fontSize="10" fill="#64748b">{n} bien{n > 1 ? "s" : ""} · poids {poids}</text>
      <text x={x} y={y - 10} textAnchor="middle" fontSize="10" fontWeight="600" fill="#475569">{label}</text>
    </g>
  );
  return (
    <svg viewBox="0 0 420 200" className="w-full">
      {/* socle + colonne */}
      <rect x={190} y={150} width={40} height={10} rx={3} fill="#cbd5e1" />
      <rect x={205} y={70} width={10} height={82} fill="#cbd5e1" />
      <polygon points="210,58 202,72 218,72" fill="#64748b" />
      {/* fléau */}
      <line x1={lx} y1={ly} x2={rx} y2={ry} stroke="#334155" strokeWidth={4} strokeLinecap="round" />
      <circle cx={cx} cy={cy} r={5} fill="#334155" />
      <Plateau x={lx} y={ly} couleur="#059669" label="BAS · DVF" valeur={vBas} n={nBas} poids={pBas} />
      <Plateau x={rx} y={ry} couleur="#d97706" label="HAUT · affiché" valeur={vHaut} n={nHaut} poids={pHaut} />
    </svg>
  );
}

function L({ label, children, className = "" }: { label: string; children: React.ReactNode; className?: string }) {
  return <label className={`block ${className}`}><span className="mb-1 block text-xs font-semibold text-slate-600">{label}</span>{children}</label>;
}
