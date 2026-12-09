"use client";

import { useMemo, useState, type ReactNode } from "react";
import { NEGOCIATEURS, photoNegociateur, telNegociateurFormate } from "@/lib/equipe";
import { genererFlyersPdf } from "@/lib/genererFlyersPdf";

const inputCls = "w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-copper focus:outline-none focus:ring-2 focus:ring-copper/20";

// Coordonnées de l'agence (affichées sur chaque flyer).
const AGENCE = {
  nom: "CENTURY 21",
  enseigne: "Icaza Immobilier",
  adresse: "Martigues (13500)",
};

interface Destinataire { civilite: string; prenom: string; nom: string; adresse: string }

const MODELES = [
  { id: "chasse-visite", label: "Chasse — Juste une visite", portrait: true },
  { id: "vendre", label: "Vendre — Estimation offerte", portrait: true },
  { id: "estimer", label: "Faites estimer votre bien", portrait: true },
  { id: "recherche-appart", label: "Recherche appart — Copro (−30%)", portrait: true },
] as const;
type ModeleId = (typeof MODELES)[number]["id"];
const estPortrait = (id: ModeleId) => Boolean(MODELES.find((m) => m.id === id && "portrait" in m && m.portrait));

// Visuels image (portrait) dont la colonne droite du bandeau a été nettoyée.
const IMG_PORTRAIT: Partial<Record<ModeleId, string>> = {
  "chasse-visite": "/flyers/juste-une-visite-clean.jpg",
  vendre: "/flyers/estimation-vendre-clean.jpg",
  estimer: "/flyers/faites-estimer-clean.jpg",
};

// ---------------------------------------------------------------------------
// Un flyer (A5 paysage : 210 × 148,5 mm)

function Flyer({ modele, nego, tel }: { modele: ModeleId; nego: string; tel: string; dest?: Destinataire }) {

  const initiales = (nego || "").split(/\s+/).filter(Boolean).map((w) => w[0]).slice(0, 2).join("").toUpperCase();

  // RECHERCHE APPARTEMENT — flyer copropriété (demande acquéreur + offre -30 %
  // sur les honoraires). Entièrement composé en HTML/SVG (aucun fond image) :
  // en-tête marque, médaillon doré, 3 atouts icônes, skyline, pied conseiller.
  if (modele === "recherche-appart") {
    const photo = photoNegociateur(nego);
    const navy = "#43301f"; // encre brun chaud (charte « brun & or »)
    const or = "#b8935a";
    const ATOUTS: { label: [string, string]; icone: ReactNode }[] = [
      { label: ["Acquéreurs", "financés"], icone: <path d="M11 12l8-8M17 6l2 2M15 8l1.5 1.5" /> },
      { label: ["Estimation", "offerte"], icone: <><circle cx="12" cy="12" r="9" /><path d="M15 9a4 4 0 100 6M6 10.5h7M6 13.5h7" /></> },
      { label: ["Vente", "rapide"], icone: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></> },
    ];
    return (
      <div style={{ width: "148.5mm", height: "210mm", position: "relative", background: "#f7f1e6", color: navy, overflow: "hidden", display: "flex", flexDirection: "column", fontFamily: "Georgia, 'Times New Roman', serif" }}>
        {/* Halos dorés discrets */}
        <div style={{ position: "absolute", inset: 0, pointerEvents: "none", background: "radial-gradient(circle at 18% 86%, rgba(184,147,90,.07), transparent 38%), radial-gradient(circle at 85% 12%, rgba(184,147,90,.06), transparent 40%)" }} />

        {/* En-tête marque */}
        <div style={{ background: "linear-gradient(160deg,#4a3526,#2c1e15)", color: "#fff", padding: "9mm 10mm 7mm", textAlign: "center" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "3mm", marginBottom: "2mm" }}>
            <span style={{ height: "0.3mm", width: "11mm", background: or, display: "inline-block" }} />
            <span style={{ color: or, fontSize: "8px" }}>◆</span>
            <span style={{ height: "0.3mm", width: "11mm", background: or, display: "inline-block" }} />
          </div>
          <div style={{ fontFamily: "Arial, sans-serif", fontSize: "25px", fontWeight: 800, letterSpacing: "6px" }}>CENTURY 21</div>
          <div style={{ fontFamily: "Arial, sans-serif", fontSize: "9.5px", letterSpacing: "5px", color: "#d8c7a6", marginTop: "2mm" }}>ICAZA&nbsp;IMMOBILIER&nbsp;·&nbsp;MARTIGUES</div>
        </div>
        <div style={{ borderTop: `1.2mm solid ${or}` }} />
        <div style={{ borderTop: `0.35mm solid ${or}`, marginTop: "0.7mm" }} />

        {/* Corps */}
        <div style={{ flex: 1, padding: "8mm 12mm 0", display: "flex", flexDirection: "column", position: "relative", zIndex: 1 }}>
          <div style={{ fontFamily: "Arial, sans-serif", fontSize: "11px", letterSpacing: "4px", color: or, textTransform: "uppercase", textAlign: "center", fontWeight: 700 }}>Avis de recherche</div>
          <h1 style={{ fontSize: "27px", lineHeight: 1.12, textAlign: "center", margin: "3mm 0 0", fontWeight: 700 }}>Un appartement recherché<br /><span style={{ color: or }}>dans votre résidence</span></h1>
          <p style={{ fontSize: "12.5px", lineHeight: 1.55, textAlign: "center", margin: "3.5mm 2mm 0", color: "#6b5744" }}>
            Nous avons des acquéreurs en recherche active d&apos;un <b>appartement de type T2, T3 ou T4</b> dans votre secteur — dossier validé, financement en place. Pour l&apos;un d&apos;eux, le bien idéal est peut-être <b>le vôtre</b>.
          </p>

          {/* Médaillon -30 % */}
          <div style={{ width: "41mm", height: "41mm", borderRadius: "50%", background: "linear-gradient(145deg,#55402f,#2c1e15)", border: `2.4mm solid ${or}`, boxShadow: "0 2mm 7mm rgba(0,0,0,.22)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", color: "#fff", margin: "6mm auto 0", position: "relative" }}>
            <div style={{ position: "absolute", top: "1.5mm", left: "1.5mm", right: "1.5mm", bottom: "1.5mm", border: "0.4mm solid rgba(231,207,160,.45)", borderRadius: "50%" }} />
            <div style={{ fontFamily: "Arial, sans-serif", fontSize: "8.5px", letterSpacing: "2.5px", color: "#e7cfa0" }}>OFFRE</div>
            <div style={{ fontSize: "33px", fontWeight: 900, lineHeight: 0.95, letterSpacing: "-1px" }}>−30%</div>
            <div style={{ fontFamily: "Arial, sans-serif", fontSize: "8px", letterSpacing: "2px", color: "#e7cfa0" }}>HONORAIRES</div>
          </div>
          <p style={{ fontFamily: "Arial, sans-serif", fontSize: "8.5px", textAlign: "center", color: "#9b8a68", margin: "2.5mm 0 0", letterSpacing: "0.3px" }}>POUR TOUT MANDAT DE VENTE CONFIÉ À L&apos;AGENCE</p>

          {/* 3 atouts */}
          <div style={{ display: "flex", gap: "3mm", marginTop: "7mm", justifyContent: "center" }}>
            {ATOUTS.map((a) => (
              <div key={a.label[0]} style={{ flex: 1, textAlign: "center" }}>
                <div style={{ width: "12mm", height: "12mm", borderRadius: "50%", background: "#fff", border: `0.5mm solid ${or}`, display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 2mm" }}>
                  <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke={navy} strokeWidth="1.6">{a.label[0] === "Acquéreurs" && <circle cx="8" cy="15" r="4" />}{a.icone}</svg>
                </div>
                <div style={{ fontFamily: "Arial, sans-serif", fontSize: "10px", fontWeight: 700, color: navy, lineHeight: 1.25 }}>{a.label[0]}<br />{a.label[1]}</div>
              </div>
            ))}
          </div>

          <div style={{ flex: 1 }} />

          {/* Skyline décoratif */}
          <svg viewBox="0 0 400 70" style={{ width: "100%", height: "16mm", display: "block", opacity: 0.16 }} preserveAspectRatio="xMidYMax meet">
            <g fill={navy}>
              <rect x="20" y="30" width="34" height="40" /><rect x="26" y="36" width="6" height="6" /><rect x="40" y="36" width="6" height="6" /><rect x="26" y="48" width="6" height="6" /><rect x="40" y="48" width="6" height="6" />
              <rect x="64" y="18" width="40" height="52" /><rect x="71" y="26" width="7" height="7" /><rect x="88" y="26" width="7" height="7" /><rect x="71" y="40" width="7" height="7" /><rect x="88" y="40" width="7" height="7" /><rect x="71" y="54" width="7" height="7" /><rect x="88" y="54" width="7" height="7" />
              <rect x="116" y="38" width="30" height="32" /><rect x="122" y="44" width="6" height="6" /><rect x="134" y="44" width="6" height="6" />
              <rect x="160" y="10" width="44" height="60" /><rect x="168" y="18" width="8" height="8" /><rect x="186" y="18" width="8" height="8" /><rect x="168" y="33" width="8" height="8" /><rect x="186" y="33" width="8" height="8" /><rect x="168" y="48" width="8" height="8" /><rect x="186" y="48" width="8" height="8" />
              <rect x="216" y="34" width="32" height="36" /><rect x="223" y="40" width="6" height="6" /><rect x="236" y="40" width="6" height="6" />
              <rect x="258" y="22" width="40" height="48" /><rect x="265" y="30" width="7" height="7" /><rect x="283" y="30" width="7" height="7" /><rect x="265" y="44" width="7" height="7" /><rect x="283" y="44" width="7" height="7" />
              <rect x="310" y="40" width="28" height="30" /><rect x="330" y="14" width="40" height="56" /><rect x="337" y="22" width="7" height="7" /><rect x="355" y="22" width="7" height="7" /><rect x="337" y="36" width="7" height="7" /><rect x="355" y="36" width="7" height="7" />
            </g>
          </svg>
        </div>

        {/* Pied : conseiller + agence */}
        <div style={{ borderTop: `1mm solid ${or}`, background: "linear-gradient(160deg,#4a3526,#2c1e15)", color: "#f4efe4", padding: "5mm 10mm", display: "flex", alignItems: "center", justifyContent: "space-between", gap: "4mm" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "4mm" }}>
            {photo ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img src={photo} alt="" style={{ width: "18mm", height: "18mm", borderRadius: "50%", objectFit: "cover", border: `2px solid ${or}`, flexShrink: 0 }} />
            ) : (
              <div style={{ width: "18mm", height: "18mm", borderRadius: "50%", border: `2px solid ${or}`, background: "rgba(184,147,90,.18)", display: "flex", alignItems: "center", justifyContent: "center", color: "#e7cfa0", fontWeight: 800, fontSize: "16px", flexShrink: 0 }}>{initiales}</div>
            )}
            <div style={{ lineHeight: 1.3 }}>
              <div style={{ fontFamily: "Arial, sans-serif", fontSize: "8px", letterSpacing: "2px", color: or, textTransform: "uppercase", fontWeight: 700 }}>Votre conseiller</div>
              <div style={{ fontSize: "14.5px", fontWeight: 700, color: "#fff", whiteSpace: "nowrap" }}>{nego}</div>
              {tel && <div style={{ fontFamily: "Arial, sans-serif", fontSize: "15px", fontWeight: 800, color: "#e7cfa0", whiteSpace: "nowrap" }}>{tel}</div>}
            </div>
          </div>
          <div style={{ textAlign: "right", fontFamily: "Arial, sans-serif", lineHeight: 1.45, color: "#d8c7a6" }}>
            <div style={{ fontSize: "10.5px", fontWeight: 800, color: "#fff" }}>{AGENCE.enseigne}</div>
            <div style={{ fontSize: "9px" }}>{AGENCE.adresse}</div>
            <div style={{ fontSize: "9px" }}>04 42 42 80 85</div>
          </div>
        </div>
      </div>
    );
  }

  // 0) CHASSE « Juste une visite » — visuel A5 portrait fourni par l'agence,
  // avec la photo + les coordonnées du négociateur en bas à droite.
  if (IMG_PORTRAIT[modele]) {
    const photo = photoNegociateur(nego);
    return (
      <div className="relative overflow-hidden" style={{ width: "148.5mm", height: "210mm" }}>
        {/* Visuel dont la colonne droite du bandeau (illustration + tagline) a
            été nettoyée : le négociateur se pose dessus, sans cadre, et se fond. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={IMG_PORTRAIT[modele]} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
        <div style={{ position: "absolute", right: "1.5mm", bottom: "6mm", width: "35mm", height: "24mm", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "1.5mm" }}>
          {photo ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img src={photo} alt="" style={{ width: "12mm", height: "12mm", borderRadius: "50%", objectFit: "cover", border: "1.5px solid #b8935a" }} />
          ) : (
            <div style={{ width: "12mm", height: "12mm", borderRadius: "50%", border: "1.5px solid #b8935a", background: "rgba(184,147,90,.12)", display: "flex", alignItems: "center", justifyContent: "center", color: "#e7cfa0", fontWeight: 800, fontSize: "12px" }}>{initiales}</div>
          )}
          <div style={{ textAlign: "center", lineHeight: 1.25, color: "#f7f3ec" }}>
            <div style={{ fontSize: "6.5px", letterSpacing: "1.5px", color: "#b8935a", textTransform: "uppercase" }}>Votre conseiller</div>
            <div style={{ fontSize: "10px", fontWeight: 800, whiteSpace: "nowrap" }}>{nego}</div>
            {tel && <div style={{ fontSize: "9.5px", fontWeight: 700, color: "#e7cfa0" }}>{tel}</div>}
          </div>
        </div>
      </div>
    );
  }

  return null;
}

// ---------------------------------------------------------------------------
// Analyse tolérante d'un CSV / texte collé → destinataires

function parseDestinataires(texte: string): Destinataire[] {
  const lignes = texte.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (lignes.length === 0) return [];
  const sep = [";", "\t", ","].map((c) => ({ c, n: (lignes[0].match(new RegExp(`\\${c}`, "g")) || []).length })).sort((a, b) => b.n - a.n)[0].c;
  const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").trim();
  const cells = (l: string) => l.split(sep).map((c) => c.replace(/^"|"$/g, "").trim());
  // Détection d'un en-tête
  const tete = cells(lignes[0]).map(norm);
  const idx = { civilite: -1, prenom: -1, nom: -1, adresse: -1 };
  let aEntete = false;
  tete.forEach((h, i) => {
    if (/(civilite|titre|mr|mme)/.test(h)) { idx.civilite = i; aEntete = true; }
    else if (/(prenom)/.test(h)) { idx.prenom = i; aEntete = true; }
    else if (/(nom|client|destinataire)/.test(h)) { if (idx.nom < 0) idx.nom = i; aEntete = true; }
    else if (/(adresse|rue|voie|boite|bal)/.test(h)) { idx.adresse = i; aEntete = true; }
  });
  const corps = aEntete ? lignes.slice(1) : lignes;
  return corps.map((l) => {
    const c = cells(l);
    if (aEntete) {
      return {
        civilite: idx.civilite >= 0 ? c[idx.civilite] ?? "" : "",
        prenom: idx.prenom >= 0 ? c[idx.prenom] ?? "" : "",
        nom: idx.nom >= 0 ? c[idx.nom] ?? "" : "",
        adresse: idx.adresse >= 0 ? c[idx.adresse] ?? "" : "",
      };
    }
    // Sans en-tête : colonne 0 = nom, colonne 1 = adresse
    return { civilite: "", prenom: "", nom: c[0] ?? "", adresse: c.slice(1).join(" ") };
  }).filter((d) => d.nom || d.adresse);
}

// ---------------------------------------------------------------------------

export default function FlyersPage({ onRetour }: { onRetour: () => void }) {
  const [modele, setModele] = useState<ModeleId>("chasse-visite");
  const [nego, setNego] = useState(NEGOCIATEURS[0] ?? "");
  const [tel, setTel] = useState<string>(telNegociateurFormate(NEGOCIATEURS[0]) ?? "04 42 42 80 85");
  const [perso, setPerso] = useState(false);
  const [csvTexte, setCsvTexte] = useState("");
  const [nbGenerique, setNbGenerique] = useState(2);
  const [pdf, setPdf] = useState(false);
  const [prog, setProg] = useState<{ f: number; t: number } | null>(null);

  const choisirNego = (nom: string) => {
    setNego(nom);
    setTel(telNegociateurFormate(nom) ?? "04 42 42 80 85");
  };

  const destinataires = useMemo(() => (perso ? parseDestinataires(csvTexte) : []), [perso, csvTexte]);

  // Un flyer par destinataire (personnalisé) ; sinon N flyers génériques.
  const flyers: (Destinataire | undefined)[] = useMemo(() => {
    if (perso) return destinataires.length ? destinataires : [];
    return Array.from({ length: Math.max(2, nbGenerique) }, () => undefined);
  }, [perso, destinataires, nbGenerique]);

  const portrait = estPortrait(modele);
  // « Recherche appart » : affiche A3 (une par page), le visuel A5 est agrandi
  // ×2 et remplit exactement la feuille A3 portrait (297 × 420 mm).
  const a3Single = modele === "recherche-appart";

  // Regroupe les flyers par feuille : 1 par page en A3, sinon 2 par A4.
  const feuilles = useMemo(() => {
    const parPage = a3Single ? 1 : 2;
    const out: (Destinataire | undefined)[][] = [];
    for (let i = 0; i < flyers.length; i += parPage) out.push(flyers.slice(i, i + parPage));
    return out;
  }, [flyers, a3Single]);

  const telecharger = async () => {
    setPdf(true); setProg({ f: 0, t: feuilles.length });
    try {
      await genererFlyersPdf(
        `flyers-${modele}.pdf`,
        (f, t) => setProg({ f, t }),
        a3Single ? "portrait" : portrait ? "landscape" : "portrait",
        a3Single ? "a3" : "a4",
      );
    } catch { /* silencieux */ } finally { setPdf(false); setProg(null); }
  };

  // Géométrie de la feuille d'aperçu.
  const GAP = a3Single ? 0 : 6; // mm (espace de découpe entre 2 flyers)
  const flyScale = a3Single ? 2 : (297 - GAP) / 2 / 148.5; // A3 : ×2 ; A4 : ≈ 0.98
  const cellW = 148.5 * flyScale; // mm
  const cellH = 210 * flyScale; // mm
  const sheetW = a3Single ? cellW : portrait ? 297 : 210; // mm (A3 : 297)
  const sheetH = a3Single ? cellH : portrait ? 210 : 297; // mm (A3 : 420)
  const SCALE = a3Single ? 0.42 : 0.62;

  return (
    <div className="mx-auto max-w-6xl">
      <div className="mb-5 flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-navy">🖨️ Flyers de prospection — chasse immobilière</h2>
          <p className="text-sm text-slate-500">Visuels « recherche active de biens », 2 flyers par A4. Personnalisez avec les noms relevés (CSV) pour un flyer nominatif par boîte aux lettres.</p>
        </div>
        <button onClick={onRetour} className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-600 hover:bg-slate-50">← Retour</button>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Réglages */}
        <div className="space-y-4 lg:col-span-1">
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <h3 className="mb-2 text-sm font-bold text-navy">1. Visuel</h3>
            <div className="grid grid-cols-2 gap-2">
              {MODELES.map((m) => (
                <button key={m.id} onClick={() => setModele(m.id)} className={`rounded-lg border-2 p-2 text-left text-xs font-semibold transition ${modele === m.id ? "border-copper bg-copper/5 text-copper" : "border-slate-200 text-slate-600 hover:border-slate-300"}`}>
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <h3 className="mb-2 text-sm font-bold text-navy">2. Conseiller</h3>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Négociateur</label>
            <select className={inputCls} value={nego} onChange={(e) => choisirNego(e.target.value)}>
              {NEGOCIATEURS.map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
            <label className="mb-1 mt-2 block text-xs font-semibold text-slate-600">Téléphone affiché</label>
            <input className={inputCls} value={tel} onChange={(e) => setTel(e.target.value)} placeholder="06 12 34 56 78" />
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <h3 className="mb-2 text-sm font-bold text-navy">3. Destinataires</h3>
            <div className="mb-3 flex rounded-lg border border-slate-200 p-0.5 text-xs font-semibold">
              <button onClick={() => setPerso(false)} className={`flex-1 rounded-md px-2 py-1 ${!perso ? "bg-navy text-white" : "text-slate-600"}`}>Générique</button>
              <button onClick={() => setPerso(true)} className={`flex-1 rounded-md px-2 py-1 ${perso ? "bg-navy text-white" : "text-slate-600"}`}>Personnalisé (CSV)</button>
            </div>
            {!perso ? (
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">Nombre de flyers</label>
                <input type="number" min={2} step={2} className={inputCls} value={nbGenerique} onChange={(e) => setNbGenerique(Math.max(2, Number(e.target.value) || 2))} />
                <p className="mt-1 text-xs text-slate-400">{a3Single ? "1 affiche par feuille A3." : "2 flyers par feuille A4."}</p>
              </div>
            ) : (
              <div>
                <p className="mb-1 text-xs text-slate-500">Collez ou importez votre liste. Colonnes reconnues : <b>civilité, prénom, nom, adresse</b> (ou simplement <b>nom ; adresse</b>).</p>
                <textarea className={`${inputCls} min-h-[110px] font-mono text-[11px]`} placeholder={"nom;adresse\nM. et Mme DUPONT;12 rue des Écoles\nMme MARTIN;5 av. de la Mer"} value={csvTexte} onChange={(e) => setCsvTexte(e.target.value)} />
                <div className="mt-2 flex items-center gap-2">
                  <label className="cursor-pointer rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50">
                    📄 Importer un CSV
                    <input type="file" accept=".csv,.txt,text/csv" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; if (f) setCsvTexte(await f.text()); e.target.value = ""; }} />
                  </label>
                  <span className="text-xs text-slate-500">{destinataires.length} destinataire{destinataires.length > 1 ? "s" : ""}</span>
                </div>
              </div>
            )}
          </div>

          <button onClick={telecharger} disabled={pdf || flyers.length === 0} className="w-full rounded-xl bg-copper px-5 py-3 text-sm font-bold text-white transition hover:bg-copper/90 disabled:opacity-50">
            {pdf ? (prog ? `Génération… ${prog.f}/${prog.t}` : "Génération…") : `📥 Télécharger le PDF (${feuilles.length} page${feuilles.length > 1 ? "s" : ""})`}
          </button>
          <p className="text-center text-xs text-slate-400">{flyers.length} flyer{flyers.length > 1 ? "s" : ""} · {a3Single ? "affiche A3 (1 / page)" : "2 par A4"}</p>
        </div>

        {/* Aperçu */}
        <div className="lg:col-span-2">
          <div className="mb-2 text-sm font-semibold text-slate-500">Aperçu</div>
          {flyers.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 py-16 text-center text-slate-400">
              Ajoutez des destinataires (ou passez en « Générique ») pour voir l&apos;aperçu.
            </div>
          ) : (
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-100 p-3" style={{ height: `${feuilles.length * sheetH * SCALE + 8 * feuilles.length}mm` }}>
              <div className="flyers-doc" style={{ transform: `scale(${SCALE})`, transformOrigin: "top left", width: `${sheetW}mm` }}>
                {feuilles.map((paire, i) => (
                  <div key={i} className="flyer-sheet" style={{ width: `${sheetW}mm`, height: `${sheetH}mm`, boxSizing: "border-box", background: "#fff", marginBottom: "8mm", display: "flex", flexDirection: portrait ? "row" : "column", alignItems: "center", justifyContent: "center", gap: `${GAP}mm` }}>
                    {paire.map((d, j) => (
                      <div key={j} style={{ width: `${cellW}mm`, height: `${cellH}mm`, overflow: "hidden", borderLeft: portrait && j === 1 ? "1px dashed #e2e8f0" : "none", borderTop: !portrait && j === 1 ? "1px dashed #e2e8f0" : "none" }}>
                        <div style={{ transform: `scale(${flyScale})`, transformOrigin: "top left" }}>
                          <Flyer modele={modele} nego={nego} tel={tel} dest={d} />
                        </div>
                      </div>
                    ))}
                    {!a3Single && paire.length === 1 && <div style={{ width: `${cellW}mm`, height: `${cellH}mm` }} />}
                  </div>
                ))}
              </div>
            </div>
          )}
          <p className="mt-2 text-xs text-slate-400">{a3Single ? "Affiche grand format A3 (une par page) — idéale pour l'affichage dans le hall de la copropriété." : "Un espace blanc sépare les 2 flyers au milieu de la feuille : découpez dedans pour un bord net."}</p>
        </div>
      </div>
    </div>
  );
}
