'use client';

import Link from 'next/link';
import { useRef, type ReactNode } from 'react';

/**
 * Big uppercase headline, words wrapped for a staggered reveal (GSAP animates `[data-word]`).
 * `lines` are shown on separate lines; the last one ends with a gold full stop.
 */
export function Headline({ lines, as: Tag = 'h2', className = '', dot = true }: { lines: string[]; as?: 'h1' | 'h2' | 'h3'; className?: string; dot?: boolean }) {
  const text = lines.join(' ');
  return (
    <Tag className={`font-grotesk font-extrabold uppercase leading-[0.92] tracking-[-0.035em] ${className}`} data-reveal aria-label={text}>
      {lines.map((line, li) => (
        <span key={li} aria-hidden className="block">
          {line.split(' ').map((w, i, arr) => (
            <span key={i} className="inline-block overflow-hidden pb-[0.06em] align-bottom">
              <span data-word className="inline-block will-change-transform">
                {w}{dot && li === lines.length - 1 && i === arr.length - 1 ? <span className="text-[#C8911A]">.</span> : ''}{i < arr.length - 1 ? '\u00a0' : ''}
              </span>
            </span>
          ))}
        </span>
      ))}
    </Tag>
  );
}

/** "02 —— THE PRODUCT" chapter label. */
export function Eyebrow({ n, children, light = false }: { n?: string; children: ReactNode; light?: boolean }) {
  return (
    <p className={`mb-5 flex items-center gap-3 text-[11px] font-semibold uppercase tracking-[0.28em] ${light ? 'text-white/70' : 'text-[#6f6656]'}`}>
      {n && <span className="text-[#C8911A]">{n}</span>}
      <span className={`h-px w-10 ${light ? 'bg-white/40' : 'bg-[#15120D]/25'}`} />
      {children}
    </p>
  );
}

/** A pill link that leans gently toward the pointer. Plain link for keyboard and touch. */
export function MagneticLink({ href, children, variant = 'solid', className = '' }: { href: string; children: ReactNode; variant?: 'solid' | 'ghost'; className?: string }) {
  const ref = useRef<HTMLAnchorElement>(null);
  const move = (e: React.PointerEvent) => {
    const el = ref.current;
    if (!el || e.pointerType !== 'mouse' || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const r = el.getBoundingClientRect();
    el.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * 0.22}px, ${(e.clientY - r.top - r.height / 2) * 0.3}px)`;
  };
  const reset = () => { if (ref.current) ref.current.style.transform = ''; };
  const styles = variant === 'solid'
    ? 'bg-[#15120D] text-[#F4EEE3] hover:bg-[#2b251b]'
    : 'border border-[#15120D]/25 text-[#15120D] hover:border-[#15120D]';
  return (
    <Link ref={ref} href={href} onPointerMove={move} onPointerLeave={reset}
      className={`inline-flex items-center justify-center gap-2.5 rounded-full px-7 py-4 text-[15px] font-semibold transition-[background-color,border-color,transform] duration-300 ease-out focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#C8911A] ${styles} ${className}`}>
      {children}
    </Link>
  );
}
