import { getHistoryKey } from "./history";
import type { DossierAcm, DossierAcmMeta } from "./serverAcm";
import type { BienAcm, Comparable } from "./acmEstimation";

export type { DossierAcm, DossierAcmMeta } from "./serverAcm";

const headers = () => ({ "x-history-key": getHistoryKey() });
const jsonHeaders = () => ({ "content-type": "application/json", "x-history-key": getHistoryKey() });

export async function listDossiersAcm(): Promise<DossierAcmMeta[]> {
  try {
    const res = await fetch("/api/acm-dossiers", { cache: "no-store", headers: headers() });
    if (!res.ok) return [];
    return ((await res.json()) as { dossiers?: DossierAcmMeta[] }).dossiers ?? [];
  } catch { return []; }
}

export async function getDossierAcm(id: string): Promise<DossierAcm | null> {
  try {
    const res = await fetch(`/api/acm-dossiers/${encodeURIComponent(id)}`, { cache: "no-store", headers: headers() });
    if (!res.ok) return null;
    return ((await res.json()) as { dossier?: DossierAcm }).dossier ?? null;
  } catch { return null; }
}

export async function saveDossierAcm(input: { id?: string; reference?: string; bien: BienAcm; comps: Comparable[] }): Promise<DossierAcm | null> {
  const estMaj = Boolean(input.id);
  const url = estMaj ? `/api/acm-dossiers/${encodeURIComponent(input.id!)}` : "/api/acm-dossiers";
  const res = await fetch(url, { method: estMaj ? "PUT" : "POST", headers: jsonHeaders(), body: JSON.stringify(input) });
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { error?: string } | null;
    throw new Error(body?.error ?? "Enregistrement impossible");
  }
  return ((await res.json()) as { dossier?: DossierAcm }).dossier ?? null;
}

export async function deleteDossierAcm(id: string): Promise<boolean> {
  try {
    const res = await fetch(`/api/acm-dossiers/${encodeURIComponent(id)}`, { method: "DELETE", headers: headers() });
    return res.ok;
  } catch { return false; }
}
