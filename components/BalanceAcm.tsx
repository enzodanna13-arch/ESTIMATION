"use client";

// Balance à deux plateaux (SVG). Penche vers le plateau le plus « lourd »
// (somme des poids). Utilisée à l'écran ET dans le dossier imprimable.
export default function BalanceAcm({ ratio, vBas, vHaut, pBas, pHaut, nBas, nHaut }: {
  ratio: number; vBas: number; vHaut: number; pBas: number; pHaut: number; nBas: number; nHaut: number;
}) {
  const total = pBas + pHaut;
  const angle = total > 0 ? (ratio - 0.5) * 2 * 22 : 0; // -22°..+22° (HAUT lourd → droite descend)
  const cx = 210, cy = 70, L = 150;
  const rad = (angle * Math.PI) / 180;
  const lx = cx - L * Math.cos(rad), ly = cy - L * Math.sin(rad);
  const rx = cx + L * Math.cos(rad), ry = cy + L * Math.sin(rad);
  const Plateau = ({ x, y, couleur, label, valeur, n, poids }: { x: number; y: number; couleur: string; label: string; valeur: number; n: number; poids: number }) => (
    <g>
      <line x1={x} y1={y} x2={x} y2={y + 34} stroke="#94a3b8" strokeWidth={1.5} />
      <ellipse cx={x} cy={y + 46} rx={46} ry={11} fill={couleur} opacity={0.18} />
      <path d={`M ${x - 46} ${y + 46} A 46 11 0 0 0 ${x + 46} ${y + 46}`} fill="none" stroke={couleur} strokeWidth={2} />
      <text x={x} y={y + 40} textAnchor="middle" fontSize="11" fontWeight="700" fill={couleur}>{n > 0 ? `${new Intl.NumberFormat("fr-FR").format(Math.round(valeur))} €/m²` : "—"}</text>
      <text x={x} y={y + 64} textAnchor="middle" fontSize="10" fill="#64748b">{n} bien{n > 1 ? "s" : ""} · poids {poids}</text>
      <text x={x} y={y - 10} textAnchor="middle" fontSize="10" fontWeight="600" fill="#475569">{label}</text>
    </g>
  );
  return (
    <svg viewBox="0 0 420 200" className="w-full">
      <rect x={190} y={150} width={40} height={10} rx={3} fill="#cbd5e1" />
      <rect x={205} y={70} width={10} height={82} fill="#cbd5e1" />
      <polygon points="210,58 202,72 218,72" fill="#64748b" />
      <line x1={lx} y1={ly} x2={rx} y2={ry} stroke="#334155" strokeWidth={4} strokeLinecap="round" />
      <circle cx={cx} cy={cy} r={5} fill="#334155" />
      <Plateau x={lx} y={ly} couleur="#059669" label="BAS · DVF" valeur={vBas} n={nBas} poids={pBas} />
      <Plateau x={rx} y={ry} couleur="#d97706" label="HAUT · affiché" valeur={vHaut} n={nHaut} poids={pHaut} />
    </svg>
  );
}
