'use client';

import Link from 'next/link';
import { useRef, type ReactNode } from 'react';

/** Words wrapped for a staggered reveal. GSAP animates `[data-word]` inside `[data-reveal]`. */
export function RevealText({ text, as: Tag = 'h2', className = '' }: { text: string; as?: 'h1' | 'h2' | 'h3' | 'p'; className?: string }) {
  return (
    <Tag className={className} data-reveal aria-label={text}>
      {text.split(' ').map((w, i) => (
        <span key={i} aria-hidden className="inline-block overflow-hidden pb-[0.08em] align-bottom">
          <span data-word className="inline-block will-change-transform">{w}&nbsp;</span>
        </span>
      ))}
    </Tag>
  );
}

/** A button/link that leans gently toward the pointer. Plain link for keyboard and touch. */
export function MagneticLink({ href, children, variant = 'solid', className = '' }: { href: string; children: ReactNode; variant?: 'solid' | 'ghost'; className?: string }) {
  const ref = useRef<HTMLAnchorElement>(null);
  const move = (e: React.PointerEvent) => {
    const el = ref.current;
    if (!el || e.pointerType !== 'mouse' || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left - r.width / 2) * 0.25;
    const y = (e.clientY - r.top - r.height / 2) * 0.35;
    el.style.transform = `translate(${x}px, ${y}px)`;
  };
  const reset = () => { if (ref.current) ref.current.style.transform = ''; };
  const styles = variant === 'solid'
    ? 'bg-[#F2B01E] text-[#0A0A0F] hover:bg-[#f7c241]'
    : 'border border-white/25 text-[#F5F5F5] hover:border-white/60';
  return (
    <Link ref={ref} href={href} onPointerMove={move} onPointerLeave={reset}
      className={`inline-flex items-center justify-center gap-2 rounded-full px-7 py-4 text-base font-semibold transition-[background-color,border-color,transform] duration-300 ease-out focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#F2B01E] ${styles} ${className}`}>
      {children}
    </Link>
  );
}
