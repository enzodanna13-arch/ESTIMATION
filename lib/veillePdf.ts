// Export PDF de la « Veille mise en vente » : la liste des biens à rappeler,
// regroupés par négociateur, à imprimer / envoyer à l'équipe pour relance.
// PDF A4 portrait construit directement avec jsPDF (pas de capture d'écran) :
// léger, net et paginé automatiquement.

import { AGENCE } from "./equipe";
import type { AlerteDpe } from "./veilleDpeClient";

const dateFr = (t: number) => new Date(t).toLocaleDateString("fr-FR", { day: "2-digit", month: "short", year: "numeric" });
const dateIsoFr = (s: string) => { const m = s?.match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? `${m[3]}/${m[2]}/${m[1]}` : "—"; };
const joursDepuis = (s: string) => { const t = Date.parse(s); return Number.isFinite(t) ? Math.max(0, Math.floor((Date.now() - t) / 86_400_000)) : null; };

const STATUT_RGB: Record<AlerteDpe["statut"], [number, number, number]> = {
  nouveau: [190, 30, 45],
  vu: [180, 120, 20],
  "contacté": [5, 120, 85],
  "écarté": [120, 130, 145],
};

export async function exporterVeillePdf(alertes: AlerteDpe[], opts?: { negoFiltre?: string }): Promise<boolean> {
  if (typeof window === "undefined" || alertes.length === 0) return false;
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait", compress: true });

  const PW = 210, PH = 297, M = 14;
  const usable = PW - 2 * M; // 182 mm
  const navy: [number, number, number] = [23, 50, 77];
  const copper: [number, number, number] = [184, 147, 90];
  const ink: [number, number, number] = [71, 85, 105];

  const cols = [
    { t: "Adresse", w: 58 },
    { t: "Commune", w: 28 },
    { t: "Client", w: 30 },
    { t: "DPE récent", w: 30 },
    { t: "Estimé le", w: 20 },
    { t: "Statut", w: 16 },
  ];
  const xs: number[] = []; { let cx = M; for (const c of cols) { xs.push(cx); cx += c.w; } }

  const now = new Date();
  let y = 0;

  const bandeau = () => {
    doc.setFillColor(...navy); doc.rect(0, 0, PW, 26, "F");
    doc.setTextColor(255, 255, 255); doc.setFont("helvetica", "bold"); doc.setFontSize(15);
    doc.text("Veille mise en vente — biens à rappeler", M, 12);
    doc.setFont("helvetica", "normal"); doc.setFontSize(9); doc.setTextColor(214, 198, 168);
    doc.text(`${AGENCE.nom} · ${AGENCE.ville}`, M, 18.5);
    doc.text(`Édité le ${now.toLocaleDateString("fr-FR", { day: "2-digit", month: "long", year: "numeric" })}`, PW - M, 18.5, { align: "right" });
    y = 34;
  };

  const enteteColonnes = () => {
    doc.setFillColor(238, 234, 226); doc.rect(M, y, usable, 7, "F");
    doc.setFont("helvetica", "bold"); doc.setFontSize(8); doc.setTextColor(...navy);
    cols.forEach((c, i) => doc.text(c.t, xs[i] + 2, y + 4.8));
    y += 7;
  };

  const sautSiBesoin = (h: number, avecColonnes = true) => {
    if (y + h > PH - 14) { doc.addPage(); y = 14; if (avecColonnes) enteteColonnes(); }
  };

  bandeau();

  // Intro
  doc.setFont("helvetica", "normal"); doc.setFontSize(9.5); doc.setTextColor(...ink);
  const intro = opts?.negoFiltre
    ? `${alertes.length} bien(s) à rappeler pour ${opts.negoFiltre} — un DPE a été réalisé après notre estimation.`
    : `${alertes.length} bien(s) à rappeler en priorité — un DPE réalisé après notre estimation signale une mise en vente proche.`;
  doc.text(doc.splitTextToSize(intro, usable), M, y); y += 8;

  // Groupement par négociateur
  const groupes = new Map<string, AlerteDpe[]>();
  for (const a of alertes) { const n = a.negociateur || "Non attribué"; const g = groupes.get(n); if (g) g.push(a); else groupes.set(n, [a]); }
  const noms = [...groupes.keys()].sort((a, b) => a.localeCompare(b, "fr"));

  for (const nom of noms) {
    const liste = groupes.get(nom)!.slice().sort((a, b) => Date.parse(b.dpeDate) - Date.parse(a.dpeDate));

    // En-tête de groupe (négociateur)
    sautSiBesoin(16, false);
    doc.setDrawColor(...copper); doc.setLineWidth(0.8); doc.line(M, y, M + 3, y);
    doc.setFont("helvetica", "bold"); doc.setFontSize(11); doc.setTextColor(...navy);
    doc.text(`${nom} — ${liste.length} bien${liste.length > 1 ? "s" : ""} à rappeler`, M + 5, y + 1.5);
    y += 6;
    enteteColonnes();

    liste.forEach((a, idx) => {
      const ville = [a.codePostal, a.ville].filter(Boolean).join(" ") || "—";
      const jours = joursDepuis(a.dpeDate);
      const dpe = `${dateIsoFr(a.dpeDate)}${jours != null ? ` (${jours}j)` : ""} · ${a.dpeClasse || "?"}${a.dpeSurface != null ? ` · ${a.dpeSurface}m²` : ""}`;

      doc.setFont("helvetica", "normal"); doc.setFontSize(8);
      const adr = doc.splitTextToSize(a.adresse || "—", cols[0].w - 3);
      const vil = doc.splitTextToSize(ville, cols[1].w - 3);
      const cli = doc.splitTextToSize(a.client || "—", cols[2].w - 3);
      const dpl = doc.splitTextToSize(dpe, cols[3].w - 3);
      const nLines = Math.max(adr.length, vil.length, cli.length, dpl.length, 1);
      const rowH = nLines * 3.5 + 3;

      sautSiBesoin(rowH);
      if (idx % 2 === 1) { doc.setFillColor(249, 247, 243); doc.rect(M, y, usable, rowH, "F"); }
      const ty = y + 3.6;
      doc.setTextColor(...ink);
      doc.setFont("helvetica", "bold"); doc.text(adr, xs[0] + 2, ty); doc.setFont("helvetica", "normal");
      doc.text(vil, xs[1] + 2, ty);
      doc.text(cli, xs[2] + 2, ty);
      doc.text(dpl, xs[3] + 2, ty);
      doc.text(dateFr(a.dateEstimation), xs[4] + 2, ty);
      doc.setTextColor(...(STATUT_RGB[a.statut] ?? ink)); doc.setFont("helvetica", "bold");
      doc.text(a.statut, xs[5] + 2, ty); doc.setFont("helvetica", "normal");
      y += rowH;
      doc.setDrawColor(228, 224, 216); doc.setLineWidth(0.1); doc.line(M, y, M + usable, y);
    });
    y += 5;
  }

  // Pieds de page (numéros)
  const total = doc.getNumberOfPages();
  for (let p = 1; p <= total; p++) {
    doc.setPage(p);
    doc.setFont("helvetica", "normal"); doc.setFontSize(7.5); doc.setTextColor(150, 150, 150);
    doc.text(`${AGENCE.nom} — Veille mise en vente`, M, PH - 7);
    doc.text(`Page ${p}/${total}`, PW - M, PH - 7, { align: "right" });
  }

  const suffixe = opts?.negoFiltre ? `-${opts.negoFiltre.replace(/[^a-z0-9]+/gi, "-")}` : "";
  const d = now.toISOString().slice(0, 10);
  doc.save(`veille-mise-en-vente${suffixe}-${d}.pdf`);
  return true;
}
