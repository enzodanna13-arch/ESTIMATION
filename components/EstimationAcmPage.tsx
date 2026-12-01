"use client";

import { useMemo, useState } from "react";
import { NEGOCIATEURS, telNegociateurFormate, emailNegociateur } from "@/lib/equipe";
import BalanceAcm from "@/components/BalanceAcm";
import EstimationAcmDossier from "@/components/EstimationAcmDossier";
import {
  bienAcmVide, calcEquilibre, prixM2De, parseAcm, EXTERIEURS_ACM, TYPES_BIEN_ACM,
  type BienAcm, type Comparable, type Cote,
} from "@/lib/acmEstimation";

const euro = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
const m2fmt = (n: number) => `${new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 }).format(Math.round(n))} €/m²`;
const inputCls = "w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm focus:border-copper focus:outline-none";
const rid = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

export default function EstimationAcmPage({ onRetour }: { onRetour: () => void }) {
  const [bien, setBien] = useState<BienAcm>(() => bienAcmVide());
  const [comps, setComps] = useState<Comparable[]>([]);
  const [importTexte, setImportTexte] = useState("");
  const [importOuvert, setImportOuvert] = useState(false);
  const [refSecteur, setRefSecteur] = useState<{ bas?: number; moyen?: number; haut?: number } | null>(null);
  const [refClaude, setRefClaude] = useState<{ bas?: number; optimal?: number; haut?: number } | null>(null);
  const [msg, setMsg] = useState("");
  const [vue, setVue] = useState<"saisie" | "dossier">("saisie");

  const setB = (champs: Partial<BienAcm>) => setBien((b) => ({ ...b, ...champs }));
  const choisirNego = (nom: string) => setB({ negociateur: nom, negociateurTel: telNegociateurFormate(nom) ?? "", negociateurEmail: emailNegociateur(nom) });
  const toggleExt = (e: string) => setB({ exterieurs: bien.exterieurs.includes(e) ? bien.exterieurs.filter((x) => x !== e) : [...bien.exterieurs, e] });

  const majComp = (id: string, champs: Partial<Comparable>) => setComps((cs) => cs.map((c) => (c.id === id ? { ...c, ...champs } : c)));
  const retirer = (id: string) => setComps((cs) => cs.filter((c) => c.id !== id));
  const ajouter = (cote: Cote) => setComps((cs) => [...cs, { id: rid(), source: "manuel", libelle: "", prix: null, surface: null, prixM2Saisi: null, cote, poids: 3 }]);

  const importer = () => {
    const acm = parseAcm(importTexte);
    if (!acm) { setMsg("Bloc ACM introuvable ou illisible. Collez le texte entre ===ACM-IMPORT-DEBUT=== et ===ACM-IMPORT-FIN===."); return; }
    if (acm.bien) setB({
      adresse: acm.bien.adresse || bien.adresse, codePostal: acm.bien.codePostal || bien.codePostal, ville: acm.bien.ville || bien.ville,
      typeBien: acm.bien.typeBien || bien.typeBien, surface: acm.bien.surface ?? bien.surface, pieces: acm.bien.pieces ?? bien.pieces,
      chambres: acm.bien.chambres ?? bien.chambres, dpe: acm.bien.dpe || bien.dpe,
    });
    const nouveaux: Comparable[] = [];
    for (const v of acm.dvf ?? []) nouveaux.push({ id: rid(), source: "dvf", libelle: [v.date, v.adresse].filter(Boolean).join(" · ") || "Vente DVF", prix: v.prix ?? null, surface: v.surface ?? null, prixM2Saisi: v.prixM2 ?? null, cote: "bas", poids: 3, url: v.url });
    for (const a of acm.annonces ?? []) nouveaux.push({ id: rid(), source: "annonce", libelle: a.titre || "Annonce en ligne", prix: a.prix ?? null, surface: a.surface ?? null, prixM2Saisi: a.prixM2 ?? null, cote: "haut", poids: 3, descriptif: a.descriptif, photo: a.photo, url: a.url });
    setComps((cs) => [...cs, ...nouveaux]);
    setRefSecteur(acm.prixM2Secteur ?? null);
    setRefClaude(acm.fourchette ?? null);
    setMsg(`✓ ${nouveaux.length} comparable(s) importé(s) (${(acm.dvf ?? []).length} DVF, ${(acm.annonces ?? []).length} annonces).`);
    setImportTexte(""); setImportOuvert(false);
  };

  const compsBas = comps.filter((c) => c.cote === "bas");
  const compsHaut = comps.filter((c) => c.cote === "haut");
  const calc = useMemo(() => calcEquilibre(bien.surface, compsBas, compsHaut), [bien.surface, compsBas, compsHaut]);

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-navy">⚖️ Estimation ACM — balance</h2>
          <p className="text-sm text-slate-500">Saisie complète du bien + comparables (ou import ACM), balance à deux plateaux, et dossier CENTURY 21.</p>
        </div>
        <button onClick={onRetour} className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-600 hover:bg-slate-100">← Retour</button>
      </div>

      <div className="mb-5 flex gap-1 border-b border-slate-200">
        {([["saisie", "✏️ Saisie & balance"], ["dossier", "📄 Dossier"]] as const).map(([v, t]) => (
          <button key={v} onClick={() => setVue(v)} className={`px-4 py-2 text-sm font-semibold ${vue === v ? "border-b-2 border-copper text-copper" : "text-slate-500 hover:text-slate-700"}`}>{t}</button>
        ))}
      </div>

      {vue === "dossier" ? (
        <EstimationAcmDossier bien={bien} comps={comps} calc={calc} />
      ) : (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,420px)]">
          <div className="space-y-5">
            {/* Client & négociateur */}
            <Section titre="Client & négociateur (couverture du dossier)">
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                <L label="Civilité"><select className={inputCls} value={bien.clientCivilite} onChange={(e) => setB({ clientCivilite: e.target.value })}><option value="">—</option>{["M.", "Mme", "M. et Mme", "Indivision", "SCI"].map((c) => <option key={c}>{c}</option>)}</select></L>
                <L label="Prénom client"><input className={inputCls} value={bien.clientPrenom} onChange={(e) => setB({ clientPrenom: e.target.value })} /></L>
                <L label="Nom client"><input className={inputCls} value={bien.clientNom} onChange={(e) => setB({ clientNom: e.target.value })} /></L>
                <L label="Négociateur"><select className={inputCls} value={bien.negociateur} onChange={(e) => choisirNego(e.target.value)}><option value="">—</option>{NEGOCIATEURS.map((n) => <option key={n}>{n}</option>)}</select></L>
                <L label="Tél négociateur"><input className={inputCls} value={bien.negociateurTel} onChange={(e) => setB({ negociateurTel: e.target.value })} /></L>
                <L label="Email négociateur"><input className={inputCls} value={bien.negociateurEmail} onChange={(e) => setB({ negociateurEmail: e.target.value })} /></L>
              </div>
            </Section>

            {/* Localisation */}
            <Section titre="Localisation">
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                <L label="Adresse" className="sm:col-span-2"><input className={inputCls} value={bien.adresse} onChange={(e) => setB({ adresse: e.target.value })} /></L>
                <L label="Code postal"><input className={inputCls} value={bien.codePostal} onChange={(e) => setB({ codePostal: e.target.value })} /></L>
                <L label="Ville"><input className={inputCls} value={bien.ville} onChange={(e) => setB({ ville: e.target.value })} /></L>
                <L label="Quartier / secteur" className="sm:col-span-2"><input className={inputCls} value={bien.quartier} onChange={(e) => setB({ quartier: e.target.value })} /></L>
              </div>
            </Section>

            {/* Caractéristiques */}
            <Section titre="Caractéristiques">
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                <L label="Type"><select className={inputCls} value={bien.typeBien} onChange={(e) => setB({ typeBien: e.target.value })}>{TYPES_BIEN_ACM.map((t) => <option key={t} value={t}>{t}</option>)}</select></L>
                <L label="Surface habitable (m²) ★"><input type="number" className={inputCls} value={bien.surface ?? ""} onChange={(e) => setB({ surface: e.target.value ? Number(e.target.value) : null })} /></L>
                <L label="Surface terrain (m²)"><input type="number" className={inputCls} value={bien.surfaceTerrain ?? ""} onChange={(e) => setB({ surfaceTerrain: e.target.value ? Number(e.target.value) : null })} /></L>
                <L label="Année construction"><input className={inputCls} value={bien.anneeConstruction} onChange={(e) => setB({ anneeConstruction: e.target.value })} /></L>
                <L label="Pièces"><input type="number" className={inputCls} value={bien.pieces ?? ""} onChange={(e) => setB({ pieces: e.target.value ? Number(e.target.value) : null })} /></L>
                <L label="Chambres"><input type="number" className={inputCls} value={bien.chambres ?? ""} onChange={(e) => setB({ chambres: e.target.value ? Number(e.target.value) : null })} /></L>
                <L label="Salles de bain"><input type="number" className={inputCls} value={bien.sallesDeBain ?? ""} onChange={(e) => setB({ sallesDeBain: e.target.value ? Number(e.target.value) : null })} /></L>
                <L label="Étage / niveaux"><input className={inputCls} value={bien.etage} onChange={(e) => setB({ etage: e.target.value })} placeholder="2e / RDC / R+1…" /></L>
              </div>
            </Section>

            {/* État & énergie */}
            <Section titre="État & énergie">
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                <L label="DPE"><input className={inputCls} value={bien.dpe} onChange={(e) => setB({ dpe: e.target.value.toUpperCase().slice(0, 1) })} /></L>
                <L label="GES"><input className={inputCls} value={bien.ges} onChange={(e) => setB({ ges: e.target.value.toUpperCase().slice(0, 1) })} /></L>
                <L label="Chauffage"><input className={inputCls} value={bien.chauffage} onChange={(e) => setB({ chauffage: e.target.value })} placeholder="Gaz / PAC / élec…" /></L>
                <L label="État général"><input className={inputCls} value={bien.etat} onChange={(e) => setB({ etat: e.target.value })} placeholder="bon / à rafraîchir…" /></L>
                <L label="Travaux à prévoir" className="sm:col-span-2 lg:col-span-4"><input className={inputCls} value={bien.travaux} onChange={(e) => setB({ travaux: e.target.value })} placeholder="ex. réfection SdB, peintures…" /></L>
              </div>
            </Section>

            {/* Atouts & environnement */}
            <Section titre="Atouts & environnement">
              <div className="mb-2 flex flex-wrap gap-3 text-sm text-slate-600">
                {EXTERIEURS_ACM.map((e) => <label key={e} className="flex items-center gap-1.5"><input type="checkbox" checked={bien.exterieurs.includes(e)} onChange={() => toggleExt(e)} /> {e}</label>)}
                <label className="flex items-center gap-1.5"><input type="checkbox" checked={bien.ascenseur} onChange={(e) => setB({ ascenseur: e.target.checked })} /> ascenseur</label>
                <label className="flex items-center gap-1.5"><input type="checkbox" checked={bien.cave} onChange={(e) => setB({ cave: e.target.checked })} /> cave</label>
              </div>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                <L label="Exposition"><input className={inputCls} value={bien.exposition} onChange={(e) => setB({ exposition: e.target.value })} placeholder="Sud, Est…" /></L>
                <L label="Stationnement"><input className={inputCls} value={bien.stationnement} onChange={(e) => setB({ stationnement: e.target.value })} placeholder="Garage / parking / aucun" /></L>
                <L label="Vue"><input className={inputCls} value={bien.vue} onChange={(e) => setB({ vue: e.target.value })} placeholder="Mer, canal, dégagée…" /></L>
                <L label="Luminosité"><input className={inputCls} value={bien.luminosite} onChange={(e) => setB({ luminosite: e.target.value })} /></L>
                <L label="Cuisine"><input className={inputCls} value={bien.cuisine} onChange={(e) => setB({ cuisine: e.target.value })} placeholder="équipée, ouverte…" /></L>
                <L label="Menuiseries"><input className={inputCls} value={bien.menuiseries} onChange={(e) => setB({ menuiseries: e.target.value })} placeholder="double vitrage PVC…" /></L>
                <L label="Mitoyenneté"><input className={inputCls} value={bien.mitoyennete} onChange={(e) => setB({ mitoyennete: e.target.value })} /></L>
                <L label="Environnement"><input className={inputCls} value={bien.environnement} onChange={(e) => setB({ environnement: e.target.value })} placeholder="calme, commerces…" /></L>
                <L label="Équipements" className="sm:col-span-2"><input className={inputCls} value={bien.equipements} onChange={(e) => setB({ equipements: e.target.value })} placeholder="clim, piscine, alarme… (séparés par des virgules)" /></L>
                <L label="Dépendances" className="sm:col-span-2"><input className={inputCls} value={bien.dependances} onChange={(e) => setB({ dependances: e.target.value })} placeholder="garage 15 m², cave 8 m²…" /></L>
              </div>
            </Section>

            {/* Charges */}
            <Section titre="Charges & fiscalité">
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                <L label="Charges copro (€/an)"><input type="number" className={inputCls} value={bien.chargesCopro ?? ""} onChange={(e) => setB({ chargesCopro: e.target.value ? Number(e.target.value) : null })} /></L>
                <L label="Taxe foncière (€/an)"><input type="number" className={inputCls} value={bien.taxeFonciere ?? ""} onChange={(e) => setB({ taxeFonciere: e.target.value ? Number(e.target.value) : null })} /></L>
              </div>
            </Section>

            {/* Description & argumentaire */}
            <Section titre="Description & argumentaire (dossier)">
              <div className="grid gap-2">
                <L label="Positionnement marché (chapeau de la synthèse)"><input className={inputCls} value={bien.positionnement} onChange={(e) => setB({ positionnement: e.target.value })} placeholder="ex. Bien recherché dans un secteur tendu…" /></L>
                <L label="Description du bien"><textarea rows={3} className={inputCls} value={bien.description} onChange={(e) => setB({ description: e.target.value })} /></L>
                <div className="grid gap-2 sm:grid-cols-2">
                  <L label="Points valorisants (un par ligne)"><textarea rows={3} className={inputCls} value={bien.pointsForts} onChange={(e) => setB({ pointsForts: e.target.value })} /></L>
                  <L label="Points de vigilance (un par ligne)"><textarea rows={3} className={inputCls} value={bien.pointsFaibles} onChange={(e) => setB({ pointsFaibles: e.target.value })} /></L>
                </div>
                <L label="Spécificités (développées dans le dossier)"><textarea rows={2} className={inputCls} value={bien.specificites} onChange={(e) => setB({ specificites: e.target.value })} /></L>
                <L label="Commentaires / notes"><textarea rows={2} className={inputCls} value={bien.commentaires} onChange={(e) => setB({ commentaires: e.target.value })} /></L>
              </div>
            </Section>

            {/* Comparables */}
            <section className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-700">Comparables</h3>
                <button onClick={() => setImportOuvert((o) => !o)} className="rounded-lg border border-copper/50 bg-copper/5 px-3 py-1 text-xs font-semibold text-copper hover:bg-copper/10">📥 {importOuvert ? "Fermer" : "Importer l'étude ACM"}</button>
              </div>
              {importOuvert && (
                <div className="mt-3">
                  <p className="mb-1 text-xs text-slate-500">Collez le bloc du Projet Claude (entre <code>===ACM-IMPORT-DEBUT===</code> et <code>===ACM-IMPORT-FIN===</code>).</p>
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
              <div className="mt-4 grid gap-4 md:grid-cols-2">
                <PlateauTable titre="Plateau BAS — ventes DVF / vente rapide" couleur="emerald" comps={compsBas} onAdd={() => ajouter("bas")} onMaj={majComp} onRetirer={retirer} />
                <PlateauTable titre="Plateau HAUT — prix affichés / haut de gamme" couleur="amber" comps={compsHaut} onAdd={() => ajouter("haut")} onMaj={majComp} onRetirer={retirer} />
              </div>
            </section>
          </div>

          {/* Balance + résultat */}
          <div className="lg:sticky lg:top-4 lg:self-start">
            <section className="rounded-xl border border-slate-200 bg-white p-4">
              <h3 className="mb-2 text-sm font-bold text-slate-700">La balance</h3>
              <BalanceAcm ratio={calc.ratio} vBas={calc.vBas} vHaut={calc.vHaut} pBas={calc.pBas} pHaut={calc.pHaut} nBas={calc.nBas} nHaut={calc.nHaut} />
              <div className="mt-4 rounded-xl bg-navy p-4 text-center text-white">
                <div className="text-xs uppercase tracking-wide text-white/60">Prix d&apos;équilibre conseillé</div>
                <div className="text-3xl font-bold">{calc.prix != null ? euro.format(calc.prix) : "—"}</div>
                {calc.prixM2 != null && <div className="text-sm text-white/70">{m2fmt(calc.prixM2)}{bien.surface ? ` · ${bien.surface} m²` : ""}</div>}
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2 text-center text-sm">
                <div className="rounded-lg bg-emerald-50 p-2"><div className="text-[11px] uppercase text-emerald-600">Fourchette basse</div><div className="font-bold text-slate-800">{calc.prixBas != null ? euro.format(calc.prixBas) : "—"}</div></div>
                <div className="rounded-lg bg-amber-50 p-2"><div className="text-[11px] uppercase text-amber-600">Fourchette haute</div><div className="font-bold text-slate-800">{calc.prixHaut != null ? euro.format(calc.prixHaut) : "—"}</div></div>
              </div>
              {!bien.surface && <p className="mt-2 text-center text-xs text-amber-600">★ Renseignez la surface pour obtenir un prix.</p>}
              {comps.length === 0 && <p className="mt-2 text-center text-xs text-slate-400">Ajoutez des comparables pour faire pencher la balance.</p>}
              <button onClick={() => setVue("dossier")} className="mt-4 w-full rounded-lg bg-copper px-3 py-2 text-sm font-bold text-white hover:brightness-110">📄 Voir le dossier</button>
            </section>
          </div>
        </div>
      )}
    </div>
  );
}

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

function Section({ titre, children }: { titre: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4">
      <h3 className="mb-3 text-sm font-bold text-slate-700">{titre}</h3>
      {children}
    </section>
  );
}

function L({ label, children, className = "" }: { label: string; children: React.ReactNode; className?: string }) {
  return <label className={`block ${className}`}><span className="mb-1 block text-xs font-semibold text-slate-600">{label}</span>{children}</label>;
}
