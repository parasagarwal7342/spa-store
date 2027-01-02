'use client';

import dynamic from 'next/dynamic';
import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Building2 } from 'lucide-react';
import { FEATURES, sceneState } from './scene-state';
import { MagneticLink, RevealText } from './motion';
import { Showcase, type ShowcaseItem } from './showcase';

// The 3D scene is loaded only in the browser, after the page's text is already on screen.
const KadaCanvas = dynamic(() => import('./kada-canvas'), { ssr: false });

type Props = {
  items: ShowcaseItem[];
  fromPrice: string;
  /** Real kada photo shown when 3D is off (no WebGL, or reduced motion). */
  fallbackImage: string;
};

const CHAPTERS = [
  { k: '01', t: 'Made in brass.', d: 'Every Shraddha kada and bracelet starts as solid brass.' },
  { k: '02', t: 'Finished in gold.', d: 'Then a mirror-polished gold plating, covered by a 1-year coating warranty.' },
  { k: '03', t: 'Sent from Delhi.', d: 'Packed by SPA Enterprises, the authorised distributor. Cash on Delivery across India.' },
];

function hasWebGL() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch { return false; }
}

export function Experience({ items, fromPrice, fallbackImage }: Props) {
  // Start static (server render, no-JS, SEO); upgrade to 3D in the browser when it is safe to.
  const [immersive, setImmersive] = useState(false);
  const [mobile, setMobile] = useState(false);
  const [running, setRunning] = useState(true);
  const [progress, setProgress] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [active, setActive] = useState(-1);
  const root = useRef<HTMLDivElement>(null);
  const canvasLayer = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce || !hasWebGL()) return;
    setMobile(matchMedia('(max-width: 767px), (pointer: coarse)').matches);
    setImmersive(true);
    setProgress(35);
    // Never leave a loading screen up: give up waiting after 8 s.
    const t = setTimeout(() => setLoaded(true), 8000);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (!immersive || !root.current) return;
    let cleanup = () => {};
    let cancelled = false;
    (async () => {
      const [{ gsap }, { ScrollTrigger }, { default: Lenis }] = await Promise.all([import('gsap'), import('gsap/ScrollTrigger'), import('lenis')]);
      if (cancelled || !root.current) return;
      gsap.registerPlugin(ScrollTrigger);
      setProgress((p) => Math.max(p, 65));

      const lenis = new Lenis({ lerp: 0.1, smoothWheel: true });
      lenis.on('scroll', ScrollTrigger.update);
      const raf = (time: number) => lenis.raf(time * 1000);
      gsap.ticker.add(raf);
      gsap.ticker.lagSmoothing(0);

      const onPointer = (e: PointerEvent) => {
        sceneState.pointerX = (e.clientX / window.innerWidth) * 2 - 1;
        sceneState.pointerY = (e.clientY / window.innerHeight) * 2 - 1;
      };
      window.addEventListener('pointermove', onPointer, { passive: true });

      const q = (s: string) => root.current!.querySelector<HTMLElement>(s)!;
      const ctx = gsap.context(() => {
        // Staggered word reveals
        gsap.utils.toArray<HTMLElement>('[data-reveal]').forEach((el) => {
          gsap.from(el.querySelectorAll('[data-word]'), {
            yPercent: 110, opacity: 0, duration: 0.9, ease: 'power3.out', stagger: 0.05,
            scrollTrigger: { trigger: el, start: 'top 88%' },
          });
        });
        gsap.utils.toArray<HTMLElement>('[data-fade]').forEach((el) => {
          gsap.from(el, { y: 28, opacity: 0, duration: 1, ease: 'power2.out', scrollTrigger: { trigger: el, start: 'top 90%' } });
        });
        // Subtle parallax
        gsap.utils.toArray<HTMLElement>('[data-speed]').forEach((el) => {
          gsap.to(el, { yPercent: -Number(el.dataset.speed) * 30, ease: 'none', scrollTrigger: { trigger: el, start: 'top bottom', end: 'bottom top', scrub: true } });
        });

        // Story: camera orbits the kada, chapters come and go (scrubbed).
        gsap.to(sceneState, { orbit: 1, ease: 'none', scrollTrigger: { trigger: q('[data-story]'), start: 'top top', end: 'bottom bottom', scrub: 1 } });
        const chapters = gsap.utils.toArray<HTMLElement>('[data-chapter]');
        const tl = gsap.timeline({ scrollTrigger: { trigger: q('[data-story]'), start: 'top top', end: 'bottom bottom', scrub: 1 } });
        chapters.forEach((c, i) => {
          tl.fromTo(c, { opacity: 0, y: 60 }, { opacity: 1, y: 0, duration: 1, ease: 'power2.out' });
          if (i < chapters.length - 1) tl.to(c, { opacity: 0, y: -60, duration: 1, ease: 'power2.in' }, '+=0.8');
        });
        gsap.to(q('[data-hero-copy]'), { opacity: 0, y: -80, ease: 'none', scrollTrigger: { trigger: q('[data-story]'), start: 'top 90%', end: 'top 20%', scrub: true } });

        // Features: the kada separates; one part lights up per feature.
        gsap.to(sceneState, { explode: 1, ease: 'none', scrollTrigger: { trigger: q('[data-features]'), start: 'top 70%', end: 'top top', scrub: 1 } });
        ScrollTrigger.create({
          trigger: q('[data-features]'), start: 'top top', end: 'bottom bottom',
          onUpdate: (s) => {
            const i = Math.min(FEATURES.length - 1, Math.floor(s.progress * FEATURES.length));
            if (sceneState.active !== i) { sceneState.active = i; setActive(i); }
          },
          onLeave: () => { sceneState.active = -1; setActive(-1); },
          onLeaveBack: () => { sceneState.active = -1; setActive(-1); },
        });

        // Showcase, brands and reviews sit on solid panels: fade the 3D out and pause rendering.
        gsap.fromTo(canvasLayer.current, { opacity: 1 }, { opacity: 0, ease: 'none', scrollTrigger: { trigger: q('[data-solid]'), start: 'top 85%', end: 'top 35%', scrub: true } });
        ScrollTrigger.create({ trigger: q('[data-solid]'), start: 'top top', end: 'bottom bottom', onToggle: (s) => setRunning(!s.isActive) });

        // Final CTA: the kada comes back together.
        gsap.fromTo(canvasLayer.current, { opacity: 0 }, { opacity: 1, ease: 'none', immediateRender: false, scrollTrigger: { trigger: q('[data-final]'), start: 'top 90%', end: 'top 40%', scrub: true } });
        gsap.fromTo(sceneState, { final: 0 }, { final: 1, ease: 'none', immediateRender: false, scrollTrigger: { trigger: q('[data-final]'), start: 'top 80%', end: 'center center', scrub: 1 } });
        // Past the final section (footer): hide and pause the 3D.
        gsap.fromTo(canvasLayer.current, { opacity: 1 }, { opacity: 0, ease: 'none', immediateRender: false, scrollTrigger: { trigger: q('[data-final]'), start: 'bottom bottom', end: 'bottom 55%', scrub: true } });
        ScrollTrigger.create({ trigger: q('[data-final]'), start: 'bottom 55%', end: 'max', onToggle: (s) => setRunning(!s.isActive) });
        gsap.fromTo(sceneState, { explode: 1 }, { explode: 0, ease: 'none', immediateRender: false, scrollTrigger: { trigger: q('[data-final]'), start: 'top 80%', end: 'center center', scrub: 1 } });
      }, root);
      ScrollTrigger.refresh();

      cleanup = () => {
        ctx.revert();
        gsap.ticker.remove(raf);
        lenis.destroy();
        window.removeEventListener('pointermove', onPointer);
        Object.assign(sceneState, { orbit: 0, explode: 0, active: -1, side: 1, final: 0, pointerX: 0, pointerY: 0 });
      };
    })();
    return () => { cancelled = true; cleanup(); };
  }, [immersive]);

  const onReady = () => { setProgress(100); setTimeout(() => setLoaded(true), 450); };

  return (
    <div ref={root} className="relative isolate bg-[#0A0A0F] text-[#F5F5F5] [font-feature-settings:'kern']">
      {/* 3D layer: fixed behind the page, never catches clicks. */}
      {immersive && (
        <div ref={canvasLayer} className="pointer-events-none fixed inset-0 z-0">
          <KadaCanvas running={running} mobile={mobile} onReady={onReady} />
        </div>
      )}

      {/* Loading screen with progress */}
      {immersive && !loaded && (
        <div className={`fixed inset-0 z-50 flex flex-col items-center justify-center gap-6 bg-[#0A0A0F] transition-opacity duration-500 ${progress >= 100 ? 'opacity-0' : 'opacity-100'}`} role="status" aria-live="polite">
          <p className="font-display text-3xl tracking-wide text-[#F5F5F5]">SPA Enterprise</p>
          <div className="h-[2px] w-56 overflow-hidden rounded bg-white/10">
            <div className="h-full bg-[#F2B01E] transition-[width] duration-500 ease-out" style={{ width: `${progress}%` }} />
          </div>
          <p className="text-sm text-white/50">Polishing the gold… {progress}%</p>
        </div>
      )}

      {/* 1 · HERO */}
      <section className="relative z-10 flex min-h-[calc(100svh-7rem)] items-center overflow-hidden">
        <div className="pointer-events-none absolute -left-40 top-1/3 h-[32rem] w-[32rem] rounded-full bg-[#F2B01E]/10 blur-[120px]" data-speed="1" />
        <div className="container-x grid items-center gap-10 py-16 lg:grid-cols-2">
          <div data-hero-copy className={immersive && mobile ? 'relative mt-[42svh]' : ''}>
            <p className="mb-6 text-xs font-semibold uppercase tracking-[0.3em] text-[#F2B01E]">Shraddha · Authorised distributor, Delhi</p>
            <RevealText as="h1" text="Gold that carries your story." className="font-display text-5xl leading-[0.98] sm:text-7xl lg:text-[5.5rem]" />
            <p className="mt-7 max-w-lg text-lg leading-relaxed text-white/70" data-fade>
              Original Shraddha kadas and bracelets in brass with a gold-plated finish. 1-year coating warranty, Cash on Delivery, from {fromPrice}.
            </p>
            <div className="mt-10 flex flex-col gap-3 sm:flex-row" data-fade>
              <MagneticLink href="/shop?brand=shraddha">Shop kadas &amp; bracelets <ArrowRight size={18} /></MagneticLink>
              <MagneticLink href="/shop" variant="ghost">See everything</MagneticLink>
            </div>
          </div>
          {!immersive && (
            <div className="relative mx-auto aspect-square w-full max-w-md overflow-hidden rounded-[2rem] border border-white/10">
              <Image src={fallbackImage} alt="A Shraddha gold-plated kada" fill priority sizes="(min-width:1024px) 450px, 90vw" className="object-cover" />
            </div>
          )}
        </div>
        {immersive && <p className="absolute bottom-6 left-1/2 -translate-x-1/2 text-xs uppercase tracking-[0.3em] text-white/40">Scroll</p>}
      </section>

      {/* 2 · STORY – pinned while the camera orbits */}
      <section data-story className={`relative z-10 ${immersive ? 'h-[300vh]' : 'py-20'}`} aria-label="Our story">
        <div className={immersive ? 'sticky top-0 flex h-[100svh] items-end pb-[12svh] sm:items-center sm:pb-0' : ''}>
          <div className={`container-x ${immersive ? 'relative h-56' : 'grid gap-10 md:grid-cols-3'}`}>
            {CHAPTERS.map((c) => (
              <div key={c.k} data-chapter className={immersive ? 'absolute inset-x-4 sm:inset-x-6 sm:max-w-md' : ''}>
                <p className="mb-3 font-mono text-sm text-[#F2B01E]">{c.k}</p>
                <h2 className="font-display text-4xl sm:text-6xl">{c.t}</h2>
                <p className="mt-4 max-w-sm text-white/65">{c.d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 3 · FEATURES – exploded view, one feature per part */}
      <section data-features className={`relative z-10 ${immersive ? 'h-[400vh]' : 'py-20'}`} aria-label="What you get">
        <div className={immersive ? 'sticky top-0 flex h-[100svh] items-end pb-8 sm:items-center sm:pb-0' : ''}>
          <div className="container-x">
            <p className="mb-6 text-xs font-semibold uppercase tracking-[0.3em] text-[#F2B01E]">Take it apart</p>
            <ol className={`grid gap-3 ${immersive ? 'max-w-sm' : 'sm:grid-cols-2 lg:grid-cols-4'}`}>
              {FEATURES.map((f, i) => {
                const on = !immersive || active === i;
                return (
                  <li key={f.title} className={`rounded-2xl border p-5 backdrop-blur-sm transition-all duration-700 ease-out ${on ? 'border-[#F2B01E]/60 bg-black/50 opacity-100' : 'border-white/10 bg-black/20 opacity-40'} ${immersive && mobile && !on ? 'hidden' : ''}`}>
                    <p className="flex items-baseline gap-3"><span className="font-mono text-sm text-[#F2B01E]">0{i + 1}</span><span className="text-xl font-semibold">{f.title}</span></p>
                    <p className={`overflow-hidden text-white/70 transition-all duration-700 ${on ? 'mt-2 max-h-32' : 'max-h-0'}`}>{f.text}</p>
                  </li>
                );
              })}
            </ol>
          </div>
        </div>
      </section>

      {/* Solid panels: 3D fades out and pauses here */}
      <div data-solid className="relative z-10 bg-[#0A0A0F]">
        {/* 4 · SHOWCASE */}
        <section className="overflow-hidden py-24">
          <div className="container-x mb-6 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="mb-3 text-xs font-semibold uppercase tracking-[0.3em] text-[#F2B01E]">The collection</p>
              <RevealText text="Find the one that’s yours." className="font-display text-4xl sm:text-6xl" />
            </div>
            <Link href="/shop?brand=shraddha" className="inline-flex items-center gap-2 text-sm font-semibold text-white/80 hover:text-[#F2B01E]">View all <ArrowRight size={16} /></Link>
          </div>
          <Showcase items={items} />
        </section>

        {/* Also from SPA Enterprise */}
        <section className="container-x grid gap-4 pb-24 md:grid-cols-2">
          <Link href="/shop?brand=national-geographic" className="group rounded-[2rem] border border-white/10 bg-white/[0.03] p-8 transition hover:border-white/30 sm:p-10" data-fade>
            <p className="mb-3 text-xs font-semibold uppercase tracking-[0.3em] text-white/50">Also from us</p>
            <h3 className="font-display text-3xl">National Geographic bags</h3>
            <p className="mt-3 max-w-sm text-white/65">Backpacks, sling bags and suitcases – original, shipped from Delhi.</p>
            <span className="mt-6 inline-flex items-center gap-2 font-semibold text-[#F2B01E]">Shop bags <ArrowRight size={18} className="transition group-hover:translate-x-1" /></span>
          </Link>
          <Link href="/bulk-orders" className="group rounded-[2rem] border border-white/10 bg-white/[0.03] p-8 transition hover:border-white/30 sm:p-10" data-fade>
            <p className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.3em] text-white/50"><Building2 size={14} /> For businesses</p>
            <h3 className="font-display text-3xl">Bulk &amp; corporate gifting</h3>
            <p className="mt-3 max-w-sm text-white/65">Wholesale prices for Diwali gifts, events and retailers, with GST invoice.</p>
            <span className="mt-6 inline-flex items-center gap-2 font-semibold text-[#F2B01E]">Get a quote <ArrowRight size={18} className="transition group-hover:translate-x-1" /></span>
          </Link>
        </section>

        {/* 5 · SOCIAL PROOF – placeholders until real reviews are supplied */}
        <section className="border-t border-white/10 py-24" aria-labelledby="reviews-title">
          <div className="container-x">
            <p className="mb-3 text-xs font-semibold uppercase tracking-[0.3em] text-[#F2B01E]">Customers</p>
            <h2 id="reviews-title" className="font-display text-4xl sm:text-5xl">What buyers say</h2>
            {/* PLACEHOLDER: replace with real customer reviews (name, city, product, quote). Do not publish made-up reviews. */}
            <div className="mt-10 grid gap-4 md:grid-cols-3">
              {[1, 2, 3].map((n) => (
                <figure key={n} className="rounded-[1.6rem] border border-dashed border-white/20 p-7 text-white/45">
                  <blockquote className="text-lg">[Real customer review {n} goes here]</blockquote>
                  <figcaption className="mt-5 text-sm">[Name · City · Product code]</figcaption>
                </figure>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* 6 · FINAL CTA – the kada reassembles */}
      <section data-final className={`relative z-10 ${immersive ? 'h-[180vh]' : 'py-24'}`} aria-labelledby="final-title">
        <div className={immersive ? 'sticky top-0 flex h-[100svh] items-end pb-[10svh]' : ''}>
          <div className="container-x text-center">
            <RevealText text="Wear it. Love it. Or send it back." className="font-display text-4xl sm:text-6xl" />
            <p id="final-title" className="mx-auto mt-5 max-w-md text-white/65">Cash on Delivery across India · 7-day returns on unused pieces · 1-year coating warranty.</p>
            <div className="mt-9 flex justify-center"><MagneticLink href="/shop?brand=shraddha">Shop now <ArrowRight size={18} /></MagneticLink></div>
          </div>
        </div>
      </section>
    </div>
  );
}
