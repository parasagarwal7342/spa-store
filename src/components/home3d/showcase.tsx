'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export type ShowcaseItem = { slug: string; title: string; image: string; price: string; mrp: string | null; off: number };

/** 3D ring of real products. Arrow buttons / arrow keys turn it; cards tilt toward the pointer. */
export function Showcase({ items }: { items: ShowcaseItem[] }) {
  const [index, setIndex] = useState(0);
  const [radius, setRadius] = useState(520);
  const n = items.length;
  const step = 360 / n;

  useEffect(() => {
    const fit = () => setRadius(Math.round(Math.min(560, Math.max(260, window.innerWidth * 0.42)) * (n / 10)));
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, [n]);

  const go = (d: number) => setIndex((i) => i + d);
  const current = ((index % n) + n) % n;

  const tilt = (e: React.PointerEvent<HTMLElement>) => {
    if (e.pointerType !== 'mouse') return;
    const el = e.currentTarget;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    el.style.transform = `rotateX(${(-y * 10).toFixed(2)}deg) rotateY(${(x * 12).toFixed(2)}deg) translateZ(20px)`;
  };
  const untilt = (e: React.PointerEvent<HTMLElement>) => { e.currentTarget.style.transform = ''; };

  if (!n) return null;
  return (
    <div
      role="region" aria-roledescription="carousel" aria-label="Shraddha kadas and bracelets"
      onKeyDown={(e) => { if (e.key === 'ArrowRight') go(1); if (e.key === 'ArrowLeft') go(-1); }}
      className="relative"
    >
      <div className="relative mx-auto h-[440px] sm:h-[520px]" style={{ perspective: '1600px' }}>
        <div
          className="absolute left-1/2 top-1/2 h-0 w-0 transition-transform duration-[1100ms] ease-[cubic-bezier(.22,.8,.24,1)] motion-reduce:transition-none"
          style={{ transformStyle: 'preserve-3d', transform: `translateZ(${-radius}px) rotateY(${-index * step}deg)` }}
        >
          {items.map((p, i) => {
            const facing = i === current;
            const near = Math.min(Math.abs(i - current), n - Math.abs(i - current)) <= 1;
            return (
              <div key={p.slug} className="absolute left-0 top-0" style={{ transform: `rotateY(${i * step}deg) translateZ(${radius}px) translate(-50%, -50%)`, transformStyle: 'preserve-3d' }}>
                <Link
                  href={`/p/${p.slug}`}
                  tabIndex={facing ? 0 : -1}
                  aria-hidden={!facing}
                  onPointerMove={tilt} onPointerLeave={untilt}
                  className={`group block w-[230px] rounded-[1.6rem] border border-white/10 bg-[#14141c] p-3 shadow-2xl shadow-black/60 transition-[opacity,transform] duration-500 ease-out focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#F2B01E] sm:w-[270px] ${near ? 'opacity-100' : 'opacity-35'} ${facing ? '' : 'pointer-events-none'}`}
                  style={{ backfaceVisibility: 'hidden' }}
                >
                  <span className="relative block aspect-square overflow-hidden rounded-[1.2rem] bg-black">
                    <Image src={p.image} alt="" fill sizes="270px" className="object-cover transition duration-700 ease-out group-hover:scale-105" />
                    {p.off > 0 && <span className="absolute left-3 top-3 rounded-full bg-[#F2B01E] px-2.5 py-1 text-xs font-bold text-[#0A0A0F]">{p.off}% off</span>}
                  </span>
                  <span className="block px-1.5 pb-1.5 pt-4">
                    <span className="line-clamp-1 font-semibold text-[#F5F5F5]">{p.title}</span>
                    <span className="mt-1 flex items-baseline gap-2">
                      <span className="text-xl font-bold text-[#F2B01E]">{p.price}</span>
                      {p.mrp && <span className="text-sm text-white/45 line-through">{p.mrp}</span>}
                    </span>
                  </span>
                </Link>
              </div>
            );
          })}
        </div>
      </div>
      <div className="mt-4 flex items-center justify-center gap-4">
        <button type="button" onClick={() => go(-1)} aria-label="Previous product" className="flex h-12 w-12 items-center justify-center rounded-full border border-white/20 text-white transition hover:border-[#F2B01E] hover:text-[#F2B01E] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#F2B01E]"><ChevronLeft size={20} /></button>
        <p className="min-w-[9rem] text-center text-sm text-white/60" aria-live="polite">{current + 1} / {n} · {items[current].title}</p>
        <button type="button" onClick={() => go(1)} aria-label="Next product" className="flex h-12 w-12 items-center justify-center rounded-full border border-white/20 text-white transition hover:border-[#F2B01E] hover:text-[#F2B01E] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#F2B01E]"><ChevronRight size={20} /></button>
      </div>
    </div>
  );
}
