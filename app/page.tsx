"use client";

import { useEffect, useState } from "react";
import ComparablesEditor from "@/components/ComparablesEditor";
import DocumentPage from "@/components/DocumentPage";
import MandatForm from "@/components/MandatForm";
import Report from "@/components/Report";
import { DOC_LABELS, type DocType, type DocumentInput, type DocumentResult } from "@/lib/docTypes";
import ClientsPage, { SelecteurPiecesClient } from "@/components/ClientsPage";
import VisitesPage from "@/components/VisitesPage";
import RegistrePage from "@/components/RegistrePage";
import LeadsPage from "@/components/LeadsPage";
import ChassePage from "@/components/ChassePage";
import VeilleDpePage from "@/components/VeilleDpePage";
import AcquereursPage from "@/components/AcquereursPage";
import ProspectionPage from "@/components/ProspectionPage";
import MaTourneePage from "@/components/MaTourneePage";
import FlyersPage from "@/components/FlyersPage";
import EstimationsClientsPage from "@/components/EstimationsClientsPage";
import { consommerPrefillEstimation } from "@/lib/prefillEstimation";
import DashboardPage from "@/components/DashboardPage";
import NegociateursPage from "@/components/NegociateursPage";
import FormationPage from "@/components/FormationPage";
import PhoningPage from "@/components/PhoningPage";
import ProcessPage from "@/components/ProcessPage";
import OrganisationPage from "@/components/OrganisationPage";
import CoproprietesPage from "@/components/CoproprietesPage";
import ProspectionSyndicPage from "@/components/ProspectionSyndicPage";
import NosCoprosPage from "@/components/NosCoprosPage";
import RapprochementDpePage from "@/components/RapprochementDpePage";
import SinistresPage from "@/components/SinistresPage";
import RecommandesPage from "@/components/RecommandesPage";
import TravauxPage from "@/components/TravauxPage";
import EstimationAcmPage from "@/components/EstimationAcmPage";
import RapprochementPage from "@/components/RapprochementPage";
import PilotageSinistresPage from "@/components/PilotageSinistresPage";
import AdminUnlock from "@/components/AdminUnlock";
import TransactionsPage from "@/components/TransactionsPage";
import EspaceNegociateurPage from "@/components/EspaceNegociateurPage";
import { CrmChrome, MetierBientot, Portail, UNIVERS_ADMIN, type Metier } from "@/components/CrmShell";
import { getAdminKey, setAdminKey, clearAdminKey, verifierCodeAdmin, adminConfigure, definirCodeAdmin } from "@/lib/admin";
import { genererDossierPdf } from "@/lib/genererDossierPdf";
import { NEGOCIATEURS } from "@/lib/equipe";
import { deleteDocument, deleteEstimation, getDocument, getEstimation, getHistoryKey, HistoryLockedError, listDocuments, listEstimations, reclasserEstimation, saveDocument, setHistoryKey, type DocHistoryMeta, type HistoryMeta } from "@/lib/history";
import { listDossiersAcm, deleteDossierAcm, type DossierAcmMeta } from "@/lib/acmStore";
import { loyerNetAnnuel, prixParRendement, RENDEMENT_NET_BAS, RENDEMENT_NET_HAUT } from "@/lib/rendement";
import { surfaceDependancesHabitables, surfaceHabitableTotale } from "@/lib/surfaces";
import { compressImage } from "@/lib/compressImage";
import { telechargerSauvegarde } from "@/lib/backup";
import type { EstimateResponse, PhotoInput, PropertyInput } from "@/lib/types";
import { MOTIFS, motifLabel, motifRapprochable } from "@/lib/types";

const initialInput: PropertyInput = {
  clientCivilite: "",
  clientNom: "",
  clientPrenom: "",
  clientTel: "",
  clientEmail: "",
  horizonVente: "",
  motif: "vente",
  negociateur: "",
  negociateurTel: "",
  negociateurEmail: "",
  negociateurPhoto: null,
  adresse: "",
  codePostal: "",
  ville: "",
  quartier: "",
  typeBien: "appartement",
  surfaceHabitable: null,
  surfaceTerrain: null,
  nbPieces: null,
  nbChambres: null,
  nbSallesDeBain: null,
  etage: "",
  ascenseur: false,
  anneeConstruction: "",
  dpe: "",
  ges: "",
  etatGeneral: "",
  travauxAPrevoir: [],
  chauffage: "",
  exposition: [],
  exterieur: [],
  stationnement: "",
  cave: false,
  vue: "",
  environnement: "",
  luminosite: "",
  cuisine: "",
  menuiseries: "",
  mitoyennete: "",
  equipements: [],
  dependances: [],
  chargesCopro: null,
  taxeFonciere: null,
  mission: "vente" as const,
  prixAffiche: null,
  moisEnVente: null,
  nbVisites: null,
  nbOffres: null,
  baissesPrix: "",
  urlAnnonce: "",
  urlsAnnonce: [],
  meuble: "Vide",
  loyerSouhaite: null,
  dissocierAnnexes: false,
  loyerPlancher: null,
  loyerPlafond: null,
  loyerActuel: null,
  chargesNonRecuperables: null,
  prixAcquisition: null,
  anneeAcquisition: null,
  fraisAcquisitionReels: null,
  travauxRealises: null,
  prixSouhaiteVendeur: null,
  contexteVente: "",
  commentaires: "",
  specificites: "",
  instructionsIA: "",
  concurrence: [],
  invendus: [],
  photos: [],
};

const int = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 });

const inputCls =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition focus:border-copper focus:outline-none focus:ring-2 focus:ring-copper/20";

function Field({ label, children, className = "" }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</span>
      {children}
    </label>
  );
}

function Select({
  label,
  value,
  onChange,
  options,
  className = "",
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: string[];
  className?: string;
}) {
  return (
    <Field label={label} className={className}>
      <select className={inputCls} value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">— Sélectionner —</option>
        {options.map((o) => (
          <option key={o} value={o}>{o}</option>
        ))}
      </select>
    </Field>
  );
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-full border px-3.5 py-1.5 text-sm font-medium transition ${
        active
          ? "border-navy bg-navy text-white shadow-sm"
          : "border-slate-300 bg-white text-slate-600 hover:border-navy/50 hover:text-navy"
      }`}
    >
      {children}
    </button>
  );
}

function ChipGroup({
  label,
  options,
  values,
  onChange,
}: {
  label: string;
  options: string[];
  values: string[];
  onChange: (v: string[]) => void;
}) {
  return (
    <div>
      <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</span>
      <div className="flex flex-wrap gap-2">
        {options.map((opt) => (
          <Chip
            key={opt}
            active={values.includes(opt)}
            onClick={() => onChange(values.includes(opt) ? values.filter((v) => v !== opt) : [...values, opt])}
          >
            {opt}
          </Chip>
        ))}
      </div>
    </div>
  );
}

const STEPS = ["Client", "Localisation", "Le bien", "Photos", "Contexte"] as const;

const OPT = {
  civilite: ["M.", "Mme", "M. et Mme", "Indivision", "Société"],
  horizon: ["Dès que possible", "Moins de 3 mois", "3 à 6 mois", "6 à 12 mois", "Plus de 12 mois", "Simple curiosité"],
  pieces: ["1", "2", "3", "4", "5", "6", "7", "8 et +"],
  etage: ["Rez-de-chaussée", "Rez-de-jardin", "1er", "2e", "3e", "4e", "5e", "6e et +", "Dernier étage", "Plain-pied", "Sur 2 niveaux", "Sur 3 niveaux"],
  annee: ["Avant 1900", "1900 - 1948", "1949 - 1974", "1975 - 1990", "1991 - 2005", "2006 - 2012", "Après 2012", "Neuf / VEFA"],
  etat: ["Neuf", "Refait à neuf", "Bon état", "Rafraîchissement à prévoir", "Travaux importants", "À rénover entièrement"],
  travaux: ["Peintures / rafraîchissement", "Cuisine", "Salle de bain", "Électricité", "Plomberie", "Menuiseries", "Isolation", "Toiture", "Façade", "Chauffage"],
  chauffage: ["Gaz individuel", "Gaz collectif", "Électrique", "Pompe à chaleur", "Fioul", "Bois / poêle", "Réseau urbain", "Climatisation réversible"],
  exposition: ["Nord", "Sud", "Est", "Ouest", "Traversant"],
  luminosite: ["Très lumineux", "Lumineux", "Correcte", "Sombre"],
  vue: ["Dégagée", "Sur jardin / verdure", "Sur rue", "Sur cour", "Vis-à-vis important", "Panoramique", "Vue mer / exception"],
  environnement: ["Très calme", "Calme", "Animé", "Rue passante", "Nuisances (route, rail, aéroport)"],
  cuisine: ["Indépendante équipée", "Ouverte équipée", "Américaine", "À équiper", "À créer"],
  menuiseries: ["Double vitrage récent", "Double vitrage ancien", "Partiellement double vitrage", "Simple vitrage", "Triple vitrage"],
  mitoyennete: ["Indépendante", "Mitoyenne 1 côté", "Mitoyenne 2 côtés"],
  stationnement: ["Aucun", "Place extérieure", "Place couverte", "Garage", "Garage double", "Plusieurs stationnements"],
  exterieur: ["Balcon", "Terrasse", "Jardin", "Loggia", "Cour"],
  dependance: ["Studio indépendant", "T2 indépendant", "T3 indépendant", "T4 indépendant", "Maison d'amis", "Garage indépendant", "Atelier", "Pool house", "Abri de jardin", "Grange", "Cabanon", "Bureau / local pro"],
  equipements: ["Climatisation", "Piscine", "Cheminée / poêle", "Volets roulants électriques", "Alarme", "Portail motorisé", "Panneaux solaires", "Fibre", "Interphone / visiophone", "Adapté PMR"],
};

const DPE_COLORS: Record<string, string> = {
  A: "#1d9d51", B: "#52b153", C: "#a5c93b", D: "#f2e211", E: "#f0b418", F: "#e97f24", G: "#e3282a",
};

function LoadingOverlay({ status }: { status: string }) {
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setElapsed((e) => e + 1), 1000);
    return () => clearInterval(id);
  }, []);
  const mm = Math.floor(elapsed / 60);
  const ss = String(elapsed % 60).padStart(2, "0");
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-deep/85 p-4 backdrop-blur-sm">
      <div className="rise-in w-full max-w-md rounded-2xl bg-white p-8 text-center shadow-2xl">
        <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-navy text-xl font-bold text-white">
          IA
        </div>
        <h2 className="text-lg font-bold text-navy">Analyse en cours</h2>
        <p className="mt-2 min-h-10 text-sm text-slate-600">{status || "Préparation de l'analyse…"}</p>
        <div className="relative mt-5 h-2 overflow-hidden rounded-full bg-slate-200">
          <div className="scan-bar relative h-full w-full rounded-full bg-copper" />
        </div>
        <p className="mt-4 text-xs text-slate-400">
          {mm}:{ss} écoulées — analyse des ventes réelles et des photos, comptez 1 à 3 minutes.
        </p>
      </div>
    </div>
  );
}

export default function Home() {
  const [input, setInput] = useState<PropertyInput>(initialInput);
  const [step, setStep] = useState(0);
  // Accueil à deux univers : Estimation (les 4 missions) et Génération de
  // documents (menu des documents de l'agence)
  const [univers, setUnivers] = useState<"" | "estimation" | "documents" | "clients" | "historique" | "visites" | "registre" | "leads" | "chasse" | "veille" | "acquereurs" | "prospection" | "ma-tournee" | "flyers" | "estimations-clients" | "dashboard" | "negociateurs" | "espace" | "formation" | "transactions" | "phoning" | "process" | "organisation" | "coproprietes" | "prospection-syndic" | "nos-copros" | "rapprochement-dpe" | "sinistres" | "recommandes" | "pilotage-sinistres" | "travaux" | "estimation-acm" | "rapprochement" | "sauvegarde" | "reglages">("");
  const [tourneeCible, setTourneeCible] = useState<string | undefined>(undefined);
  const [chasseCible, setChasseCible] = useState<string | undefined>(undefined);
  // Métier actif (compartimentage CRM) : Transaction contient tout l'existant ;
  // Syndic et Gestion locative sont préparés (écran « à venir »).
  const [metier, setMetier] = useState<Metier>("transaction");
  // Portail d'entrée : après le mot de passe d'équipe, on choisit son espace.
  // "" = portail affiché ; "transaction" = outil négociateur ouvert.
  const [espace, setEspace] = useState<"" | "transaction">("");
  const [sauvegarde, setSauvegarde] = useState<"idle" | "encours" | "erreur">("idle");
  const [sauvegardeMsg, setSauvegardeMsg] = useState<string | null>(null);

  const lancerSauvegarde = async () => {
    setSauvegarde("encours");
    setSauvegardeMsg("Préparation de la sauvegarde… (cela peut prendre jusqu'à une minute)");
    try {
      await telechargerSauvegarde();
      setSauvegarde("idle");
      setSauvegardeMsg("✓ Sauvegarde téléchargée.");
      setTimeout(() => setSauvegardeMsg(null), 4000);
    } catch (e) {
      setSauvegarde("erreur");
      setSauvegardeMsg(e instanceof Error ? e.message : "Sauvegarde impossible.");
      setTimeout(() => { setSauvegarde("idle"); setSauvegardeMsg(null); }, 6000);
    }
  };
  // Génération de documents : type choisi, saisie et résultat
  const [docType, setDocType] = useState<DocType | "">("");
  const [docInput, setDocInput] = useState<DocumentInput>({
    docType: "annonce",
    negociateur: "", negociateurTel: "", negociateurEmail: "",
    typeBien: "appartement", surface: null, nbPieces: null,
    adresse: "", codePostal: "13500", ville: "Martigues", quartier: "",
    prix: null, dpe: "", atouts: "",
    clientNom: "", dateVisite: "", profilAcquereur: "", pointsAimes: "",
    objections: "", avisPrix: "", suite: "",
    cible: "", contexte: "", instructionsIA: "",
    notaireNom: "", notaireAdresse1: "", notaireAdresse2: "",
    copropriete: "", vosRef: "", numeroLot: "", nomDossier: "",
    prixHT: 316.67, numeroDevis: "",
    factureNumero: "", factureClientNom: "", factureClientAdresse: "",
    factureBien: "", factureNotaire: "", commissionTTC: null, factureRef: "",
    compromisObjetBien: "", compromisBien: "", compromisVendeurs: "",
    compromisAcquereur: "", compromisNotaireVendeur: "", compromisNotaireAcquereur: "",
    compromisConditions: "", compromisPiecesVendeur: "Pièces d'identité\nTaxe foncière\nLivret de famille\nMandat de vente\nAttestation de propriété\nDiagnostics techniques",
    compromisPiecesAcquereur: "Offre d'achat acceptée et signée\nPièce d'identité",
  });
  const [docResult, setDocResult] = useState<DocumentResult | null>(null);
  // Bilan de commercialisation : comptes rendus de visite téléversés en PDF
  // (lus par l'IA à la génération, jamais stockés)
  const [bilanPdfs, setBilanPdfs] = useState<{ nom: string; taille: number; data: string }[]>([]);
  const [bilanImportOuvert, setBilanImportOuvert] = useState(false);
  // Post réseaux sociaux : photos du bien pour fabriquer le carrousel
  const [socialPhotos, setSocialPhotos] = useState<string[]>([]);
  const [carrouselBusy, setCarrouselBusy] = useState(false);
  const ajouterSocialPhotos = async (files: FileList | null) => {
    if (!files) return;
    for (const f of Array.from(files)) {
      if (!f.type.startsWith("image/")) continue;
      try {
        const p = await compressImage(f);
        setSocialPhotos((prev) => [...prev, `data:${p.mediaType};base64,${p.data}`]);
      } catch {
        setError("Impossible de traiter une des photos.");
      }
    }
  };
  const genererCarrousel = async () => {
    if (socialPhotos.length === 0) return setError("Ajoutez au moins une photo du bien.");
    setCarrouselBusy(true);
    setError(null);
    try {
      const { telechargerCarrousel } = await import("@/lib/carrousel");
      const accroche = docResult?.blocs?.[0]?.texte?.split("\n")[0];
      await telechargerCarrousel({
        photos: socialPhotos,
        typeBien: docInput.typeBien,
        surface: docInput.surface,
        nbPieces: docInput.nbPieces,
        ville: docInput.ville,
        prix: docInput.prix,
        accroche,
        negociateur: docInput.negociateur,
        negociateurTel: docInput.negociateurTel,
      });
    } catch {
      setError("Génération du carrousel impossible.");
    } finally {
      setCarrouselBusy(false);
    }
  };
  const ajouterBilanPdfs = async (files: FileList | null) => {
    if (!files) return;
    for (const f of Array.from(files)) {
      if (!f.name.toLowerCase().endsWith(".pdf")) continue;
      const buf = new Uint8Array(await f.arrayBuffer());
      let bin = "";
      for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
      setBilanPdfs((prev) => [...prev, { nom: f.name, taille: f.size, data: btoa(bin) }]);
    }
  };
  const setD = <K extends keyof DocumentInput>(key: K, value: DocumentInput[K]) =>
    setDocInput((prev) => ({ ...prev, [key]: value }));
  // Mission audit : la saisie se limite au client + lien de l'annonce —
  // l'IA extrait la fiche du bien depuis l'annonce elle-même
  const auditMode = (input.mission ?? "vente") === "audit";
  const steps = auditMode ? (["Client", "Annonce à auditer"] as const) : STEPS;
  const [loading, setLoading] = useState(false);
  const [loadingStatus, setLoadingStatus] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<EstimateResponse | null>(null);
  const [history, setHistory] = useState<HistoryMeta[]>([]);
  const [acmHistory, setAcmHistory] = useState<DossierAcmMeta[]>([]);
  const [acmCible, setAcmCible] = useState<string | null>(null);
  const [historyLocked, setHistoryLocked] = useState(true);
  const [historyPwd, setHistoryPwd] = useState("");
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [printOnOpen, setPrintOnOpen] = useState(false);
  // Accès admin (pilotage) : second niveau au-dessus du mot de passe d'équipe.
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminOuvert, setAdminOuvert] = useState(false);

  const [docHistory, setDocHistory] = useState<DocHistoryMeta[]>([]);
  // Espace Historiques : sous-menu ouvert (estimations ou un type de
  // document) et recherche dans la section
  const [histoSection, setHistoSection] = useState<"" | "estimations" | DocType>("");
  const [histoQ, setHistoQ] = useState("");
  const histoQt = histoQ.trim().toLowerCase();
  const historyAffiche = history.filter(
    (h) => !histoQt || [h.client, h.bien, h.ville, h.negociateur].join(" ").toLowerCase().includes(histoQt),
  );
  // Historique UNIFIÉ des estimations : estimations classiques + dossiers ACM,
  // triés par date, pour que les deux apparaissent au même endroit.
  type LigneHisto =
    | { kind: "classic"; id: string; client: string; bien: string; ville: string; negociateur: string; createdAt: number; fourchetteBasse: number; fourchetteHaute: number; motif?: string }
    | { kind: "acm"; id: string; client: string; bien: string; ville: string; negociateur: string; createdAt: number; fourchetteBasse: number; fourchetteHaute: number };
  const estimationsUnifiees: LigneHisto[] = [
    ...history.map((h): LigneHisto => ({ kind: "classic", id: h.id, client: h.client, bien: h.bien, ville: h.ville, negociateur: h.negociateur, createdAt: h.createdAt, fourchetteBasse: h.fourchetteBasse, fourchetteHaute: h.fourchetteHaute, motif: h.motif })),
    ...acmHistory.map((d): LigneHisto => ({ kind: "acm", id: d.id, client: d.clientNom || d.reference, bien: `Estimation ACM${d.surface ? ` · ${d.surface} m²` : ""}`, ville: d.ville, negociateur: d.negociateur, createdAt: d.updatedAt || d.createdAt, fourchetteBasse: d.prix ? Math.max(0, d.prix - 10000) : 0, fourchetteHaute: d.prix ? d.prix + 10000 : 0 })),
  ]
    .filter((h) => !histoQt || [h.client, h.bien, h.ville, h.negociateur].join(" ").toLowerCase().includes(histoQt))
    .sort((a, b) => b.createdAt - a.createdAt);
  const docHistoryAffiche = docHistory.filter(
    (h) =>
      h.docType === histoSection &&
      (!histoQt || [h.titre, h.reference, h.negociateur].join(" ").toLowerCase().includes(histoQt)),
  );

  const refreshHistory = () => {
    listEstimations()
      .then((rows) => {
        setHistory(rows);
        setHistoryLocked(false);
      })
      .catch((err) => {
        if (err instanceof HistoryLockedError) setHistoryLocked(true);
      });
    listDocuments()
      .then(setDocHistory)
      .catch(() => {});
    listDossiersAcm()
      .then(setAcmHistory)
      .catch(() => {});
  };
  // Au chargement : si le mot de passe de la session est encore valide,
  // l'historique s'ouvre directement
  useEffect(refreshHistory, []);

  // « Refaire dans l'outil » depuis une estimation CLIENT : une fois la session
  // déverrouillée, on recharge le bien + les photos dans le formulaire et on
  // bascule sur l'outil d'estimation. Sans prefill en attente : aucun effet.
  useEffect(() => {
    if (historyLocked) return;
    let vivant = true;
    consommerPrefillEstimation().then((inp) => {
      if (vivant && inp) { setInput(inp); setUnivers("estimation"); }
    });
    return () => { vivant = false; };
  }, [historyLocked]);

  const unlockHistory = async () => {
    setHistoryError(null);
    setHistoryKey(historyPwd);
    try {
      const rows = await listEstimations();
      setHistory(rows);
      setHistoryLocked(false);
      setHistoryPwd("");
      listDocuments().then(setDocHistory).catch(() => {});
      listDossiersAcm().then(setAcmHistory).catch(() => {});
    } catch {
      setHistoryKey("");
      setHistoryError("Mot de passe incorrect.");
    }
  };

  // Revérifier le code admin stocké dès que la session d'équipe est ouverte.
  useEffect(() => {
    if (historyLocked) { setIsAdmin(false); return; }
    const code = getAdminKey();
    if (!code) { setIsAdmin(false); return; }
    let vivant = true;
    verifierCodeAdmin(code).then((ok) => { if (vivant) { if (ok) setIsAdmin(true); else { clearAdminKey(); setIsAdmin(false); } } });
    return () => { vivant = false; };
  }, [historyLocked]);

  // Quitter l'accès admin : on efface le code et on ramène les éventuels écrans
  // admin vers l'accueil.
  const quitterAdmin = () => {
    clearAdminKey();
    setIsAdmin(false);
    setUnivers((u) => (UNIVERS_ADMIN.includes(u) ? "" : u));
  };
  // Téléchargement direct depuis l'historique : ouvre le dossier puis
  // déclenche l'impression PDF une fois la page rendue
  useEffect(() => {
    if (result && printOnOpen) {
      setPrintOnOpen(false);
      const t = setTimeout(() => { void genererDossierPdf("dossier.pdf").catch(() => window.print()); }, 900);
      return () => clearTimeout(t);
    }
  }, [result, printOnOpen]);

  // Import « Chasse » depuis le bouton Piger (bookmarklet) : les données de
  // l'annonce arrivent dans le fragment d'URL (#chasse=…). On les met de côté
  // et on ouvre directement le module Chasse (Transaction), qui les traitera.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const h = window.location.hash;
    if (h.startsWith("#chasse=")) {
      try { sessionStorage.setItem("chasse_import", decodeURIComponent(h.slice("#chasse=".length))); } catch { /* ignore */ }
      try { window.history.replaceState(null, "", window.location.pathname + window.location.search); } catch { /* ignore */ }
      setMetier("transaction");
      setEspace("transaction");
      setUnivers("chasse");
    }
    // Ouverture directe de « Ma tournée » via ?matournee=<id> (lien depuis la
    // liste des tournées ou raccourci mobile du négociateur).
    try {
      const params = new URLSearchParams(window.location.search);
      const idT = params.get("matournee");
      if (idT !== null) {
        setTourneeCible(idT || undefined);
        setMetier("transaction");
        setEspace("transaction");
        setUnivers("ma-tournee");
        window.history.replaceState(null, "", window.location.pathname);
      }
    } catch { /* ignore */ }
  }, []);

  const openEntry = async (id: string, print: boolean) => {
    const full = await getEstimation(id).catch(() => null);
    if (!full) return;
    setInput(full.input);
    setPrintOnOpen(print);
    setResult(full.result);
    window.scrollTo({ top: 0 });
  };

  const removeEntry = async (id: string) => {
    await deleteEstimation(id).catch(() => {});
    refreshHistory();
  };

  // Ouvre un dossier ACM depuis l'historique (bascule sur l'outil ACM qui le charge).
  const openAcmEntry = (id: string) => {
    setAcmCible(id);
    setUnivers("estimation-acm");
    window.scrollTo({ top: 0 });
  };

  const removeAcmEntry = async (id: string) => {
    await deleteDossierAcm(id).catch(() => {});
    refreshHistory();
  };

  // Reclasse une estimation (motif) et met à jour la liste localement.
  const reclasser = async (id: string, motif: string) => {
    setHistory((hs) => hs.map((h) => (h.id === id ? { ...h, motif } : h)));
    await reclasserEstimation(id, motif).catch(() => {});
  };

  const openDocEntry = async (id: string) => {
    const full = await getDocument(id).catch(() => null);
    if (!full) return;
    setDocInput(full.input);
    setDocType(full.input.docType);
    setUnivers("documents");
    setResult(null);
    setDocResult(full.doc);
    window.scrollTo({ top: 0 });
  };

  const removeDocEntry = async (id: string) => {
    await deleteDocument(id).catch(() => {});
    refreshHistory();
  };

  const set = <K extends keyof PropertyInput>(key: K, value: PropertyInput[K]) =>
    setInput((prev) => ({ ...prev, [key]: value }));

  const num = (v: string) => (v === "" ? null : +v);
  const numFromLabel = (v: string) => (v === "" ? null : parseInt(v, 10));

  const stepValid = (s: number): boolean => {
    if (s === 0) return input.clientNom.trim() !== "";
    if (auditMode) return s !== 1 || /^https?:\/\/\S+/.test((input.urlAnnonce ?? "").trim());
    if (s === 1) return input.adresse.trim() !== "" && /^\d{5}$/.test(input.codePostal) && input.ville.trim() !== "";
    if (s === 2) return input.surfaceHabitable !== null && input.surfaceHabitable > 0;
    return true;
  };

  const stepError = (s: number): string =>
    s === 0
      ? "Renseignez au minimum le nom du client vendeur."
      : auditMode
        ? "Collez le lien complet de l'annonce à auditer (https://…)."
        : s === 1
          ? "Renseignez l'adresse, un code postal à 5 chiffres et la ville."
          : "Renseignez la surface habitable.";

  const goTo = (target: number) => {
    if (target <= step || [...Array(target).keys()].every(stepValid)) {
      setStep(target);
      setError(null);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const next = () => {
    if (!stepValid(step)) {
      setError(stepError(step));
      return;
    }
    goTo(step + 1);
  };

  const handlePhotos = async (files: FileList | null) => {
    if (!files) return;
    setError(null);
    try {
      const compressed: PhotoInput[] = [];
      for (const file of Array.from(files).slice(0, 20 - input.photos.length)) {
        compressed.push(await compressImage(file));
      }
      set("photos", [...input.photos, ...compressed]);
    } catch {
      setError("Impossible de traiter une des photos.");
    }
  };

  // Appelle une phase de l'analyse et lit le flux NDJSON (statuts + résultat)
  const streamPhase = async (payload: Record<string, unknown>, url = "/api/estimate"): Promise<Record<string, unknown>> => {
    const res = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json", "x-history-key": getHistoryKey() },
      body: JSON.stringify(payload),
    });
    if (!res.ok || !res.body) {
      const body = await res.json().catch(() => null);
      throw new Error(body?.error ?? `Erreur serveur (${res.status})`);
    }
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let result: Record<string, unknown> | null = null;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";
      for (const line of lines) {
        if (!line.trim()) continue;
        const msg = JSON.parse(line);
        if (msg.type === "status") setLoadingStatus(msg.label);
        else if (msg.type === "result") result = msg.data as Record<string, unknown>;
        else if (msg.type === "error") throw new Error(msg.error);
      }
    }
    if (!result) throw new Error("Analyse interrompue avant la fin — réessayez.");
    return result;
  };

  const submit = async () => {
    // La dernière étape se valide aussi (en audit, c'est l'URL de l'annonce)
    if (!stepValid(step)) {
      setError(stepError(step));
      return;
    }
    setLoading(true);
    setLoadingStatus("");
    setError(null);
    try {
      // Une seule phase : ventes réelles DVF autour de l'adresse du bien
      // + analyse des photos + rédaction du dossier
      const rapportPhase = await streamPhase({ ...input });
      const estimation = {
        report: rapportPhase.report,
        dvfSales: rapportPhase.dvfSales,
        dvfSource: rapportPhase.dvfSource,
        engine: rapportPhase.engine,
        subject: rapportPhase.subject ?? null,
      } as unknown as EstimateResponse;
      // Mission audit par lien : le serveur renvoie la fiche ENRICHIE par
      // l'annonce (localisation, surface, DPE…) — le dossier l'affiche.
      // On conserve TOUJOURS les photos téléversées localement : si l'écho
      // serveur les avait perdues, elles ne doivent pas disparaître du dossier.
      if (rapportPhase.input) {
        const srv = rapportPhase.input as PropertyInput;
        setInput({ ...srv, photos: srv.photos?.length ? srv.photos : input.photos });
      }
      setResult(estimation);
      window.scrollTo({ top: 0, behavior: "smooth" });
      // La sauvegarde dans l'historique partagé est faite par le serveur
      refreshHistory();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erreur inattendue");
    } finally {
      setLoading(false);
    }
  };

  const docReference = (): string => {
    if (docType === "annonce") return [docInput.typeBien, docInput.ville].filter(Boolean).join(" — ");
    if (docType === "social") return [docInput.reseau, docInput.typeBien, docInput.ville].filter(Boolean).join(" — ");
    if (docType === "crv") return docInput.clientNom ?? "";
    if (docType === "prospection") return docInput.cible || (docInput.contexte ?? "").slice(0, 50);
    if (docType === "bilan") return [docInput.clientNom, docInput.bilanPeriode].filter(Boolean).join(" — ");
    if (docType === "bonvisite") return [docInput.bvAcquereur, docInput.bvBien].filter(Boolean).join(" — ");
    if (docType === "preetatdate") return `Dossier ${docInput.nomDossier ?? ""} — ${docInput.copropriete ?? ""}`;
    if (docType === "facture") return `${docInput.factureNumero ?? ""} — ${docInput.factureClientNom ?? ""}`;
    if (docType === "compromis") return docInput.compromisObjetBien ?? "";
    if (docType === "mandat") return [docInput.mandatNumero ? `N° ${docInput.mandatNumero}` : "", (docInput.mandatMandant ?? "").split("\n")[0]].filter(Boolean).join(" — ");
    return "";
  };

  const sauverDocument = (doc: DocumentResult) => {
    if (!docType) return;
    void saveDocument({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      createdAt: Date.now(),
      docType,
      titre: DOC_LABELS[docType].titre,
      reference: docReference() || "—",
      negociateur: docInput.negociateur ?? "",
      doc,
      input: { ...docInput, docType },
    });
  };

  const docValid = (): string | null => {
    if (docType === "annonce") {
      if (!docInput.surface || !docInput.ville?.trim()) return "Renseignez au minimum la surface et la ville du bien.";
    }
    if (docType === "social") {
      if (!docInput.typeBien && !docInput.ville?.trim() && !docInput.atouts?.trim())
        return "Renseignez au minimum le type de bien, la ville ou les atouts.";
    }
    if (docType === "crv") {
      if (!docInput.clientNom?.trim()) return "Renseignez le nom du propriétaire destinataire.";
      if (!docInput.pointsAimes?.trim() && !docInput.objections?.trim()) return "Indiquez au moins un retour de visite (points aimés ou réserves).";
    }
    if (docType === "prospection") {
      if (!docInput.contexte?.trim()) return "Décrivez le contexte de la prospection (bien repéré, vente récente…).";
    }
    if (docType === "bonvisite") {
      if (!docInput.bvAcquereur?.trim()) return "Renseignez le nom et prénom du client acquéreur.";
      const biens = docInput.bvBiens?.length ? docInput.bvBiens : [{ bien: docInput.bvBien ?? "", mandat: docInput.bvMandat ?? "", vendeur: docInput.bvVendeur ?? "" }];
      if (!biens.some((b) => b.bien?.trim())) return "Renseignez au moins un bien visité (adresse / description).";
    }
    if (docType === "bilan") {
      if (!docInput.clientNom?.trim()) return "Renseignez le propriétaire destinataire du bilan.";
      if (bilanPdfs.length === 0 && !docInput.bilanNbVisites && !docInput.bilanComptesRendus?.trim())
        return "Ajoutez les comptes rendus de visite en PDF (ou indiquez au moins le nombre de visites).";
    }
    if (docType === "preetatdate") {
      if (!docInput.notaireNom?.trim()) return "Renseignez le nom de l'étude notariale destinataire.";
      if (!docInput.copropriete?.trim()) return "Renseignez le nom de la copropriété.";
      if (!docInput.numeroLot?.trim()) return "Renseignez le(s) numéro(s) de lot.";
      if (!docInput.nomDossier?.trim()) return "Renseignez le nom du dossier (ligne DOSSIER du devis).";
    }
    if (docType === "facture") {
      if (!docInput.factureNumero?.trim()) return "Renseignez le numéro de facture.";
      if (!docInput.factureClientNom?.trim()) return "Renseignez le client facturé.";
      if (!docInput.factureNotaire?.trim()) return "Renseignez le notaire chargé du dossier.";
      if (!docInput.commissionTTC || docInput.commissionTTC <= 0) return "Renseignez le montant de la commission TTC.";
    }
    if (docType === "mandat") {
      if (!docInput.mandatMandant?.trim()) return "Renseignez l'état civil du mandant (nom, prénom, adresse…).";
      if (!docInput.mandatBien?.trim()) return "Renseignez la désignation du bien à vendre.";
    }
    return null;
  };

  const submitDoc = async () => {
    const invalid = docValid();
    if (invalid) {
      setError(invalid);
      return;
    }
    // Modèles fixes (devis pré-état daté, facture, bon de visite) : sans IA
    if (docType === "preetatdate" || docType === "facture" || docType === "bonvisite" || docType === "mandat") {
      setError(null);
      const docFixe = { titre: DOC_LABELS[docType].titre, objet: "", blocs: [] };
      setDocResult(docFixe);
      sauverDocument(docFixe);
      window.scrollTo({ top: 0, behavior: "smooth" });
      refreshHistory();
      return;
    }
    setLoading(true);
    setLoadingStatus("");
    setError(null);
    try {
      // La photo reste côté client (affichage) — inutile de l'envoyer à l'IA
      const { negociateurPhoto: _photo, ...docSansPhoto } = docInput;
      // Bilan : joindre les comptes rendus PDF (les plus légers d'abord,
      // sous la limite d'envoi serveur ~4,5 Mo)
      let crPdfs: { nom: string; data: string }[] | undefined;
      if (docType === "bilan" && bilanPdfs.length > 0) {
        const triees = [...bilanPdfs].sort((a, b) => a.taille - b.taille);
        let total = 0;
        crPdfs = [];
        for (const p of triees) {
          if (total + p.taille > 3_800_000) continue;
          total += p.taille;
          crPdfs.push({ nom: p.nom, data: p.data });
        }
      }
      // Post social : honorer la sélection par défaut (Instagram / dynamique)
      const socialDefaults =
        docType === "social"
          ? { reseau: docInput.reseau || "Instagram", tonSocial: docInput.tonSocial || "dynamique" }
          : {};
      const res = await streamPhase(
        { ...docSansPhoto, ...socialDefaults, docType, ...(crPdfs ? { crPdfs } : {}) },
        "/api/document",
      );
      setDocResult(res.doc as DocumentResult);
      sauverDocument(res.doc as DocumentResult);
      window.scrollTo({ top: 0, behavior: "smooth" });
      refreshHistory();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erreur inattendue");
    } finally {
      setLoading(false);
    }
  };

  const numLabel = (v: number | null) => (v === null ? "" : v >= 8 ? "8 et +" : String(v));

  return (
    <div className="min-h-screen">
      {loading && <LoadingOverlay status={loadingStatus} />}

      {historyLocked ? (
        <>
          <header className="bg-navy-deep text-white print:hidden">
            <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-5">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-copper text-lg font-black">21</div>
                <div>
                  <h1 className="text-lg font-bold leading-tight">IA Century21-Icazaimmobilier</h1>
                  <p className="text-xs text-slate-300">Estimations &amp; documents pour l&apos;équipe commerciale</p>
                </div>
              </div>
            </div>
          </header>
          <main className="mx-auto max-w-5xl px-4 py-8">
            <div className="mx-auto mt-16 max-w-md rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm print:hidden">
              <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-copper text-xl font-black text-white">21</div>
              <h2 className="text-xl font-bold text-navy">IA Century21-Icazaimmobilier</h2>
              <p className="mt-1 text-sm text-slate-500">
                Accès réservé à l&apos;équipe — saisissez le mot de passe de l&apos;agence pour ouvrir
                les estimations, la génération de documents et les historiques.
              </p>
              <input
                type="password"
                className={`${inputCls} mt-5 text-center`}
                placeholder="Mot de passe de l'agence"
                value={historyPwd}
                onChange={(e) => setHistoryPwd(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && unlockHistory()}
                autoFocus
              />
              <button
                type="button"
                onClick={unlockHistory}
                className="mt-3 w-full rounded-xl bg-navy px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-navy-deep"
              >
                Entrer
              </button>
              {historyError && <p className="mt-3 text-sm text-red-600">{historyError}</p>}
            </div>
          </main>
        </>
      ) : espace === "" ? (
        <Portail onTransaction={() => setEspace("transaction")} />
      ) : (
        <>
          {adminOuvert && (
            <AdminUnlock
              onClose={() => setAdminOuvert(false)}
              onSuccess={(code) => { setAdminKey(code); setIsAdmin(true); setAdminOuvert(false); }}
            />
          )}
          <CrmChrome
            univers={univers}
            histoSection={histoSection}
            metier={metier}
            onMetier={setMetier}
            isAdmin={isAdmin}
            onAdmin={() => setAdminOuvert(true)}
            onQuitterAdmin={quitterAdmin}
            onPortail={() => { setUnivers(""); setMetier("transaction"); setEspace(""); }}
            onNavigate={(v, h) => {
              setResult(null); setStep(0); setDocResult(null); setDocType(""); setError(null);
              setHistoSection((h ?? "") as typeof histoSection); setHistoQ(""); setMetier("transaction");
              setUnivers(v as typeof univers);
              window.scrollTo({ top: 0 });
            }}
            onReset={() => {
              setResult(null); setStep(0); setDocResult(null); setDocType(""); setError(null);
              setMetier("transaction"); setUnivers("");
              window.scrollTo({ top: 0 });
            }}
          />
          <main className="min-h-screen pt-16 print:pt-0 md:pl-[268px] print:md:pl-0">
            <div className="mx-auto max-w-5xl px-4 py-8">
              {metier !== "transaction" ? (
                <MetierBientot metier={metier} onRetour={() => setMetier("transaction")} />
              ) : result ? (
          <Report result={result} input={input} onReset={() => { setResult(null); setStep(0); }} />
        ) : docResult ? (
          <DocumentPage
            doc={docResult}
            input={{ ...docInput, docType: (docType || "annonce") as DocType }}
            onReset={() => setDocResult(null)}
            onSauvegarder={(dSaisie) => {
              setDocInput(dSaisie);
              void saveDocument({
                id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
                createdAt: Date.now(),
                docType: "compromis",
                titre: DOC_LABELS.compromis.titre,
                reference: dSaisie.compromisObjetBien || "—",
                negociateur: dSaisie.negociateur ?? "",
                doc: { titre: DOC_LABELS.compromis.titre, objet: "", blocs: [] },
                input: dSaisie,
              });
              refreshHistory();
            }}
          />
        ) : (
          <>
            {univers === "clients" && <ClientsPage onRetour={() => setUnivers("")} onOuvrirEstimation={(id) => void openEntry(id, false)} />}
            {univers === "visites" && <VisitesPage onRetour={() => setUnivers("")} />}

            {univers === "registre" && <RegistrePage onRetour={() => setUnivers("")} />}


            {univers === "leads" && <LeadsPage onRetour={() => setUnivers("")} />}
            {univers === "chasse" && <ChassePage ficheCible={chasseCible} onRetour={() => { setChasseCible(undefined); setUnivers(""); }} />}
            {univers === "coproprietes" && <CoproprietesPage onRetour={() => setUnivers("")} />}
            {univers === "prospection-syndic" && <ProspectionSyndicPage onRetour={() => setUnivers("")} />}
            {univers === "nos-copros" && <NosCoprosPage onRetour={() => setUnivers("")} />}
            {univers === "travaux" && <TravauxPage onRetour={() => setUnivers("")} />}
            {univers === "estimation-acm" && <EstimationAcmPage dossierInitial={acmCible} onRetour={() => { setAcmCible(null); setUnivers(""); refreshHistory(); }} />}
            {univers === "rapprochement" && <RapprochementPage onRetour={() => setUnivers("")} />}
            {univers === "sinistres" && <SinistresPage onRetour={() => setUnivers("")} />}
            {univers === "recommandes" && <RecommandesPage onRetour={() => setUnivers("")} />}
            {univers === "pilotage-sinistres" && isAdmin && <PilotageSinistresPage onRetour={() => setUnivers("")} onOuvrirSinistres={() => setUnivers("sinistres")} onOuvrirRecommandes={() => setUnivers("recommandes")} />}
            {univers === "rapprochement-dpe" && isAdmin && <RapprochementDpePage onRetour={() => setUnivers("")} />}
            {univers === "veille" && <VeilleDpePage onRetour={() => setUnivers("")} onOuvrirEstimation={(id) => void openEntry(id, false)} />}
            {univers === "acquereurs" && <AcquereursPage onRetour={() => setUnivers("")} onOuvrirEstimation={(id) => void openEntry(id, false)} />}
            {univers === "prospection" && <ProspectionPage onRetour={() => setUnivers("")} />}
            {univers === "ma-tournee" && <MaTourneePage tourneeId={tourneeCible} onRetour={() => { setTourneeCible(undefined); setUnivers("prospection"); }} />}
            {univers === "flyers" && <FlyersPage onRetour={() => setUnivers("")} />}
            {univers === "estimations-clients" && <EstimationsClientsPage onRetour={() => setUnivers("")} />}
            {!isAdmin && UNIVERS_ADMIN.includes(univers) && (
              <div className="mx-auto max-w-md rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm">
                <div className="text-4xl">🔒</div>
                <h2 className="mt-3 text-xl font-bold text-navy">Espace réservé à la direction</h2>
                <p className="mt-2 text-sm text-slate-500">Cette section (pilotage, transactions, sauvegarde, réglages) nécessite l&apos;accès admin.</p>
                <div className="mt-5 flex flex-wrap justify-center gap-3">
                  <button type="button" onClick={() => setAdminOuvert(true)} className="rounded-xl bg-navy px-5 py-2.5 text-sm font-bold text-white transition hover:bg-navy-deep">🔑 Déverrouiller l&apos;accès admin</button>
                  <button type="button" onClick={() => setUnivers("")} className="rounded-xl border border-slate-300 px-5 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50">← Accueil</button>
                </div>
              </div>
            )}
            {univers === "dashboard" && isAdmin && <DashboardPage onRetour={() => setUnivers("")} />}
            {univers === "negociateurs" && isAdmin && <NegociateursPage onRetour={() => setUnivers("")} />}
            {univers === "espace" && <EspaceNegociateurPage onRetour={() => setUnivers("")} onOuvrirChasse={(id) => { setChasseCible(id); setUnivers("chasse"); window.scrollTo({ top: 0 }); }} onOuvrirTournee={(id) => { setTourneeCible(id); setUnivers("ma-tournee"); window.scrollTo({ top: 0 }); }} onOuvrirOrganisation={() => { setUnivers("organisation"); window.scrollTo({ top: 0 }); }} />}
            {univers === "formation" && <FormationPage onRetour={() => setUnivers("")} />}
            {univers === "phoning" && <PhoningPage onRetour={() => setUnivers("")} estAdmin={isAdmin} />}
            {univers === "process" && <ProcessPage onRetour={() => setUnivers("")} />}
            {univers === "organisation" && <OrganisationPage onRetour={() => setUnivers("")} estAdmin={isAdmin} />}
            {univers === "transactions" && isAdmin && <TransactionsPage onRetour={() => setUnivers("")} />}
            {univers === "reglages" && isAdmin && <><ReglagesMotDePasse /><ClePasserelleLeads /></>}

            {univers === "" && (
              <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 print:hidden">
                {isAdmin && (
                <button
                  type="button"
                  onClick={() => setUnivers("dashboard")}
                  className="group rounded-3xl border-2 border-navy bg-navy p-8 text-left shadow-sm transition hover:shadow-lg"
                >
                  <div className="mb-3 text-4xl">📊</div>
                  <div className="text-xl font-bold text-white">Tableau de bord</div>
                  <p className="mt-1 text-sm text-slate-300">
                    Vos statistiques en un coup d'œil (leads, conversion, dossiers, mandats, CA potentiel)
                    et le pipeline commercial visuel des leads et acquéreurs.
                  </p>
                  <span className="mt-4 inline-block rounded-lg bg-copper px-4 py-2 text-sm font-semibold text-white transition group-hover:brightness-110">
                    Ouvrir le tableau de bord →
                  </span>
                </button>
                )}
                {isAdmin && (
                <button
                  type="button"
                  onClick={() => setUnivers("negociateurs")}
                  className="group rounded-3xl border-2 border-slate-200 bg-white p-8 text-left shadow-sm transition hover:border-copper hover:shadow-lg"
                >
                  <div className="mb-3 text-4xl">👔</div>
                  <div className="text-xl font-bold text-navy">Suivi des négociateurs</div>
                  <p className="mt-1 text-sm text-slate-500">
                    L'activité de chaque négociateur, interconnectée : estimations, leads reçus/traités/convertis,
                    appels, RDV, mandats et dossiers — par période, triable.
                  </p>
                  <span className="mt-4 inline-block rounded-lg bg-navy px-4 py-2 text-sm font-semibold text-white transition group-hover:bg-navy-deep">
                    Voir l'activité →
                  </span>
                </button>
                )}
                <button
                  type="button"
                  onClick={() => setUnivers("espace")}
                  className="group rounded-3xl border-2 border-slate-200 bg-white p-8 text-left shadow-sm transition hover:border-copper hover:shadow-lg"
                >
                  <div className="mb-3 text-4xl">👤</div>
                  <div className="text-xl font-bold text-navy">Espace négociateur</div>
                  <p className="mt-1 text-sm text-slate-500">
                    L'espace perso de Léa, Émilie (ou chaque négociateur) : leurs leads, acquéreurs,
                    ventes et estimations réunis, avec les relances à faire en priorité.
                  </p>
                  <span className="mt-4 inline-block rounded-lg bg-copper px-4 py-2 text-sm font-semibold text-white transition group-hover:brightness-110">
                    Ouvrir mon espace →
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setUnivers("estimation")}
                  className="group rounded-3xl border-2 border-slate-200 bg-white p-8 text-left shadow-sm transition hover:border-copper hover:shadow-lg"
                >
                  <div className="mb-3 text-4xl">🏠</div>
                  <div className="text-xl font-bold text-navy">Estimation</div>
                  <p className="mt-1 text-sm text-slate-500">
                    Avis de valeur vente, audit de commercialisation, estimation locative,
                    bien vendu loué — dossiers Century 21 générés par l'IA.
                  </p>
                  <span className="mt-4 inline-block rounded-lg bg-navy px-4 py-2 text-sm font-semibold text-white transition group-hover:bg-navy-deep">
                    Choisir une estimation →
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setUnivers("documents")}
                  className="group rounded-3xl border-2 border-slate-200 bg-white p-8 text-left shadow-sm transition hover:border-copper hover:shadow-lg"
                >
                  <div className="mb-3 text-4xl">📄</div>
                  <div className="text-xl font-bold text-navy">Génération de documents</div>
                  <p className="mt-1 text-sm text-slate-500">
                    Les documents de l'agence rédigés par l'IA : annonces, courriers,
                    comptes rendus… prêts à imprimer.
                  </p>
                  <span className="mt-4 inline-block rounded-lg bg-copper px-4 py-2 text-sm font-semibold text-white transition group-hover:brightness-110">
                    Choisir un document →
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setUnivers("flyers")}
                  className="group rounded-3xl border-2 border-slate-200 bg-white p-8 text-left shadow-sm transition hover:border-copper hover:shadow-lg"
                >
                  <div className="mb-3 text-4xl">🖨️</div>
                  <div className="text-xl font-bold text-navy">Flyers de prospection</div>
                  <p className="mt-1 text-sm text-slate-500">
                    Plusieurs visuels prêts à imprimer, 2 flyers par A4. Personnalisez au nom
                    de chaque boîte aux lettres via un fichier CSV.
                  </p>
                  <span className="mt-4 inline-block rounded-lg bg-copper px-4 py-2 text-sm font-semibold text-white transition group-hover:brightness-110">
                    Créer des flyers →
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setUnivers("clients")}
                  className="group rounded-3xl border-2 border-slate-200 bg-white p-8 text-left shadow-sm transition hover:border-copper hover:shadow-lg"
                >
                  <div className="mb-3 text-4xl">📁</div>
                  <div className="text-xl font-bold text-navy">Dossiers clients</div>
                  <p className="mt-1 text-sm text-slate-500">
                    Toutes les pièces PDF de vos clients au même endroit : comptes rendus,
                    mandat, diagnostics… avec recherche, et réutilisables dans les documents.
                  </p>
                  <span className="mt-4 inline-block rounded-lg bg-navy px-4 py-2 text-sm font-semibold text-white transition group-hover:bg-navy-deep">
                    Ouvrir les dossiers →
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setUnivers("leads")}
                  className="group rounded-3xl border-2 border-slate-200 bg-white p-8 text-left shadow-sm transition hover:border-copper hover:shadow-lg"
                >
                  <div className="mb-3 text-4xl">📥</div>
                  <div className="text-xl font-bold text-navy">Leads entrant</div>
                  <p className="mt-1 text-sm text-slate-500">
                    Les leads de vos campagnes marketing (Facebook / Instagram Ads, site) —
                    suivi complet : transféré, à appeler, RDV fixé, converti ou non.
                  </p>
                  <span className="mt-4 inline-block rounded-lg bg-copper px-4 py-2 text-sm font-semibold text-white transition group-hover:brightness-110">
                    Ouvrir les leads →
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setUnivers("chasse")}
                  className="group rounded-3xl border-2 border-slate-200 bg-white p-8 text-left shadow-sm transition hover:border-copper hover:shadow-lg"
                >
                  <div className="mb-3 text-4xl">🏹</div>
                  <div className="text-xl font-bold text-navy">Chasse immobilière</div>
                  <p className="mt-1 text-sm text-slate-500">
                    Repérez un bien en ligne : collez le lien de l&apos;annonce, l&apos;IA récupère
                    les photos et les infos, ajoutez votre estimation et votre suivi.
                  </p>
                  <span className="mt-4 inline-block rounded-lg bg-copper px-4 py-2 text-sm font-semibold text-white transition group-hover:brightness-110">
                    Ouvrir la chasse →
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setUnivers("estimations-clients")}
                  className="group rounded-3xl border-2 border-slate-200 bg-white p-8 text-left shadow-sm transition hover:border-copper hover:shadow-lg"
                >
                  <div className="mb-3 text-4xl">🏛️</div>
                  <div className="text-xl font-bold text-navy">Estimations clients</div>
                  <p className="mt-1 text-sm text-slate-500">
                    Les estimations réalisées par les particuliers sur le site public : coordonnées,
                    bien, photos, valeur estimée, projet et suivi commercial.
                  </p>
                  <span className="mt-4 inline-block rounded-lg bg-navy px-4 py-2 text-sm font-semibold text-white transition group-hover:bg-navy-deep">
                    Ouvrir les estimations →
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setUnivers("registre")}
                  className="group rounded-3xl border-2 border-slate-200 bg-white p-8 text-left shadow-sm transition hover:border-copper hover:shadow-lg"
                >
                  <div className="mb-3 text-4xl">📞</div>
                  <div className="text-xl font-bold text-navy">Registre des appels</div>
                  <p className="mt-1 text-sm text-slate-500">
                    Le registre de l'assistante : consigner chaque appel, mail et passage agence,
                    rechercher, et extraire les données (Excel/CSV). Votre historique est déjà importé.
                  </p>
                  <span className="mt-4 inline-block rounded-lg bg-navy px-4 py-2 text-sm font-semibold text-white transition group-hover:bg-navy-deep">
                    Ouvrir le registre →
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setUnivers("visites")}
                  className="group rounded-3xl border-2 border-slate-200 bg-white p-8 text-left shadow-sm transition hover:border-copper hover:shadow-lg"
                >
                  <div className="mb-3 text-4xl">🎬</div>
                  <div className="text-xl font-bold text-navy">Montage vidéo</div>
                  <p className="mt-1 text-sm text-slate-500">
                    Visite virtuelle 360° (Insta360) avec lien de partage, ou montage vidéo
                    classique du bien à partir des photos — prêt pour vos Reels.
                  </p>
                  <span className="mt-4 inline-block rounded-lg bg-copper px-4 py-2 text-sm font-semibold text-white transition group-hover:brightness-110">
                    Ouvrir le montage vidéo →
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => { setHistoSection(""); setHistoQ(""); setUnivers("historique"); }}
                  className="group rounded-3xl border-2 border-slate-200 bg-white p-8 text-left shadow-sm transition hover:border-copper hover:shadow-lg"
                >
                  <div className="mb-3 text-4xl">🗂️</div>
                  <div className="text-xl font-bold text-navy">Historiques</div>
                  <p className="mt-1 text-sm text-slate-500">
                    Toutes les estimations et tous les documents générés par l'équipe —
                    consulter, télécharger, supprimer.
                  </p>
                  <span className="mt-4 inline-block rounded-lg bg-copper px-4 py-2 text-sm font-semibold text-white transition group-hover:brightness-110">
                    Ouvrir les historiques →
                  </span>
                </button>
              </div>
            )}

            {/* Sauvegarde complète (télécharge tout le contenu en .zip) — admin */}
            {isAdmin && (univers === "" || univers === "sauvegarde") && (
              <div className="mb-10 flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-5 py-4 print:hidden">
                <div className="mr-auto">
                  <div className="text-sm font-bold text-navy">💾 Sauvegarde complète</div>
                  <p className="text-xs text-slate-500">
                    Télécharge un fichier .zip avec TOUT : dossiers clients (+ pièces PDF), estimations,
                    documents générés, registre des appels, leads et visites. À faire régulièrement pour ne rien perdre.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void lancerSauvegarde()}
                  disabled={sauvegarde === "encours"}
                  className="rounded-xl bg-navy px-5 py-2.5 text-sm font-bold text-white transition hover:bg-navy-deep disabled:opacity-50"
                >
                  {sauvegarde === "encours" ? "Sauvegarde en cours…" : "⬇ Télécharger la sauvegarde (.zip)"}
                </button>
                {sauvegardeMsg && (
                  <span className={`w-full text-xs font-semibold ${sauvegarde === "erreur" ? "text-red-600" : "text-slate-600"}`}>{sauvegardeMsg}</span>
                )}
              </div>
            )}

            {univers === "estimation" && (
            <>
            <button
              type="button"
              onClick={() => setUnivers("")}
              className="mb-4 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-600 transition hover:bg-slate-100 print:hidden"
            >
              ← Accueil
            </button>
            <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4 print:hidden">
              {(
                [
                  ["vente", "💶", "Estimation vente", "Avis de valeur pour vendre le bien"],
                  ["audit", "🔍", "Audit de commercialisation", "Collez le lien de l'annonce : l'IA fait le reste"],
                  ["locatif", "🔑", "Estimation locative", "Loyer conseillé + rendement locatif"],
                  ["bienloue", "🏢", "Bien vendu loué", "Prix par la rentabilité nette 6 à 8 %"],
                ] as const
              ).map(([m, icon, titre, texte]) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => { set("mission", m); setStep(0); }}
                  className={`rounded-2xl border-2 p-4 text-left transition ${
                    (input.mission ?? "vente") === m
                      ? "border-copper bg-copper-soft/50 shadow-md"
                      : "border-slate-200 bg-white hover:border-slate-300"
                  }`}
                >
                  <div className="mb-1 text-2xl">{icon}</div>
                  <div className="text-sm font-bold text-navy">{titre}</div>
                  <div className="mt-0.5 text-xs text-slate-500">{texte}</div>
                </button>
              ))}
            </div>

            <nav className="mb-8 print:hidden">
              <div className="flex items-center">
                {steps.map((label, i) => (
                  <div key={label} className={`flex items-center ${i < steps.length - 1 ? "flex-1" : ""}`}>
                    <button type="button" onClick={() => goTo(i)} className="group flex flex-col items-center gap-1.5">
                      <span
                        className={`flex h-9 w-9 items-center justify-center rounded-full text-sm font-bold transition ${
                          i === step
                            ? "bg-copper text-white shadow-md shadow-copper/40"
                            : i < step
                              ? "bg-navy text-white"
                              : "border-2 border-slate-300 bg-white text-slate-400 group-hover:border-navy/40"
                        }`}
                      >
                        {i < step ? "✓" : i + 1}
                      </span>
                      <span
                        className={`hidden text-xs font-medium sm:block ${
                          i === step ? "text-copper" : i < step ? "text-navy" : "text-slate-400"
                        }`}
                      >
                        {label}
                      </span>
                    </button>
                    {i < steps.length - 1 && (
                      <div className={`mx-2 mb-5 h-0.5 flex-1 rounded ${i < step ? "bg-navy" : "bg-slate-300"}`} />
                    )}
                  </div>
                ))}
              </div>
            </nav>

            <div key={step} className="rise-in rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
              {step === 0 && (
                <>
                  <h2 className="mb-1 text-xl font-bold text-navy">Le client vendeur</h2>
                  <p className="mb-6 text-sm text-slate-500">
                    Ces informations figurent sur la page de garde du dossier remis au client.
                  </p>
                  <div className="grid gap-4 sm:grid-cols-3">
                    <Select label="Civilité" value={input.clientCivilite} onChange={(v) => set("clientCivilite", v)} options={OPT.civilite} />
                    <Field label="Nom *">
                      <input className={inputCls} value={input.clientNom} onChange={(e) => set("clientNom", e.target.value)} placeholder="Dupont" />
                    </Field>
                    <Field label="Prénom">
                      <input className={inputCls} value={input.clientPrenom} onChange={(e) => set("clientPrenom", e.target.value)} placeholder="Marie" />
                    </Field>
                    <Field label="Téléphone">
                      <input className={inputCls} inputMode="tel" value={input.clientTel} onChange={(e) => set("clientTel", e.target.value)} placeholder="06 12 34 56 78" />
                    </Field>
                    <Field label="Email">
                      <input className={inputCls} inputMode="email" value={input.clientEmail} onChange={(e) => set("clientEmail", e.target.value)} placeholder="marie.dupont@mail.fr" />
                    </Field>
                    <Select label="Horizon de vente" value={input.horizonVente} onChange={(v) => set("horizonVente", v)} options={OPT.horizon} />
                    <Field label="Motif de l'estimation">
                      <select className={inputCls} value={input.motif ?? "vente"} onChange={(e) => set("motif", e.target.value as PropertyInput["motif"])}>
                        {MOTIFS.map((m) => <option key={m.id} value={m.id}>{m.label}{m.rappro ? "" : " — hors rapprochements"}</option>)}
                      </select>
                    </Field>
                    <Field label="Négociateur en charge">
                      <input className={inputCls} value={input.negociateur} onChange={(e) => set("negociateur", e.target.value)} placeholder="Votre nom (affiché sur le dossier)" list="negos-app" />
                      <datalist id="negos-app">{NEGOCIATEURS.map((n) => <option key={n} value={n} />)}</datalist>
                    </Field>
                    <Field label="Téléphone du négociateur">
                      <input className={inputCls} inputMode="tel" value={input.negociateurTel} onChange={(e) => set("negociateurTel", e.target.value)} placeholder="06 12 34 56 78" />
                    </Field>
                    <Field label="Email du négociateur">
                      <input className={inputCls} inputMode="email" value={input.negociateurEmail} onChange={(e) => set("negociateurEmail", e.target.value)} placeholder="prenom.nom@century21.fr" />
                    </Field>
                    <Field label="Photo du négociateur (affichée sur le dossier)" className="sm:col-span-3">
                      <div className="flex items-center gap-3">
                        {input.negociateurPhoto ? (
                          <>
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={`data:${input.negociateurPhoto.mediaType};base64,${input.negociateurPhoto.data}`}
                              alt="Photo du négociateur"
                              className="h-14 w-14 rounded-full border-2 border-copper object-cover"
                            />
                            <button
                              type="button"
                              onClick={() => set("negociateurPhoto", null)}
                              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-500 transition hover:bg-red-50 hover:text-red-600"
                            >
                              Retirer
                            </button>
                          </>
                        ) : (
                          <label className="cursor-pointer rounded-lg border border-dashed border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-500 transition hover:border-copper hover:text-copper">
                            📷 Ajouter ma photo
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={async (e) => {
                                const f = e.target.files?.[0];
                                if (!f) return;
                                try {
                                  set("negociateurPhoto", await compressImage(f));
                                } catch {
                                  setError("Impossible de traiter la photo.");
                                }
                              }}
                            />
                          </label>
                        )}
                      </div>
                    </Field>
                  </div>
                </>
              )}

              {step === 1 && !auditMode && (
                <>
                  <h2 className="mb-1 text-xl font-bold text-navy">Où se situe le bien ?</h2>
                  <p className="mb-6 text-sm text-slate-500">
                    Le code postal déclenche la récupération automatique des ventes réelles DVF et la
                    recherche web du marché local.
                  </p>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Adresse *" className="sm:col-span-2">
                      <input className={inputCls} value={input.adresse} onChange={(e) => set("adresse", e.target.value)} placeholder="12 rue de la République" />
                    </Field>
                    <Field label="Code postal *">
                      <input className={inputCls} inputMode="numeric" maxLength={5} value={input.codePostal} onChange={(e) => set("codePostal", e.target.value.replace(/\D/g, ""))} placeholder="69001" />
                    </Field>
                    <Field label="Ville *">
                      <input className={inputCls} value={input.ville} onChange={(e) => set("ville", e.target.value)} placeholder="Lyon" />
                    </Field>
                    <Field label="Quartier / secteur" className="sm:col-span-2">
                      <input className={inputCls} value={input.quartier} onChange={(e) => set("quartier", e.target.value)} placeholder="Presqu'île, proche métro" />
                    </Field>
                  </div>
                </>
              )}

              {step === 2 && !auditMode && (
                <>
                  <h2 className="mb-1 text-xl font-bold text-navy">Décrivez le bien</h2>
                  <p className="mb-6 text-sm text-slate-500">
                    Tout se sélectionne — seule la surface se saisit. Plus la fiche est complète, plus
                    l&apos;estimation est précise.
                  </p>
                  <div className="mb-5 flex flex-wrap gap-2">
                    {(["appartement", "maison", "terrain", "immeuble", "local"] as const).map((t) => (
                      <Chip key={t} active={input.typeBien === t} onClick={() => set("typeBien", t)}>
                        {t === "local" ? "Local commercial" : t.charAt(0).toUpperCase() + t.slice(1)}
                      </Chip>
                    ))}
                  </div>

                  <h3 className="mb-3 mt-6 text-xs font-bold uppercase tracking-widest text-copper">Dimensions</h3>
                  <div className="grid gap-4 sm:grid-cols-3">
                    <Field label={input.typeBien === "maison" ? "Surface habitable du logement principal (m²) *" : "Surface habitable (m²) *"}>
                      <input type="number" min={1} className={inputCls} value={input.surfaceHabitable ?? ""} onChange={(e) => set("surfaceHabitable", num(e.target.value))} placeholder="65" />
                    </Field>
                    <Field label="Surface terrain (m²)">
                      <input type="number" className={inputCls} value={input.surfaceTerrain ?? ""} onChange={(e) => set("surfaceTerrain", num(e.target.value))} placeholder="—" />
                    </Field>
                    <Select label="Pièces" value={numLabel(input.nbPieces)} onChange={(v) => set("nbPieces", numFromLabel(v))} options={OPT.pieces} />
                    <Select label="Chambres" value={numLabel(input.nbChambres)} onChange={(v) => set("nbChambres", numFromLabel(v))} options={OPT.pieces} />
                    <Select label="Salles de bain / d'eau" value={numLabel(input.nbSallesDeBain)} onChange={(v) => set("nbSallesDeBain", numFromLabel(v))} options={OPT.pieces} />
                    <Select label="Étage / niveaux" value={input.etage} onChange={(v) => set("etage", v)} options={OPT.etage} />
                  </div>

                  <h3 className="mb-3 mt-6 text-xs font-bold uppercase tracking-widest text-copper">Construction & état</h3>
                  <div className="grid gap-4 sm:grid-cols-3">
                    <Select label="Année de construction" value={input.anneeConstruction} onChange={(v) => set("anneeConstruction", v)} options={OPT.annee} />
                    <Select label="État général" value={input.etatGeneral} onChange={(v) => set("etatGeneral", v)} options={OPT.etat} />
                    <Select label="Chauffage" value={input.chauffage} onChange={(v) => set("chauffage", v)} options={OPT.chauffage} />
                    <Select label="Menuiseries / vitrage" value={input.menuiseries} onChange={(v) => set("menuiseries", v)} options={OPT.menuiseries} />
                    <Select label="Cuisine" value={input.cuisine} onChange={(v) => set("cuisine", v)} options={OPT.cuisine} />
                    {input.typeBien === "maison" && (
                      <Select label="Mitoyenneté" value={input.mitoyennete} onChange={(v) => set("mitoyennete", v)} options={OPT.mitoyennete} />
                    )}
                  </div>
                  <div className="mt-4">
                    <ChipGroup label="Travaux à prévoir" options={OPT.travaux} values={input.travauxAPrevoir} onChange={(v) => set("travauxAPrevoir", v)} />
                  </div>

                  <h3 className="mb-3 mt-6 text-xs font-bold uppercase tracking-widest text-copper">Diagnostics énergie</h3>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="mr-1 text-xs font-semibold uppercase tracking-wide text-slate-500">DPE</span>
                    {["A", "B", "C", "D", "E", "F", "G"].map((l) => (
                      <button
                        key={l}
                        type="button"
                        onClick={() => set("dpe", input.dpe === l ? "" : l)}
                        className={`h-9 w-9 rounded-lg text-sm font-bold text-white transition ${
                          input.dpe === l ? "scale-110 ring-2 ring-navy ring-offset-2" : "opacity-60 hover:opacity-100"
                        }`}
                        style={{ background: DPE_COLORS[l] }}
                      >
                        {l}
                      </button>
                    ))}
                    <span className="ml-4 mr-1 text-xs font-semibold uppercase tracking-wide text-slate-500">GES</span>
                    {["A", "B", "C", "D", "E", "F", "G"].map((l) => (
                      <button
                        key={l}
                        type="button"
                        onClick={() => set("ges", input.ges === l ? "" : l)}
                        className={`h-7 w-7 rounded-md text-xs font-bold transition ${
                          input.ges === l
                            ? "bg-navy text-white ring-2 ring-navy ring-offset-2"
                            : "bg-slate-200 text-slate-600 hover:bg-slate-300"
                        }`}
                      >
                        {l}
                      </button>
                    ))}
                  </div>

                  <h3 className="mb-3 mt-6 text-xs font-bold uppercase tracking-widest text-copper">Cadre de vie</h3>
                  <div className="grid gap-4 sm:grid-cols-3">
                    <Select label="Luminosité" value={input.luminosite} onChange={(v) => set("luminosite", v)} options={OPT.luminosite} />
                    <Select label="Vue" value={input.vue} onChange={(v) => set("vue", v)} options={OPT.vue} />
                    <Select label="Environnement sonore" value={input.environnement} onChange={(v) => set("environnement", v)} options={OPT.environnement} />
                  </div>
                  <div className="mt-4 space-y-4">
                    <ChipGroup label="Exposition" options={OPT.exposition} values={input.exposition} onChange={(v) => set("exposition", v)} />
                    <ChipGroup label="Extérieurs" options={OPT.exterieur} values={input.exterieur} onChange={(v) => set("exterieur", v)} />
                    <ChipGroup label="Équipements & options" options={OPT.equipements} values={input.equipements} onChange={(v) => set("equipements", v)} />
                    <div className="flex flex-wrap gap-2">
                      <Chip active={input.ascenseur} onClick={() => set("ascenseur", !input.ascenseur)}>Ascenseur</Chip>
                      <Chip active={input.cave} onClick={() => set("cave", !input.cave)}>Cave</Chip>
                    </div>
                  </div>

                  <h3 className="mb-3 mt-6 text-xs font-bold uppercase tracking-widest text-copper">Stationnement & charges</h3>
                  <div className="grid gap-4 sm:grid-cols-3">
                    <Select label="Stationnement" value={input.stationnement} onChange={(v) => set("stationnement", v)} options={OPT.stationnement} />
                    <Field label="Charges copro (€/mois)">
                      <input type="number" className={inputCls} value={input.chargesCopro ?? ""} onChange={(e) => set("chargesCopro", num(e.target.value))} placeholder="—" />
                    </Field>
                    <Field label="Taxe foncière (€/an)">
                      <input type="number" className={inputCls} value={input.taxeFonciere ?? ""} onChange={(e) => set("taxeFonciere", num(e.target.value))} placeholder="—" />
                    </Field>
                  </div>

                  {input.typeBien === "maison" && (
                    <>
                      <h3 className="mb-3 mt-6 text-xs font-bold uppercase tracking-widest text-copper">Dépendances</h3>
                      <div className="space-y-2">
                        {input.dependances.map((d, i) => (
                          <div key={i} className="flex flex-wrap items-center gap-2">
                            <select
                              className={`${inputCls} w-auto flex-1`}
                              value={d.type}
                              onChange={(e) => {
                                const next = [...input.dependances];
                                next[i] = { ...next[i], type: e.target.value };
                                set("dependances", next);
                              }}
                            >
                              {OPT.dependance.map((o) => (
                                <option key={o}>{o}</option>
                              ))}
                            </select>
                            <input
                              type="number"
                              className={`${inputCls} w-32`}
                              placeholder="Surface m²"
                              value={d.surface ?? ""}
                              onChange={(e) => {
                                const next = [...input.dependances];
                                next[i] = { ...next[i], surface: num(e.target.value) };
                                set("dependances", next);
                              }}
                            />
                            <button
                              type="button"
                              onClick={() => set("dependances", input.dependances.filter((_, j) => j !== i))}
                              className="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-500 transition hover:bg-red-50 hover:text-red-600"
                            >
                              ✕
                            </button>
                          </div>
                        ))}
                        <button
                          type="button"
                          onClick={() => set("dependances", [...input.dependances, { type: OPT.dependance[0], surface: null }])}
                          className="rounded-lg border border-dashed border-slate-300 px-4 py-2 text-sm font-semibold text-slate-500 transition hover:border-copper hover:text-copper"
                        >
                          + Ajouter une dépendance (studio, T2/T3/T4, garage…)
                        </button>
                        {surfaceDependancesHabitables(input) > 0 && (
                          <p className="rounded-lg bg-copper-soft/50 px-3 py-2 text-sm font-semibold text-navy">
                            Surface habitable totale du dossier :{" "}
                            {surfaceHabitableTotale(input)} m²{" "}
                            <span className="font-normal text-slate-500">
                              (logement principal {input.surfaceHabitable ?? 0} m² + dépendances
                              habitables {surfaceDependancesHabitables(input)} m² — calcul
                              automatique)
                            </span>
                          </p>
                        )}
                      </div>
                    </>
                  )}
                </>
              )}

              {step === 3 && !auditMode && (
                <>
                  <h2 className="mb-1 text-xl font-bold text-navy">Photos du bien</h2>
                  <p className="mb-6 text-sm text-slate-500">
                    L&apos;IA évalue l&apos;état réel, la luminosité et les prestations — et annote chaque
                    photo (bons points / défauts) dans le dossier. Jusqu&apos;à 20 photos.
                  </p>
                  <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 py-10 transition hover:border-copper hover:bg-copper-soft/40">
                    <span className="mb-1 text-3xl">📷</span>
                    <span className="text-sm font-semibold text-navy">Ajouter des photos</span>
                    <span className="text-xs text-slate-400">Compressées automatiquement avant envoi</span>
                    <input type="file" accept="image/*" multiple className="hidden" onChange={(e) => handlePhotos(e.target.files)} />
                  </label>
                  {input.photos.length > 0 && (
                    <div className="mt-4 grid grid-cols-3 gap-3 sm:grid-cols-4">
                      {input.photos.map((photo, i) => (
                        <div key={i} className="group relative aspect-square overflow-hidden rounded-xl">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={`data:${photo.mediaType};base64,${photo.data}`} alt={photo.name} className="h-full w-full object-cover transition group-hover:scale-105" />
                          <button
                            type="button"
                            onClick={() => set("photos", input.photos.filter((_, j) => j !== i))}
                            className="absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-black/60 text-xs text-white opacity-0 transition group-hover:opacity-100"
                            aria-label="Supprimer la photo"
                          >
                            ✕
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}

              {(auditMode ? step === 1 : step === 4) && (
                <>
                  <h2 className="mb-1 text-xl font-bold text-navy">
                    {input.mission === "audit"
                      ? "L'annonce à auditer"
                      : input.mission === "locatif"
                        ? "Projet locatif"
                        : input.mission === "bienloue"
                          ? "Location en place"
                          : "Contexte de vente"}
                  </h2>
                  <p className="mb-6 text-sm text-slate-500">
                    {input.mission === "audit"
                      ? "Collez simplement le lien de l'annonce : l'IA lit l'annonce, en extrait la fiche du bien et son historique, estime la valeur réelle sur la même base de calcul que l'estimation classique, puis établit le diagnostic et les axes d'amélioration."
                      : input.mission === "locatif"
                        ? "L'IA fixe le loyer conseillé à partir des indicateurs officiels de loyers et calcule le rendement brut."
                        : input.mission === "bienloue"
                          ? "Le bien est vendu loué : son prix est établi par capitalisation du loyer NET (loyer − charges non récupérables − taxe foncière) à une rentabilité nette de 6 à 8 %."
                          : "Si le vendeur a un prix en tête, l'IA le positionnera face au marché et vous fournira l'argumentaire pour recadrer si besoin."}
                  </p>

                  {input.mission === "audit" && (() => {
                    // Multidiffusion : la même annonce peut être fournie via
                    // plusieurs liens, chacun ANNOTÉ de sa source (notre
                    // agence, agence concurrente, portail…) — si un site
                    // bloque, l'IA ouvre le suivant
                    const SOURCES = ["Site de notre agence", "Agence concurrente", "SeLoger", "Leboncoin", "Bien'ici", "Autre portail"];
                    const links = input.urlsAnnonce?.length ? input.urlsAnnonce : [input.urlAnnonce ?? ""];
                    const srcs = links.map((_, i) => input.sourcesAnnonce?.[i] ?? SOURCES[Math.min(i, 1)]);
                    const setLinks = (nextLinks: string[], nextSrcs: string[]) =>
                      setInput((prev) => ({
                        ...prev,
                        urlsAnnonce: nextLinks,
                        sourcesAnnonce: nextSrcs,
                        urlAnnonce: nextLinks.find((u) => u.trim())?.trim() ?? "",
                      }));
                    return (
                      <div className="mb-4">
                        {links.map((u, i) => (
                          <div key={i} className="mb-3 rounded-xl border border-slate-200 bg-slate-50/60 p-3">
                            <div className="mb-2 flex items-center justify-between gap-2">
                              <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                                Lien {i + 1}{i === 0 ? " — annonce à auditer *" : " — la même annonce sur un autre site"}
                              </span>
                              {i > 0 && (
                                <button
                                  type="button"
                                  onClick={() => setLinks(links.filter((_, j) => j !== i), srcs.filter((_, j) => j !== i))}
                                  className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs text-slate-500 transition hover:bg-slate-100"
                                  aria-label="Retirer ce lien"
                                >
                                  ✕ Retirer
                                </button>
                              )}
                            </div>
                            <div className="grid gap-3 sm:grid-cols-[200px_1fr]">
                              <Field label="Source du lien">
                                <select
                                  className={inputCls}
                                  value={srcs[i]}
                                  onChange={(e) => setLinks(links, srcs.map((x, j) => (j === i ? e.target.value : x)))}
                                >
                                  {SOURCES.map((s) => (
                                    <option key={s} value={s}>{s}</option>
                                  ))}
                                </select>
                              </Field>
                              <Field label="Adresse du lien (URL)">
                                <input
                                  className={inputCls}
                                  inputMode="url"
                                  value={u}
                                  onChange={(e) => setLinks(links.map((x, j) => (j === i ? e.target.value : x)), srcs)}
                                  placeholder={i === 0 ? "https://www.votre-agence.fr/annonce/… (site d'agence de préférence)" : "https://www.seloger.com/annonces/…"}
                                />
                              </Field>
                            </div>
                          </div>
                        ))}
                        {links.length < 4 && (
                          <button
                            type="button"
                            onClick={() => setLinks([...links, ""], [...srcs, links.length === 0 ? SOURCES[0] : SOURCES[2]])}
                            className="rounded-lg border border-dashed border-copper px-4 py-2 text-sm font-semibold text-copper transition hover:bg-copper-soft/40"
                          >
                            + Ajouter un autre lien de la même annonce (autre site)
                          </button>
                        )}
                        <div className="mt-4 rounded-xl border border-copper/40 bg-copper-soft/40 p-4 text-sm text-slate-700">
                          <span className="font-semibold text-navy">C&apos;est tout ce qu&apos;il faut.</span>{" "}
                          L&apos;IA ouvre l&apos;annonce et fait le reste : fiche du bien (localisation,
                          surface, pièces, DPE, prix affiché), historique de diffusion (ancienneté,
                          baisses de prix), estimation de la valeur réelle sur les ventes DVF du
                          secteur — la même base de calcul que l&apos;estimation classique — puis prix
                          de relance et recommandations (prix, texte, photos, diffusion).{" "}
                          <b>Astuce :</b> mettez le lien du site de l&apos;agence en premier, ajoutez
                          les liens des portails (SeLoger, Leboncoin…) et annotez la source de chacun —
                          si un site bloque la lecture, l&apos;IA passe au suivant et croise les versions.
                          Si le bien est diffusé par plusieurs agences (mandat simple), l&apos;IA le
                          relève : prix divergents entre agences = constat d&apos;audit à part entière.
                        </div>
                      </div>
                    );
                  })()}

                  {input.mission === "locatif" && (
                    <>
                      <div className="mb-4 grid gap-4 sm:grid-cols-2">
                        <Select label="Type de location" value={input.meuble ?? "Vide"} onChange={(v) => set("meuble", v)} options={["Vide", "Meublé"]} />
                        <Field label="Loyer envisagé par le propriétaire (€/mois)">
                          <input type="number" className={inputCls} value={input.loyerSouhaite ?? ""} onChange={(e) => set("loyerSouhaite", num(e.target.value))} placeholder="1200" />
                        </Field>
                      </div>
                      <label className="mb-4 flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-slate-50/60 p-4">
                        <input
                          type="checkbox"
                          checked={input.dissocierAnnexes ?? false}
                          onChange={(e) => set("dissocierAnnexes", e.target.checked)}
                          className="mt-0.5 h-4 w-4 accent-copper"
                        />
                        <span className="text-sm text-slate-700">
                          <span className="font-semibold text-navy">Dissocier les garages et annexes du loyer</span>
                          <span className="mt-0.5 block text-xs text-slate-500">
                            Le loyer estimé portera sur le logement seul : garage, parking, cave et
                            annexes sont exclus du calcul et pourront être loués séparément
                            (contrat libre, hors bail d&apos;habitation). Le dossier le mentionne.
                          </span>
                        </span>
                      </label>
                    </>
                  )}

                  {input.mission === "bienloue" && (
                    <>
                      <div className="mb-4 grid gap-4 sm:grid-cols-2">
                        <Field label="Loyer actuellement perçu (€/mois hors charges) *">
                          <input type="number" className={inputCls} value={input.loyerActuel ?? ""} onChange={(e) => set("loyerActuel", num(e.target.value))} placeholder="850" />
                        </Field>
                        <Field label="Charges non récupérables du propriétaire (€/an)">
                          <input type="number" className={inputCls} value={input.chargesNonRecuperables ?? ""} onChange={(e) => set("chargesNonRecuperables", num(e.target.value))} placeholder="600" />
                        </Field>
                        <Field label="Taxe foncière (€/an)">
                          <input type="number" className={inputCls} value={input.taxeFonciere ?? ""} onChange={(e) => set("taxeFonciere", num(e.target.value))} placeholder="1100" />
                        </Field>
                        <Select label="Type de location en place" value={input.meuble ?? "Vide"} onChange={(v) => set("meuble", v)} options={["Vide", "Meublé"]} />
                      </div>
                      {loyerNetAnnuel(input) > 0 && (
                        <div className="mb-4 rounded-xl border border-copper/40 bg-copper-soft/40 p-4 text-sm text-slate-700">
                          <span className="font-semibold text-navy">Aperçu du calcul :</span>{" "}
                          loyer net annuel <b>{int.format(loyerNetAnnuel(input))} €</b> → fourchette de prix{" "}
                          <b>
                            {int.format(prixParRendement(loyerNetAnnuel(input), RENDEMENT_NET_HAUT))} € (8 % net) —{" "}
                            {int.format(prixParRendement(loyerNetAnnuel(input), RENDEMENT_NET_BAS))} € (6 % net)
                          </b>
                        </div>
                      )}
                      <h3 className="mb-1 mt-6 text-sm font-bold uppercase tracking-wide text-navy">Plus-value immobilière (facultatif)</h3>
                      <p className="mb-4 text-xs text-slate-500">
                        Renseignez l&apos;acquisition pour ajouter au dossier le calcul complet de la plus-value :
                        durée de détention, abattements fiscaux, impôt (19 % + 17,2 %) et net vendeur.
                      </p>
                      <div className="mb-4 grid gap-4 sm:grid-cols-2">
                        <Field label="Prix d'acquisition du bien (€)">
                          <input type="number" className={inputCls} value={input.prixAcquisition ?? ""} onChange={(e) => set("prixAcquisition", num(e.target.value))} placeholder="95000" />
                        </Field>
                        <Field label="Année d'acquisition">
                          <input type="number" className={inputCls} value={input.anneeAcquisition ?? ""} onChange={(e) => set("anneeAcquisition", num(e.target.value))} placeholder="2015" />
                        </Field>
                        <Field label="Frais d'acquisition réels (€ — sinon forfait 7,5 %)">
                          <input type="number" className={inputCls} value={input.fraisAcquisitionReels ?? ""} onChange={(e) => set("fraisAcquisitionReels", num(e.target.value))} placeholder="laisser vide = forfait" />
                        </Field>
                        <Field label="Travaux justifiés (€ — sinon forfait 15 % si +5 ans)">
                          <input type="number" className={inputCls} value={input.travauxRealises ?? ""} onChange={(e) => set("travauxRealises", num(e.target.value))} placeholder="laisser vide = forfait" />
                        </Field>
                      </div>
                    </>
                  )}

                  <div className="grid gap-4 sm:grid-cols-2">
                    {(input.mission ?? "vente") === "vente" && (
                      <Field label="Prix souhaité par le vendeur (€)">
                        <input type="number" className={inputCls} value={input.prixSouhaiteVendeur ?? ""} onChange={(e) => set("prixSouhaiteVendeur", num(e.target.value))} placeholder="320000" />
                      </Field>
                    )}
                    {["vente", "audit"].includes(input.mission ?? "vente") && (
                      <div className="sm:col-span-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
                        <label className="flex cursor-pointer items-start gap-2.5 text-sm font-semibold text-slate-700">
                          <input type="checkbox" className="mt-0.5 h-4 w-4" checked={input.inclureLocatif === true} onChange={(e) => set("inclureLocatif", e.target.checked)} />
                          <span>Inclure aussi une <b>estimation locative</b> dans le dossier
                            <span className="mt-0.5 block text-xs font-normal text-slate-400">Un même dossier avec la valeur vénale (vente) <b>et</b> le loyer de marché conseillé + le rendement brut — utile pour un investisseur.</span>
                          </span>
                        </label>
                        {input.inclureLocatif === true && (
                          <div className="mt-3 border-t border-slate-200 pt-3">
                            <p className="mb-2 text-xs font-semibold text-slate-600">Bornes de loyer imposées (facultatif) — la fourchette locative les respectera toujours</p>
                            <div className="grid gap-3 sm:grid-cols-2">
                              <input type="number" className={inputCls} value={input.loyerPlancher ?? ""} onChange={(e) => set("loyerPlancher", num(e.target.value))} placeholder="Loyer bas € / mois (mini)" />
                              <input type="number" className={inputCls} value={input.loyerPlafond ?? ""} onChange={(e) => set("loyerPlafond", num(e.target.value))} placeholder="Loyer haut € / mois (maxi)" />
                            </div>
                            <p className="mt-1 text-xs text-slate-400">Laissez vide pour laisser l&apos;outil calculer la fourchette d&apos;après l&apos;observatoire des loyers. Si vous renseignez une borne, le loyer conseillé et la fourchette restent dans ces limites.</p>
                          </div>
                        )}
                      </div>
                    )}
                    {["vente", "audit"].includes(input.mission ?? "vente") && (
                      <Field label="Bornes de prix imposées (facultatif) — l'estimation les respectera toujours" className="sm:col-span-2">
                        <div className="grid gap-3 sm:grid-cols-2">
                          <input type="number" className={inputCls} value={input.prixPlancher ?? ""} onChange={(e) => set("prixPlancher", num(e.target.value))} placeholder="Prix plancher € (mini)" />
                          <input type="number" className={inputCls} value={input.prixPlafond ?? ""} onChange={(e) => set("prixPlafond", num(e.target.value))} placeholder="Prix plafond € (maxi — jamais dépassé)" />
                        </div>
                        <p className="mt-1 text-xs text-slate-400">Si vous connaissez déjà la juste valeur : l&apos;outil recale l&apos;estimation et la fourchette pour rester dans ces bornes, même si le calcul théorique en sort.</p>
                      </Field>
                    )}
                    <Field label="Contexte (mutation, succession, divorce…)">
                      <input className={inputCls} value={input.contexteVente} onChange={(e) => set("contexteVente", e.target.value)} />
                    </Field>
                    <Field label="Spécificités du bien — développées et étayées dans le rapport" className="sm:col-span-2">
                      <textarea rows={4} className={inputCls} value={input.specificites ?? ""} onChange={(e) => set("specificites", e.target.value)} placeholder="Ce qui fait la particularité du bien : vue mer, prestations haut de gamme, bien atypique/loft, mitoyenneté, servitude, exposition, calme, rénovation récente, matériaux nobles, dépendance, division possible… L'IA développe chaque point et son impact sur la valeur." />
                      <p className="mt-1 text-xs text-slate-400">Chaque spécificité est reprise, développée et argumentée (impact sur la valeur et la commercialisation) dans une section dédiée du rapport.</p>
                    </Field>
                    <Field label="Commentaires du négociateur" className="sm:col-span-2">
                      <textarea rows={4} className={inputCls} value={input.commentaires} onChange={(e) => set("commentaires", e.target.value)} placeholder="Nuisances, copropriété, éléments non visibles sur les photos…" />
                    </Field>
                    <Field label="Instructions pour l'IA (facultatif — orientez l'analyse et la rédaction)" className="sm:col-span-2">
                      <textarea rows={3} className={inputCls} value={input.instructionsIA ?? ""} onChange={(e) => set("instructionsIA", e.target.value)} placeholder="Ex. insiste sur la vue dégagée et le calme · vise plutôt le bas de la fourchette · mets l'accent sur le potentiel locatif · ton très sobre…" />
                    </Field>
                  </div>
                  <div className="mt-6 rounded-xl bg-slate-50 p-4 text-sm text-slate-600">
                    <span className="font-semibold text-navy">Récapitulatif :</span>{" "}
                    {[input.clientCivilite, input.clientPrenom, input.clientNom].filter(Boolean).join(" ") || "client n.c."} —{" "}
                    {auditMode
                      ? (input.urlAnnonce?.trim()
                          ? `annonce à auditer : ${input.urlAnnonce.trim()}${(input.urlsAnnonce ?? []).filter((u) => u.trim()).length > 1 ? ` (+ ${(input.urlsAnnonce ?? []).filter((u) => u.trim()).length - 1} autre(s) diffusion(s))` : ""}`
                          : "lien d'annonce à renseigner")
                      : `${input.typeBien} ${input.surfaceHabitable ?? "?"} m², ${input.adresse || "adresse n.c."}, ${input.codePostal} ${input.ville} — ${input.photos.length} photo${input.photos.length > 1 ? "s" : ""}, DPE ${input.dpe || "n.c."}`}
                  </div>
                </>
              )}

              {error && (
                <p className="mt-5 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>
              )}

              <div className="mt-8 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => goTo(step - 1)}
                  disabled={step === 0}
                  className="rounded-xl border border-slate-300 px-5 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-100 disabled:invisible"
                >
                  ← Retour
                </button>
                {step < steps.length - 1 ? (
                  <button
                    type="button"
                    onClick={next}
                    className="rounded-xl bg-navy px-7 py-2.5 text-sm font-semibold text-white shadow-md shadow-navy/25 transition hover:bg-navy-deep"
                  >
                    Continuer →
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={submit}
                    disabled={loading}
                    className="rounded-xl bg-copper px-7 py-2.5 text-sm font-bold text-white shadow-md shadow-copper/30 transition hover:brightness-110 disabled:opacity-60"
                  >
                    ✦ Générer l&apos;avis de valeur
                  </button>
                )}
              </div>
            </div>
            </>
            )}

            {univers === "documents" && (
              <>
                <button
                  type="button"
                  onClick={() => { if (docType) { setDocType(""); setError(null); } else setUnivers(""); }}
                  className="mb-4 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-600 transition hover:bg-slate-100 print:hidden"
                >
                  {docType ? "← Documents" : "← Accueil"}
                </button>

                {docType === "" && (
                  <>
                    <h2 className="mb-1 text-xl font-bold text-navy">Génération de documents</h2>
                    <p className="mb-6 text-sm text-slate-500">
                      Choisissez le document : l&apos;IA le rédige à partir de vos informations, dans la
                      charte Century 21 du dossier d&apos;estimation, prêt à imprimer.
                    </p>
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                      {(Object.keys(DOC_LABELS) as DocType[]).filter((t) => t !== "social" && t !== "mandat").map((t) => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => {
                            setDocType(t);
                            setD("docType", t);
                            setError(null);
                            if (t === "compromis") {
                              setDocResult({ titre: DOC_LABELS.compromis.titre, objet: "", blocs: [] });
                            }
                          }}
                          className="rounded-2xl border-2 border-slate-200 bg-white p-4 text-left transition hover:border-copper hover:shadow-md"
                        >
                          <div className="mb-1 text-2xl">{DOC_LABELS[t].icone}</div>
                          <div className="text-sm font-bold text-navy">{DOC_LABELS[t].titre}</div>
                          <div className="mt-0.5 text-xs text-slate-500">{DOC_LABELS[t].description}</div>
                        </button>
                      ))}
                    </div>
                  </>
                )}

                {docType !== "" && (
                  <div className="rise-in rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
                    <h2 className="mb-1 text-xl font-bold text-navy">
                      {DOC_LABELS[docType].icone} {DOC_LABELS[docType].titre}
                    </h2>
                    <p className="mb-6 text-sm text-slate-500">{DOC_LABELS[docType].description}.</p>

                    {docType === "social" && (
                      <div className="mb-4 grid gap-4 sm:grid-cols-3">
                        <Select label="Réseau" value={docInput.reseau ?? "Instagram"} onChange={(v) => setD("reseau", v)} options={["Instagram", "Facebook", "LinkedIn"]} />
                        <Select label="Ton" value={docInput.tonSocial ?? "dynamique"} onChange={(v) => setD("tonSocial", v)} options={["dynamique", "élégant", "familial", "haut de gamme", "chaleureux"]} />
                        <Select label="Type de bien" value={docInput.typeBien ?? "appartement"} onChange={(v) => setD("typeBien", v)} options={["appartement", "maison", "terrain", "immeuble", "local"]} />
                        <Field label="Surface (m²)">
                          <input type="number" className={inputCls} value={docInput.surface ?? ""} onChange={(e) => setD("surface", num(e.target.value))} placeholder="74" />
                        </Field>
                        <Field label="Pièces">
                          <input type="number" className={inputCls} value={docInput.nbPieces ?? ""} onChange={(e) => setD("nbPieces", num(e.target.value))} placeholder="3" />
                        </Field>
                        <Field label="Ville *">
                          <input className={inputCls} value={docInput.ville ?? ""} onChange={(e) => setD("ville", e.target.value)} placeholder="Martigues" />
                        </Field>
                        <Field label="Quartier">
                          <input className={inputCls} value={docInput.quartier ?? ""} onChange={(e) => setD("quartier", e.target.value)} placeholder="Jonquières" />
                        </Field>
                        <Field label="Prix affiché (€)">
                          <input type="number" className={inputCls} value={docInput.prix ?? ""} onChange={(e) => setD("prix", num(e.target.value))} placeholder="329000" />
                        </Field>
                        <Select label="DPE" value={docInput.dpe ?? ""} onChange={(v) => setD("dpe", v)} options={["", "A", "B", "C", "D", "E", "F", "G"]} />
                        <Field label="Atouts à mettre en avant" className="sm:col-span-3">
                          <textarea rows={2} className={inputCls} value={docInput.atouts ?? ""} onChange={(e) => setD("atouts", e.target.value)} placeholder="Terrasse vue mer, cuisine équipée, garage, proche port et écoles…" />
                        </Field>
                        <div className="sm:col-span-3">
                          <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">Photos du bien — pour fabriquer le carrousel à publier</span>
                          <div className="rounded-2xl border border-slate-200 bg-white p-4">
                            <div className="flex flex-wrap items-center gap-3">
                              <label className="cursor-pointer rounded-xl border-2 border-dashed border-slate-300 px-4 py-2.5 text-xs font-semibold text-slate-500 transition hover:border-copper hover:text-copper">
                                + Ajouter des photos
                                <input type="file" accept="image/*" multiple className="hidden" onChange={(e) => { void ajouterSocialPhotos(e.target.files); e.target.value = ""; }} />
                              </label>
                              <button
                                type="button"
                                onClick={() => void genererCarrousel()}
                                disabled={carrouselBusy || socialPhotos.length === 0}
                                className="rounded-xl bg-navy px-5 py-2.5 text-xs font-bold text-white transition hover:bg-navy-deep disabled:opacity-50"
                              >
                                {carrouselBusy ? "Création…" : "🖼️ Télécharger le carrousel (ZIP)"}
                              </button>
                              <span className="text-xs text-slate-400">Couverture habillée C21 + vos photos + slide contact, en images carrées 1080 prêtes à poster.</span>
                            </div>
                            {socialPhotos.length > 0 && (
                              <div className="mt-3 flex flex-wrap gap-2">
                                {socialPhotos.map((src, i) => (
                                  <div key={i} className="relative">
                                    {/* eslint-disable-next-line @next/next/no-img-element */}
                                    <img src={src} alt="" className="h-20 w-20 rounded-lg border border-slate-200 object-cover" />
                                    <button type="button" onClick={() => setSocialPhotos((prev) => prev.filter((_, j) => j !== i))} className="absolute -right-2 -top-2 h-5 w-5 rounded-full bg-red-600 text-xs font-bold text-white">✕</button>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    )}

                    {docType === "annonce" && (
                      <div className="mb-4 grid gap-4 sm:grid-cols-3">
                        <Select label="Type de bien" value={docInput.typeBien ?? "appartement"} onChange={(v) => setD("typeBien", v)} options={["appartement", "maison", "terrain", "immeuble", "local"]} />
                        <Field label="Surface habitable (m²) *">
                          <input type="number" className={inputCls} value={docInput.surface ?? ""} onChange={(e) => setD("surface", num(e.target.value))} placeholder="74" />
                        </Field>
                        <Field label="Nombre de pièces">
                          <input type="number" className={inputCls} value={docInput.nbPieces ?? ""} onChange={(e) => setD("nbPieces", num(e.target.value))} placeholder="3" />
                        </Field>
                        <Field label="Code postal">
                          <input className={inputCls} value={docInput.codePostal ?? ""} onChange={(e) => setD("codePostal", e.target.value)} placeholder="13500" />
                        </Field>
                        <Field label="Ville *">
                          <input className={inputCls} value={docInput.ville ?? ""} onChange={(e) => setD("ville", e.target.value)} placeholder="Martigues" />
                        </Field>
                        <Field label="Quartier">
                          <input className={inputCls} value={docInput.quartier ?? ""} onChange={(e) => setD("quartier", e.target.value)} placeholder="Jonquières" />
                        </Field>
                        <Field label="Prix affiché (€)">
                          <input type="number" className={inputCls} value={docInput.prix ?? ""} onChange={(e) => setD("prix", num(e.target.value))} placeholder="329000" />
                        </Field>
                        <Select label="DPE" value={docInput.dpe ?? ""} onChange={(v) => setD("dpe", v)} options={["", "A", "B", "C", "D", "E", "F", "G"]} />
                        <Field label="Atouts & équipements (en vrac)" className="sm:col-span-3">
                          <textarea rows={3} className={inputCls} value={docInput.atouts ?? ""} onChange={(e) => setD("atouts", e.target.value)} placeholder="Balcon sud avec vue dégagée, cuisine équipée récente, cave, place de parking, proche écoles et port…" />
                        </Field>
                      </div>
                    )}

                    {docType === "crv" && (
                      <div className="mb-4 grid gap-4 sm:grid-cols-2">
                        <Field label="Propriétaire destinataire *">
                          <input className={inputCls} value={docInput.clientNom ?? ""} onChange={(e) => setD("clientNom", e.target.value)} placeholder="M. et Mme Dupont" />
                        </Field>
                        <Field label="Bien visité (adresse ou description)">
                          <input className={inputCls} value={docInput.adresse ?? ""} onChange={(e) => setD("adresse", e.target.value)} placeholder="Appartement T3, 12 quai Brescon" />
                        </Field>
                        <Field label="Date de la visite">
                          <input className={inputCls} value={docInput.dateVisite ?? ""} onChange={(e) => setD("dateVisite", e.target.value)} placeholder="mardi 28 juillet à 14 h" />
                        </Field>
                        <Field label="Profil de l'acquéreur">
                          <input className={inputCls} value={docInput.profilAcquereur ?? ""} onChange={(e) => setD("profilAcquereur", e.target.value)} placeholder="Couple avec 1 enfant, primo-accédants, financement validé" />
                        </Field>
                        <Field label="Ce que le visiteur a aimé" className="sm:col-span-2">
                          <textarea rows={2} className={inputCls} value={docInput.pointsAimes ?? ""} onChange={(e) => setD("pointsAimes", e.target.value)} placeholder="La luminosité du séjour, le balcon, le calme de la résidence…" />
                        </Field>
                        <Field label="Réserves / objections exprimées" className="sm:col-span-2">
                          <textarea rows={2} className={inputCls} value={docInput.objections ?? ""} onChange={(e) => setD("objections", e.target.value)} placeholder="Salle de bain à rénover, pas d'ascenseur, cuisine jugée petite…" />
                        </Field>
                        <Field label="Avis du visiteur sur le prix">
                          <input className={inputCls} value={docInput.avisPrix ?? ""} onChange={(e) => setD("avisPrix", e.target.value)} placeholder="Trouve le prix un peu élevé au vu des travaux" />
                        </Field>
                        <Field label="Suite envisagée">
                          <input className={inputCls} value={docInput.suite ?? ""} onChange={(e) => setD("suite", e.target.value)} placeholder="Souhaite une seconde visite avec ses parents / réfléchit / abandon" />
                        </Field>
                      </div>
                    )}

                    {docType === "bonvisite" && (
                      <div className="mb-4">
                        <div className="grid gap-4 sm:grid-cols-2">
                          <Field label="Client acquéreur — nom et prénom *">
                            <input className={inputCls} value={docInput.bvAcquereur ?? ""} onChange={(e) => setD("bvAcquereur", e.target.value)} placeholder="Madame Marie-Christine CASQUEL" />
                          </Field>
                          <Field label="Date de la visite">
                            <input className={inputCls} value={docInput.dateVisite ?? ""} onChange={(e) => setD("dateVisite", e.target.value)} placeholder="le 30 juillet 2026" />
                          </Field>
                        </div>

                        {(() => {
                          const biens = docInput.bvBiens?.length
                            ? docInput.bvBiens
                            : [{ bien: docInput.bvBien ?? "", mandat: docInput.bvMandat ?? "", vendeur: docInput.bvVendeur ?? "" }];
                          const setBiens = (next: { bien: string; mandat: string; vendeur: string }[]) =>
                            setDocInput((prev) => ({ ...prev, bvBiens: next, bvBien: next[0]?.bien ?? "", bvMandat: next[0]?.mandat ?? "", bvVendeur: next[0]?.vendeur ?? "" }));
                          return (
                            <div className="mt-4">
                              <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">Bien(s) visité(s) avec cet acquéreur *</span>
                              <div className="space-y-2">
                                {biens.map((b, i) => (
                                  <div key={i} className="grid gap-2 sm:grid-cols-[1fr_130px_1fr_auto]">
                                    <input className={inputCls} value={b.bien} onChange={(e) => setBiens(biens.map((x, j) => (j === i ? { ...x, bien: e.target.value } : x)))} placeholder={`Bien ${i + 1} — T3, 12 quai Brescon, Martigues`} />
                                    <input className={inputCls} value={b.mandat} onChange={(e) => setBiens(biens.map((x, j) => (j === i ? { ...x, mandat: e.target.value } : x)))} placeholder="Mandat n° 4521" />
                                    <input className={inputCls} value={b.vendeur} onChange={(e) => setBiens(biens.map((x, j) => (j === i ? { ...x, vendeur: e.target.value } : x)))} placeholder="Vendeur — M. VELLA" />
                                    {biens.length > 1 && (
                                      <button type="button" onClick={() => setBiens(biens.filter((_, j) => j !== i))} className="rounded-lg border border-slate-300 px-2.5 text-xs text-slate-500 hover:bg-slate-100" aria-label="Retirer ce bien">✕</button>
                                    )}
                                  </div>
                                ))}
                              </div>
                              {biens.length < 12 && (
                                <button type="button" onClick={() => setBiens([...biens, { bien: "", mandat: "", vendeur: "" }])} className="mt-2 rounded-lg border border-dashed border-copper px-3 py-1.5 text-xs font-semibold text-copper transition hover:bg-copper-soft/40">
                                  + Ajouter un bien visité
                                </button>
                              )}
                            </div>
                          );
                        })()}

                        <div className="mt-4 rounded-xl border border-copper/40 bg-copper-soft/40 p-3 text-xs text-slate-600">
                          <b className="text-navy">Textes de loi inclus automatiquement :</b> engagement du visiteur
                          envers l&apos;agence pour <b>chaque bien</b> listé, références à la loi Hoguet (n° 70-9 du
                          2 janvier 1970) et son décret d&apos;application, article 1240 du Code civil, et mention que le
                          bon ne constitue pas un mandat. Généré instantanément, sans IA.
                        </div>
                      </div>
                    )}

                    {docType === "mandat" && (
                      <MandatForm docInput={docInput} setD={setD} setDocInput={setDocInput} />
                    )}

                    {docType === "bilan" && (
                      <div className="mb-4 grid gap-4 sm:grid-cols-3">
                        <Field label="Propriétaire destinataire *">
                          <input className={inputCls} value={docInput.clientNom ?? ""} onChange={(e) => setD("clientNom", e.target.value)} placeholder="M. et Mme Dupont" />
                        </Field>
                        <Field label="Bien (adresse ou description)" className="sm:col-span-2">
                          <input className={inputCls} value={docInput.adresse ?? ""} onChange={(e) => setD("adresse", e.target.value)} placeholder="Appartement T3 de 67 m², 12 quai Brescon, 13500 Martigues" />
                        </Field>
                        <Field label="Prix de présentation actuel (€)">
                          <input type="number" className={inputCls} value={docInput.prix ?? ""} onChange={(e) => setD("prix", num(e.target.value))} placeholder="239000" />
                        </Field>
                        <Field label="En commercialisation depuis">
                          <input className={inputCls} value={docInput.bilanDebut ?? ""} onChange={(e) => setD("bilanDebut", e.target.value)} placeholder="le 15 juin 2026" />
                        </Field>
                        <Field label="Période couverte par ce bilan">
                          <input className={inputCls} value={docInput.bilanPeriode ?? ""} onChange={(e) => setD("bilanPeriode", e.target.value)} placeholder="du 8 au 29 juillet 2026" />
                        </Field>
                        <Field label="Visites réalisées sur la période *">
                          <input type="number" className={inputCls} value={docInput.bilanNbVisites ?? ""} onChange={(e) => setD("bilanNbVisites", num(e.target.value))} placeholder="4" />
                        </Field>
                        <Field label="Contacts / demandes de renseignements">
                          <input type="number" className={inputCls} value={docInput.bilanNbContacts ?? ""} onChange={(e) => setD("bilanNbContacts", num(e.target.value))} placeholder="11" />
                        </Field>
                        <Field label="Prix recommandé par vous (€) — l'IA ne l'invente jamais">
                          <input type="number" className={inputCls} value={docInput.bilanPrixRecommande ?? ""} onChange={(e) => setD("bilanPrixRecommande", num(e.target.value))} placeholder="229000 — vide : pas de baisse" />
                        </Field>
                        <div className="sm:col-span-3">
                          <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                            Comptes rendus de visite en PDF * — l&apos;IA les lit, les analyse et rédige la conclusion
                          </span>
                          <div className="rounded-2xl border border-slate-200 bg-white p-4">
                            <div className="grid gap-2 sm:grid-cols-2">
                              <label className="block cursor-pointer rounded-xl border-2 border-dashed border-slate-300 p-3 text-center text-xs font-semibold text-slate-500 transition hover:border-copper hover:text-copper">
                                + Ajouter les comptes rendus (PDF)
                                <input
                                  type="file"
                                  accept="application/pdf"
                                  multiple
                                  className="hidden"
                                  onChange={(e) => { void ajouterBilanPdfs(e.target.files); e.target.value = ""; }}
                                />
                              </label>
                              <button
                                type="button"
                                onClick={() => setBilanImportOuvert(!bilanImportOuvert)}
                                className="rounded-xl border-2 border-dashed border-copper/60 p-3 text-center text-xs font-semibold text-copper transition hover:border-copper hover:bg-copper-soft/30"
                              >
                                📁 Importer depuis un dossier client
                              </button>
                            </div>
                            {bilanImportOuvert && (
                              <div className="mt-3">
                                <SelecteurPiecesClient
                                  categorieParDefaut="Compte rendu de visite"
                                  onAjouter={(pieces) => setBilanPdfs((prev) => [...prev, ...pieces])}
                                  onFermer={() => setBilanImportOuvert(false)}
                                />
                              </div>
                            )}
                            {bilanPdfs.length > 0 && (
                              <ul className="mt-2 space-y-1">
                                {bilanPdfs.map((p, i) => (
                                  <li key={i} className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-1.5 text-xs text-slate-700">
                                    <span className="truncate">📄 {p.nom} <span className="text-slate-400">({Math.round(p.taille / 1024)} Ko)</span></span>
                                    <button type="button" onClick={() => setBilanPdfs((prev) => prev.filter((_, j) => j !== i))} className="text-slate-400 hover:text-red-600">✕</button>
                                  </li>
                                ))}
                              </ul>
                            )}
                            <p className="mt-2 text-xs text-slate-400">
                              Astuce : les comptes rendus générés par l&apos;outil s&apos;impriment en PDF — déposez-les ici tels quels.
                              Ils sont transmis à l&apos;IA pour analyse, jamais stockés sur un serveur.
                            </p>
                          </div>
                        </div>
                        <Field label="Notes complémentaires (facultatif — retours non couverts par les PDF)" className="sm:col-span-3">
                          <textarea rows={2} className={inputCls} value={docInput.bilanComptesRendus ?? ""} onChange={(e) => setD("bilanComptesRendus", e.target.value)} placeholder="Visite du 22/07 sans compte rendu écrit : couple retraité, a trouvé le jardin trop grand à entretenir…" />
                        </Field>
                        <Field label="Actions de commercialisation menées" className="sm:col-span-3">
                          <textarea rows={2} className={inputCls} value={docInput.bilanActions ?? ""} onChange={(e) => setD("bilanActions", e.target.value)} placeholder="Diffusion SeLoger, Leboncoin, Bien'ici et century21.fr · remontée en tête de liste le 20/07 · panneau posé · 2 relances du fichier acquéreurs" />
                        </Field>
                      </div>
                    )}

                    {docType === "prospection" && (
                      <div className="mb-4 grid gap-4 sm:grid-cols-2">
                        <Field label="Destinataire">
                          <input className={inputCls} value={docInput.cible ?? ""} onChange={(e) => setD("cible", e.target.value)} placeholder="Propriétaire du 12 rue de la République / habitants du quartier de l'Île" />
                        </Field>
                        <Field label="Ville / secteur">
                          <input className={inputCls} value={docInput.ville ?? ""} onChange={(e) => setD("ville", e.target.value)} placeholder="Martigues" />
                        </Field>
                        <Field label="Contexte de la prospection *" className="sm:col-span-2">
                          <textarea rows={3} className={inputCls} value={docInput.contexte ?? ""} onChange={(e) => setD("contexte", e.target.value)} placeholder="Bien repéré en vente entre particuliers sur Leboncoin depuis 2 mois / nous venons de vendre un T3 dans votre rue en 5 semaines / plusieurs acquéreurs en recherche active sur votre secteur…" />
                        </Field>
                      </div>
                    )}

                    {docType === "facture" && (
                      <div className="mb-4 grid gap-4 sm:grid-cols-2">
                        <Field label="Numéro de facture *">
                          <input className={inputCls} value={docInput.factureNumero ?? ""} onChange={(e) => setD("factureNumero", e.target.value)} placeholder="T28.2025" />
                        </Field>
                        <Field label="Réf. de la ligne (initiales négociateur)">
                          <input className={inputCls} value={docInput.factureRef ?? ""} onChange={(e) => setD("factureRef", e.target.value)} placeholder="JBC" />
                        </Field>
                        <Field label="Client facturé *">
                          <input className={inputCls} value={docInput.factureClientNom ?? ""} onChange={(e) => setD("factureClientNom", e.target.value)} placeholder="Monsieur Garibian Paul" />
                        </Field>
                        <Field label="Adresse du client">
                          <input className={inputCls} value={docInput.factureClientAdresse ?? ""} onChange={(e) => setD("factureClientAdresse", e.target.value)} placeholder="274 che du plan d'arles biver 13120 gardannes" />
                        </Field>
                        <Field label="Bien concerné (affiché dans la description)" className="sm:col-span-2">
                          <input className={inputCls} value={docInput.factureBien ?? ""} onChange={(e) => setD("factureBien", e.target.value)} placeholder="Appartement T3 — 12 quai Brescon, 13500 Martigues (facultatif)" />
                        </Field>
                        <Field label="Notaire chargé du dossier * (affiché « Maitre … »)">
                          <input className={inputCls} value={docInput.factureNotaire ?? ""} onChange={(e) => setD("factureNotaire", e.target.value)} placeholder="DEGRANDI / KEMLER" />
                        </Field>
                        <Field label="Montant de la commission TTC (€) *">
                          <input type="number" className={inputCls} value={docInput.commissionTTC ?? ""} onChange={(e) => setD("commissionTTC", num(e.target.value))} placeholder="10000" />
                        </Field>
                        <div className="rounded-xl border border-copper/40 bg-copper-soft/40 p-3 text-xs text-slate-600 sm:col-span-2">
                          <b className="text-navy">Modèle exact de l'agence :</b> mise en page, RIB et mentions
                          reproduits à l'identique — HT et TVA 20 % calculés depuis le TTC
                          (ex. 10 000 € TTC → 8 333 HT / 1 667 TVA). Généré instantanément, sans IA.
                        </div>
                      </div>
                    )}

                    {docType === "preetatdate" && (
                      <div className="mb-4 grid gap-4 sm:grid-cols-2">
                        <Field label="Étude notariale destinataire *">
                          <input className={inputCls} value={docInput.notaireNom ?? ""} onChange={(e) => setD("notaireNom", e.target.value)} placeholder="Les Notaires de la Manufacture" />
                        </Field>
                        <Field label="Adresse de l'étude (n° et voie)">
                          <input className={inputCls} value={docInput.notaireAdresse1 ?? ""} onChange={(e) => setD("notaireAdresse1", e.target.value)} placeholder="7 Avenue de l'Europe" />
                        </Field>
                        <Field label="Code postal et ville de l'étude">
                          <input className={inputCls} value={docInput.notaireAdresse2 ?? ""} onChange={(e) => setD("notaireAdresse2", e.target.value)} placeholder="92310 SEVRES" />
                        </Field>
                        <Field label="Copropriété *">
                          <input className={inputCls} value={docInput.copropriete ?? ""} onChange={(e) => setD("copropriete", e.target.value)} placeholder="Le Domaine de la Mer" />
                        </Field>
                        <Field label="Vos réf. (dossier)">
                          <input className={inputCls} value={docInput.vosRef ?? ""} onChange={(e) => setD("vosRef", e.target.value)} placeholder="FABRES/SCI L'ESTAQUE" />
                        </Field>
                        <Field label="Numéro(s) de lot *">
                          <input className={inputCls} value={docInput.numeroLot ?? ""} onChange={(e) => setD("numeroLot", e.target.value)} placeholder="81 — ou : 81 et 82" />
                        </Field>
                        <Field label="Nom du dossier (ligne DOSSIER du devis) *">
                          <input className={inputCls} value={docInput.nomDossier ?? ""} onChange={(e) => setD("nomDossier", e.target.value)} placeholder="FABRES" />
                        </Field>
                        <Field label="Prix de la prestation (€ HT)">
                          <input type="number" step="0.01" className={inputCls} value={docInput.prixHT ?? ""} onChange={(e) => setD("prixHT", num(e.target.value))} placeholder="316.67" />
                        </Field>
                        <Field label="Numéro de devis (vide = automatique DE + date)">
                          <input className={inputCls} value={docInput.numeroDevis ?? ""} onChange={(e) => setD("numeroDevis", e.target.value)} placeholder="DE27072026" />
                        </Field>
                        <div className="rounded-xl border border-copper/40 bg-copper-soft/40 p-3 text-xs text-slate-600 sm:col-span-2">
                          <b className="text-navy">Modèle fixe du syndic :</b> le courrier au notaire (loi ALUR, tableau
                          des documents) et la lettre-devis sont générés à l'identique du modèle de l'agence —
                          TVA 20 % et total TTC calculés automatiquement. Généré instantanément, sans IA.
                        </div>
                      </div>
                    )}

                    {docType !== "preetatdate" && docType !== "facture" && docType !== "mandat" && (
                    <div className="grid gap-4 sm:grid-cols-3">
                      <Field label="Négociateur (signature)">
                        <input className={inputCls} value={docInput.negociateur} onChange={(e) => setD("negociateur", e.target.value)} placeholder="Votre nom" list="negos-app-doc" />
                        <datalist id="negos-app-doc">{NEGOCIATEURS.map((n) => <option key={n} value={n} />)}</datalist>
                      </Field>
                      <Field label="Téléphone">
                        <input className={inputCls} inputMode="tel" value={docInput.negociateurTel} onChange={(e) => setD("negociateurTel", e.target.value)} placeholder="06 12 34 56 78" />
                      </Field>
                      <Field label="Email">
                        <input className={inputCls} inputMode="email" value={docInput.negociateurEmail} onChange={(e) => setD("negociateurEmail", e.target.value)} placeholder="prenom.nom@century21.fr" />
                      </Field>
                      {docType === "prospection" && (
                      <Field label="Photo du négociateur (affichée sur le courrier)" className="sm:col-span-3">
                        <div className="flex items-center gap-3">
                          {docInput.negociateurPhoto ? (
                            <>
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={`data:${docInput.negociateurPhoto.mediaType};base64,${docInput.negociateurPhoto.data}`}
                                alt="Photo du négociateur"
                                className="h-14 w-14 rounded-full border-2 border-copper object-cover"
                              />
                              <button
                                type="button"
                                onClick={() => setD("negociateurPhoto", null)}
                                className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-500 transition hover:bg-red-50 hover:text-red-600"
                              >
                                Retirer
                              </button>
                            </>
                          ) : (
                            <label className="cursor-pointer rounded-lg border border-dashed border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-500 transition hover:border-copper hover:text-copper">
                              📷 Ajouter ma photo
                              <input
                                type="file"
                                accept="image/*"
                                className="hidden"
                                onChange={async (e) => {
                                  const f = e.target.files?.[0];
                                  if (!f) return;
                                  try {
                                    setD("negociateurPhoto", await compressImage(f));
                                  } catch {
                                    setError("Impossible de traiter la photo.");
                                  }
                                }}
                              />
                            </label>
                          )}
                          <span className="text-xs text-slate-400">Un portrait humanise le courrier et crée la confiance dès l&apos;ouverture.</span>
                        </div>
                      </Field>
                      )}
                      {docType !== "compromis" && (
                      <Field label="Instructions pour l'IA (facultatif)" className="sm:col-span-3">
                        <textarea rows={2} className={inputCls} value={docInput.instructionsIA ?? ""} onChange={(e) => setD("instructionsIA", e.target.value)} placeholder="Ex. ton très haut de gamme · insiste sur la vue · courrier plutôt court…" />
                      </Field>
                      )}
                    </div>
                    )}

                    {error && (
                      <p className="mt-5 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>
                    )}

                    <div className="mt-8 flex justify-end">
                      <button
                        type="button"
                        onClick={submitDoc}
                        disabled={loading}
                        className="rounded-xl bg-copper px-7 py-2.5 text-sm font-bold text-white shadow-md shadow-copper/30 transition hover:brightness-110 disabled:opacity-60"
                      >
                        ✦ Générer le document
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}

            {univers === "historique" && (
              <div className="mb-4 flex flex-wrap items-center gap-3 print:hidden">
                <button
                  type="button"
                  onClick={() => {
                    if (histoSection) {
                      setHistoSection("");
                      setHistoQ("");
                    } else setUnivers("");
                  }}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-600 transition hover:bg-slate-100"
                >
                  {histoSection ? "← Historiques" : "← Accueil"}
                </button>
                {histoSection && (
                  <input
                    className={`${inputCls} w-full max-w-md`}
                    value={histoQ}
                    onChange={(e) => setHistoQ(e.target.value)}
                    placeholder="🔎 Rechercher : client, bien, ville, négociateur…"
                  />
                )}
              </div>
            )}

            {univers === "historique" && histoSection === "" && (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 print:hidden">
                <button
                  type="button"
                  onClick={() => setHistoSection("estimations")}
                  className="rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-copper hover:shadow-md"
                >
                  <div className="mb-1 flex items-center justify-between">
                    <span className="text-2xl">📊</span>
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                      {history.length}
                    </span>
                  </div>
                  <div className="text-sm font-bold text-navy">Estimations</div>
                  <div className="mt-0.5 text-xs text-slate-500">Avis de valeur, audits, locatif, bien loué</div>
                </button>
                {(Object.keys(DOC_LABELS) as DocType[]).filter((t) => t !== "social" && t !== "mandat").map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setHistoSection(t)}
                    className="rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-copper hover:shadow-md"
                  >
                    <div className="mb-1 flex items-center justify-between">
                      <span className="text-2xl">{DOC_LABELS[t].icone}</span>
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                        {docHistory.filter((h) => h.docType === t).length}
                      </span>
                    </div>
                    <div className="text-sm font-bold text-navy">{DOC_LABELS[t].titre}</div>
                  </button>
                ))}
              </div>
            )}

            {univers === "historique" && histoSection === "estimations" && (
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8 print:hidden">
                <div className="mb-4 flex items-center justify-between">
                  <div>
                    <h2 className="text-lg font-bold text-navy">🔒 Historique des estimations</h2>
                    <p className="text-xs text-slate-500">
                      Partagé avec toute l'équipe — accès protégé par le mot de passe de l'agence.
                    </p>
                  </div>
                  {!historyLocked && (
                    <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
                      {estimationsUnifiees.length} dossier{estimationsUnifiees.length > 1 ? "s" : ""}
                    </span>
                  )}
                </div>

                {historyLocked ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="password"
                      className={`${inputCls} w-64`}
                      placeholder="Mot de passe de l'agence"
                      value={historyPwd}
                      onChange={(e) => setHistoryPwd(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && unlockHistory()}
                    />
                    <button
                      type="button"
                      onClick={unlockHistory}
                      className="rounded-lg bg-navy px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-navy-deep"
                    >
                      Déverrouiller
                    </button>
                    {historyError && <span className="text-sm text-red-600">{historyError}</span>}
                  </div>
                ) : estimationsUnifiees.length === 0 ? (
                  <p className="text-sm text-slate-500">
                    {histoQt ? "Aucune estimation ne correspond à cette recherche." : "Aucune estimation enregistrée pour le moment."}
                  </p>
                ) : (
                  <>
                <ul className="divide-y divide-slate-100">
                  {estimationsUnifiees.map((h) => (
                    <li key={`${h.kind}-${h.id}`} className="flex flex-wrap items-center gap-3 py-3">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-navy">
                          {h.client} <span className="font-normal text-slate-400">·</span> {h.bien}
                        </p>
                        <p className="text-xs text-slate-500">
                          {h.ville} — {new Date(h.createdAt).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })}
                          {h.fourchetteBasse > 0 && (
                            <>
                              {" · "}
                              <b className="text-copper">
                                {int.format(h.fourchetteBasse)} € – {int.format(h.fourchetteHaute)} €
                              </b>
                            </>
                          )}
                        </p>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          {h.kind === "acm" ? (
                            <span className="rounded-full bg-copper/10 px-2 py-0.5 text-[10px] font-bold text-copper" title="Estimation réalisée avec l'outil ACM (balance)">
                              ⚖️ ACM
                            </span>
                          ) : (
                            <>
                              <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${motifRapprochable(h.motif) ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700"}`} title={motifRapprochable(h.motif) ? "Entre dans les rapprochements acquéreurs" : "Exclue des rapprochements acquéreurs"}>
                                {motifLabel(h.motif)}{motifRapprochable(h.motif) ? "" : " · hors rapprochements"}
                              </span>
                              <select value={h.motif ?? "vente"} onChange={(e) => void reclasser(h.id, e.target.value)} className="rounded-md border border-slate-200 px-1.5 py-0.5 text-[11px] text-slate-500 focus:border-copper focus:outline-none" title="Changer le motif de l'estimation">
                                {MOTIFS.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
                              </select>
                            </>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {h.kind === "acm" ? (
                          <>
                            <button
                              type="button"
                              onClick={() => openAcmEntry(h.id)}
                              className="rounded-lg bg-navy px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-navy-deep"
                            >
                              Ouvrir dans l&apos;ACM
                            </button>
                            <button
                              type="button"
                              onClick={() => removeAcmEntry(h.id)}
                              className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs text-slate-400 transition hover:bg-red-50 hover:text-red-600"
                              title="Supprimer de l'historique"
                            >
                              🗑
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => openEntry(h.id, false)}
                              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-100"
                            >
                              Consulter
                            </button>
                            <button
                              type="button"
                              onClick={() => openEntry(h.id, true)}
                              className="rounded-lg bg-navy px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-navy-deep"
                            >
                              📄 Télécharger
                            </button>
                            <button
                              type="button"
                              onClick={() => removeEntry(h.id)}
                              className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs text-slate-400 transition hover:bg-red-50 hover:text-red-600"
                              title="Supprimer de l'historique"
                            >
                              🗑
                            </button>
                          </>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
                  </>
                )}
              </section>
            )}

            {univers === "historique" && histoSection !== "" && histoSection !== "estimations" && (
              <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8 print:hidden">
                <div className="mb-4 flex items-center justify-between">
                  <div>
                    <h2 className="text-lg font-bold text-navy">
                      {DOC_LABELS[histoSection as DocType]?.icone} Historique — {DOC_LABELS[histoSection as DocType]?.titre}
                    </h2>
                    <p className="text-xs text-slate-500">
                      Tous les documents de ce type générés par l&apos;équipe.
                    </p>
                  </div>
                  <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
                    {docHistoryAffiche.length} document{docHistoryAffiche.length > 1 ? "s" : ""}
                  </span>
                </div>
                {docHistoryAffiche.length === 0 ? (
                  <p className="text-sm text-slate-500">
                    {histoQt ? "Aucun document ne correspond à cette recherche." : "Aucun document de ce type pour le moment."}
                  </p>
                ) : (
                  <ul className="divide-y divide-slate-100">
                    {docHistoryAffiche.map((h) => (
                      <li key={h.id} className="flex flex-wrap items-center gap-3 py-3">
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-navy">
                            {DOC_LABELS[h.docType as DocType]?.icone ?? "📄"} {h.titre}
                            {h.reference && h.reference !== "—" ? (
                              <span className="font-normal text-slate-500"> · {h.reference}</span>
                            ) : null}
                          </p>
                          <p className="text-xs text-slate-500">
                            {new Date(h.createdAt).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })}
                            {h.negociateur ? ` — ${h.negociateur}` : ""}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => void openDocEntry(h.id)}
                            className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-100"
                          >
                            Consulter
                          </button>
                          <button
                            type="button"
                            onClick={() => void removeDocEntry(h.id)}
                            className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs text-slate-400 transition hover:bg-red-50 hover:text-red-600"
                            title="Supprimer de l'historique"
                          >
                            🗑
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            )}
              </>
            )}
            </div>
          </main>
        </>
      )}

      <footer className="pb-8 text-center text-xs text-slate-400 print:hidden">
        Estimation indicative fondée sur DVF, le marché actif et l&apos;analyse IA — ne remplace pas un
        avis de valeur signé.
      </footer>
    </div>
  );
}

// Réglages : changer le mot de passe d'équipe depuis l'outil (sans Vercel).
function ReglagesMotDePasse() {
  const [actuel, setActuel] = useState("");
  const [nouveau, setNouveau] = useState("");
  const [confirme, setConfirme] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [diag, setDiag] = useState<string | null>(null);
  const [diagBusy, setDiagBusy] = useState(false);

  const lancerDiag = async () => {
    setDiag(null); setDiagBusy(true);
    try {
      const r = await fetch("/api/diag", { cache: "no-store", headers: { "x-history-key": getHistoryKey() } });
      const d = await r.json().catch(() => ({}));
      setDiag(JSON.stringify(d, null, 2));
    } catch (e) {
      setDiag("Erreur : " + (e instanceof Error ? e.message : String(e)));
    } finally { setDiagBusy(false); }
  };

  const soumettre = async () => {
    setErr(null); setMsg(null);
    if (nouveau.length < 6) { setErr("Le nouveau mot de passe doit faire au moins 6 caractères."); return; }
    if (nouveau !== confirme) { setErr("La confirmation ne correspond pas au nouveau mot de passe."); return; }
    setBusy(true);
    try {
      const r = await fetch("/api/history/password", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ actuel, nouveau }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || "Échec du changement");
      setMsg("Mot de passe changé. Il sera demandé à tout le monde à la prochaine connexion.");
      setActuel(""); setNouveau(""); setConfirme("");
    } catch (e) { setErr(e instanceof Error ? e.message : "Erreur"); }
    finally { setBusy(false); }
  };

  return (
    <div className="mx-auto max-w-lg">
      <h2 className="mb-1 text-2xl font-bold text-navy">⚙️ Mot de passe de l&apos;outil</h2>
      <p className="mb-6 text-sm text-slate-500">
        Changez ici le mot de passe d&apos;accès à l&apos;outil, sans passer par Vercel. Le nouveau mot de passe
        remplace l&apos;ancien pour toute l&apos;équipe.
      </p>
      <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-6">
        <div>
          <label className="mb-1 block text-sm font-semibold text-slate-600">Mot de passe actuel</label>
          <input type="password" className={inputCls} value={actuel} onChange={(e) => setActuel(e.target.value)} autoComplete="current-password" />
        </div>
        <div>
          <label className="mb-1 block text-sm font-semibold text-slate-600">Nouveau mot de passe</label>
          <input type="password" className={inputCls} value={nouveau} onChange={(e) => setNouveau(e.target.value)} autoComplete="new-password" />
        </div>
        <div>
          <label className="mb-1 block text-sm font-semibold text-slate-600">Confirmer le nouveau mot de passe</label>
          <input type="password" className={inputCls} value={confirme} onChange={(e) => setConfirme(e.target.value)} autoComplete="new-password" onKeyDown={(e) => e.key === "Enter" && soumettre()} />
        </div>
        <button onClick={soumettre} disabled={busy} className="w-full rounded-xl bg-navy px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-navy-deep disabled:opacity-50">
          {busy ? "Enregistrement…" : "Changer le mot de passe"}
        </button>
        {msg && <p className="rounded-lg bg-emerald-50 p-3 text-sm font-semibold text-emerald-700">{msg}</p>}
        {err && <p className="text-sm text-red-600">{err}</p>}
      </div>
      <p className="mt-4 text-xs text-slate-400">
        En cas d&apos;oubli, le mot de passe d&apos;origine (celui configuré sur Vercel) permet toujours de le
        réinitialiser depuis cet écran, mais ne permet plus de se connecter directement.
      </p>

      <div className="mt-8 space-y-3 rounded-2xl border border-amber-200 bg-amber-50/60 p-6">
        <h3 className="text-lg font-bold text-navy">🔍 Diagnostic des données</h3>
        <p className="text-sm text-slate-600">
          Si des listes s&apos;affichent vides, ce test (lecture seule, sans risque) vérifie l&apos;accès
          au stockage et compte les fichiers réellement présents. Envoyez la capture du résultat à votre support.
        </p>
        <button onClick={lancerDiag} disabled={diagBusy} className="rounded-xl bg-amber-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-amber-700 disabled:opacity-50">
          {diagBusy ? "Analyse…" : "Lancer le diagnostic"}
        </button>
        {diag && (
          <pre className="max-h-96 overflow-auto rounded-lg bg-slate-900 p-4 text-xs leading-relaxed text-emerald-200">{diag}</pre>
        )}
      </div>
    </div>
  );
}

function ClePasserelleLeads() {
  const [cle, setCle] = useState<string | null>(null);
  const [chargement, setChargement] = useState(true);
  const [busy, setBusy] = useState(false);
  const [copie, setCopie] = useState(false);

  useEffect(() => {
    fetch("/api/leads/key", { cache: "no-store", headers: { "x-history-key": getHistoryKey() } })
      .then((r) => r.json())
      .then((d) => setCle(typeof d.key === "string" ? d.key : ""))
      .catch(() => setCle(""))
      .finally(() => setChargement(false));
  }, []);

  const generer = async () => {
    if (cle && !confirm("Générer une NOUVELLE clé ? L'ancienne cessera de fonctionner (il faudra remettre la nouvelle dans Zapier).")) return;
    setBusy(true);
    try {
      const r = await fetch("/api/leads/key", { method: "POST", headers: { "x-history-key": getHistoryKey() } });
      const d = await r.json();
      if (d.key) setCle(d.key);
    } catch { /* silencieux */ } finally { setBusy(false); }
  };

  const copier = async () => {
    if (!cle) return;
    try { await navigator.clipboard.writeText(cle); setCopie(true); setTimeout(() => setCopie(false), 2000); } catch { /* ignore */ }
  };

  return (
    <div className="mx-auto mt-8 max-w-lg">
      <h2 className="mb-1 text-2xl font-bold text-navy">🔗 Clé passerelle leads (Zapier)</h2>
      <p className="mb-4 text-sm text-slate-500">
        Cette clé permet à Zapier (Facebook Lead Ads…) d&apos;envoyer les leads dans le CRM, sans utiliser votre mot de passe. Générez-la ici et collez-la dans Zapier.
      </p>
      <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-6">
        {chargement ? (
          <p className="text-sm text-slate-400">Chargement…</p>
        ) : cle ? (
          <>
            <label className="block text-sm font-semibold text-slate-600">Votre clé</label>
            <div className="flex gap-2">
              <input readOnly value={cle} onFocus={(e) => e.currentTarget.select()} className={`${inputCls} font-mono text-xs`} />
              <button onClick={copier} className="whitespace-nowrap rounded-lg border border-slate-300 px-3 text-sm font-semibold text-slate-600 hover:bg-slate-50">{copie ? "Copié ✔" : "Copier"}</button>
            </div>
            <button onClick={generer} disabled={busy} className="text-xs font-semibold text-red-600 hover:underline disabled:opacity-50">{busy ? "…" : "Régénérer une nouvelle clé"}</button>
          </>
        ) : (
          <button onClick={generer} disabled={busy} className="w-full rounded-xl bg-navy px-5 py-2.5 text-sm font-semibold text-white hover:bg-navy-deep disabled:opacity-50">{busy ? "Génération…" : "Générer ma clé Zapier"}</button>
        )}

        <div className="mt-2 rounded-lg bg-slate-50 p-3 text-xs text-slate-600">
          <p className="font-semibold text-slate-700">Dans Zapier (étape « Webhooks by Zapier — POST ») :</p>
          <ul className="mt-1 space-y-0.5">
            <li>• <b>URL</b> : https://estimation-ia.vercel.app/api/leads</li>
            <li>• <b>Payload Type</b> : JSON</li>
            <li>• <b>Headers</b> → clé <code className="rounded bg-slate-200 px-1">x-leads-key</code>, valeur = la clé ci-dessus</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
