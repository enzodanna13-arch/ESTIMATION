"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { NEGOCIATEURS, telNegociateurFormate, emailNegociateur } from "@/lib/equipe";
import { listDossiersAcm, getDossierAcm, saveDossierAcm, deleteDossierAcm, type DossierAcmMeta } from "@/lib/acmStore";
import BalanceAcm from "@/components/BalanceAcm";
import EstimationAcmDossier from "@/components/EstimationAcmDossier";
import {
  bienAcmVide, calcEquilibre, prixM2De, parseAcm, genererFiche, parCategorie,
  EXTERIEURS_ACM, TYPES_BIEN_ACM, CATS,
  OPT_DPE, OPT_NIVEAUX, OPT_WC, OPT_CHAUFFAGE, OPT_EAU_CHAUDE, OPT_ASSAINISSEMENT, OPT_ETAT,
  OPT_EXPOSITION, OPT_STATIONNEMENT, OPT_VUE, OPT_LUMINOSITE, OPT_CUISINE, OPT_MENUISERIES,
  OPT_MITOYENNETE, OPT_SECURITE, OPT_ENVIRONNEMENT,
  type BienAcm, type Comparable, type CatComp,
} from "@/lib/acmEstimation";

const euro = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
const m2fmt = (n: number) => `${new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 }).format(Math.round(n))} €/m²`;
const inputCls = "w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm focus:border-copper focus:outline-none";
const rid = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

const ETAPES = [
  { n: 1, t: "Client & négociateur", i: "👤" },
  { n: 2, t: "Localisation", i: "📍" },
  { n: 3, t: "Caractéristiques", i: "🏠" },
  { n: 4, t: "État & énergie", i: "⚡" },
  { n: 5, t: "Atouts & environnement", i: "✨" },
  { n: 6, t: "Charges & copropriété", i: "📑" },
  { n: 7, t: "Photos du bien", i: "📷" },
  { n: 8, t: "Description & argumentaire", i: "📝" },
  { n: 9, t: "Étude de marché & balance", i: "⚖️" },
];

async function fichierVersDataUrl(file: File): Promise<string> {
  // Les photos iPhone (HEIC/HEIF) ne sont décodées ni par Chrome ni par
  // Firefox : on les convertit d'abord en JPEG côté navigateur.
  let source: Blob = file;
  const estHeic = /image\/(heic|heif)/i.test(file.type) || /\.(heic|heif)$/i.test(file.name);
  if (estHeic) {
    const mod = await import("heic2any");
    const heic2any = (mod.default ?? mod) as (o: { blob: Blob; toType?: string; quality?: number }) => Promise<Blob | Blob[]>;
    const out = await heic2any({ blob: file, toType: "image/jpeg", quality: 0.82 });
    source = Array.isArray(out) ? out[0] : out;
  }

  // Décodage : createImageBitmap (rapide, gère l'orientation EXIF) puis, en
  // repli, un <img> qui utilise le décodeur natif du navigateur.
  let bitmap: ImageBitmap | null = null;
  try { bitmap = await createImageBitmap(source); } catch { bitmap = null; }
  let objUrl: string | null = null;
  try {
    let dessin: CanvasImageSource, w: number, h: number;
    if (bitmap) { dessin = bitmap; w = bitmap.width; h = bitmap.height; }
    else {
      objUrl = URL.createObjectURL(source);
      const img = await new Promise<HTMLImageElement>((res, rej) => {
        const im = new Image();
        im.onload = () => res(im);
        im.onerror = () => rej(new Error("décodage image impossible"));
        im.src = objUrl as string;
      });
      dessin = img; w = img.naturalWidth; h = img.naturalHeight;
    }
    if (!w || !h) throw new Error("image vide");
    const scale = Math.min(1, 1400 / Math.max(w, h));
    const dw = Math.max(1, Math.round(w * scale)), dh = Math.max(1, Math.round(h * scale));
    const canvas = document.createElement("canvas"); canvas.width = dw; canvas.height = dh;
    const ctx = canvas.getContext("2d"); if (!ctx) throw new Error("canvas");
    ctx.drawImage(dessin, 0, 0, dw, dh);
    return canvas.toDataURL("image/jpeg", 0.8);
  } finally {
    if (bitmap) bitmap.close();
    if (objUrl) URL.revokeObjectURL(objUrl);
  }
}

export default function EstimationAcmPage({ onRetour, dossierInitial }: { onRetour: () => void; dossierInitial?: string | null }) {
  const [bien, setBien] = useState<BienAcm>(() => bienAcmVide());
  const [comps, setComps] = useState<Comparable[]>([]);
  const [importTexte, setImportTexte] = useState("");
  const [importOuvert, setImportOuvert] = useState(false);
  const [ficheOuverte, setFicheOuverte] = useState(false);
  const [refSecteur, setRefSecteur] = useState<{ bas?: number; moyen?: number; haut?: number } | null>(null);
  const [refClaude, setRefClaude] = useState<{ bas?: number; optimal?: number; haut?: number } | null>(null);
  const [msg, setMsg] = useState("");
  const [vue, setVue] = useState<"saisie" | "dossier">("saisie");
  const [etape, setEtape] = useState(1);
  const photoRef = useRef<HTMLInputElement>(null);

  // --- Enregistrement AUTOMATIQUE des dossiers (partagé équipe) ---
  const [dossierId, setDossierId] = useState<string | null>(null);
  const [dossiers, setDossiers] = useState<DossierAcmMeta[]>([]);
  const [dossiersOuvert, setDossiersOuvert] = useState(false);
  const [autoStatut, setAutoStatut] = useState<"" | "saving" | "saved" | "error">("");

  // Refs : toujours lire la dernière valeur dans la sauvegarde différée.
  const bienRef = useRef(bien); bienRef.current = bien;
  const compsRef = useRef(comps); compsRef.current = comps;
  const dossierIdRef = useRef<string | null>(null);
  const sauvEnCours = useRef(false);
  const encoreSale = useRef(false);
  const sauteProchaine = useRef(true); // ignore le 1er rendu + juste après charger/nouveau

  const rafraichirDossiers = () => { listDossiersAcm().then(setDossiers).catch(() => {}); };
  useEffect(() => { rafraichirDossiers(); }, []);

  const contenuOk = () => {
    const b = bienRef.current;
    return Boolean(b.clientNom || b.adresse || b.ville || b.surface || compsRef.current.length > 0);
  };

  const sauvegarder = async (): Promise<void> => {
    // On ne crée pas de dossier vide ; une fois créé, on met à jour à chaque changement.
    if (!dossierIdRef.current && !contenuOk()) return;
    if (sauvEnCours.current) { encoreSale.current = true; return; }
    sauvEnCours.current = true;
    setAutoStatut("saving");
    try {
      const d = await saveDossierAcm({ id: dossierIdRef.current ?? undefined, bien: bienRef.current, comps: compsRef.current });
      if (d) { dossierIdRef.current = d.id; setDossierId(d.id); setAutoStatut("saved"); rafraichirDossiers(); }
    } catch {
      setAutoStatut("error");
    } finally {
      sauvEnCours.current = false;
      if (encoreSale.current) { encoreSale.current = false; void sauvegarder(); }
    }
  };

  // Anti-rebond : 1,2 s après la dernière modification du bien ou des comparables.
  useEffect(() => {
    if (sauteProchaine.current) { sauteProchaine.current = false; return; }
    if (!dossierIdRef.current && !contenuOk()) return;
    const t = setTimeout(() => { void sauvegarder(); }, 1200);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bien, comps]);

  const chargerDossier = async (id: string) => {
    const d = await getDossierAcm(id);
    if (!d) { setMsg("⚠️ Dossier introuvable."); return; }
    sauteProchaine.current = true;
    setBien(d.bien); setComps(d.comps);
    dossierIdRef.current = d.id; setDossierId(d.id); setAutoStatut("saved");
    setRefSecteur(null); setRefClaude(null);
    setDossiersOuvert(false); setVue("saisie"); setEtape(1);
    setMsg(`📂 Dossier « ${d.reference} » chargé.`);
  };

  const supprimerDossier = async (id: string, label: string) => {
    if (typeof window !== "undefined" && !window.confirm(`Supprimer le dossier « ${label} » ? Cette action est définitive.`)) return;
    const ok = await deleteDossierAcm(id);
    if (ok) {
      if (dossierIdRef.current === id) { dossierIdRef.current = null; setDossierId(null); setAutoStatut(""); }
      rafraichirDossiers(); setMsg("🗑️ Dossier supprimé.");
    } else setMsg("⚠️ Suppression impossible.");
  };

  const nouveauDossier = () => {
    if (typeof window !== "undefined" && contenuOk() && !window.confirm("Démarrer un nouveau dossier ? Le dossier en cours reste enregistré ; vous repartez d'une fiche vierge.")) return;
    sauteProchaine.current = true;
    setBien(bienAcmVide()); setComps([]);
    dossierIdRef.current = null; setDossierId(null); setAutoStatut("");
    setRefSecteur(null); setRefClaude(null);
    setImportTexte(""); setImportOuvert(false); setEtape(1);
    setMsg("✨ Nouveau dossier.");
  };

  // Ouverture directe d'un dossier depuis l'historique des estimations.
  useEffect(() => {
    if (dossierInitial) void chargerDossier(dossierInitial);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dossierInitial]);

  const setB = (champs: Partial<BienAcm>) => setBien((b) => ({ ...b, ...champs }));
  const choisirNego = (nom: string) => setB({ negociateur: nom, negociateurTel: telNegociateurFormate(nom) ?? "", negociateurEmail: emailNegociateur(nom) });
  const toggleExt = (e: string) => setB({ exterieurs: bien.exterieurs.includes(e) ? bien.exterieurs.filter((x) => x !== e) : [...bien.exterieurs, e] });

  const majComp = (id: string, champs: Partial<Comparable>) => setComps((cs) => cs.map((c) => (c.id === id ? { ...c, ...champs } : c)));
  const retirer = (id: string) => setComps((cs) => cs.filter((c) => c.id !== id));
  // Poids par défaut : on cale l'estimation sur le MARCHÉ AFFICHÉ (À vendre),
  // les ventes DVF servant de plancher de réalité → À vendre = 2× les Vendus.
  const poidsDefaut = (cat: CatComp) => (cat === "avendre" ? 4 : cat === "vendu" ? 2 : 3);
  const ajouter = (categorie: CatComp) => setComps((cs) => [...cs, { id: rid(), categorie, libelle: "", prix: null, surface: null, prixM2Saisi: null, poids: poidsDefaut(categorie) }]);

  const ajouterPhotos = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setMsg("⏳ Ajout des photos…");
    const urls: string[] = [];
    let echecs = 0;
    for (const f of Array.from(files)) {
      // Certains formats (HEIC iPhone) arrivent avec un type MIME vide : on
      // reconnaît aussi par l'extension pour ne pas les écarter à tort.
      const estImage = f.type.startsWith("image/") || /\.(jpe?g|png|webp|gif|bmp|tiff?|heic|heif|avif)$/i.test(f.name);
      if (!estImage) continue;
      try { urls.push(await fichierVersDataUrl(f)); } catch { echecs++; }
    }
    if (urls.length) setB({ photos: [...bien.photos, ...urls] });
    if (echecs > 0) setMsg(`⚠️ ${echecs} photo(s) non ajoutée(s) : format non pris en charge par le navigateur. Réessaie en JPEG ou PNG.`);
    else if (urls.length) setMsg(`✓ ${urls.length} photo(s) ajoutée(s).`);
    else setMsg("Aucune photo reconnue dans la sélection.");
    if (photoRef.current) photoRef.current.value = "";
  };

  const telechargerPhotosBien = () => {
    if (typeof document === "undefined") return;
    const base = (bien.clientNom || bien.ville || "bien").replace(/[^a-z0-9]/gi, "_");
    bien.photos.forEach((url, i) => {
      setTimeout(() => {
        const a = document.createElement("a");
        a.href = url; a.download = `${base}-photo-${i + 1}.jpg`;
        document.body.appendChild(a); a.click(); a.remove();
      }, i * 250);
    });
  };

  const importer = () => {
    const acm = parseAcm(importTexte);
    if (!acm) { setMsg("Bloc ACM introuvable ou illisible. Collez le texte entre ===ACM-IMPORT-DEBUT=== et ===ACM-IMPORT-FIN===."); return; }
    if (acm.bien) setB({
      adresse: acm.bien.adresse || bien.adresse, codePostal: acm.bien.codePostal || bien.codePostal, ville: acm.bien.ville || bien.ville,
      typeBien: acm.bien.typeBien || bien.typeBien, surface: acm.bien.surface ?? bien.surface, pieces: acm.bien.pieces ?? bien.pieces,
      chambres: acm.bien.chambres ?? bien.chambres, dpe: acm.bien.dpe || bien.dpe,
    });
    const n: Comparable[] = [];
    for (const v of acm.dvf ?? []) n.push({ id: rid(), categorie: "vendu", libelle: [v.date, v.adresse].filter(Boolean).join(" · ") || "Vente DVF", prix: v.prix ?? null, surface: v.surface ?? null, prixM2Saisi: v.prixM2 ?? null, poids: poidsDefaut("vendu"), url: v.url });
    for (const a of (acm.aVendre ?? acm.annonces ?? [])) n.push({ id: rid(), categorie: "avendre", libelle: a.titre || "Annonce en ligne", prix: a.prix ?? null, surface: a.surface ?? null, prixM2Saisi: a.prixM2 ?? null, poids: poidsDefaut("avendre"), descriptif: a.descriptif, photo: a.photo, url: a.url });
    for (const i of acm.invendus ?? []) n.push({ id: rid(), categorie: "invendu", libelle: i.titre || "Invendu", prix: i.prix ?? null, surface: i.surface ?? null, prixM2Saisi: i.prixM2 ?? null, poids: 3, descriptif: i.descriptif, photo: i.photo, url: i.url, ancienneteJours: i.ancienneteJours });
    setComps((cs) => [...cs, ...n]);
    setRefSecteur(acm.prixM2Secteur ?? null);
    setRefClaude(acm.fourchette ?? null);
    // L'argumentaire de l'étude alimente la page « rendu d'estimation » du dossier.
    if (acm.fourchette?.argumentaire) setB({ commentaires: acm.fourchette.argumentaire });
    const nd = (acm.dvf ?? []).length, na = (acm.aVendre ?? acm.annonces ?? []).length, ni = (acm.invendus ?? []).length;
    setMsg(`✓ Importé : ${nd} vendus (DVF), ${na} à vendre, ${ni} invendus.`);
    setImportTexte(""); setImportOuvert(false);
  };

  const calc = useMemo(() => calcEquilibre(bien.surface, comps), [bien.surface, comps]);

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-navy">⚖️ Estimation ACM — balance</h2>
          <p className="text-sm text-slate-500">Saisie du bien + 4 vendus / 4 à vendre / 4 invendus → balance et prix d&apos;équilibre, puis dossier CENTURY 21.</p>
        </div>
        <div className="flex items-center gap-2">
          {autoStatut === "saving" && <span className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-500">💾 Enregistrement…</span>}
          {autoStatut === "saved" && <span className="rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-600">✓ Enregistré automatiquement</span>}
          {autoStatut === "error" && <button onClick={() => void sauvegarder()} className="rounded-full bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-100">⚠️ Non enregistré — réessayer</button>}
          <button onClick={nouveauDossier} className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-600 hover:bg-slate-100">✨ Nouveau</button>
          <button onClick={() => setDossiersOuvert((o) => !o)} className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-600 hover:bg-slate-100">📂 Mes dossiers{dossiers.length ? ` (${dossiers.length})` : ""}</button>
          <button onClick={onRetour} className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-600 hover:bg-slate-100">← Retour</button>
        </div>
      </div>

      {dossiersOuvert && (
        <div className="mb-5 rounded-xl border border-slate-200 bg-slate-50 p-4">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-bold text-navy">📂 Dossiers enregistrés (équipe)</h3>
            <button onClick={() => setDossiersOuvert(false)} className="text-xs font-medium text-slate-400 hover:text-slate-600">Fermer ✕</button>
          </div>
          {dossiers.length === 0 ? (
            <p className="text-sm text-slate-500">Aucun dossier enregistré pour le moment. Saisissez un bien puis cliquez sur « 💾 Enregistrer ».</p>
          ) : (
            <div className="max-h-80 space-y-1.5 overflow-y-auto">
              {dossiers.map((d) => {
                const label = d.clientNom || d.reference;
                const actif = d.id === dossierId;
                return (
                  <div key={d.id} className={`flex items-center justify-between gap-3 rounded-lg border px-3 py-2 ${actif ? "border-copper bg-copper/5" : "border-slate-200 bg-white"}`}>
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold text-navy">{label}{actif && <span className="ml-2 rounded bg-copper px-1.5 py-0.5 text-[10px] font-bold uppercase text-white">en cours</span>}</div>
                      <div className="truncate text-xs text-slate-500">
                        {d.reference}{d.ville ? ` · ${d.ville}` : ""}{d.surface ? ` · ${d.surface} m²` : ""}{d.prix ? ` · ${euro.format(d.prix)}` : ""}
                        {d.negociateur ? ` · ${d.negociateur}` : ""} · {new Date(d.updatedAt).toLocaleDateString("fr-FR")}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <button onClick={() => chargerDossier(d.id)} className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-navy hover:bg-slate-100">Charger</button>
                      <button onClick={() => supprimerDossier(d.id, label)} title="Supprimer" className="rounded-md border border-red-200 bg-white px-2 py-1 text-xs font-semibold text-red-500 hover:bg-red-50">🗑️</button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      <div className="mb-5 flex gap-1 border-b border-slate-200">
        {([["saisie", "✏️ Saisie & balance"], ["dossier", "📄 Dossier"]] as const).map(([v, t]) => (
          <button key={v} onClick={() => setVue(v)} className={`px-4 py-2 text-sm font-semibold ${vue === v ? "border-b-2 border-copper text-copper" : "text-slate-500 hover:text-slate-700"}`}>{t}</button>
        ))}
      </div>

      {vue === "dossier" ? (
        <EstimationAcmDossier bien={bien} comps={comps} calc={calc} />
      ) : (
        <div>
          <div className="mb-5">
            <div className="mb-2 flex items-center justify-between text-sm">
              <span className="font-bold text-navy">Étape {etape}/{ETAPES.length} — {ETAPES[etape - 1].t}</span>
              <span className="text-slate-400">{Math.round((etape / ETAPES.length) * 100)} %</span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200"><div className="h-full rounded-full bg-copper transition-all" style={{ width: `${(etape / ETAPES.length) * 100}%` }} /></div>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {ETAPES.map((e) => (
                <button key={e.n} onClick={() => setEtape(e.n)} title={e.t} className={`rounded-full px-2.5 py-1 text-xs font-semibold transition ${etape === e.n ? "bg-copper text-white" : etape > e.n ? "bg-navy/10 text-navy hover:bg-navy/20" : "bg-slate-100 text-slate-400 hover:bg-slate-200"}`}>{e.i} {e.n}</button>
              ))}
            </div>
          </div>

          <div className="space-y-5">
            {etape === 1 && (
            <Section titre="Client & négociateur (couverture du dossier)">
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                <L label="Civilité"><select className={inputCls} value={bien.clientCivilite} onChange={(e) => setB({ clientCivilite: e.target.value })}><option value="">—</option>{["M.", "Mme", "M. et Mme", "Indivision", "SCI"].map((c) => <option key={c}>{c}</option>)}</select></L>
                <L label="Prénom client"><input className={inputCls} value={bien.clientPrenom} onChange={(e) => setB({ clientPrenom: e.target.value })} /></L>
                <L label="Nom client"><input className={inputCls} value={bien.clientNom} onChange={(e) => setB({ clientNom: e.target.value })} /></L>
                <L label="Négociateur"><select className={inputCls} value={bien.negociateur} onChange={(e) => choisirNego(e.target.value)}><option value="">—</option>{NEGOCIATEURS.map((nn) => <option key={nn}>{nn}</option>)}</select></L>
                <L label="Tél négociateur"><input className={inputCls} value={bien.negociateurTel} onChange={(e) => setB({ negociateurTel: e.target.value })} /></L>
                <L label="Email négociateur"><input className={inputCls} value={bien.negociateurEmail} onChange={(e) => setB({ negociateurEmail: e.target.value })} /></L>
              </div>
            </Section>
            )}

            {etape === 2 && (
            <Section titre="Localisation">
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                <L label="Adresse" className="sm:col-span-2"><input className={inputCls} value={bien.adresse} onChange={(e) => setB({ adresse: e.target.value })} /></L>
                <L label="Code postal"><input className={inputCls} value={bien.codePostal} onChange={(e) => setB({ codePostal: e.target.value })} /></L>
                <L label="Ville"><input className={inputCls} value={bien.ville} onChange={(e) => setB({ ville: e.target.value })} /></L>
                <L label="Quartier / secteur" className="sm:col-span-2"><input className={inputCls} value={bien.quartier} onChange={(e) => setB({ quartier: e.target.value })} /></L>
              </div>
            </Section>
            )}

            {etape === 3 && (
            <Section titre="Caractéristiques">
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                <L label="Type"><select className={inputCls} value={bien.typeBien} onChange={(e) => setB({ typeBien: e.target.value })}>{TYPES_BIEN_ACM.map((t) => <option key={t} value={t}>{t}</option>)}</select></L>
                <L label="Surface habitable (m²) ★"><input type="number" className={inputCls} value={bien.surface ?? ""} onChange={(e) => setB({ surface: e.target.value ? Number(e.target.value) : null })} /></L>
                <L label="Surface Carrez (m²)"><input type="number" className={inputCls} value={bien.surfaceCarrez ?? ""} onChange={(e) => setB({ surfaceCarrez: e.target.value ? Number(e.target.value) : null })} /></L>
                <L label="Surface terrain (m²)"><input type="number" className={inputCls} value={bien.surfaceTerrain ?? ""} onChange={(e) => setB({ surfaceTerrain: e.target.value ? Number(e.target.value) : null })} /></L>
                <L label="Année construction"><input className={inputCls} value={bien.anneeConstruction} onChange={(e) => setB({ anneeConstruction: e.target.value })} /></L>
                <L label="Pièces"><input type="number" className={inputCls} value={bien.pieces ?? ""} onChange={(e) => setB({ pieces: e.target.value ? Number(e.target.value) : null })} /></L>
                <L label="Chambres"><input type="number" className={inputCls} value={bien.chambres ?? ""} onChange={(e) => setB({ chambres: e.target.value ? Number(e.target.value) : null })} /></L>
                <L label="Salles de bain"><input type="number" className={inputCls} value={bien.sallesDeBain ?? ""} onChange={(e) => setB({ sallesDeBain: e.target.value ? Number(e.target.value) : null })} /></L>
                <L label="Salles d'eau"><input type="number" className={inputCls} value={bien.sallesEau ?? ""} onChange={(e) => setB({ sallesEau: e.target.value ? Number(e.target.value) : null })} /></L>
                <L label="WC"><Sel value={bien.wc} onChange={(v) => setB({ wc: v })} options={OPT_WC} /></L>
                <L label="Étage"><input className={inputCls} value={bien.etage} onChange={(e) => setB({ etage: e.target.value })} placeholder="2e / RDC…" /></L>
                <L label="Niveaux"><Sel value={bien.niveaux} onChange={(v) => setB({ niveaux: v })} options={OPT_NIVEAUX} /></L>
                <L label="Étages de l'immeuble"><input className={inputCls} value={bien.nbEtagesImmeuble} onChange={(e) => setB({ nbEtagesImmeuble: e.target.value })} placeholder="R+3…" /></L>
              </div>
            </Section>
            )}

            {etape === 4 && (
            <Section titre="État & énergie">
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                <L label="DPE"><Sel value={bien.dpe} onChange={(v) => setB({ dpe: v })} options={OPT_DPE} /></L>
                <L label="GES"><Sel value={bien.ges} onChange={(v) => setB({ ges: v })} options={OPT_DPE} /></L>
                <L label="Conso. (kWh/m²/an)"><input className={inputCls} value={bien.dpeConso} onChange={(e) => setB({ dpeConso: e.target.value })} /></L>
                <L label="Émissions (kg CO₂)"><input className={inputCls} value={bien.dpeEmission} onChange={(e) => setB({ dpeEmission: e.target.value })} /></L>
                <L label="Date du DPE"><input className={inputCls} value={bien.dpeDate} onChange={(e) => setB({ dpeDate: e.target.value })} placeholder="JJ/MM/AAAA" /></L>
                <L label="Chauffage"><Sel value={bien.chauffage} onChange={(v) => setB({ chauffage: v })} options={OPT_CHAUFFAGE} /></L>
                <L label="Eau chaude"><Sel value={bien.eauChaude} onChange={(v) => setB({ eauChaude: v })} options={OPT_EAU_CHAUDE} /></L>
                <L label="Assainissement"><Sel value={bien.assainissement} onChange={(v) => setB({ assainissement: v })} options={OPT_ASSAINISSEMENT} /></L>
                <L label="État général"><Sel value={bien.etat} onChange={(v) => setB({ etat: v })} options={OPT_ETAT} /></L>
                <L label="Travaux à prévoir" className="sm:col-span-2"><input className={inputCls} value={bien.travaux} onChange={(e) => setB({ travaux: e.target.value })} /></L>
                <L label="Diagnostics (amiante, plomb, termites, ERP…)" className="sm:col-span-2 lg:col-span-4"><input className={inputCls} value={bien.diagnostics} onChange={(e) => setB({ diagnostics: e.target.value })} /></L>
              </div>
              <div className="mt-2 flex flex-wrap gap-3 text-sm text-slate-600">
                <label className="flex items-center gap-1.5"><input type="checkbox" checked={bien.climatisation} onChange={(e) => setB({ climatisation: e.target.checked })} /> climatisation</label>
                <label className="flex items-center gap-1.5"><input type="checkbox" checked={bien.fibre} onChange={(e) => setB({ fibre: e.target.checked })} /> fibre optique</label>
              </div>
            </Section>
            )}

            {etape === 5 && (
            <Section titre="Atouts & environnement">
              <div className="mb-2 flex flex-wrap gap-3 text-sm text-slate-600">
                {EXTERIEURS_ACM.map((e) => <label key={e} className="flex items-center gap-1.5"><input type="checkbox" checked={bien.exterieurs.includes(e)} onChange={() => toggleExt(e)} /> {e}</label>)}
                <label className="flex items-center gap-1.5"><input type="checkbox" checked={bien.ascenseur} onChange={(e) => setB({ ascenseur: e.target.checked })} /> ascenseur</label>
                <label className="flex items-center gap-1.5"><input type="checkbox" checked={bien.cave} onChange={(e) => setB({ cave: e.target.checked })} /> cave</label>
                <label className="flex items-center gap-1.5"><input type="checkbox" checked={bien.combles} onChange={(e) => setB({ combles: e.target.checked })} /> combles / grenier</label>
                <label className="flex items-center gap-1.5"><input type="checkbox" checked={bien.piscine} onChange={(e) => setB({ piscine: e.target.checked })} /> piscine</label>
              </div>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                <L label="Exposition"><Sel value={bien.exposition} onChange={(v) => setB({ exposition: v })} options={OPT_EXPOSITION} /></L>
                <L label="Stationnement"><Sel value={bien.stationnement} onChange={(v) => setB({ stationnement: v })} options={OPT_STATIONNEMENT} /></L>
                <L label="Nb. stationnements"><input className={inputCls} value={bien.nbStationnements} onChange={(e) => setB({ nbStationnements: e.target.value })} placeholder="1 garage + 1 ext." /></L>
                <L label="Sécurité / accès"><Sel value={bien.securite} onChange={(v) => setB({ securite: v })} options={OPT_SECURITE} /></L>
                <L label="Proximités" className="sm:col-span-2"><input className={inputCls} value={bien.proximites} onChange={(e) => setB({ proximites: e.target.value })} placeholder="Commerces, écoles, transports…" /></L>
                <L label="Vue"><Sel value={bien.vue} onChange={(v) => setB({ vue: v })} options={OPT_VUE} /></L>
                <L label="Luminosité"><Sel value={bien.luminosite} onChange={(v) => setB({ luminosite: v })} options={OPT_LUMINOSITE} /></L>
                <L label="Cuisine"><Sel value={bien.cuisine} onChange={(v) => setB({ cuisine: v })} options={OPT_CUISINE} /></L>
                <L label="Menuiseries"><Sel value={bien.menuiseries} onChange={(v) => setB({ menuiseries: v })} options={OPT_MENUISERIES} /></L>
                <L label="Mitoyenneté"><Sel value={bien.mitoyennete} onChange={(v) => setB({ mitoyennete: v })} options={OPT_MITOYENNETE} /></L>
                <L label="Environnement"><Sel value={bien.environnement} onChange={(v) => setB({ environnement: v })} options={OPT_ENVIRONNEMENT} /></L>
                <L label="Équipements" className="sm:col-span-2"><input className={inputCls} value={bien.equipements} onChange={(e) => setB({ equipements: e.target.value })} placeholder="clim, piscine… (virgules)" /></L>
                <L label="Dépendances" className="sm:col-span-2"><input className={inputCls} value={bien.dependances} onChange={(e) => setB({ dependances: e.target.value })} placeholder="garage 15 m²…" /></L>
              </div>
            </Section>
            )}

            {etape === 6 && (<>
            <Section titre="Charges & fiscalité">
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                <L label="Charges copro (€/an)"><input type="number" className={inputCls} value={bien.chargesCopro ?? ""} onChange={(e) => setB({ chargesCopro: e.target.value ? Number(e.target.value) : null })} /></L>
                <L label="Taxe foncière (€/an)"><input type="number" className={inputCls} value={bien.taxeFonciere ?? ""} onChange={(e) => setB({ taxeFonciere: e.target.value ? Number(e.target.value) : null })} /></L>
                <L label="Taxe d'habitation (€)"><input type="number" className={inputCls} value={bien.taxeHabitation ?? ""} onChange={(e) => setB({ taxeHabitation: e.target.value ? Number(e.target.value) : null })} /></L>
              </div>
            </Section>

            <Section titre="Copropriété & situation juridique">
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                <L label="Régime juridique"><select className={inputCls} value={bien.regimeJuridique} onChange={(e) => setB({ regimeJuridique: e.target.value })}><option value="">—</option>{["Copropriété", "Monopropriété", "Lotissement", "ASL"].map((o) => <option key={o}>{o}</option>)}</select></L>
                <L label="Nom de la copropriété"><input className={inputCls} value={bien.nomCopro} onChange={(e) => setB({ nomCopro: e.target.value })} /></L>
                <L label="Nombre de lots"><input type="number" className={inputCls} value={bien.nbLotsCopro ?? ""} onChange={(e) => setB({ nbLotsCopro: e.target.value ? Number(e.target.value) : null })} /></L>
                <L label="Syndic"><input className={inputCls} value={bien.syndic} onChange={(e) => setB({ syndic: e.target.value })} /></L>
                <L label="Procédures en cours" className="sm:col-span-2"><input className={inputCls} value={bien.proceduresCopro} onChange={(e) => setB({ proceduresCopro: e.target.value })} placeholder="Aucune / ravalement voté…" /></L>
                <L label="Occupation"><select className={inputCls} value={bien.occupation} onChange={(e) => setB({ occupation: e.target.value })}><option value="">—</option>{["Libre", "Occupé par le propriétaire", "Loué", "Vendu loué"].map((o) => <option key={o}>{o}</option>)}</select></L>
                <L label="Loyer actuel (€/mois)"><input type="number" className={inputCls} value={bien.loyerActuel ?? ""} onChange={(e) => setB({ loyerActuel: e.target.value ? Number(e.target.value) : null })} /></L>
              </div>
            </Section>
            </>)}

            {etape === 7 && (
            <Section titre="Photos du bien">
              <div className="flex flex-wrap gap-2">
                {bien.photos.map((p, i) => (
                  <div key={i} className="relative h-20 w-24 overflow-hidden rounded border border-slate-200">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={p} alt="" className="h-full w-full object-cover" />
                    <button onClick={() => setB({ photos: bien.photos.filter((_, j) => j !== i) })} className="absolute right-0.5 top-0.5 rounded bg-black/50 px-1 text-xs text-white">✕</button>
                  </div>
                ))}
                <button onClick={() => photoRef.current?.click()} className="flex h-20 w-24 items-center justify-center rounded border-2 border-dashed border-slate-300 text-xs text-slate-400 hover:border-copper">+ Photo</button>
                <input ref={photoRef} type="file" accept="image/*,.heic,.heif" multiple className="hidden" onChange={(e) => void ajouterPhotos(e.target.files)} />
              </div>
            </Section>
            )}

            {etape === 8 && (
            <Section titre="Description & argumentaire (dossier)">
              <div className="grid gap-2">
                <L label="Positionnement marché (chapeau)"><input className={inputCls} value={bien.positionnement} onChange={(e) => setB({ positionnement: e.target.value })} /></L>
                <L label="Description du bien"><textarea rows={3} className={inputCls} value={bien.description} onChange={(e) => setB({ description: e.target.value })} /></L>
                <div className="grid gap-2 sm:grid-cols-2">
                  <L label="Points valorisants (un par ligne)"><textarea rows={3} className={inputCls} value={bien.pointsForts} onChange={(e) => setB({ pointsForts: e.target.value })} /></L>
                  <L label="Points de vigilance (un par ligne)"><textarea rows={3} className={inputCls} value={bien.pointsFaibles} onChange={(e) => setB({ pointsFaibles: e.target.value })} /></L>
                </div>
                <L label="Spécificités"><textarea rows={2} className={inputCls} value={bien.specificites} onChange={(e) => setB({ specificites: e.target.value })} /></L>
                <L label="Commentaires / notes"><textarea rows={2} className={inputCls} value={bien.commentaires} onChange={(e) => setB({ commentaires: e.target.value })} /></L>
              </div>
            </Section>
            )}

            {etape === 9 && (<>
            <section className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-700">Comparables — 4 vendus · 4 à vendre · 4 invendus</h3>
                <div className="flex gap-2">
                  <button onClick={() => setFicheOuverte(true)} className="rounded-lg border border-slate-300 bg-white px-3 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-100">📋 Fiche pour Claude</button>
                  <button onClick={() => setImportOuvert((o) => !o)} className="rounded-lg border border-copper/50 bg-copper/5 px-3 py-1 text-xs font-semibold text-copper hover:bg-copper/10">📥 {importOuvert ? "Fermer" : "Importer l'étude ACM"}</button>
                </div>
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
              <div className="mt-4 space-y-4">
                {CATS.map((cat) => (
                  <CategorieTable key={cat.id} cat={cat.id} titre={cat.label} couleur={cat.couleur} comps={parCategorie(comps, cat.id)} onAdd={() => ajouter(cat.id)} onMaj={majComp} onRetirer={retirer} />
                ))}
              </div>
            </section>

            <section className="rounded-xl border border-slate-200 bg-white p-4">
              <h3 className="mb-2 text-sm font-bold text-slate-700">La balance</h3>
              <BalanceAcm ratio={calc.ratio} vVendu={calc.vVendu} vAvendre={calc.vAvendre} pVendu={calc.pVendu} pAvendre={calc.pAvendre} nVendu={calc.nVendu} nAvendre={calc.nAvendre} plafondM2={calc.plafondM2} nInvendu={calc.nInvendu} />
              <div className={`mt-4 rounded-xl p-4 text-center text-white ${calc.alerte ? "bg-rose-600" : "bg-navy"}`}>
                <div className="text-xs uppercase tracking-wide text-white/60">Prix d&apos;équilibre conseillé</div>
                <div className="text-3xl font-bold">{calc.prix != null ? euro.format(calc.prix) : "—"}</div>
                {calc.prixM2 != null && <div className="text-sm text-white/70">{m2fmt(calc.prixM2)}{bien.surface ? ` · ${bien.surface} m²` : ""}</div>}
              </div>
              {calc.alerte && <p className="mt-2 rounded-lg bg-rose-50 px-2 py-1.5 text-center text-xs font-semibold text-rose-700">⛔ Attention : ce prix entre dans la zone des invendus ({calc.plafondM2 != null ? m2fmt(calc.plafondM2) : ""}). Risque de ne pas se vendre.</p>}
              {calc.avendreAlerte > 0 && <p className="mt-2 rounded-lg bg-amber-50 px-2 py-1.5 text-center text-xs font-semibold text-amber-700">⚠ {calc.avendreAlerte} bien{calc.avendreAlerte > 1 ? "s" : ""} « à vendre » {calc.avendreAlerte > 1 ? "sont" : "est"} au-dessus du plafond invendus ({calc.plafondM2 != null ? m2fmt(calc.plafondM2) : ""}). Un concurrent ne doit pas être plus cher au m² qu&apos;un invendu : à écarter ou reclasser.</p>}
              {calc.incoherence && <p className="mt-2 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 text-center text-[11px] text-slate-500">ℹ️ Affiné automatiquement : certains vendus dépassaient le plafond des invendus (souvent l&apos;effet <b>terrain</b> sur une maison) — leur €/m² a été ramené au plafond pour ne pas gonfler l&apos;estimation. Rien à faire.</p>}
              <div className="mt-3 grid grid-cols-2 gap-2 text-center text-sm">
                <div className="rounded-lg bg-emerald-50 p-2"><div className="text-[11px] uppercase text-emerald-600">Fourchette basse</div><div className="font-bold text-slate-800">{calc.prixBas != null ? euro.format(calc.prixBas) : "—"}</div></div>
                <div className="rounded-lg bg-amber-50 p-2"><div className="text-[11px] uppercase text-amber-600">Fourchette haute</div><div className="font-bold text-slate-800">{calc.prixHaut != null ? euro.format(calc.prixHaut) : "—"}</div></div>
              </div>
              {calc.prixPlafond != null && <p className="mt-2 text-center text-[11px] text-rose-500">Plafond invendus ≈ {euro.format(calc.prixPlafond)}</p>}
              {!bien.surface && <p className="mt-2 text-center text-xs text-amber-600">★ Renseignez la surface pour obtenir un prix.</p>}
              <button onClick={() => setVue("dossier")} className="mt-4 w-full rounded-lg bg-copper px-3 py-2 text-sm font-bold text-white hover:brightness-110">📄 Voir le dossier</button>
            </section>
            </>)}
          </div>

          <div className="mt-5 flex items-center justify-between">
            <button onClick={() => setEtape((e) => Math.max(1, e - 1))} disabled={etape === 1} className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100 disabled:opacity-40">← Précédent</button>
            {etape < ETAPES.length
              ? <button onClick={() => setEtape((e) => Math.min(ETAPES.length, e + 1))} className="rounded-lg bg-copper px-5 py-2 text-sm font-bold text-white hover:brightness-110">Suivant →</button>
              : <button onClick={() => setVue("dossier")} className="rounded-lg bg-navy px-5 py-2 text-sm font-bold text-white hover:brightness-110">📄 Voir le dossier</button>}
          </div>
        </div>
      )}

      {/* Modale fiche pour Claude */}
      {ficheOuverte && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={() => setFicheOuverte(false)}>
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl bg-white p-4 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <h3 className="mb-2 text-sm font-bold text-slate-800">Fiche synthétique — à coller dans votre Projet Claude</h3>
            <p className="mb-2 text-xs text-slate-500">Copiez ce texte dans le Projet « Étude ACM », <b>joignez les photos du bien</b> (ci-dessous), et Claude vous renverra le bloc d&apos;import (4 vendus + 4 à vendre + 4 invendus).</p>
            <textarea readOnly rows={12} className={`${inputCls} font-mono text-xs`} value={genererFiche(bien)} />

            <div className="mt-3">
              <div className="mb-1.5 flex items-center justify-between">
                <span className="text-xs font-bold text-slate-700">📷 Photos du bien {bien.photos.length > 0 ? `(${bien.photos.length})` : ""}</span>
                {bien.photos.length > 0 && (
                  <button onClick={() => telechargerPhotosBien()} className="rounded-lg border border-copper/50 bg-copper/5 px-3 py-1 text-xs font-semibold text-copper hover:bg-copper/10">⬇️ Télécharger les photos</button>
                )}
              </div>
              {bien.photos.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {bien.photos.map((p, i) => (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img key={i} src={p} alt={`Photo ${i + 1}`} className="h-16 w-20 rounded border border-slate-200 object-cover" />
                  ))}
                </div>
              ) : (
                <p className="rounded-lg bg-amber-50 px-2 py-1.5 text-xs text-amber-700">Aucune photo chargée. Ajoutez-les dans la section « Photos du bien » pour pouvoir les joindre à Claude.</p>
              )}
              {bien.photos.length > 0 && <p className="mt-1.5 text-[11px] text-slate-400">Téléchargez les photos puis glissez-les dans votre message à Claude, avec la fiche ci-dessus.</p>}
            </div>

            <div className="mt-3 flex justify-end gap-2">
              <button onClick={() => { void navigator.clipboard?.writeText(genererFiche(bien)); }} className="rounded-lg bg-copper px-4 py-1.5 text-sm font-bold text-white hover:brightness-110">Copier la fiche</button>
              <button onClick={() => setFicheOuverte(false)} className="rounded-lg border border-slate-300 px-4 py-1.5 text-sm text-slate-600 hover:bg-slate-100">Fermer</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function CategorieTable({ cat, titre, couleur, comps, onAdd, onMaj, onRetirer }: {
  cat: CatComp; titre: string; couleur: string; comps: Comparable[];
  onAdd: () => void; onMaj: (id: string, c: Partial<Comparable>) => void; onRetirer: (id: string) => void;
}) {
  const bord = couleur === "emerald" ? "border-emerald-200" : couleur === "amber" ? "border-amber-200" : "border-rose-200";
  const tete = couleur === "emerald" ? "text-emerald-700" : couleur === "amber" ? "text-amber-700" : "text-rose-700";
  return (
    <div className={`rounded-lg border ${bord} p-2.5`}>
      <div className={`mb-2 flex items-center justify-between text-xs font-bold ${tete}`}><span>{titre}</span><span className="rounded-full bg-slate-100 px-2 py-0.5 text-slate-500">{comps.length}/4</span></div>
      <div className="space-y-2">
        {comps.map((c) => {
          const pm2 = prixM2De(c);
          return (
            <div key={c.id} className="rounded-lg bg-slate-50 p-2">
              <div className="flex items-start gap-2">
                {c.photo ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={c.photo} alt="" className="h-10 w-10 shrink-0 rounded object-cover" referrerPolicy="no-referrer" /> : null}
                <input className="min-w-0 flex-1 rounded border border-slate-200 bg-white px-2 py-1 text-xs" value={c.libelle} onChange={(e) => onMaj(c.id, { libelle: e.target.value })} placeholder="Référence / adresse" />
                <button onClick={() => onRetirer(c.id)} className="shrink-0 text-slate-300 hover:text-red-500" title="Retirer">✕</button>
              </div>
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs">
                <input type="number" className="w-20 rounded border border-slate-200 px-1.5 py-1 text-right" value={c.prix ?? ""} onChange={(e) => onMaj(c.id, { prix: e.target.value ? Number(e.target.value) : null, prixM2Saisi: null })} placeholder="prix €" />
                <input type="number" className="w-14 rounded border border-slate-200 px-1.5 py-1 text-right" value={c.surface ?? ""} onChange={(e) => onMaj(c.id, { surface: e.target.value ? Number(e.target.value) : null, prixM2Saisi: null })} placeholder="m²" />
                <span className="rounded bg-white px-1.5 py-1 font-semibold text-slate-600">{pm2 != null ? m2fmt(pm2) : "€/m² ?"}</span>
                {cat !== "invendu" && (
                  <label className="flex items-center gap-1 text-[11px] text-slate-500">poids
                    <input type="range" min={1} max={5} value={c.poids} onChange={(e) => onMaj(c.id, { poids: Number(e.target.value) })} className="w-16 accent-copper" />
                    <b>{c.poids}</b>
                  </label>
                )}
                <select className="rounded border border-slate-200 bg-white px-1 py-1 text-[11px] text-slate-500" value={c.categorie} onChange={(e) => onMaj(c.id, { categorie: e.target.value as CatComp })}>
                  {CATS.map((x) => <option key={x.id} value={x.id}>{x.court}</option>)}
                </select>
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
  return <section className="rounded-xl border border-slate-200 bg-white p-4"><h3 className="mb-3 text-sm font-bold text-slate-700">{titre}</h3>{children}</section>;
}
function L({ label, children, className = "" }: { label: string; children: React.ReactNode; className?: string }) {
  return <label className={`block ${className}`}><span className="mb-1 block text-xs font-semibold text-slate-600">{label}</span>{children}</label>;
}
// Menu déroulant pour une caractéristique technique. Conserve une valeur
// hors-liste (ex. importée) en l'ajoutant comme option, pour ne jamais la perdre.
function Sel({ value, onChange, options, placeholder = "—" }: { value: string; onChange: (v: string) => void; options: readonly string[]; placeholder?: string }) {
  return (
    <select className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm focus:border-copper focus:outline-none" value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">{placeholder}</option>
      {options.map((o) => <option key={o} value={o}>{o}</option>)}
      {value && !options.includes(value) && <option value={value}>{value}</option>}
    </select>
  );
}
