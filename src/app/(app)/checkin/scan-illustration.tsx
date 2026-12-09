/** A phone camera framing the leader's code, drawn in the Night to Dawn palette. */
export function ScanIllustration({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 240 150" className={className} role="img" aria-label="Point your phone camera at the code on your leader's phone">
      <defs>
        <linearGradient id="scan-phone" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1E3A8A" />
          <stop offset="1" stopColor="#0B1120" />
        </linearGradient>
        <linearGradient id="scan-beam" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#10B981" stopOpacity="0" />
          <stop offset="0.5" stopColor="#10B981" stopOpacity="0.9" />
          <stop offset="1" stopColor="#10B981" stopOpacity="0" />
        </linearGradient>
      </defs>
      {/* Leader's phone showing the code */}
      <g transform="translate(18 18) rotate(-8 45 60)">
        <rect width="90" height="122" rx="14" fill="url(#scan-phone)" stroke="#FACC15" strokeOpacity="0.5" strokeWidth="2" />
        <rect x="13" y="22" width="64" height="64" rx="6" fill="#fff" />
        {[0, 1, 2, 3, 4, 5].flatMap((r) =>
          [0, 1, 2, 3, 4, 5].map((c) =>
            (r * 7 + c * 3 + r * c) % 3 !== 0 ? <rect key={`${r}-${c}`} x={18 + c * 9} y={27 + r * 9} width="7" height="7" rx="1" fill="#0B1120" /> : null,
          ),
        )}
        <rect x="16" y="25" width="16" height="16" rx="3" fill="none" stroke="#0B1120" strokeWidth="3" />
        <rect x="58" y="25" width="16" height="16" rx="3" fill="none" stroke="#0B1120" strokeWidth="3" />
        <rect x="16" y="67" width="16" height="16" rx="3" fill="none" stroke="#0B1120" strokeWidth="3" />
        <rect x="26" y="98" width="38" height="6" rx="3" fill="#10B981" />
      </g>
      {/* Your phone's camera frame */}
      <g transform="translate(132 12)">
        <rect width="92" height="128" rx="16" fill="#0B1120" stroke="#10B981" strokeWidth="2.5" />
        <circle cx="46" cy="10" r="3" fill="#94A3B8" />
        <path d="M22 34v-10h10M60 24h10v10M70 92v10H60M32 102H22V92" fill="none" stroke="#10B981" strokeWidth="3.5" strokeLinecap="round" />
        <rect x="18" y="60" width="56" height="3" rx="1.5" fill="url(#scan-beam)" className="animate-twinkle" />
        <text x="46" y="120" textAnchor="middle" fontSize="9" fontWeight="700" fill="#F8FAFC" fontFamily="var(--font-inter), sans-serif">
          Camera
        </text>
      </g>
    </svg>
  );
}
