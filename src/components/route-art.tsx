export function RouteArt({ tone }: { tone: "dark" | "light" }) {
  const line = tone === "dark" ? "#F2D288" : "#3D5A4E";
  const mark = tone === "dark" ? "#FFFFFF" : "#3D5A4E";
  const fill = tone === "dark" ? "#3D5A4E" : "#FFF8F0";
  return (
    <svg viewBox="0 0 330 170" aria-hidden="true" className="h-auto w-full">
      <path
        d="M31 143 C75 135 80 72 134 72 S205 118 247 91 S285 45 306 18"
        fill="none"
        stroke={line}
        strokeWidth="3"
        strokeLinecap="round"
        strokeDasharray="2 8"
      />
      <circle cx="31" cy="143" r="11" fill={fill} stroke={mark} strokeWidth="3" />
      <path d="M25 143h12M31 137v12" stroke={mark} strokeWidth="2.5" strokeLinecap="round" />
      <g fontSize="13" fontWeight="700" textAnchor="middle" fill="#1A1A1A">
        <circle cx="134" cy="72" r="12" fill="#EF917D" />
        <text x="134" y="77">1</text>
        <circle cx="247" cy="91" r="12" fill="#EF917D" />
        <text x="247" y="96">2</text>
      </g>
      <rect x="294" y="6" width="25" height="25" rx="5" fill={fill} stroke={mark} strokeWidth="3" />
      <text x="306.5" y="23" fontSize="11" fontWeight="700" textAnchor="middle" fill={mark}>
        숙
      </text>
    </svg>
  );
}
