import { NextRequest } from "next/server";

// Proxy d'image pour le dossier ACM : les photos d'annonces (leboncoin, seloger,
// bienici, safti, netty…) sont souvent protégées contre le hotlink et ne se
// chargent pas en direct — et html2canvas (génération du PDF) exige en plus le
// CORS. On les récupère côté serveur (avec un User-Agent réaliste) et on les
// re-sert depuis notre domaine : affichage et capture PDF fiables.

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function estHoteInterne(host: string): boolean {
  return (
    host === "localhost" ||
    host.endsWith(".local") ||
    /^(127\.|10\.|192\.168\.|169\.254\.|0\.|::1)/.test(host) ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
  );
}

export async function GET(req: NextRequest) {
  const url = req.nextUrl.searchParams.get("url");
  if (!url) return new Response("missing url", { status: 400 });

  let u: URL;
  try { u = new URL(url); } catch { return new Response("bad url", { status: 400 }); }
  if (u.protocol !== "https:" || estHoteInterne(u.hostname)) return new Response("blocked", { status: 400 });

  try {
    const r = await fetch(u.toString(), {
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36",
        Accept: "image/avif,image/webp,image/*,*/*;q=0.8",
        Referer: `${u.protocol}//${u.host}/`,
      },
      redirect: "follow",
      signal: AbortSignal.timeout(9000),
    });
    const ct = r.headers.get("content-type") || "";
    if (!r.ok || !ct.startsWith("image/")) {
      // Échec → statut d'erreur : le composant affiche « Photo non disponible ».
      return new Response("unavailable", { status: 502 });
    }
    const buf = Buffer.from(await r.arrayBuffer());
    return new Response(buf, {
      status: 200,
      headers: {
        "Content-Type": ct,
        "Cache-Control": "public, max-age=86400, immutable",
        "Access-Control-Allow-Origin": "*",
      },
    });
  } catch {
    return new Response("error", { status: 502 });
  }
}
