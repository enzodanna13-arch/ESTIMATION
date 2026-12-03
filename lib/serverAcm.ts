import { del, list, put } from "@vercel/blob";
import { bienAcmVide, calcEquilibre, type BienAcm, type Comparable } from "./acmEstimation";

// Stockage des dossiers d'estimation ACM : un meta JSON versionné par dossier
// (acm/meta/<id>~<ts>.json). Contient le bien complet + les comparables.
// Partagé équipe (comme l'historique des estimations).

export interface DossierAcm {
  id: string;
  reference: string;
  clientNom: string;
  ville: string;
  negociateur: string;
  prix: number | null;
  surface: number | null;
  bien: BienAcm;
  comps: Comparable[];
  createdAt: number;
  updatedAt: number;
}

const META_PREFIX = "acm/meta/";
const safeId = (s: string) => (s || "").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 80);
const version = (p: string) => { const m = p.match(/~(\d+)\.json$/); return m ? Number(m[1]) : 0; };
const txt = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");
const rid = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

function normaliser(input: Partial<DossierAcm>, base?: DossierAcm): DossierAcm {
  const now = Date.now();
  const bien: BienAcm = (input.bien && typeof input.bien === "object")
    ? { ...input.bien, photos: Array.isArray(input.bien.photos) ? input.bien.photos.filter((p) => typeof p === "string").slice(0, 12) : [] }
    : (base?.bien ?? bienAcmVide());
  const comps: Comparable[] = Array.isArray(input.comps) ? (input.comps as Comparable[]).slice(0, 40) : (base?.comps ?? []);
  const calc = calcEquilibre(bien.surface ?? null, comps);
  const createdAt = base?.createdAt ?? now;
  return {
    id: base?.id ?? (safeId(input.id || "") || rid()),
    reference: txt(input.reference, 60) || base?.reference || `EST-ACM-${new Date(createdAt).getFullYear()}-${(base?.id ?? "").slice(-4).toUpperCase() || rid().slice(-4).toUpperCase()}`,
    clientNom: [bien.clientCivilite, bien.clientPrenom, bien.clientNom].filter(Boolean).join(" ").slice(0, 200),
    ville: txt(bien.ville, 120),
    negociateur: txt(bien.negociateur, 120),
    prix: calc.prix,
    surface: bien.surface ?? null,
    bien,
    comps,
    createdAt,
    updatedAt: now,
  };
}

async function putMeta(d: DossierAcm): Promise<void> {
  const nom = `${META_PREFIX}${d.id}~${d.updatedAt}.json`;
  await put(nom, JSON.stringify(d), { access: "public", addRandomSuffix: false, contentType: "application/json" });
  const { blobs } = await list({ prefix: `${META_PREFIX}${d.id}~`, limit: 100 });
  const anciennes = blobs.filter((b) => b.pathname !== nom).map((b) => b.url);
  if (anciennes.length > 0) await del(anciennes);
}

// Liste légère (sans bien/comps lourds) pour l'affichage.
export type DossierAcmMeta = Pick<DossierAcm, "id" | "reference" | "clientNom" | "ville" | "negociateur" | "prix" | "surface" | "createdAt" | "updatedAt">;

export async function listDossiersAcmServer(): Promise<DossierAcmMeta[]> {
  const { blobs } = await list({ prefix: META_PREFIX, limit: 1000 });
  const parId = new Map<string, { url: string; v: number }>();
  for (const b of blobs) {
    const mm = b.pathname.slice(META_PREFIX.length).match(/^(.+)~(\d+)\.json$/);
    if (!mm) continue;
    const id = mm[1], v = Number(mm[2]);
    const cur = parId.get(id);
    if (!cur || v > cur.v) parId.set(id, { url: b.url, v });
  }
  const out: DossierAcmMeta[] = [];
  await Promise.all([...parId.values()].map(async ({ url }) => {
    try {
      const r = await fetch(url, { cache: "no-store" });
      if (!r.ok) return;
      const d = (await r.json()) as DossierAcm;
      out.push({ id: d.id, reference: d.reference, clientNom: d.clientNom, ville: d.ville, negociateur: d.negociateur, prix: d.prix, surface: d.surface, createdAt: d.createdAt, updatedAt: d.updatedAt });
    } catch { /* ignore */ }
  }));
  out.sort((a, b) => b.updatedAt - a.updatedAt);
  return out;
}

export async function getDossierAcmServer(id: string): Promise<DossierAcm | null> {
  const { blobs } = await list({ prefix: `${META_PREFIX}${safeId(id)}~`, limit: 100 });
  if (blobs.length === 0) return null;
  const best = blobs.reduce((a, b) => (version(b.pathname) > version(a.pathname) ? b : a));
  try { const r = await fetch(best.url, { cache: "no-store" }); return r.ok ? ((await r.json()) as DossierAcm) : null; } catch { return null; }
}

export async function createDossierAcmServer(input: Partial<DossierAcm>): Promise<DossierAcm> {
  const d = normaliser(input);
  await putMeta(d);
  return d;
}

export async function updateDossierAcmServer(id: string, input: Partial<DossierAcm>): Promise<DossierAcm | null> {
  const base = await getDossierAcmServer(id);
  if (!base) return null;
  const d = normaliser({ ...input, id: base.id }, base);
  await putMeta(d);
  return d;
}

export async function deleteDossierAcmServer(id: string): Promise<boolean> {
  const { blobs } = await list({ prefix: `${META_PREFIX}${safeId(id)}~`, limit: 100 });
  const urls = blobs.map((b) => b.url);
  if (urls.length > 0) await del(urls);
  return urls.length > 0;
}
