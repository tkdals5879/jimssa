export function TripArt() {
  return (
    <svg viewBox="0 0 320 140" preserveAspectRatio="xMidYMid slice" aria-hidden="true" className="h-[120px] w-full bg-[#ECEDE7] lg:h-[140px]">
      <circle cx="96" cy="8" r="40" fill="#D9E4CF" />
      <path d="M74 -4c22 -10 50 -2 48 18s-34 24 -46 10 -14 -20 -2 -28z" fill="#CBD9E8" />
      <path d="M202 -6c4 50 -6 90 0 152" stroke="#CBD9E8" strokeWidth="7" fill="none" />
      <path d="M-4 40H324M-4 104L324 92M142 -4l4 150M40 -4l14 150M244 -4l14 150" stroke="#fff" strokeWidth="3.5" fill="none" />
      <path d="M50 0C70 18 80 24 94 32" stroke="#2F9E44" strokeWidth="2.6" strokeDasharray="1 5" strokeLinecap="round" fill="none" />
      <path d="M94 32L146 39 194 32M92 0L114 6 160 38 216 58" stroke="#1F56C2" strokeWidth="2.6" strokeLinejoin="round" fill="none" />
      <path d="M216 58l18 15h20" stroke="#2F9E44" strokeWidth="2.6" strokeDasharray="1 5" strokeLinecap="round" fill="none" />
      {[[216, 58], [94, 32], [194, 32]].map(([x, y], index) => (
        <circle key={index} cx={x} cy={y} r="7.5" fill="#EF917D" stroke="#fff" strokeWidth="2" />
      ))}
      <rect x="249" y="65" width="16" height="16" rx="3" fill="#fff" stroke="#1A1A1A" strokeWidth="1.6" />
      <path d="M253 76v-5h8v5M253 74h8" stroke="#1A1A1A" strokeWidth="1.3" fill="none" />
    </svg>
  );
}
