import { brand } from "@/lib/brand";

export function LogoMark({ className = "h-7 w-7" }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 72" className={className} aria-hidden>
      <defs>
        <linearGradient id="lg-mark" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f6e6bb" />
          <stop offset="0.45" stopColor="#d2ad66" />
          <stop offset="1" stopColor="#8d6b2f" />
        </linearGradient>
      </defs>
      <path d="M4 6c8 26 26 30 46 22 20 8 38 4 46-22-11 16-27 19-46 12C31 25 15 22 4 6z" fill="url(#lg-mark)" />
      <path d="M38 32h24l-4 30c-2 8-14 8-16 0z" fill="url(#lg-mark)" />
    </svg>
  );
}

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <LogoMark className="h-6 w-8" />
      <span className="leading-none">
        <span className="block text-[0.82rem] font-semibold tracking-[0.22em]">{brand.name}</span>
        {!compact && <span className="mt-1 block text-[0.6rem] tracking-[0.32em] text-gold uppercase">{brand.line}</span>}
      </span>
    </span>
  );
}
