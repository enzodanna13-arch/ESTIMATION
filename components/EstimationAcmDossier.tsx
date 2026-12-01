"use client";

import { useMemo, useState } from "react";
import { genererDossierPdf } from "@/lib/genererDossierPdf";
import { photoNegociateur } from "@/lib/equipe";
import BalanceAcm from "@/components/BalanceAcm";
import { specsAcm, typeLabelAcm, prixM2De, type BienAcm, type Comparable, type CalcAcm } from "@/lib/acmEstimation";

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
  if (bien.exposition) tags.push(`Exposition ${bien.exposition}`);

  const compsBas = comps.filter((c) => c.cote === "bas");
  const compsHaut = comps.filter((c) => c.cote === "haut");
  const pf = lignes(bien.pointsForts);
  const pfaible = lignes(bien.pointsFaibles);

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

  const TableComps = ({ items }: { items: Comparable[] }) => (
    <table>
      <thead><tr><th style={{ textAlign: "left" }}>Référence</th><th className="r">Surface</th><th className="r">Prix</th><th className="r">€/m²</th></tr></thead>
      <tbody>
        {items.map((c) => (
          <tr key={c.id}>
            <td style={{ textAlign: "left" }}>{c.libelle || (c.source === "dvf" ? "Vente DVF" : c.source === "annonce" ? "Annonce" : "Comparable")}{c.source === "annonce" ? " (affiché)" : c.source === "dvf" ? " (vendu)" : ""}</td>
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
      {editMode && <div className="mb-3 rounded-lg border border-emerald-300 bg-emerald-50 px-4 py-2 text-sm text-emerald-800 print:hidden"><b>Mode modification activé.</b> Cliquez sur n&apos;importe quel texte du dossier pour le corriger ; vos retouches sont reprises dans le PDF et à l&apos;impression.</div>}

      <div className={`dossier${editMode ? " editing" : ""}`} contentEditable={editMode} suppressContentEditableWarning spellCheck={editMode}>
        {/* ====== COUVERTURE ====== */}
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

        {/* ====== SYNTHÈSE ====== */}
        <section className="page">
          <PageHead page={P()} />
          <SectionTitle idx="I" title="Synthèse de l'estimation" />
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
            <div className="kpi"><div className="k">Comparables</div><div className="v" style={{ fontSize: "13pt" }}>{calc.nBas + calc.nHaut}</div></div>
          </div>
          <div style={{ maxWidth: "150mm", margin: "6mm auto 0" }}>
            <BalanceAcm ratio={calc.ratio} vBas={calc.vBas} vHaut={calc.vHaut} pBas={calc.pBas} pHaut={calc.pHaut} nBas={calc.nBas} nHaut={calc.nHaut} />
          </div>
          <div className="callout" style={{ marginTop: "6mm" }}>
            <b>Prix de présentation conseillé : {calc.prix != null ? euro.format(calc.prix) : "—"}.</b> Établi par comparaison : les ventes réellement conclues (plateau bas) et les biens actuellement en vente (plateau haut) sont pondérés pour situer votre bien au juste prix du marché.
          </div>
          <Foot left={footLeft} right="Document confidentiel · sans valeur d'expertise judiciaire" />
        </section>

        {/* ====== LE BIEN ====== */}
        <section className="page">
          <PageHead page={P()} />
          <SectionTitle idx="II" title="Le bien" />
          <div style={{ height: 18 }} />
          <div className="split">
            <div className="prose">
              <h3>Description</h3>
              <p>{bien.description || `${typeLabelAcm(bien)}${surface ? ` de ${surface} m²` : ""} situé ${[bien.adresse, bien.codePostal, bien.ville].filter(Boolean).join(" ")}${bien.quartier ? ` (${bien.quartier})` : ""}.${bien.etat ? ` État général : ${bien.etat.toLowerCase()}.` : ""} ${bien.commentaires}`}</p>
              {tags.length > 0 && <div className="tags">{tags.map((t, i) => <span key={i} className="tag">{t}</span>)}</div>}
            </div>
            <div><div className="specs">{specs.map(([k, v]) => <div key={k} className="row"><span className="k">{k}</span><span className="v">{v}</span></div>)}</div></div>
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

        {/* ====== RÉFÉRENCES DE MARCHÉ ====== */}
        <section className="page">
          <PageHead page={P()} />
          <SectionTitle idx="III" title="Références de marché" />
          <p className="section-lead">L&apos;estimation s&apos;appuie sur des biens comparables : d&apos;un côté les ventes réellement conclues (prix payés), de l&apos;autre les biens actuellement en vente (prix affichés).</p>
          {compsBas.length > 0 && (<><h4 style={{ marginTop: "6mm" }}>Ventes & références « prix bas » (plateau bas)</h4><TableComps items={compsBas} /></>)}
          {compsHaut.length > 0 && (<><h4 style={{ marginTop: "8mm" }}>Biens en commercialisation (plateau haut)</h4><TableComps items={compsHaut} /></>)}
          {comps.length === 0 && <p className="section-lead">Aucun comparable saisi.</p>}

          {compsHaut.some((c) => c.photo || c.descriptif) && (
            <div style={{ marginTop: "8mm" }}>
              <h4>La concurrence en images</h4>
              {compsHaut.filter((c) => c.photo || c.descriptif).slice(0, 4).map((c) => (
                <div key={c.id} className="box" style={{ marginTop: "4mm", pageBreakInside: "avoid" }}>
                  <div style={{ display: "flex", gap: "4mm", alignItems: "flex-start" }}>
                    {c.photo && /* eslint-disable-next-line @next/next/no-img-element */ <img src={c.photo} alt="" referrerPolicy="no-referrer" style={{ width: "42%", borderRadius: 4, objectFit: "cover" }} />}
                    <div style={{ flex: 1, fontSize: "9.5pt" }}>
                      <b>{c.libelle || "Annonce"}</b> — {c.prix ? euro.format(c.prix) : "—"}{prixM2De(c) != null ? ` (${int.format(prixM2De(c)!)} €/m²)` : ""}
                      {c.descriptif && <p style={{ marginTop: "2mm" }}>{c.descriptif}</p>}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
          <Foot left={footLeft} right={`Réf. ${refDossier}`} />
        </section>

        {/* ====== MÉTHODE & SIGNATURE ====== */}
        <section className="page">
          <PageHead page={P()} />
          <SectionTitle idx="IV" title="Notre avis & méthode" />
          <div className="prose">
            <p>Cet avis de valeur a été établi selon la méthode comparative : nous avons retenu des biens comparables au vôtre — des ventes réellement conclues (données publiques) et des biens actuellement proposés à la vente — et pondéré leur influence pour situer votre bien au plus juste.</p>
            {bien.commentaires && <p>{bien.commentaires}</p>}
          </div>
          <div className="box" style={{ marginTop: 14 }}>
            <h4>Prix de présentation conseillé</h4>
            <p style={{ fontSize: "16pt", fontWeight: 700 }}>{calc.prix != null ? euro.format(calc.prix) : "—"}{calc.prixM2 != null ? ` · ${int.format(calc.prixM2)} €/m²` : ""}</p>
            <p>Fourchette : {calc.prixBas != null ? euro.format(calc.prixBas) : "—"} à {calc.prixHaut != null ? euro.format(calc.prixHaut) : "—"}.</p>
          </div>
          <div style={{ marginTop: "16mm", display: "flex", justifyContent: "space-between" }}>
            <div><div style={{ fontSize: "9pt", color: "var(--ink-45)" }}>Fait à {bien.ville || "Martigues"}, le {today}</div></div>
            <div style={{ textAlign: "right" }}><div style={{ fontSize: "9pt", color: "var(--ink-45)" }}>{bien.negociateur || AGENCE.enseigne}</div><div style={{ fontSize: "9pt", color: "var(--ink-45)" }}>{AGENCE.nom} {AGENCE.enseigne}</div></div>
          </div>
          <Foot left={footLeft} right={`Réf. ${refDossier}`} />
        </section>
      </div>
    </div>
  );
}
