"use client";

import { useEffect, useMemo, useState } from "react";
import { genererDossierPdf } from "@/lib/genererDossierPdf";
import { photoNegociateur } from "@/lib/equipe";
import BalanceAcm from "@/components/BalanceAcm";
import { specsAcm, typeLabelAcm, prixM2De, parCategorie, criteresDepuisAcm, type BienAcm, type Comparable, type CalcAcm } from "@/lib/acmEstimation";
import { listClients, type ClientDossier } from "@/lib/clients";
import { rapprocherAcquereurs, NIVEAUX } from "@/lib/matching";
import { resumeRecherche } from "@/lib/acquereurs";

const euro = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
const int = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 });

const AGENCE = {
  nom: process.env.NEXT_PUBLIC_AGENCE_NOM ?? "CENTURY 21",
  sceau: process.env.NEXT_PUBLIC_AGENCE_SCEAU ?? "21",
  enseigne: process.env.NEXT_PUBLIC_AGENCE_ENSEIGNE ?? "Icaza Immobilier",
  adresse: process.env.NEXT_PUBLIC_AGENCE_ADRESSE ?? "32 avenue de la Paix, 13500 Martigues",
  tel: process.env.NEXT_PUBLIC_AGENCE_TEL ?? "04 42 42 80 85",
};

function PageHead({ page }: { page: number }) {
  return <div className="head"><span className="c21">{AGENCE.nom}</span><span className="pg">Avis de valeur · {String(page).padStart(2, "0")}</span></div>;
}
function SectionTitle({ idx, title }: { idx: string; title: string }) {
  return (<><div className="section-title"><span className="idx">{idx}</span><h2>{title}</h2></div><hr className="rule-gold" /></>);
}
function Foot({ left, right }: { left: string; right: string }) {
  return <div className="foot"><span>{left}</span><span>{right}</span></div>;
}
const lignes = (s: string): string[] => s.split(/\n+/).map((x) => x.trim()).filter(Boolean);
const ROMAINS = ["", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"];

// Comparatif des services selon le type de mandat [service, mandat simple, mandat exclusif].
const SERVICES_MANDAT: [string, boolean, boolean][] = [
  ["Estimation et conseil personnalisés", true, true],
  ["Diffusion sur les grands portails (SeLoger, Leboncoin, Bien'ici…)", true, true],
  ["Mise en avant & annonces premium", false, true],
  ["Reportage photo professionnel", false, true],
  ["Prise de vue par drone (valeur 500 €)", false, true],
  ["Visite virtuelle 360° & vidéo du bien", false, true],
  ["Panneau « À vendre »", false, true],
  ["Mobilisation prioritaire des 10 négociateurs", false, true],
  ["Visite marketing avec l'ensemble des négociateurs", false, true],
  ["Prospection ciblée & fichier acquéreurs en priorité", false, true],
  ["Home staging & conseils de valorisation", false, true],
  ["Compte-rendu régulier des visites et des retours", false, true],
  ["Interlocuteur unique & engagement renforcé", false, true],
];
const CaseOk = () => <span style={{ display: "inline-block", width: "4.6mm", height: "4.6mm", lineHeight: "4.6mm", borderRadius: "50%", background: "#059669", color: "#fff", fontSize: "8pt", fontWeight: 700, textAlign: "center" }}>✓</span>;
const CaseNon = () => <span style={{ color: "#cbd5e1", fontSize: "11pt" }}>—</span>;

// Avis clients certifiés (Qualitelis / CENTURY 21) — réels, publiés par l'agence.
const NOTE_AVIS = "9,1/10";
const NB_AVIS = "247 avis";
const AVIS_CLIENTS: { texte: string; auteur: string; contexte: string }[] = [
  { texte: "Très bonne expérience, une équipe très efficace, toujours à l'écoute et de très bons conseils.", auteur: "R.", contexte: "Client vendeur" },
  { texte: "Merci à Émilie pour son écoute, sa patience et sa gentillesse.", auteur: "M.", contexte: "Client vendeur" },
  { texte: "L'équipe a entendu notre demande pour acheter le bien que nous souhaitions acquérir.", auteur: "Fabrice N.", contexte: "Client acheteur" },
];

// Photo d'annonce : passe par le proxy /api/acm/photo (hotlink + CORS pour la
// capture PDF). En cas d'échec, affiche un cadre « Photo non disponible ».
function PhotoAnnonce({ url, hauteur = "52mm", bg = "#f3efe6", couleur = "#b8935a" }: { url?: string; hauteur?: string; bg?: string; couleur?: string }) {
  const [erreur, setErreur] = useState(false);
  const estData = !!url && url.startsWith("data:");
  const src = url && !estData ? `/api/acm/photo?url=${encodeURIComponent(url)}` : url;
  if (!url || erreur) {
    return <div style={{ width: "100%", height: hauteur, background: bg, display: "flex", alignItems: "center", justifyContent: "center", color: couleur, fontSize: "9pt" }}>Photo non disponible</div>;
  }
  /* eslint-disable-next-line @next/next/no-img-element */
  return <img src={src} alt="" referrerPolicy="no-referrer" crossOrigin="anonymous" onError={() => setErreur(true)} style={{ width: "100%", height: hauteur, objectFit: "cover", display: "block" }} />;
}

export default function EstimationAcmDossier({ bien, comps, calc }: { bien: BienAcm; comps: Comparable[]; calc: CalcAcm }) {
  const [pdfProg, setPdfProg] = useState<{ fait: number; total: number } | null>(null);
  const [editMode, setEditMode] = useState(false);

  const year = new Date().getFullYear();
  const refDossier = useMemo(() => `EST-${year}-${String((Math.round((calc.prix ?? 0) % 9973) + Math.round(bien.surface ?? 0)) % 10000).padStart(4, "0")}`, [year, calc.prix, bien.surface]);
  const today = new Date().toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
  const clientName = [bien.clientCivilite, bien.clientPrenom, bien.clientNom].filter(Boolean).join(" ");
  const negoPhoto = photoNegociateur(bien.negociateur);
  const footLeft = `${AGENCE.nom} ${AGENCE.enseigne} — ${AGENCE.adresse} · ${AGENCE.tel}`;
  const specs = specsAcm(bien);
  const surface = bien.surface ?? 0;

  const tags: string[] = [];
  bien.exterieurs.forEach((e) => tags.push(e.charAt(0).toUpperCase() + e.slice(1)));
  if (bien.ascenseur) tags.push("Ascenseur");
  if (bien.cave) tags.push("Cave");
  if (bien.stationnement) tags.push(bien.stationnement);
  if (bien.vue) tags.push(`Vue ${bien.vue.toLowerCase()}`);

  const vendus = parCategorie(comps, "vendu");
  const avendre = parCategorie(comps, "avendre");
  const invendus = parCategorie(comps, "invendu");
  const pf = lignes(bien.pointsForts);
  const pfaible = lignes(bien.pointsFaibles);
  const hasPhotos = bien.photos.length > 0;

  const sortirEdition = async () => {
    if (typeof document !== "undefined") (document.activeElement as HTMLElement | null)?.blur?.();
    setEditMode(false);
    await new Promise<void>((r) => typeof requestAnimationFrame !== "undefined" ? requestAnimationFrame(() => requestAnimationFrame(() => r())) : setTimeout(r, 30));
  };
  const telechargerPdf = async () => {
    await sortirEdition();
    setPdfProg({ fait: 0, total: 0 });
    try {
      const base = [refDossier, bien.clientNom || bien.ville].filter(Boolean).join("-").replace(/[^a-z0-9-]/gi, "_");
      const ok = await genererDossierPdf(`${base || "avis-valeur"}.pdf`, (fait, total) => setPdfProg({ fait, total }));
      if (!ok) throw new Error("Dossier introuvable");
    } catch {
      alert("La génération directe a échoué — on bascule sur l'impression du navigateur. Choisissez « Enregistrer au format PDF », orientation Portrait.");
      window.print();
    } finally { setPdfProg(null); }
  };
  const pdfLabel = !pdfProg ? "📄 Télécharger le dossier PDF" : pdfProg.total === 0 ? "⏳ Préparation…" : `⏳ Génération… ${pdfProg.fait}/${pdfProg.total}`;

  let pageNo = 1;
  const P = () => pageNo++;
  let secNo = 0;
  const S = () => ROMAINS[++secNo] ?? String(secNo);
  const argumentaire = lignes(bien.commentaires);
  const ecartPlafondPct = calc.prixM2 != null && calc.plafondM2 != null && calc.prixM2 > 0 ? Math.round(((calc.plafondM2 - calc.prixM2) / calc.prixM2) * 100) : null;

  // Contexte de financement (taux moyen de marché, éditable dans le dossier).
  const moisAnnee = new Date().toLocaleDateString("fr-FR", { month: "long", year: "numeric" });
  const TAUX_REF = 3.8; // % sur 20 ans — décembre 2026, hors assurance
  const mensualite = (capital: number, tauxPct: number, annees: number) => {
    const r = tauxPct / 100 / 12, n = annees * 12;
    return r > 0 ? Math.round((capital * r) / (1 - Math.pow(1 + r, -n))) : Math.round(capital / n);
  };
  const mensuEx = calc.prix ? mensualite(calc.prix, TAUX_REF, 20) : null;

  const [clientsAcq, setClientsAcq] = useState<ClientDossier[] | null>(null);
  useEffect(() => { listClients().then(setClientsAcq).catch(() => setClientsAcq([])); }, []);
  const acqMatches = useMemo(() => (clientsAcq ? rapprocherAcquereurs(criteresDepuisAcm(bien, calc.prix), clientsAcq) : []), [clientsAcq, bien, calc.prix]);
  const NIVCOL: Record<string, { background: string; color: string }> = { emerald: { background: "#d1fae5", color: "#047857" }, amber: { background: "#fef3c7", color: "#b45309" }, slate: { background: "#f1f5f9", color: "#475569" } };

  const TableComps = ({ items, ancien }: { items: Comparable[]; ancien?: boolean }) => (
    <table>
      <thead><tr><th style={{ textAlign: "left" }}>Référence</th>{ancien ? <th className="r">En ligne depuis</th> : null}<th className="r">Surface</th><th className="r">Prix</th><th className="r">€/m²</th></tr></thead>
      <tbody>
        {items.map((c) => (
          <tr key={c.id}>
            <td style={{ textAlign: "left" }}>{c.libelle || "Comparable"}</td>
            {ancien ? <td className="r">{c.ancienneteJours ? `${Math.round(c.ancienneteJours / 30)} mois` : "+3 mois"}</td> : null}
            <td className="r">{c.surface ? `${c.surface} m²` : "—"}</td>
            <td className="r">{c.prix ? euro.format(c.prix) : "—"}</td>
            <td className="r">{prixM2De(c) != null ? `${int.format(prixM2De(c)!)} €` : "—"}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-end gap-2 print:hidden">
        <button onClick={() => setEditMode((v) => !v)} className={`rounded-lg px-4 py-1.5 text-sm font-bold transition ${editMode ? "bg-emerald-600 text-white hover:brightness-110" : "border border-slate-300 bg-white text-slate-700 hover:bg-slate-100"}`}>
          {editMode ? "✓ Terminer les modifications" : "✏️ Modifier le dossier"}
        </button>
        <button onClick={telechargerPdf} disabled={pdfProg !== null} className="rounded-lg bg-copper px-4 py-1.5 text-sm font-bold text-white transition hover:brightness-110 disabled:opacity-60">{pdfLabel}</button>
        <button onClick={async () => { await sortirEdition(); window.print(); }} className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-600 hover:bg-slate-100">🖨️ Imprimer</button>
      </div>
      {editMode && <div className="mb-3 rounded-lg border border-emerald-300 bg-emerald-50 px-4 py-2 text-sm text-emerald-800 print:hidden"><b>Mode modification activé.</b> Cliquez sur n&apos;importe quel texte pour le corriger ; vos retouches sont reprises dans le PDF.</div>}

      <div className={`dossier${editMode ? " editing" : ""}`} contentEditable={editMode} suppressContentEditableWarning spellCheck={editMode}>
        {/* COUVERTURE */}
        <section className="page cover">
          <div className="frame" />
          <div className="cover-top">
            <div className="brand-seal"><div className="seal-mark">{AGENCE.sceau}</div><div className="txt"><span className="c21">{AGENCE.nom}</span><span className="sub">{AGENCE.enseigne} · {bien.ville}</span></div></div>
            <div className="cover-ref">Réf. dossier<br />{refDossier}</div>
          </div>
          <div className="cover-center">
            <div className="eyebrow">Estimation confidentielle</div>
            <div className="cover-title">Avis<br />de Valeur</div>
            <div className="cover-addr">{typeLabelAcm(bien)}{surface ? ` — ${surface} m²` : ""}<span>{bien.quartier ? `${bien.quartier} · ` : bien.adresse ? `${bien.adresse} · ` : ""}{bien.codePostal} {bien.ville}</span></div>
          </div>
          <div className="cover-bottom">
            <div><div className="lbl">Établi pour</div><div className="val">{clientName || "—"}</div></div>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              {negoPhoto && /* eslint-disable-next-line @next/next/no-img-element */ <img src={negoPhoto} alt="" style={{ width: "12mm", height: "12mm", borderRadius: "50%", objectFit: "cover", border: "1.5px solid rgba(180,151,91,0.7)", flexShrink: 0 }} />}
              <div><div className="lbl">Par</div><div className="val">{bien.negociateur || AGENCE.enseigne}{(bien.negociateurTel || bien.negociateurEmail) && <span style={{ display: "block", fontSize: "7.5pt", fontWeight: 400, color: "rgba(247,244,236,0.62)", marginTop: 2 }}>{[bien.negociateurTel, bien.negociateurEmail].filter(Boolean).join(" · ")}</span>}</div></div>
            </div>
          </div>
        </section>

        {/* L'AGENCE */}
        <section className="page">
          <PageHead page={P()} />
          <SectionTitle idx={S()} title="Votre agence" />
          <p className="section-lead">{AGENCE.nom} {AGENCE.enseigne} — une équipe complète au service de votre bien, à {bien.ville || "Martigues"}.</p>
          <div className="prose" style={{ marginTop: "4mm" }}>
            <p>Confier votre bien à {AGENCE.nom} {AGENCE.enseigne}, c&apos;est bénéficier de la force du 1er réseau d&apos;agences immobilières, porté par une équipe locale qui connaît parfaitement votre marché. Notre engagement : vendre votre bien au juste prix, dans les meilleures conditions et dans un délai maîtrisé.</p>
          </div>

          <div className="box" style={{ marginTop: "5mm", borderColor: "#b8935a", background: "#faf7f0" }}>
            <h4 style={{ color: "#17324d" }}>Une équipe de 10 négociateurs dédiés à la transaction</h4>
            <p style={{ margin: "1.5mm 0 0" }}>Votre bien n&apos;est pas confié à une seule personne, mais à <b>toute une équipe de 10 négociateurs en transaction</b>. Chacun dispose de son propre fichier d&apos;acquéreurs qualifiés : votre bien est présenté simultanément au maximum de candidats sérieux, ce qui multiplie les chances d&apos;une vente rapide et au meilleur prix.</p>
          </div>

          <h4 style={{ marginTop: "7mm", color: "#17324d" }}>Tout l&apos;immobilier sous un même toit</h4>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "4mm", marginTop: "2mm" }}>
            <div style={{ border: "1px solid #e8e2d4", borderRadius: 6, padding: "4mm", background: "#fff" }}>
              <div style={{ fontWeight: 700, color: "#17324d", fontSize: "10.5pt" }}>Transaction</div>
              <p style={{ margin: "1.5mm 0 0", fontSize: "8.5pt", color: "#4b5563", lineHeight: 1.5 }}>Vente et achat : estimation, commercialisation, visites, négociation et accompagnement jusqu&apos;à la signature.</p>
            </div>
            <div style={{ border: "1px solid #e8e2d4", borderRadius: 6, padding: "4mm", background: "#fff" }}>
              <div style={{ fontWeight: 700, color: "#17324d", fontSize: "10.5pt" }}>Gestion locative</div>
              <p style={{ margin: "1.5mm 0 0", fontSize: "8.5pt", color: "#4b5563", lineHeight: 1.5 }}>Gestion complète de vos biens loués : recherche de locataires, quittances, suivi — la tranquillité du propriétaire.</p>
            </div>
            <div style={{ border: "1px solid #e8e2d4", borderRadius: 6, padding: "4mm", background: "#fff" }}>
              <div style={{ fontWeight: 700, color: "#17324d", fontSize: "10.5pt" }}>Syndic de copropriété</div>
              <p style={{ margin: "1.5mm 0 0", fontSize: "8.5pt", color: "#4b5563", lineHeight: 1.5 }}>Administration de copropriétés : gestion courante, assemblées, travaux et comptabilité, en toute proximité.</p>
            </div>
          </div>
          <p className="section-lead" style={{ marginTop: "5mm" }}>Un seul partenaire de confiance pour tous vos projets immobiliers — de la vente à la gestion, en passant par la copropriété.</p>

          <h4 style={{ marginTop: "6mm", color: "#17324d" }}>Ce que disent nos clients</h4>
          <div style={{ display: "flex", alignItems: "center", gap: "3mm", marginTop: "0.5mm" }}>
            <span style={{ color: "#f59e0b", fontSize: "13pt", letterSpacing: "1px" }}>★★★★★</span>
            <span style={{ fontWeight: 700, fontSize: "13pt", color: "#17324d" }}>{NOTE_AVIS}</span>
            <span style={{ fontSize: "8.5pt", color: "#6b7280" }}>Avis clients certifiés · {NB_AVIS}</span>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "4mm", marginTop: "3mm" }}>
            {AVIS_CLIENTS.map((a, i) => (
              <div key={i} style={{ border: "1px solid #e8e2d4", borderRadius: 6, padding: "3.5mm", background: "#fff" }}>
                <div style={{ color: "#f59e0b", fontSize: "10pt", letterSpacing: "1px" }}>★★★★★</div>
                <p style={{ margin: "1.5mm 0", fontSize: "8.3pt", color: "#374151", fontStyle: "italic", lineHeight: 1.45 }}>«&nbsp;{a.texte}&nbsp;»</p>
                <div style={{ fontSize: "8pt", fontWeight: 700, color: "#17324d" }}>{a.auteur}</div>
                <div style={{ fontSize: "7.5pt", color: "var(--ink-45)" }}>{a.contexte}</div>
              </div>
            ))}
          </div>
          <Foot left={footLeft} right={`Réf. ${refDossier}`} />
        </section>

        {/* MANDAT SIMPLE OU EXCLUSIF */}
        <section className="page">
          <PageHead page={P()} />
          <SectionTitle idx={S()} title="Mandat simple ou Mandat Confiance ?" />
          <p className="section-lead">Deux façons de nous confier votre bien. Le <b>Mandat Confiance</b> mobilise l&apos;intégralité de nos moyens pour vendre plus vite et au meilleur prix.</p>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "4mm", marginTop: "4mm" }}>
            <div className="box">
              <h4>Mandat simple</h4>
              <p style={{ margin: "1mm 0 0" }}>Le bien est confié à plusieurs agences et vous pouvez le vendre vous-même. Les moyens de chaque agence restent limités.</p>
            </div>
            <div className="box" style={{ borderColor: "#b8935a", background: "#faf7f0" }}>
              <h4 style={{ color: "#17324d" }}>Mandat Confiance ★</h4>
              <p style={{ margin: "1mm 0 0" }}><b>Tous nos moyens et toute l&apos;équipe</b> mobilisés, avec un suivi complet — pour vendre plus vite, souvent au meilleur prix.</p>
            </div>
          </div>

          <table style={{ width: "100%", borderCollapse: "collapse", marginTop: "4mm", fontSize: "9pt" }}>
            <thead>
              <tr>
                <th style={{ textAlign: "left", padding: "2mm", color: "#6b7280", fontWeight: 600, borderBottom: "2px solid #e8e2d4" }}>Nos services</th>
                <th style={{ width: "30mm", textAlign: "center", padding: "2mm", color: "#6b7280", fontWeight: 600, borderBottom: "2px solid #e8e2d4" }}>Mandat simple</th>
                <th style={{ width: "30mm", textAlign: "center", padding: "2mm", color: "#17324d", fontWeight: 700, borderBottom: "2px solid #b8935a", background: "#faf7f0" }}>Mandat Confiance</th>
              </tr>
            </thead>
            <tbody>
              {SERVICES_MANDAT.map(([label, simple, exclusif], i) => (
                <tr key={i}>
                  <td style={{ padding: "1.15mm 2mm", borderBottom: "1px solid #f0f0f0", color: "#374151" }}>{label}</td>
                  <td style={{ textAlign: "center", borderBottom: "1px solid #f0f0f0" }}>{simple ? <CaseOk /> : <CaseNon />}</td>
                  <td style={{ textAlign: "center", borderBottom: "1px solid #f0f0f0", background: "#faf7f0" }}>{exclusif ? <CaseOk /> : <CaseNon />}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <div style={{ marginTop: "4mm", borderRadius: 8, background: "#17324d", color: "#fff", padding: "3.2mm 5mm", display: "flex", alignItems: "center", gap: "4mm" }}>
            <div style={{ fontSize: "18pt", lineHeight: 1 }}>🔓</div>
            <div>
              <div style={{ fontWeight: 700, fontSize: "11pt" }}>Un Mandat Confiance résiliable à tout moment</div>
              <div style={{ fontSize: "8.4pt", opacity: 0.88, marginTop: "0.8mm", lineHeight: 1.45 }}>Vous n&apos;êtes jamais prisonnier : vous pouvez rompre le mandat quand vous le souhaitez. Et si vous nous présentez vous-même l&apos;acquéreur, vous ne réglez que <b style={{ color: "#fff" }}>50 % de la commission d&apos;agence</b> (clause 50/50).</div>
            </div>
          </div>
          <Foot left={footLeft} right={`Réf. ${refDossier}`} />
        </section>

        {/* SYNTHÈSE */}
        <section className="page">
          <PageHead page={P()} />
          <SectionTitle idx={S()} title="Synthèse de l'estimation" />
          {bien.positionnement && <p className="section-lead">{bien.positionnement}</p>}
          <div className="valuation">
            <div className="cell"><div className="lbl">Prix moyen au m²</div><div className="amt">{calc.prixM2 != null ? `${int.format(calc.prixM2)} €` : "—"}</div></div>
            <div className="cell center"><div className="lbl">Fourchette de valeur</div><div className="amt" style={{ fontSize: "21pt" }}>{calc.prixBas != null ? euro.format(calc.prixBas) : "—"} — {calc.prixHaut != null ? euro.format(calc.prixHaut) : "—"}</div></div>
            <div className="cell"><div className="lbl">Prix de présentation</div><div className="amt">{calc.prix != null ? euro.format(calc.prix) : "—"}</div></div>
          </div>
          <div className="kpi-row">
            <div className="kpi"><div className="k">Surface</div><div className="v">{surface || "—"} <small>m²</small></div></div>
            <div className="kpi"><div className="k">Prix d&apos;équilibre</div><div className="v" style={{ fontSize: "13pt" }}>{calc.prix != null ? euro.format(calc.prix) : "—"}</div></div>
            <div className="kpi"><div className="k">DPE</div><div className="v">{bien.dpe || "—"}</div></div>
            <div className="kpi"><div className="k">Comparables</div><div className="v" style={{ fontSize: "13pt" }}>{calc.nVendu + calc.nAvendre + calc.nInvendu}</div></div>
          </div>
          <div style={{ maxWidth: "150mm", margin: "6mm auto 0" }}>
            <BalanceAcm ratio={calc.ratio} vVendu={calc.vVendu} vAvendre={calc.vAvendre} pVendu={calc.pVendu} pAvendre={calc.pAvendre} nVendu={calc.nVendu} nAvendre={calc.nAvendre} plafondM2={calc.plafondM2} nInvendu={calc.nInvendu} />
          </div>
          <div className="callout" style={{ marginTop: "6mm" }}>
            <b>Prix de présentation conseillé : {calc.prix != null ? euro.format(calc.prix) : "—"}.</b> Il résulte de la balance : les ventes réellement conclues (plateau VENDU) et les biens actuellement en vente (plateau À VENDRE) fixent l&apos;équilibre, tandis que les biens invendus depuis plus de 3 mois{calc.plafondM2 != null ? ` (dès ${int.format(calc.plafondM2)} €/m²)` : ""} marquent la limite haute à ne pas franchir sous peine de ne pas vendre.
          </div>
          <Foot left={footLeft} right="Document confidentiel · sans valeur d'expertise judiciaire" />
        </section>

        {/* LE BIEN */}
        <section className="page">
          <PageHead page={P()} />
          <SectionTitle idx={S()} title="Le bien" />
          <div className="prose" style={{ marginTop: "3mm" }}>
            <h3>Description</h3>
            <p>{bien.description || `${typeLabelAcm(bien)}${surface ? ` de ${surface} m²` : ""} situé ${[bien.adresse, bien.codePostal, bien.ville].filter(Boolean).join(" ")}${bien.quartier ? ` (${bien.quartier})` : ""}.${bien.etat ? ` État général : ${bien.etat.toLowerCase()}.` : ""}`}</p>
            {tags.length > 0 && <div className="tags">{tags.map((t, i) => <span key={i} className="tag">{t}</span>)}</div>}
          </div>
          <h4 style={{ marginTop: "4mm", color: "#17324d" }}>Caractéristiques</h4>
          <hr className="rule-gold" style={{ marginTop: "1mm" }} />
          <div style={{ columns: 2, columnGap: "14mm", marginTop: "2mm" }}>
            {specs.map(([k, v]) => (
              <div key={k} style={{ display: "flex", justifyContent: "space-between", gap: "4mm", padding: specs.length > 22 ? "1.1mm 0" : "1.6mm 0", borderBottom: "1px solid #ececec", breakInside: "avoid", fontSize: specs.length > 22 ? "8.6pt" : "9.2pt" }}>
                <span style={{ color: "#6b7280" }}>{k}</span>
                <span style={{ fontWeight: 600, color: "#17324d", textAlign: "right" }}>{v}</span>
              </div>
            ))}
          </div>
          {(pf.length > 0 || pfaible.length > 0) && (
            <div className="pol">
              {pf.length > 0 && <div className="box"><h4>Points valorisants</h4><ul>{pf.map((p, i) => <li key={i}>{p}</li>)}</ul></div>}
              {pfaible.length > 0 && <div className="box neg"><h4>Points de vigilance</h4><ul>{pfaible.map((p, i) => <li key={i}>{p}</li>)}</ul></div>}
            </div>
          )}
          {bien.specificites.trim() && <div className="box" style={{ marginTop: 14 }}><h4>Spécificités de votre bien</h4><p style={{ whiteSpace: "pre-wrap" }}>{bien.specificites}</p></div>}
          <Foot left={footLeft} right={`Réf. ${refDossier}`} />
        </section>

        {/* LE BIEN EN IMAGES */}
        {hasPhotos && (
          <section className="page">
            <PageHead page={P()} />
            <SectionTitle idx={S()} title="Le bien en images" />
            <p className="section-lead">{typeLabelAcm(bien)}{surface ? ` — ${surface} m²` : ""}{bien.quartier ? ` · ${bien.quartier}` : ""}{bien.ville ? ` · ${bien.ville}` : ""}</p>
            <div style={{ display: "grid", gridTemplateColumns: bien.photos.length >= 3 ? "1fr 1fr" : "1fr", gap: "4mm", marginTop: "5mm" }}>
              {bien.photos.slice(0, 8).map((p, i) => (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img key={i} src={p} alt="" style={{ width: "100%", height: bien.photos.length >= 7 ? "52mm" : bien.photos.length >= 5 ? "64mm" : "72mm", objectFit: "cover", borderRadius: 4, border: "1px solid #e8e2d4" }} />
              ))}
            </div>
            <Foot left={footLeft} right={`Réf. ${refDossier}`} />
          </section>
        )}

        {/* RÉFÉRENCES DE MARCHÉ */}
        <section className="page">
          <PageHead page={P()} />
          <SectionTitle idx={S()} title="Références de marché" />
          <p className="section-lead">L&apos;estimation repose sur trois familles de comparables : les ventes réellement conclues (prix payés), les biens en concurrence actuellement en vente, et les biens invendus depuis plus de 3 mois qui révèlent la limite haute du marché.</p>
          {vendus.length > 0 && (<><h4 style={{ marginTop: "6mm", color: "#059669" }}>● Vendus (DVF) — références de ventes réelles</h4><TableComps items={vendus} /></>)}
          {avendre.length > 0 && (<><h4 style={{ marginTop: "7mm", color: "#b45309" }}>● À vendre — concurrents directs</h4><TableComps items={avendre} /></>)}
          {invendus.length > 0 && (<><h4 style={{ marginTop: "7mm", color: "#be123c" }}>● Invendus +3 mois — prix trop haut</h4><TableComps items={invendus} ancien /></>)}
          {comps.length === 0 && <p className="section-lead">Aucun comparable saisi.</p>}
          <Foot left={footLeft} right={`Réf. ${refDossier}`} />
        </section>

        {/* LES BIENS EN CONCURRENCE — EN IMAGES */}
        {avendre.length > 0 && (
          <section className="page">
            <PageHead page={P()} />
            <SectionTitle idx={S()} title="Les biens en concurrence" />
            <p className="section-lead">Les biens comparables actuellement proposés à la vente dans le secteur — ceux que votre acquéreur visitera avant de choisir. Votre prix de présentation se positionne par rapport à eux.</p>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "5mm", marginTop: "5mm" }}>
              {avendre.slice(0, 4).map((c) => (
                <div key={c.id} style={{ border: "1px solid #e8e2d4", borderRadius: 6, overflow: "hidden", pageBreakInside: "avoid", background: "#fff" }}>
                  <PhotoAnnonce url={c.photo} />
                  <div style={{ padding: "3mm 3.5mm" }}>
                    <div style={{ fontWeight: 700, fontSize: "9.5pt", color: "#17324d", lineHeight: 1.25 }}>{c.libelle || "Annonce"}</div>
                    <div style={{ marginTop: "1.5mm", fontSize: "11pt", fontWeight: 700, color: "#b45309" }}>{c.prix ? euro.format(c.prix) : "—"}{prixM2De(c) != null ? <span style={{ fontSize: "8.5pt", fontWeight: 400, color: "#6b7280" }}>{` · ${int.format(prixM2De(c)!)} €/m²`}{c.surface ? ` · ${c.surface} m²` : ""}</span> : null}</div>
                    {c.descriptif && <p style={{ marginTop: "2mm", fontSize: "8.5pt", color: "#4b5563", lineHeight: 1.4 }}>{c.descriptif.length > 220 ? `${c.descriptif.slice(0, 220)}…` : c.descriptif}</p>}
                  </div>
                </div>
              ))}
            </div>
            <Foot left={footLeft} right={`Réf. ${refDossier}`} />
          </section>
        )}

        {/* LES BIENS INVENDUS — EN IMAGES */}
        {invendus.length > 0 && (
          <section className="page">
            <PageHead page={P()} />
            <SectionTitle idx={S()} title="Les biens invendus (prix trop haut)" />
            <p className="section-lead">Des biens comparables, affichés trop cher pour leur niveau, et restés en ligne depuis plus de trois mois sans trouver preneur. Le plus bas de leurs prix au m² fixe la limite à ne pas franchir.</p>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "5mm", marginTop: "5mm" }}>
              {invendus.slice(0, 4).map((c) => (
                <div key={c.id} style={{ border: "1px solid #f1d6dc", borderRadius: 6, overflow: "hidden", pageBreakInside: "avoid", background: "#fff" }}>
                  <div style={{ position: "relative" }}>
                    <PhotoAnnonce url={c.photo} bg="#fdf2f4" couleur="#be123c" />
                    <div style={{ position: "absolute", top: "2.5mm", left: "2.5mm", background: "#be123c", color: "#fff", fontSize: "8pt", fontWeight: 700, padding: "1mm 2.5mm", borderRadius: 4 }}>⛔ En ligne depuis {c.ancienneteJours ? `${Math.round(c.ancienneteJours / 30)} mois` : "+3 mois"}</div>
                  </div>
                  <div style={{ padding: "3mm 3.5mm" }}>
                    <div style={{ fontWeight: 700, fontSize: "9.5pt", color: "#17324d", lineHeight: 1.25 }}>{c.libelle || "Annonce"}</div>
                    <div style={{ marginTop: "1.5mm", fontSize: "11pt", fontWeight: 700, color: "#be123c" }}>{c.prix ? euro.format(c.prix) : "—"}{prixM2De(c) != null ? <span style={{ fontSize: "8.5pt", fontWeight: 400, color: "#6b7280" }}>{` · ${int.format(prixM2De(c)!)} €/m²`}{c.surface ? ` · ${c.surface} m²` : ""}</span> : null}</div>
                    {c.descriptif && <p style={{ marginTop: "2mm", fontSize: "8.5pt", color: "#4b5563", lineHeight: 1.4 }}>{c.descriptif.length > 220 ? `${c.descriptif.slice(0, 220)}…` : c.descriptif}</p>}
                  </div>
                </div>
              ))}
            </div>
            <Foot left={footLeft} right={`Réf. ${refDossier}`} />
          </section>
        )}

        {/* RAPPROCHEMENT ACQUÉREURS */}
        {acqMatches.length >= 1 && (
          <section className="page">
            <PageHead page={P()} />
            <SectionTitle idx={S()} title="Rapprochement acquéreurs" />
            <p className="section-lead">Notre fichier compte des acquéreurs et investisseurs en recherche active. Voici ceux dont le projet correspond à votre bien — un atout majeur pour une vente rapide, dès la mise en marché.</p>
            <div className="box" style={{ marginTop: "4mm", borderColor: "#b8935a", background: "#faf7f0" }}>
              <p style={{ margin: 0, fontWeight: 700, fontSize: "11pt", color: "#17324d" }}>{acqMatches.length} acquéreur{acqMatches.length > 1 ? "s" : ""} de notre fichier correspond{acqMatches.length > 1 ? "ent" : ""} déjà à votre bien.</p>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "4mm", marginTop: "5mm" }}>
              {acqMatches.slice(0, 8).map((m, i) => {
                const r = m.recherche; const d = m.dossier;
                const niv = m.resultat.niveau ? NIVEAUX[m.resultat.niveau] : null;
                const bud = r.budgetMax ? `${r.budgetMin ? euro.format(r.budgetMin) + " – " : "jusqu'à "}${euro.format(r.budgetMax)}` : (r.budgetMin ? `dès ${euro.format(r.budgetMin)}` : "—");
                const fin = d.financement?.financementValide === "oui" ? "validé ✓" : d.financement?.financementValide === "encours" ? "en cours" : "à confirmer";
                return (
                  <div key={d.id} style={{ border: "1px solid #e8e2d4", borderRadius: 6, padding: "3mm 3.5mm", pageBreakInside: "avoid", background: "#fff" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "2mm" }}>
                      <div>
                        <div style={{ fontWeight: 700, fontSize: "10pt", color: "#17324d" }}>{d.typeClient === "investisseur" ? "Investisseur" : "Acquéreur"} {i + 1}</div>
                        <div style={{ fontSize: "7.5pt", color: "var(--ink-45)", textTransform: "uppercase", letterSpacing: ".04em" }}>En recherche active</div>
                      </div>
                      <span style={{ background: "#059669", color: "#fff", borderRadius: 999, padding: "0.8mm 2.5mm", fontSize: "8.5pt", fontWeight: 700 }}>{m.resultat.score}%</span>
                    </div>
                    <div style={{ marginTop: "2mm", fontSize: "8.5pt", color: "#4b5563", lineHeight: 1.5 }}>
                      <div><b>Budget :</b> {bud}</div>
                      <div><b>Recherche :</b> {resumeRecherche(d)}</div>
                      <div><b>Financement :</b> {fin}</div>
                    </div>
                    {niv && <div style={{ marginTop: "2mm", display: "inline-block", borderRadius: 999, padding: "0.6mm 2.4mm", fontSize: "7.8pt", fontWeight: 600, ...(NIVCOL[niv.couleur] ?? NIVCOL.slate) }}>{niv.label}</div>}
                  </div>
                );
              })}
            </div>
            <p style={{ marginTop: "3mm", fontSize: "7.5pt", color: "var(--ink-45)" }}>Rapprochement automatique — score de compatibilité pondéré (localisation, budget, type, surface, pièces, critères). Profils présentés de façon anonyme (données personnelles protégées).</p>
            <Foot left={footLeft} right={`Réf. ${refDossier}`} />
          </section>
        )}

        {/* LE JUSTE PRIX — ARGUMENTAIRE COMMERCIAL */}
        <section className="page">
          <PageHead page={P()} />
          <SectionTitle idx={S()} title="Le juste prix : notre conseil" />
          <p className="section-lead">Pourquoi ce prix, et pourquoi il ne faut pas le pousser plus haut. L&apos;essentiel à comprendre avant de mettre votre bien sur le marché.</p>

          <div className="prose" style={{ marginTop: "5mm" }}>
            <h3>Comment votre prix a été établi</h3>
            <p>Votre bien n&apos;a pas été estimé «&nbsp;au ressenti&nbsp;». Nous avons pesé, chiffres à l&apos;appui, <b>trois réalités concrètes</b> du marché de votre secteur&nbsp;:</p>
          </div>
          <div className="pol" style={{ marginTop: "3mm" }}>
            <div className="box"><h4 style={{ color: "#059669" }}>Ce qui s&apos;est vraiment vendu</h4><p>Les prix réellement payés par les acheteurs pour des biens comparables{calc.vVendu > 0 ? ` (≈ ${int.format(Math.round(calc.vVendu))} €/m²)` : ""} — la réalité, pas les espérances.</p></div>
            <div className="box"><h4 style={{ color: "#b45309" }}>Ce qui est en concurrence</h4><p>Les biens équivalents aujourd&apos;hui en vente{calc.vAvendre > 0 ? ` (≈ ${int.format(Math.round(calc.vAvendre))} €/m²)` : ""} — ceux que votre acheteur visitera avant de choisir.</p></div>
          </div>
          <div className="prose" style={{ marginTop: "4mm" }}>
            <p>De l&apos;équilibre entre ces deux plateaux ressort votre prix de présentation&nbsp;: <b>{calc.prix != null ? euro.format(calc.prix) : "—"}</b>{calc.prixM2 != null ? ` (${int.format(calc.prixM2)} €/m²)` : ""}. Un prix juste, aligné sur le marché, qui met toutes les chances de votre côté.</p>
          </div>

          <div className="box neg" style={{ marginTop: "6mm", borderColor: "#f1aeb5" }}>
            <h4 style={{ color: "#be123c" }}>⛔ Pourquoi ne pas dépasser {calc.prixPlafond != null ? euro.format(calc.prixPlafond) : "le plafond"}{calc.plafondM2 != null ? ` (${int.format(calc.plafondM2)} €/m²)` : ""}</h4>
            <p style={{ marginBottom: "2mm" }}>Au-delà de ce seuil, on entre dans la <b>zone des invendus</b>&nbsp;: le niveau de prix où, dans votre secteur, les biens restent en ligne des mois sans trouver preneur. Afficher trop haut, c&apos;est enclencher un engrenage&nbsp;:</p>
            <ul>
              <li><b>Peu ou pas de visites.</b> Les acheteurs comparent&nbsp;: face à des biens équivalents moins chers, le vôtre est écarté d&apos;emblée.</li>
              <li><b>Le bien «&nbsp;s&apos;use&nbsp;».</b> Plus une annonce reste en ligne, plus les acheteurs la croient «&nbsp;à problème&nbsp;» ou pensent que le vendeur finira par céder — et négocient plus durement.</li>
              <li><b>Les baisses successives décrédibilisent.</b> Un prix qu&apos;on rogne petit à petit donne l&apos;image d&apos;un bien qui ne part pas, et casse toute dynamique.</li>
              <li><b>Le pic d&apos;intérêt est gâché.</b> Les acheteurs déjà en recherche sur le secteur regardent votre bien dans les 3-4 premières semaines&nbsp;: s&apos;il est trop cher, ce moment clé est perdu et ne revient pas.</li>
              <li><b>Résultat&nbsp;: une vente plus tardive ET à un prix final plus bas</b> que si le bien avait été affiché au juste prix dès le départ.</li>
            </ul>
          </div>

          <div className="callout" style={{ marginTop: "5mm" }}>
            <b>Notre conviction.</b> Un bien au juste prix crée de la concurrence entre acheteurs — plusieurs visites, parfois plusieurs offres — et se vend <b>plus vite et dans de meilleures conditions</b>. Se positionner à {calc.prix != null ? euro.format(calc.prix) : "ce prix"}{ecartPlafondPct != null && ecartPlafondPct > 0 ? `, soit une marge d'environ ${ecartPlafondPct} % sous le plafond des invendus,` : ""} c&apos;est protéger la valeur de votre bien et vendre au meilleur prix réellement atteignable.</div>
          <Foot left={footLeft} right={`Réf. ${refDossier}`} />
        </section>

        {/* PRIX & DÉLAI — L'ÉCART TEMPS / PRIX */}
        <section className="page">
          <PageHead page={P()} />
          <SectionTitle idx={S()} title="Prix & délai : pourquoi viser juste" />
          <p className="section-lead">Afficher au prix fort est tentant. Mais en immobilier, le prix et le délai sont liés : viser la fourchette haute fait perdre du temps… et, au final, de l&apos;argent.</p>

          <h4 style={{ marginTop: "5mm", color: "#17324d" }}>L&apos;effet « coup de projecteur » des premières semaines</h4>
          <p className="section-lead" style={{ marginTop: "1mm" }}>À sa mise en vente, votre bien profite d&apos;un <b>pic d&apos;attention</b> : tous les acheteurs déjà en recherche sur le secteur le découvrent en même temps. Ce pic dure <b>3 à 4 semaines</b>. Au juste prix, vous les captez tout de suite ; trop cher, vous les laissez passer — et ce pic ne revient jamais.</p>

          <div style={{ marginTop: "4mm", border: "1px solid #e8e2d4", borderRadius: 8, padding: "4mm 4mm 2mm", background: "#fff" }}>
            <svg viewBox="0 0 600 230" style={{ width: "100%", height: "auto" }}>
              {/* fenêtre d'or */}
              <rect x="70" y="20" width="120" height="165" fill="#b8935a" opacity="0.12" />
              <text x="130" y="15" textAnchor="middle" fontSize="12" fill="#b8935a" fontWeight="700">Fenêtre d&apos;or</text>
              {/* axes */}
              <line x1="55" y1="185" x2="585" y2="185" stroke="#cbd5e1" strokeWidth="1.5" />
              <line x1="55" y1="20" x2="55" y2="185" stroke="#cbd5e1" strokeWidth="1.5" />
              {/* courbe d'intérêt */}
              <path d="M55,160 C95,150 115,55 150,45 C210,55 255,120 300,142 C400,172 470,184 585,188" fill="none" stroke="#17324d" strokeWidth="3" />
              {/* point pic */}
              <circle cx="150" cy="45" r="4.5" fill="#059669" />
              {/* labels axe x */}
              <text x="75" y="203" fontSize="11" fill="#6b7280">Mise en vente</text>
              <text x="250" y="203" fontSize="11" fill="#6b7280" textAnchor="middle">1 mois</text>
              <text x="400" y="203" fontSize="11" fill="#6b7280" textAnchor="middle">3 mois</text>
              <text x="560" y="203" fontSize="11" fill="#6b7280" textAnchor="end">6 mois +</text>
              {/* label y */}
              <text x="20" y="100" fontSize="11" fill="#6b7280" transform="rotate(-90 20 100)" textAnchor="middle">Acheteurs intéressés</text>
            </svg>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "4mm", marginTop: "5mm" }}>
            <div className="box" style={{ borderColor: "#a7f3d0", background: "#ecfdf5" }}>
              <h4 style={{ color: "#047857" }}>Au juste prix</h4>
              <p style={{ margin: "1mm 0 0" }}>Nombreuses visites dès les premières semaines, parfois <b>plusieurs offres</b>. Vente <b>rapide</b> (souvent 1 à 2 mois) et <b>au meilleur prix</b> réellement atteignable.</p>
            </div>
            <div className="box neg" style={{ borderColor: "#f1aeb5" }}>
              <h4 style={{ color: "#be123c" }}>Au prix trop haut (fourchette forcée)</h4>
              <p style={{ margin: "1mm 0 0" }}>Peu de visites, pas d&apos;offres. Baisses successives, le bien « s&apos;use ». Vente <b>tardive</b> (6 mois et +) et <b>5 à 10 % sous sa valeur</b> — moins que si le prix avait été juste dès le départ.</p>
            </div>
          </div>

          <div className="callout" style={{ marginTop: "5mm" }}>
            <b>Le paradoxe du prix fort.</b> Viser la fourchette haute pour « garder de la marge » fait généralement vendre <b>plus tard ET moins cher</b> : le temps joue contre le vendeur. {calc.prix != null && calc.prixHaut != null ? <>Afficher à {euro.format(calc.prixHaut)} plutôt qu&apos;au prix conseillé de <b>{euro.format(calc.prix)}</b>, c&apos;est risquer de rester bloqué… et de vendre finalement sous ce prix.</> : null} Le juste prix, dès le premier jour, est votre meilleur allié.</div>
          <Foot left={footLeft} right={`Réf. ${refDossier}`} />
        </section>

        {/* RENDU D'ESTIMATION — PRIX + CONTEXTE DE MARCHÉ */}
        <section className="page">
          <PageHead page={P()} />
          <SectionTitle idx={S()} title="Rendu d'estimation" />
          <p className="section-lead">Le prix que nous vous conseillons de présenter, et le contexte de marché qui l&apos;explique.</p>

          <div className="valuation" style={{ marginTop: "5mm" }}>
            <div className="cell"><div className="lbl">Prix moyen au m²</div><div className="amt">{calc.prixM2 != null ? `${int.format(calc.prixM2)} €` : "—"}</div></div>
            <div className="cell center"><div className="lbl">Prix de présentation conseillé</div><div className="amt" style={{ fontSize: "24pt" }}>{calc.prix != null ? euro.format(calc.prix) : "—"}</div></div>
            <div className="cell"><div className="lbl">Fourchette</div><div className="amt" style={{ fontSize: "13pt" }}>{calc.prixBas != null ? euro.format(calc.prixBas) : "—"} — {calc.prixHaut != null ? euro.format(calc.prixHaut) : "—"}</div></div>
          </div>

          <div style={{ display: "flex", gap: "4mm", marginTop: "5mm" }}>
            <div style={{ flex: 1, borderRadius: 6, padding: "3mm", background: "#ecfdf5", textAlign: "center" }}><div style={{ fontSize: "7.5pt", textTransform: "uppercase", color: "#047857", letterSpacing: ".04em" }}>Ventes réelles</div><div style={{ fontSize: "13pt", fontWeight: 700, color: "#047857" }}>{calc.vVendu > 0 ? `${int.format(Math.round(calc.vVendu))} €/m²` : "—"}</div></div>
            <div style={{ flex: 1, borderRadius: 6, padding: "3mm", background: "#fffbeb", textAlign: "center" }}><div style={{ fontSize: "7.5pt", textTransform: "uppercase", color: "#b45309", letterSpacing: ".04em" }}>Concurrence en vente</div><div style={{ fontSize: "13pt", fontWeight: 700, color: "#b45309" }}>{calc.vAvendre > 0 ? `${int.format(Math.round(calc.vAvendre))} €/m²` : "—"}</div></div>
            <div style={{ flex: 1, borderRadius: 6, padding: "3mm", background: "#fff1f2", textAlign: "center" }}><div style={{ fontSize: "7.5pt", textTransform: "uppercase", color: "#be123c", letterSpacing: ".04em" }}>Plafond invendus</div><div style={{ fontSize: "13pt", fontWeight: 700, color: "#be123c" }}>{calc.plafondM2 != null ? `${int.format(calc.plafondM2)} €/m²` : "—"}</div></div>
          </div>

          {argumentaire.length > 0 && (
            <div className="prose" style={{ marginTop: "5mm" }}>
              {argumentaire.slice(0, 3).map((p, i) => <p key={i}>{p}</p>)}
            </div>
          )}

          <h4 style={{ marginTop: "7mm", color: "#17324d" }}>Le marché aujourd&apos;hui & le financement</h4>
          <hr className="rule-gold" style={{ marginTop: "1mm" }} />
          <div className="prose" style={{ marginTop: "2mm" }}>
            <p>Le marché immobilier est aujourd&apos;hui rythmé par le niveau des taux de crédit, qui détermine directement le pouvoir d&apos;achat des acquéreurs. En {moisAnnee}, le taux moyen sur 20 ans s&apos;établit autour de <b>{TAUX_REF.toString().replace(".", ",")} %</b> (hors assurance), dans une tendance de légère hausse. Un acquéreur raisonne d&apos;abord en <b>mensualité</b> : plus les taux montent, moins il emprunte à budget constant — et plus un prix juste devient déterminant pour vendre.</p>
          </div>
          <div className="box" style={{ marginTop: "3mm", borderColor: "#b8935a", background: "#faf7f0" }}>
            <h4>Exemple concret — l&apos;incidence des taux sur le budget</h4>
            <p style={{ margin: "1mm 0 0" }}>Pour financer votre bien à <b>{calc.prix != null ? euro.format(calc.prix) : "—"}</b> sur 20 ans au taux actuel (~{TAUX_REF.toString().replace(".", ",")} %), la mensualité est d&apos;environ <b>{mensuEx != null ? `${int.format(mensuEx)} € / mois` : "—"}</b> (hors assurance). Une hausse de seulement <b>0,5 point</b> de taux réduit la capacité d&apos;emprunt d&apos;un acquéreur d&apos;environ <b>5 %</b> : à budget égal, il se reporte sur un bien moins cher. <b>Un prix juste maintient votre bien dans le budget du maximum de candidats</b> — c&apos;est la clé d&apos;une vente rapide et au meilleur prix.</p>
          </div>
          <p style={{ fontSize: "7.5pt", color: "var(--ink-45)", marginTop: "2mm" }}>Taux moyen de marché indicatif ({moisAnnee}), hors assurance et selon profil emprunteur — à actualiser au moment de la mise en vente.</p>

          <div style={{ marginTop: "9mm", display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
            <div><div style={{ fontSize: "9pt", color: "var(--ink-45)" }}>Fait à {bien.ville || "Martigues"}, le {today}</div></div>
            <div style={{ textAlign: "right", display: "flex", alignItems: "center", gap: 10 }}>
              {negoPhoto && /* eslint-disable-next-line @next/next/no-img-element */ <img src={negoPhoto} alt="" style={{ width: "13mm", height: "13mm", borderRadius: "50%", objectFit: "cover", border: "1.5px solid rgba(180,151,91,0.7)" }} />}
              <div><div style={{ fontSize: "9.5pt", fontWeight: 700, color: "#17324d" }}>{bien.negociateur || AGENCE.enseigne}</div><div style={{ fontSize: "8.5pt", color: "var(--ink-45)" }}>{AGENCE.nom} {AGENCE.enseigne}</div>{(bien.negociateurTel || bien.negociateurEmail) && <div style={{ fontSize: "8pt", color: "var(--ink-45)" }}>{[bien.negociateurTel, bien.negociateurEmail].filter(Boolean).join(" · ")}</div>}</div>
            </div>
          </div>
          <Foot left={footLeft} right={`Réf. ${refDossier}`} />
        </section>
      </div>
    </div>
  );
}
