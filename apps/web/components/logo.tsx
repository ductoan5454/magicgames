export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <span className="flex items-center gap-2">
      <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden="true">
        <defs><linearGradient id="mg-logo" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#7C3AED" /><stop offset="1" stopColor="#06B6D4" /></linearGradient></defs>
        <rect width="32" height="32" rx="9" fill="url(#mg-logo)" />
        <path d="M8 22V10l5 7 3-4 3 4 5-7v12" stroke="#fff" strokeWidth="2.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="24" cy="7.5" r="1.8" fill="#FDE68A" />
      </svg>
      {!compact && <span className="font-display text-xl font-extrabold tracking-tight max-[420px]:hidden">Magic <span className="bg-gradient-to-r from-[#6D28D9] to-[#0E7490] bg-clip-text text-transparent dark:from-[#C4B5FD] dark:to-[#67E8F9]">Games</span></span>}
    </span>
  );
}
