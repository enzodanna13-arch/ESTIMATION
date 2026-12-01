"use client";

const fmt = (n: number) => new Intl.NumberFormat("fr-FR").format(Math.round(n));

// Balance à deux plateaux (Vendu / À vendre) + ligne rouge « plafond invendus ».
export default function BalanceAcm({ ratio, vVendu, vAvendre, pVendu, pAvendre, nVendu, nAvendre, plafondM2, nInvendu }: {
  ratio: number; vVendu: number; vAvendre: number; pVendu: number; pAvendre: number; nVendu: number; nAvendre: number; plafondM2: number | null; nInvendu: number;
}) {
  const total = pVendu + pAvendre;
  const angle = total > 0 ? (ratio - 0.5) * 2 * 22 : 0; // À VENDRE plus lourd → droite descend
  const cx = 210, cy = 86, L = 150;
  const rad = (angle * Math.PI) / 180;
  const lx = cx - L * Math.cos(rad), ly = cy - L * Math.sin(rad);
  const rx = cx + L * Math.cos(rad), ry = cy + L * Math.sin(rad);
  const Plateau = ({ x, y, couleur, label, valeur, n, poids }: { x: number; y: number; couleur: string; label: string; valeur: number; n: number; poids: number }) => (
    <g>
      <line x1={x} y1={y} x2={x} y2={y + 32} stroke="#94a3b8" strokeWidth={1.5} />
      <path d={`M ${x - 46} ${y + 44} A 46 11 0 0 0 ${x + 46} ${y + 44}`} fill={couleur} fillOpacity={0.14} stroke={couleur} strokeWidth={2} />
      <text x={x} y={y + 40} textAnchor="middle" fontSize="11" fontWeight="700" fill={couleur}>{n > 0 ? `${fmt(valeur)} €/m²` : "—"}</text>
      <text x={x} y={y + 62} textAnchor="middle" fontSize="10" fill="#64748b">{n} bien{n > 1 ? "s" : ""} · poids {poids}</text>
      <text x={x} y={y - 8} textAnchor="middle" fontSize="10" fontWeight="600" fill="#475569">{label}</text>
    </g>
  );
  return (
    <svg viewBox="0 0 420 210" className="w-full">
      {/* plafond invendus (ligne rouge) */}
      {plafondM2 != null && (
        <g>
          <line x1={20} y1={16} x2={400} y2={16} stroke="#e11d48" strokeWidth={1.6} strokeDasharray="6 4" />
          <text x={210} y={11} textAnchor="middle" fontSize="10" fontWeight="700" fill="#e11d48">⛔ Plafond invendus {fmt(plafondM2)} €/m² · {nInvendu} bien{nInvendu > 1 ? "s" : ""} (prix trop haut)</text>
        </g>
      )}
      {/* socle + colonne */}
      <rect x={190} y={166} width={40} height={10} rx={3} fill="#cbd5e1" />
      <rect x={205} y={86} width={10} height={80} fill="#cbd5e1" />
      <polygon points="210,74 202,88 218,88" fill="#64748b" />
      {/* fléau */}
      <line x1={lx} y1={ly} x2={rx} y2={ry} stroke="#334155" strokeWidth={4} strokeLinecap="round" />
      <circle cx={cx} cy={cy} r={5} fill="#334155" />
      <Plateau x={lx} y={ly} couleur="#059669" label="VENDU · DVF" valeur={vVendu} n={nVendu} poids={pVendu} />
      <Plateau x={rx} y={ry} couleur="#d97706" label="À VENDRE · concurrents" valeur={vAvendre} n={nAvendre} poids={pAvendre} />
    </svg>
  );
}
