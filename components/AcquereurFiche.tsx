"use client";

import { useEffect, useMemo, useState } from "react";
import {
  addClientFile, deleteClientFile, getClientFileB64, telechargerClientFile, updateClient,
  type ClientDossier, type RechercheImmo,
} from "@/lib/clients";
import {
  CATEGORIES_DOCS_ACQUEREUR, ETATS_RECHERCHE, EXTERIEURS, OBJECTIFS_INVEST,
  STATUT_COULEURS, STATUTS_RECHERCHE, TYPES_BIEN_RECHERCHE, TYPES_TIMELINE,
  completudeDossier, financementVide, investissementVide, rechercheVide,
} from "@/lib/acquereurs";
import { listEstimations, getEstimation } from "@/lib/history";
import { compresserDocument } from "@/lib/compressDoc";
import { motifRapprochable } from "@/lib/types";
import { NEGOCIATEURS } from "@/lib/equipe";
import { bienDepuisEstimation, NIVEAUX, scorerRecherche, type NiveauMatch, type ResultatMatch } from "@/lib/matching";

const inputCls = "w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-copper focus:outline-none focus:ring-2 focus:ring-copper/20";
const int = new Intl.NumberFormat("fr-FR");
const eur = (n: number | null | undefined) => (n != null ? `${int.format(n)} €` : "—");
const dateFr = (t: number) => new Date(t).toLocaleDateString("fr-FR");

function Champ({ label, essentiel, children, className }: { label: string; essentiel?: boolean; children: React.ReactNode; className?: string }) {
  return (
    <label className={`block ${className ?? ""}`}>
      <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">{label}{essentiel && <span className="text-copper" title="Essentiel au rapprochement"> ★</span>}</span>
      {children}
    </label>
  );
}
function Section({ titre, children, defautOuvert = true }: { titre: string; children: React.ReactNode; defautOuvert?: boolean }) {
  const [o, setO] = useState(defautOuvert);
  return (
    <div className="rounded-2xl border border-slate-200 bg-white">
      <button type="button" onClick={() => setO(!o)} className="flex w-full items-center justify-between px-4 py-3 text-left">
        <span className="text-sm font-bold text-navy">{titre}</span>
        <span className="text-slate-400">{o ? "▾" : "▸"}</span>
      </button>
      {o && <div className="border-t border-slate-100 p-4">{children}</div>}
    </div>
  );
}
function Chips<T extends { id: string; label: string }>({ options, values, onToggle }: { options: T[]; values: string[]; onToggle: (id: string) => void }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map((o) => (
        <button key={o.id} type="button" onClick={() => onToggle(o.id)} className={`rounded-full px-3 py-1 text-xs font-semibold transition ${values.includes(o.id) ? "bg-copper text-white" : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-100"}`}>{o.label}</button>
      ))}
    </div>
  );
}

export default function AcquereurFiche({ dossier, onRetour, onSaved, onSupprime, onOuvrirEstimation }: { dossier: ClientDossier; onRetour: () => void; onSaved?: (d: ClientDossier) => void; onSupprime?: () => void; onOuvrirEstimation?: (id: string) => void }) {
  const [d, setD] = useState<ClientDossier>({
    ...dossier,
    recherches: dossier.recherches?.length ? dossier.recherches : [rechercheVide()],
    financement: dossier.financement ?? financementVide(),
    investissement: dossier.investissement ?? (dossier.typeClient === "investisseur" ? investissementVide() : undefined),
    timeline: dossier.timeline ?? [],
  });
  const [rIdx, setRIdx] = useState(0);
  const [villesText, setVillesText] = useState("");
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [catDoc, setCatDoc] = useState(CATEGORIES_DOCS_ACQUEREUR[0]);
  const [busy, setBusy] = useState(false);

  const set = (patch: Partial<ClientDossier>) => { setD((p) => ({ ...p, ...patch })); setDirty(true); };
  const recherche = d.recherches![Math.min(rIdx, d.recherches!.length - 1)];
  const setRecherche = (patch: Partial<RechercheImmo>) => {
    setD((p) => ({ ...p, recherches: p.recherches!.map((r, i) => (i === rIdx ? { ...r, ...patch } : r)) }));
    setDirty(true);
  };
  const toggle = (arr: string[], id: string) => (arr.includes(id) ? arr.filter((x) => x !== id) : [...arr, id]);

  // La saisie des villes est libre (espaces permis : « Port de Bouc ») ;
  // le tableau normalisé n'est reconstruit qu'à partir du texte, pas à
  // chaque frappe — sinon le trim empêcherait de taper un espace.
  useEffect(() => { setVillesText((d.recherches?.[rIdx]?.villes ?? []).join(", ")); }, [rIdx]); // eslint-disable-line react-hooks/exhaustive-deps
  const majVilles = (txt: string) => {
    setVillesText(txt);
    setRecherche({ villes: txt.split(",").map((v) => v.trim()).filter(Boolean) });
  };

  const completude = useMemo(() => completudeDossier(d), [d]);
  const estInvest = d.typeClient === "investisseur";

  const enregistrer = async () => {
    setSaving(true); setMsg(null);
    const patch: Partial<ClientDossier> = {
      nom: d.nom, prenom: d.prenom, tel: d.tel, email: d.email, adresseActuelle: d.adresseActuelle,
      negociateur: d.negociateur, statut: d.statut, notes: d.notes, derniereInteraction: Date.now(),
      bien: d.recherches![0] ? resumeDepuisRecherche(d) : d.bien,
      recherches: d.recherches, financement: d.financement, investissement: d.investissement, timeline: d.timeline,
    };
    const maj = await updateClient(d.id, patch);
    setSaving(false);
    if (maj) { setDirty(false); setMsg("✓ Enregistré"); setTimeout(() => setMsg(null), 2000); onSaved?.(maj); }
    else setMsg("Enregistrement impossible");
  };

  const ajouterEvenement = (type: string, texte: string) => {
    if (!texte.trim()) return;
    const ev = { id: `${Date.now()}`, date: Date.now(), type, texte: texte.trim(), auteur: d.negociateur || "—" };
    set({ timeline: [ev, ...(d.timeline ?? [])] });
  };

  // Documents
  const televerser = async (files: FileList | null) => {
    if (!files) return;
    setBusy(true); setMsg(null);
    try {
      for (const f of Array.from(files)) {
        const nomBas = f.name.toLowerCase();
        const estPdf = f.type === "application/pdf" || nomBas.endsWith(".pdf");
        const estImage = f.type.startsWith("image/") || /\.(jpe?g|png|webp|heic|heif)$/.test(nomBas);
        if (!estPdf && !estImage) continue; // PDF et photos (JPG/PNG…) acceptés
        if (f.size < 100) throw new Error(`« ${f.name} » est vide.`);
        // Compression : une photo est convertie en PDF léger, un PDF est allégé.
        let c = await compresserDocument(f).catch(() => null);
        if ((!c || !c.data || c.tailleApres < 200) && estPdf) {
          const buf = new Uint8Array(await f.arrayBuffer());
          let bin = ""; for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
          c = { nom: f.name, data: btoa(bin), tailleAvant: f.size, tailleApres: f.size };
        }
        if (!c || !c.data || c.tailleApres < 200) throw new Error(`« ${f.name} » n'a pas pu être préparé (format non pris en charge).`);
        if (c.data.length > 4_300_000) throw new Error(`« ${f.name} » reste trop lourd même après compression — réduisez-le puis réessayez.`);
        const maj = await addClientFile(d.id, { nom: c.nom, categorie: catDoc, data: c.data });
        if (maj) { setD((p) => ({ ...p, pieces: maj.pieces })); }
      }
      ajouterEvenement("document", `Document ajouté (${catDoc})`);
    } catch (e) { setMsg(e instanceof Error ? e.message : "Envoi impossible"); }
    finally { setBusy(false); }
  };
  const suppDoc = async (fileId: string, nom: string) => {
    if (!confirm(`Supprimer « ${nom} » ?`)) return;
    const maj = await deleteClientFile(d.id, fileId);
    if (maj) setD((p) => ({ ...p, pieces: maj.pieces }));
  };

  return (
    <div className="pb-24">
      {/* En-tête */}
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <button onClick={onRetour} className="mb-2 rounded-lg border border-slate-300 bg-white px-3 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-100">← Tous les dossiers</button>
          <h2 className="text-2xl font-bold text-navy">
            {estInvest ? "📈" : "🔑"} {[d.prenom, d.nom].filter(Boolean).join(" ") || "Nouveau client"}
            <span className={`ml-2 rounded-full px-2.5 py-0.5 align-middle text-xs font-bold ${estInvest ? "bg-violet-100 text-violet-700" : "bg-blue-100 text-blue-700"}`}>{estInvest ? "Investisseur" : "Acquéreur"}</span>
          </h2>
        </div>
        <div className="flex items-center gap-2">
          <select className={`${inputCls} w-auto`} value={d.statut ?? "Nouveau"} onChange={(e) => { const ancien = d.statut; set({ statut: e.target.value }); if (ancien !== e.target.value) ajouterEvenement("statut", `Statut : ${e.target.value}`); }}>
            {STATUTS_RECHERCHE.map((s) => <option key={s}>{s}</option>)}
          </select>
          {onSupprime && (
            <button
              type="button"
              onClick={() => { if (confirm(`Supprimer définitivement le dossier « ${[d.prenom, d.nom].filter(Boolean).join(" ") || d.nom} » et toutes ses pièces ?`)) onSupprime(); }}
              className="rounded-lg border border-red-200 bg-white px-3 py-1.5 text-sm font-medium text-red-600 transition hover:bg-red-50"
            >
              🗑 Supprimer
            </button>
          )}
        </div>
      </div>

      {/* Barre de complétude */}
      <div className="mb-4 rounded-2xl border border-slate-200 bg-white p-4">
        <div className="mb-1 flex items-center justify-between text-sm">
          <span className="font-bold text-navy">Dossier complété à {completude.pct} %</span>
          <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${STATUT_COULEURS[d.statut ?? "Nouveau"] ?? "bg-slate-100 text-slate-600"}`}>{d.statut ?? "Nouveau"}</span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-copper transition-all" style={{ width: `${completude.pct}%` }} /></div>
        {completude.manquants.length > 0 && <p className="mt-2 text-xs text-slate-500">À compléter : {completude.manquants.join(" · ")} <span className="text-copper">(★ = essentiel au rapprochement)</span></p>}
      </div>

      <div className="space-y-3">
        {/* 1. Fiche client */}
        <Section titre="👤 Fiche client">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <Champ label="Nom *"><input className={inputCls} value={d.nom} onChange={(e) => set({ nom: e.target.value })} /></Champ>
            <Champ label="Prénom"><input className={inputCls} value={d.prenom ?? ""} onChange={(e) => set({ prenom: e.target.value })} /></Champ>
            <Champ label="Négociateur en charge"><input className={inputCls} value={d.negociateur} onChange={(e) => set({ negociateur: e.target.value })} list="negos-acq" /><datalist id="negos-acq">{NEGOCIATEURS.map((n) => <option key={n} value={n} />)}</datalist></Champ>
            <Champ label="Téléphone"><input className={inputCls} value={d.tel ?? ""} onChange={(e) => set({ tel: e.target.value })} /></Champ>
            <Champ label="Email"><input className={inputCls} value={d.email ?? ""} onChange={(e) => set({ email: e.target.value })} /></Champ>
            <Champ label="Adresse actuelle"><input className={inputCls} value={d.adresseActuelle ?? ""} onChange={(e) => set({ adresseActuelle: e.target.value })} /></Champ>
            <Champ label="Notes internes" className="sm:col-span-2 lg:col-span-3"><textarea rows={2} className={inputCls} value={d.notes ?? ""} onChange={(e) => set({ notes: e.target.value })} /></Champ>
          </div>
          <p className="mt-2 text-xs text-slate-400">Créé le {dateFr(d.createdAt)}{d.derniereInteraction ? ` · dernière interaction le ${dateFr(d.derniereInteraction)}` : ""}</p>
        </Section>

        {/* 2. Projet de recherche */}
        <Section titre="🔎 Projet de recherche">
          {/* Onglets recherches multiples */}
          <div className="mb-3 flex flex-wrap items-center gap-1.5">
            {d.recherches!.map((r, i) => (
              <button key={r.id} type="button" onClick={() => setRIdx(i)} className={`rounded-full px-3 py-1 text-xs font-semibold ${i === rIdx ? "bg-navy text-white" : "border border-slate-200 bg-white text-slate-600"}`}>{r.libelle || `Recherche ${i + 1}`}{r.actif === false ? " (inactive)" : ""}</button>
            ))}
            <button type="button" onClick={() => { set({ recherches: [...d.recherches!, rechercheVide(`Recherche ${d.recherches!.length + 1}`)] }); setRIdx(d.recherches!.length); }} className="rounded-full border border-dashed border-copper px-3 py-1 text-xs font-bold text-copper">+ Recherche</button>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <Champ label="Libellé de la recherche"><input className={inputCls} value={recherche.libelle} onChange={(e) => setRecherche({ libelle: e.target.value })} placeholder="Résidence principale…" /></Champ>
            <Champ label="Ville(s) recherchée(s) — séparées par une virgule" essentiel className="lg:col-span-2"><input className={inputCls} value={villesText} onChange={(e) => majVilles(e.target.value)} placeholder="Port de Bouc, Saint-Mitre-les-Remparts, Martigues" /></Champ>
            <Champ label="Secteurs / quartiers"><input className={inputCls} value={recherche.secteurs} onChange={(e) => setRecherche({ secteurs: e.target.value })} placeholder="Côte Bleue, Ferrières…" /></Champ>
            <Champ label="Rayon (km)"><input type="number" className={inputCls} value={recherche.rayonKm ?? ""} onChange={(e) => setRecherche({ rayonKm: e.target.value ? +e.target.value : null })} /></Champ>
            <Champ label="Statut recherche"><label className="flex items-center gap-2 py-2 text-sm"><input type="checkbox" checked={recherche.actif !== false} onChange={(e) => setRecherche({ actif: e.target.checked })} /> Recherche active</label></Champ>
            <Champ label="Type de bien recherché" essentiel className="sm:col-span-2 lg:col-span-3"><Chips options={TYPES_BIEN_RECHERCHE} values={recherche.typesBien} onToggle={(id) => setRecherche({ typesBien: toggle(recherche.typesBien, id) })} /></Champ>
            <Champ label="Budget minimum"><input type="number" className={inputCls} value={recherche.budgetMin ?? ""} onChange={(e) => setRecherche({ budgetMin: e.target.value ? +e.target.value : null })} /></Champ>
            <Champ label="Budget maximum" essentiel><input type="number" className={inputCls} value={recherche.budgetMax ?? ""} onChange={(e) => setRecherche({ budgetMax: e.target.value ? +e.target.value : null })} placeholder="400000" /></Champ>
            <Champ label="DPE minimum souhaité"><select className={inputCls} value={recherche.dpeMin} onChange={(e) => setRecherche({ dpeMin: e.target.value })}><option value="">Indifférent</option>{["A","B","C","D","E","F","G"].map((x) => <option key={x}>{x}</option>)}</select></Champ>
            <Champ label="Surface minimum (m²)"><input type="number" className={inputCls} value={recherche.surfaceMin ?? ""} onChange={(e) => setRecherche({ surfaceMin: e.target.value ? +e.target.value : null })} /></Champ>
            <Champ label="Surface idéale (m²)"><input type="number" className={inputCls} value={recherche.surfaceIdeale ?? ""} onChange={(e) => setRecherche({ surfaceIdeale: e.target.value ? +e.target.value : null })} /></Champ>
            <Champ label="Étage souhaité"><input className={inputCls} value={recherche.etage} onChange={(e) => setRecherche({ etage: e.target.value })} placeholder="Rez, dernier…" /></Champ>
            <Champ label="Pièces minimum"><input type="number" className={inputCls} value={recherche.piecesMin ?? ""} onChange={(e) => setRecherche({ piecesMin: e.target.value ? +e.target.value : null })} /></Champ>
            <Champ label="Chambres minimum"><input type="number" className={inputCls} value={recherche.chambresMin ?? ""} onChange={(e) => setRecherche({ chambresMin: e.target.value ? +e.target.value : null })} /></Champ>
            <Champ label="Ascenseur"><select className={inputCls} value={recherche.ascenseur} onChange={(e) => setRecherche({ ascenseur: e.target.value as RechercheImmo["ascenseur"] })}><option value="indiff">Indifférent</option><option value="oui">Obligatoire</option><option value="non">Sans importance</option></select></Champ>
            <Champ label="Extérieur souhaité" className="sm:col-span-2"><Chips options={EXTERIEURS} values={recherche.exterieurs} onToggle={(id) => setRecherche({ exterieurs: toggle(recherche.exterieurs, id) })} /></Champ>
            <Champ label="Annexes" className="lg:col-span-1"><div className="flex flex-wrap gap-2 py-1 text-xs">
              {([["garage","Garage"],["stationnement","Stationnement"],["cave","Cave"],["piscine","Piscine"]] as const).map(([k, l]) => (
                <label key={k} className="flex items-center gap-1"><input type="checkbox" checked={recherche[k] as boolean} onChange={(e) => setRecherche({ [k]: e.target.checked } as Partial<RechercheImmo>)} /> {l}</label>
              ))}
            </div></Champ>
            <Champ label="Travaux acceptés ?"><select className={inputCls} value={recherche.travaux} onChange={(e) => setRecherche({ travaux: e.target.value as RechercheImmo["travaux"] })}><option value="indiff">Indifférent</option><option value="oui">Oui</option><option value="non">Non (prêt à vivre)</option></select></Champ>
            <Champ label="État du bien recherché" className="sm:col-span-2"><Chips options={ETATS_RECHERCHE} values={recherche.etatRecherche} onToggle={(id) => setRecherche({ etatRecherche: toggle(recherche.etatRecherche, id) })} /></Champ>
            <Champ label="Critères indispensables" className="lg:col-span-1"><textarea rows={2} className={inputCls} value={recherche.indispensables} onChange={(e) => setRecherche({ indispensables: e.target.value })} /></Champ>
            <Champ label="Critères secondaires"><textarea rows={2} className={inputCls} value={recherche.secondaires} onChange={(e) => setRecherche({ secondaires: e.target.value })} /></Champ>
            <Champ label="Critères rédhibitoires"><textarea rows={2} className={inputCls} value={recherche.redhibitoires} onChange={(e) => setRecherche({ redhibitoires: e.target.value })} placeholder="Rez-de-chaussée, travaux lourds…" /></Champ>
            <Champ label="Commentaires libres" className="sm:col-span-2 lg:col-span-3"><textarea rows={2} className={inputCls} value={recherche.commentaires} onChange={(e) => setRecherche({ commentaires: e.target.value })} /></Champ>
          </div>
          {d.recherches!.length > 1 && <button type="button" onClick={() => { set({ recherches: d.recherches!.filter((_, i) => i !== rIdx) }); setRIdx(0); }} className="mt-2 text-xs font-semibold text-red-500 hover:underline">Supprimer cette recherche</button>}
        </Section>

        {/* 3. Financement */}
        <Section titre="💶 Financement">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <Champ label="Apport personnel"><input type="number" className={inputCls} value={d.financement!.apport ?? ""} onChange={(e) => set({ financement: { ...d.financement!, apport: e.target.value ? +e.target.value : null } })} /></Champ>
            <Champ label="Montant financé"><input type="number" className={inputCls} value={d.financement!.montantFinancement ?? ""} onChange={(e) => set({ financement: { ...d.financement!, montantFinancement: e.target.value ? +e.target.value : null } })} /></Champ>
            <Champ label="Capacité d'emprunt estimée"><input type="number" className={inputCls} value={d.financement!.capaciteEmprunt ?? ""} onChange={(e) => set({ financement: { ...d.financement!, capaciteEmprunt: e.target.value ? +e.target.value : null } })} /></Champ>
            <Champ label="Mensualité max"><input type="number" className={inputCls} value={d.financement!.mensualiteMax ?? ""} onChange={(e) => set({ financement: { ...d.financement!, mensualiteMax: e.target.value ? +e.target.value : null } })} /></Champ>
            <Champ label="Financement validé"><select className={inputCls} value={d.financement!.financementValide} onChange={(e) => set({ financement: { ...d.financement!, financementValide: e.target.value as "oui" | "non" | "encours" } })}><option value="non">Non</option><option value="encours">En cours</option><option value="oui">Oui</option></select></Champ>
            <Champ label="Accord de principe"><label className="flex items-center gap-2 py-2 text-sm"><input type="checkbox" checked={d.financement!.accordPrincipe} onChange={(e) => set({ financement: { ...d.financement!, accordPrincipe: e.target.checked } })} /> Obtenu</label></Champ>
            <Champ label="Banque"><input className={inputCls} value={d.financement!.banque} onChange={(e) => set({ financement: { ...d.financement!, banque: e.target.value } })} /></Champ>
            <Champ label="Courtier"><input className={inputCls} value={d.financement!.courtier} onChange={(e) => set({ financement: { ...d.financement!, courtier: e.target.value } })} /></Champ>
            <Champ label="Date de l'accord"><input className={inputCls} value={d.financement!.dateAccord} onChange={(e) => set({ financement: { ...d.financement!, dateAccord: e.target.value } })} placeholder="jj/mm/aaaa" /></Champ>
          </div>

          {estInvest && (
            <div className="mt-4 rounded-xl border border-violet-200 bg-violet-50/40 p-3">
              <div className="mb-2 text-sm font-bold text-violet-800">Objectif d'investissement</div>
              <Chips options={OBJECTIFS_INVEST} values={d.investissement?.objectifs ?? []} onToggle={(id) => set({ investissement: { ...(d.investissement ?? investissementVide()), objectifs: toggle(d.investissement?.objectifs ?? [], id) } })} />
              <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <Champ label="Rendement min recherché (%)"><input type="number" className={inputCls} value={d.investissement?.rendementMin ?? ""} onChange={(e) => set({ investissement: { ...(d.investissement ?? investissementVide()), rendementMin: e.target.value ? +e.target.value : null } })} /></Champ>
                <Champ label="Rentabilité brute visée (%)"><input type="number" className={inputCls} value={d.investissement?.rentabiliteBrute ?? ""} onChange={(e) => set({ investissement: { ...(d.investissement ?? investissementVide()), rentabiliteBrute: e.target.value ? +e.target.value : null } })} /></Champ>
                <Champ label="Loyer cible (€/mois)"><input type="number" className={inputCls} value={d.investissement?.loyerCible ?? ""} onChange={(e) => set({ investissement: { ...(d.investissement ?? investissementVide()), loyerCible: e.target.value ? +e.target.value : null } })} /></Champ>
                <Champ label="Cash-flow min (€/mois)"><input type="number" className={inputCls} value={d.investissement?.cashflowMin ?? ""} onChange={(e) => set({ investissement: { ...(d.investissement ?? investissementVide()), cashflowMin: e.target.value ? +e.target.value : null } })} /></Champ>
                <Champ label="Type de location"><input className={inputCls} value={d.investissement?.typeLocation ?? ""} onChange={(e) => set({ investissement: { ...(d.investissement ?? investissementVide()), typeLocation: e.target.value } })} placeholder="Nue, meublée, courte durée…" /></Champ>
                <Champ label="Durée du projet"><input className={inputCls} value={d.investissement?.dureeProjet ?? ""} onChange={(e) => set({ investissement: { ...(d.investissement ?? investissementVide()), dureeProjet: e.target.value } })} /></Champ>
              </div>
            </div>
          )}
        </Section>

        {/* 4. Documents */}
        <Section titre={`📎 Documents (${d.pieces.length})`}>
          <div className="mb-3 flex flex-wrap items-end gap-3">
            <Champ label="Catégorie"><select className={`${inputCls} w-auto`} value={catDoc} onChange={(e) => setCatDoc(e.target.value)}>{CATEGORIES_DOCS_ACQUEREUR.map((c) => <option key={c}>{c}</option>)}</select></Champ>
            <label className={`cursor-pointer rounded-xl border-2 border-dashed border-slate-300 px-4 py-2 text-sm font-semibold text-slate-500 hover:border-copper hover:text-copper ${busy ? "opacity-50" : ""}`}>{busy ? "Envoi…" : "+ Ajouter PDF ou photo"}<input type="file" accept="application/pdf,image/*" multiple className="hidden" onChange={(e) => { void televerser(e.target.files); e.target.value = ""; }} /></label>
          </div>
          {d.pieces.length === 0 ? <p className="text-sm text-slate-400">Aucun document.</p> : (
            <table className="w-full text-left text-sm">
              <thead className="text-[11px] uppercase text-slate-400"><tr><th className="py-1">Nom</th><th>Type</th><th>Ajouté le</th><th></th></tr></thead>
              <tbody>{[...d.pieces].sort((a, b) => b.createdAt - a.createdAt).map((p) => (
                <tr key={p.fileId} className="border-t border-slate-100"><td className="py-1.5">📄 {p.nom}</td><td><span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">{p.categorie}</span></td><td className="text-xs text-slate-500">{dateFr(p.createdAt)}</td>
                  <td className="text-right whitespace-nowrap"><button onClick={() => void telechargerClientFile(d.id, p.fileId, p.nom)} className="mr-1 rounded px-2 py-0.5 text-xs text-slate-500 hover:bg-slate-100">⬇</button><button onClick={() => void suppDoc(p.fileId, p.nom)} className="rounded px-2 py-0.5 text-xs text-red-500 hover:bg-red-50">✕</button></td></tr>
              ))}</tbody>
            </table>
          )}
        </Section>

        {/* 5. Rapprochement estimation */}
        <RapprochementEstimation dossier={d} onOuvrir={onOuvrirEstimation} />

        {/* 6. Historique */}
        <Section titre="🕒 Historique & suivi" defautOuvert={false}>
          <AjoutEvenement onAdd={ajouterEvenement} />
          {(d.timeline ?? []).length === 0 ? <p className="mt-2 text-sm text-slate-400">Aucun évènement.</p> : (
            <ul className="mt-3 space-y-2">{(d.timeline ?? []).map((ev) => (
              <li key={ev.id} className="flex gap-2 text-sm"><span className="mt-0.5 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-slate-500">{TYPES_TIMELINE.find((t) => t.id === ev.type)?.label ?? ev.type}</span><div><div className="text-slate-800">{ev.texte}</div><div className="text-xs text-slate-400">{dateFr(ev.date)}{ev.auteur && ev.auteur !== "—" ? ` · ${ev.auteur}` : ""}</div></div></li>
            ))}</ul>
          )}
        </Section>
      </div>

      {/* Barre de sauvegarde flottante */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 px-4 py-3 backdrop-blur print:hidden">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3">
          <span className="text-xs text-slate-500">{dirty ? "Modifications non enregistrées" : "À jour"}{msg && <span className="ml-2 font-semibold text-copper">{msg}</span>}</span>
          <button onClick={() => void enregistrer()} disabled={saving || !dirty} className="rounded-lg bg-copper px-6 py-2 text-sm font-bold text-white transition hover:brightness-110 disabled:opacity-50">{saving ? "Enregistrement…" : "Enregistrer la fiche"}</button>
        </div>
      </div>
    </div>
  );
}

// Recalcule le résumé « bien » à partir de la 1re recherche (pour la liste)
function resumeDepuisRecherche(d: ClientDossier): string {
  const r = d.recherches?.[0];
  if (!r) return d.bien;
  const types = r.typesBien.join("/");
  return [types, r.villes.join(", "), r.budgetMax ? `≤ ${int.format(r.budgetMax)} €` : ""].filter(Boolean).join(" · ");
}

function AjoutEvenement({ onAdd }: { onAdd: (type: string, texte: string) => void }) {
  const [type, setType] = useState(TYPES_TIMELINE[0].id);
  const [texte, setTexte] = useState("");
  return (
    <div className="flex flex-wrap items-end gap-2">
      <select className={`${inputCls} w-auto`} value={type} onChange={(e) => setType(e.target.value)}>{TYPES_TIMELINE.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}</select>
      <input className={`${inputCls} min-w-[200px] flex-1`} value={texte} onChange={(e) => setTexte(e.target.value)} placeholder="Ex. Appel — recentre sa recherche sur Martigues" />
      <button type="button" onClick={() => { onAdd(type, texte); setTexte(""); }} className="rounded-lg bg-navy px-4 py-1.5 text-sm font-bold text-white hover:bg-navy-deep">Ajouter</button>
    </div>
  );
}

// Rapprochement estimation — rapprochement INVERSE : parmi les biens estimés
// par l'agence, ceux qui correspondent aux recherches de cet acquéreur. On
// évalue chaque bien contre TOUTES les recherches actives du dossier et on
// retient sa meilleure correspondance : changer d'onglet de recherche ne casse
// plus l'analyse, et un bien peut matcher n'importe laquelle des recherches.

interface BienMatch {
  id: string;
  nom: string;
  ville: string;
  prix: number | null;
  resume: string;
  negociateur: string;
  date: number;
  rechercheLabel: string;
  niveau: NiveauMatch;
  score: number;
  details: ResultatMatch["details"];
}

const BADGE_NIVEAU: Record<NiveauMatch, string> = {
  forte: "bg-emerald-100 text-emerald-700",
  interessante: "bg-amber-100 text-amber-700",
  possible: "bg-slate-100 text-slate-600",
};
const BORD_NIVEAU: Record<NiveauMatch, string> = {
  forte: "border-emerald-200",
  interessante: "border-amber-200",
  possible: "border-slate-200",
};

function resumeBien(typeBien: string, surface: number | null, nbPieces: number | null): string {
  const t = typeBien ? typeBien.charAt(0).toUpperCase() + typeBien.slice(1) : "Bien";
  return [t, surface != null ? `${surface} m²` : null, nbPieces != null ? `${nbPieces} p.` : null].filter(Boolean).join(" · ");
}

function RapprochementEstimation({ dossier, onOuvrir }: { dossier: ClientDossier; onOuvrir?: (id: string) => void }) {
  const [etat, setEtat] = useState<"idle" | "chargement" | "pret">(
    () => ((dossier.recherches ?? []).some((r) => r.actif !== false) ? "chargement" : "idle"),
  );
  const [biens, setBiens] = useState<BienMatch[]>([]);
  const [erreur, setErreur] = useState<string | null>(null);
  const [detail, setDetail] = useState<string | null>(null);

  const recherchesActives = (dossier.recherches ?? []).filter((r) => r.actif !== false);
  const aucuneRecherche = recherchesActives.length === 0;

  const analyser = async () => {
    setEtat("chargement"); setErreur(null); setDetail(null);
    try {
      const metas = await listEstimations();
      // On exclut les estimations qui ne sont pas des projets de vente
      // (donation, succession, divorce, valeur bancaire…) : elles ne doivent
      // pas ressortir dans les rapprochements acquéreurs.
      const cibles = metas.filter((m) => motifRapprochable(m.motif)).slice(0, 60); // plus récentes d'abord
      const out: BienMatch[] = [];
      let i = 0;
      // Chargement en parallèle borné (6 à la fois) : rapide sans saturer.
      const worker = async () => {
        while (i < cibles.length) {
          const m = cibles[i++];
          const full = await getEstimation(m.id).catch(() => null);
          if (!full?.input) continue;
          const bien = bienDepuisEstimation(full.input, full.result?.report);
          let best: { r: (typeof recherchesActives)[number]; res: ResultatMatch } | null = null;
          for (const r of recherchesActives) {
            const res = scorerRecherche(bien, r);
            if (res.niveau && (!best || res.score > best.res.score)) best = { r, res };
          }
          if (best && best.res.niveau) {
            out.push({
              id: m.id, nom: m.bien || m.client || "Bien estimé",
              ville: bien.ville || m.ville, prix: bien.prix,
              resume: resumeBien(bien.typeBien, bien.surface, bien.nbPieces),
              negociateur: m.negociateur, date: m.createdAt,
              rechercheLabel: best.r.libelle || "Recherche",
              niveau: best.res.niveau, score: best.res.score, details: best.res.details,
            });
          }
        }
      };
      await Promise.all(Array.from({ length: 6 }, worker));
      out.sort((a, b) => b.score - a.score);
      setBiens(out); setEtat("pret");
    } catch {
      setErreur("Impossible de charger les estimations (déverrouillez l'historique des estimations).");
      setEtat("idle");
    }
  };

  // Rapprochement AUTOMATIQUE à l'ouverture de la fiche : les biens estimés
  // correspondants ressortent directement, sans clic. (Se relance si on change
  // de dossier.) L'historique des estimations doit être déverrouillé.
  useEffect(() => {
    if (!aucuneRecherche) void analyser();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dossier.id]);

  const plusieurs = recherchesActives.length > 1;

  return (
    <Section titre="🔗 Estimations correspondantes" defautOuvert>
      <p className="mb-3 text-xs text-slate-500">
        Parmi les biens estimés par l&apos;agence, ceux qui correspondent {plusieurs ? "à l'une des recherches actives" : "à la recherche"} de ce client. Cliquez sur <b>« Ouvrir le dossier »</b> pour consulter l&apos;estimation complète.
      </p>

      {aucuneRecherche ? (
        <p className="text-sm text-slate-400">Renseignez d&apos;abord une recherche active (villes, budget, type de bien) pour lancer le rapprochement.</p>
      ) : etat === "idle" ? (
        <div>
          <button type="button" onClick={() => void analyser()} className="rounded-lg bg-navy px-4 py-2 text-sm font-bold text-white hover:bg-navy-deep">Lancer le rapprochement</button>
          {erreur && <p className="mt-2 text-sm text-red-600">{erreur}</p>}
        </div>
      ) : etat === "chargement" ? (
        <p className="text-sm text-slate-400">Analyse des biens estimés de l&apos;agence…</p>
      ) : biens.length === 0 ? (
        <div>
          <p className="text-sm text-slate-400">Aucun bien estimé ne correspond suffisamment aux critères pour l&apos;instant.</p>
          <button type="button" onClick={() => void analyser()} className="mt-3 text-xs font-semibold text-copper hover:underline">↻ Relancer l&apos;analyse</button>
        </div>
      ) : (
        <div>
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">{biens.length} bien{biens.length > 1 ? "s" : ""} correspondant{biens.length > 1 ? "s" : ""}</span>
            <button type="button" onClick={() => void analyser()} className="text-xs font-semibold text-copper hover:underline">↻ Actualiser</button>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            {biens.map((b) => (
              <div key={b.id} className={`rounded-xl border ${BORD_NIVEAU[b.niveau]} p-3`}>
                <div className="flex items-start justify-between gap-2">
                  <span className="font-semibold text-navy">{b.nom}</span>
                  <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-bold ${BADGE_NIVEAU[b.niveau]}`}>{b.score}%</span>
                </div>
                <div className="mt-0.5 text-xs text-slate-500">{[b.ville, b.resume, eur(b.prix)].filter(Boolean).join(" · ")}</div>
                <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-400">
                  <span className={`font-semibold ${b.niveau === "forte" ? "text-emerald-600" : b.niveau === "interessante" ? "text-amber-600" : "text-slate-500"}`}>{NIVEAUX[b.niveau].label}</span>
                  {plusieurs && <span>· {b.rechercheLabel}</span>}
                  {b.negociateur && <span>· {b.negociateur}</span>}
                  <span>· estimé le {dateFr(b.date)}</span>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  {onOuvrir && (
                    <button type="button" onClick={() => onOuvrir(b.id)} className="rounded-lg bg-navy px-3 py-1.5 text-[11px] font-bold text-white transition hover:bg-navy-deep">
                      📄 Ouvrir le dossier
                    </button>
                  )}
                  <button type="button" onClick={() => setDetail(detail === b.id ? null : b.id)} className="text-[11px] font-semibold text-copper hover:underline">
                    {detail === b.id ? "Masquer le détail" : "Pourquoi ce bien ?"}
                  </button>
                </div>
                {detail === b.id && (
                  <div className="mt-2 flex flex-wrap gap-1">
                    {b.details.map((c) => (
                      <span key={c.cle} className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${c.etat === "ok" ? "bg-emerald-50 text-emerald-700" : c.etat === "partiel" ? "bg-amber-50 text-amber-700" : "bg-red-50 text-red-600"}`} title={c.label}>
                        {c.texte}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </Section>
  );
}
