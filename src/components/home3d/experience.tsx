'use client';

import dynamic from 'next/dynamic';
import Image from 'next/image';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, Check, ChevronLeft, ChevronRight, Minus, Plus, ShoppingBag } from 'lucide-react';
import { useCart } from '@/components/cart-context';
import { DESIGNS, FEATURES, sceneState } from './scene-state';
import { Eyebrow, Headline, MagneticLink } from './motion';

// The 3D scene loads only in the browser, after the page's text is already on screen.
const KadaCanvas = dynamic(() => import('./kada-canvas'), { ssr: false });

export type HomeProduct = {
  id: number; slug: string; sku: string; title: string; name: string; image: string;
  price: number; mrp: number | null; stock: number | null; line: string;
};

type Props = {
  /** One real product per entry in DESIGNS (same order); null if it is not on sale. */
  designs: (HomeProduct | null)[];
  collection: HomeProduct[];
  total: number;
  fromPrice: number;
};

const CREAM = '#F4EEE3';
const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`;
const off = (p: HomeProduct) => (p.mrp && p.mrp > p.price ? Math.round(((p.mrp - p.price) / p.mrp) * 100) : 0);
const CHAPTERS = [
  { id: 'top', label: 'Home' },
  { id: 'product', label: 'The product' },
  { id: 'designs', label: 'Designs' },
  { id: 'details', label: 'Every detail' },
  { id: 'buy', label: 'Make it yours' },
  { id: 'collection', label: 'Collection' },
];
const SPECS = [
  ['Material', 'Brass'],
  ['Finish', 'Gold-plated'],
  ['Warranty', '1-year coating'],
  ['Made in', 'India'],
];

function hasWebGL() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; }
}

export function Experience({ designs, collection, total, fromPrice }: Props) {
  const { add } = useCart();
  const [immersive, setImmersive] = useState(false);
  const [mobile, setMobile] = useState(false);
  const [running, setRunning] = useState(true);
  const [labels, setLabels] = useState(false);
  const [progress, setProgress] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [active, setActive] = useState(-1);
  const [chapter, setChapter] = useState(0);
  const [pastHero, setPastHero] = useState(false);
  const firstAvailable = Math.max(0, designs.findIndex((d) => d));
  const [design, setDesignState] = useState(designs[1] ? 1 : firstAvailable);
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState<string | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const canvasLayer = useRef<HTMLDivElement>(null);
  const lenisRef = useRef<{ scrollTo: (t: HTMLElement | number, o?: object) => void } | null>(null);
  const drag = useRef<number | null>(null);

  const setDesign = useCallback((i: number) => {
    if (!designs[i]) return;
    sceneState.design = i;
    setDesignState(i);
    setQty(1);
  }, [designs]);
  useEffect(() => { sceneState.design = design; }, [design]);

  const current = designs[design];

  const addToCart = (p: HomeProduct, n = 1) => {
    add({ productId: p.id, name: p.name, slug: p.slug, image: p.image, price: p.price, brand: 'Shraddha' }, n);
    setAdded(p.slug);
    setTimeout(() => setAdded((s) => (s === p.slug ? null : s)), 1600);
  };

  const goTo = (id: string) => {
    const el = document.getElementById(id);
    if (!el) return;
    if (lenisRef.current) lenisRef.current.scrollTo(el, { offset: -8 });
    else el.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  };

  // Upgrade to 3D in the browser only when it is safe to.
  useEffect(() => {
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce || !hasWebGL()) return;
    setMobile(matchMedia('(max-width: 767px), (pointer: coarse)').matches);
    setImmersive(true);
    setProgress(35);
    const t = setTimeout(() => setLoaded(true), 8000); // never leave the loader up
    return () => clearTimeout(t);
  }, []);

  // Sticky buy button after the hero, and the chapter dots: work with or without 3D.
  useEffect(() => {
    const hero = document.getElementById('top');
    const io = new IntersectionObserver(([e]) => setPastHero(!e.isIntersecting), { rootMargin: '-40% 0px 0px 0px' });
    if (hero) io.observe(hero);
    const io2 = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) setChapter(CHAPTERS.findIndex((c) => c.id === e.target.id)); });
    }, { rootMargin: '-45% 0px -45% 0px' });
    CHAPTERS.forEach((c) => { const el = document.getElementById(c.id); if (el) io2.observe(el); });
    return () => { io.disconnect(); io2.disconnect(); };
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
      lenisRef.current = lenis;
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
      const layer = canvasLayer.current;
      const ctx = gsap.context(() => {
        // Staggered reveals and subtle parallax
        gsap.utils.toArray<HTMLElement>('[data-reveal]').forEach((el) => {
          gsap.from(el.querySelectorAll('[data-word]'), { yPercent: 110, opacity: 0, duration: 0.9, ease: 'power3.out', stagger: 0.045, scrollTrigger: { trigger: el, start: 'top 88%' } });
        });
        gsap.utils.toArray<HTMLElement>('[data-fade]').forEach((el) => {
          gsap.from(el, { y: 26, opacity: 0, duration: 1, ease: 'power2.out', scrollTrigger: { trigger: el, start: 'top 92%' } });
        });
        gsap.utils.toArray<HTMLElement>('[data-speed]').forEach((el) => {
          gsap.to(el, { yPercent: -Number(el.dataset.speed) * 25, ease: 'none', scrollTrigger: { trigger: el, start: 'top bottom', end: 'bottom top', scrub: true } });
        });
        // Background colour follows the chapter
        gsap.utils.toArray<HTMLElement>('[data-bg]').forEach((el) => {
          const to = () => gsap.to(root.current, { backgroundColor: el.dataset.bg, duration: 0.8, ease: 'power2.out', overwrite: 'auto' });
          ScrollTrigger.create({ trigger: el, start: 'top 55%', end: 'bottom 55%', onEnter: to, onEnterBack: to });
        });

        // 02 · The product: camera orbits, kada centres, specs light up one by one
        const product = q('[data-product]');
        gsap.to(sceneState, { orbit: 1, ease: 'none', scrollTrigger: { trigger: product, start: 'top top', end: 'bottom bottom', scrub: 1 } });
        gsap.fromTo(sceneState, { side: 1 }, { side: 0, ease: 'none', scrollTrigger: { trigger: product, start: 'top 80%', end: 'top top', scrub: 1 } });
        const specs = gsap.timeline({ scrollTrigger: { trigger: product, start: 'top top', end: 'bottom bottom', scrub: 1 } });
        gsap.utils.toArray<HTMLElement>('[data-spec]').forEach((el) => specs.fromTo(el, { opacity: 0.18, x: 24 }, { opacity: 1, x: 0, duration: 1 }).to({}, { duration: 0.4 }));
        gsap.to(q('[data-hero-copy]'), { opacity: 0, y: -60, ease: 'none', scrollTrigger: { trigger: product, start: 'top 85%', end: 'top 30%', scrub: true } });

        // 03 · Designs: engraving faces you and changes as you scroll
        const designsEl = q('[data-designs]');
        gsap.fromTo(sceneState, { side: 0 }, { side: 1, ease: 'none', immediateRender: false, scrollTrigger: { trigger: designsEl, start: 'top 85%', end: 'top top', scrub: 1 } });
        gsap.fromTo(sceneState, { face: 0 }, { face: 1, ease: 'none', immediateRender: false, scrollTrigger: { trigger: designsEl, start: 'top 75%', end: 'top top', scrub: 1 } });
        ScrollTrigger.create({
          trigger: designsEl, start: 'top top', end: 'bottom bottom',
          onUpdate: (s) => {
            // Ends on Jai Shri Ram, so the engraving shows in the next chapters.
            const avail = [0, 2, 3, 4, 1].filter((i) => designs[i]);
            const i = avail[Math.min(avail.length - 1, Math.floor(s.progress * avail.length))];
            if (i !== undefined && sceneState.design !== i) setDesign(i);
          },
        });

        // Interlude photo: 3D steps aside
        const interlude = q('[data-interlude]');
        gsap.fromTo(layer, { opacity: 1 }, { opacity: 0, ease: 'none', scrollTrigger: { trigger: interlude, start: 'top 75%', end: 'top 25%', scrub: true } });

        // 04 · Every detail: the kada separates, one part lights up per feature
        const details = q('[data-details]');
        gsap.fromTo(layer, { opacity: 0 }, { opacity: 1, ease: 'none', immediateRender: false, scrollTrigger: { trigger: details, start: 'top 85%', end: 'top 35%', scrub: true } });
        gsap.to(sceneState, { explode: 1, ease: 'none', scrollTrigger: { trigger: details, start: 'top 60%', end: 'top top', scrub: 1 } });
        ScrollTrigger.create({
          trigger: details, start: 'top top', end: 'bottom bottom',
          onToggle: (s) => setLabels(s.isActive),
          onUpdate: (s) => {
            const i = Math.min(FEATURES.length - 1, Math.floor(s.progress * FEATURES.length));
            if (sceneState.active !== i) { sceneState.active = i; setActive(i); }
          },
          onLeave: () => { sceneState.active = -1; setActive(-1); },
          onLeaveBack: () => { sceneState.active = -1; setActive(-1); },
        });

        // Shop panels sit on solid backgrounds: fade the 3D out and pause it
        const solid = q('[data-solid]');
        gsap.fromTo(layer, { opacity: 1 }, { opacity: 0, ease: 'none', immediateRender: false, scrollTrigger: { trigger: solid, start: 'top 85%', end: 'top 35%', scrub: true } });
        ScrollTrigger.create({ trigger: solid, start: 'top top', end: 'bottom bottom', onToggle: (s) => setRunning(!s.isActive) });

        // Final: the kada comes back together, then hides above the footer
        const fin = q('[data-final]');
        gsap.fromTo(layer, { opacity: 0 }, { opacity: 1, ease: 'none', immediateRender: false, scrollTrigger: { trigger: fin, start: 'top 90%', end: 'top 40%', scrub: true } });
        gsap.fromTo(sceneState, { explode: 1, face: 1, final: 0 }, { explode: 0, face: 0, final: 1, ease: 'none', immediateRender: false, scrollTrigger: { trigger: fin, start: 'top 80%', end: 'center center', scrub: 1 } });
        gsap.fromTo(layer, { opacity: 1 }, { opacity: 0, ease: 'none', immediateRender: false, scrollTrigger: { trigger: fin, start: 'bottom bottom', end: 'bottom 55%', scrub: true } });
        ScrollTrigger.create({ trigger: fin, start: 'bottom 55%', end: 'max', onToggle: (s) => setRunning(!s.isActive) });
      }, root);
      ScrollTrigger.refresh();

      cleanup = () => {
        ctx.revert();
        gsap.ticker.remove(raf);
        lenis.destroy();
        lenisRef.current = null;
        window.removeEventListener('pointermove', onPointer);
        Object.assign(sceneState, { orbit: 0, explode: 0, active: -1, side: 1, final: 0, face: 0, drag: 0, pointerX: 0, pointerY: 0 });
      };
    })();
    return () => { cancelled = true; cleanup(); };
  }, [immersive, designs, setDesign]);

  const onReady = () => { setProgress(100); setTimeout(() => setLoaded(true), 450); };

  // Drag (or arrow buttons) to turn the kada in the details chapter
  const onDragStart = (e: React.PointerEvent) => { if ((e.target as HTMLElement).closest('button')) return; drag.current = e.clientX; };
  const onDragMove = (e: React.PointerEvent) => { if (drag.current === null) return; sceneState.drag += (e.clientX - drag.current) * 0.01; drag.current = e.clientX; };
  const onDragEnd = () => { drag.current = null; };
  const turn = (d: number) => { sceneState.drag += d; };

  const switcher = (
    <div role="radiogroup" aria-label="Choose your design" className="inline-flex flex-wrap items-center gap-1 rounded-full bg-[#15120D] p-1 shadow-[0_10px_30px_rgba(60,40,10,.18)]">
      {DESIGNS.map((d, i) => designs[i] && (
        <button key={d.key} type="button" role="radio" aria-checked={design === i} onClick={() => setDesign(i)}
          className={`rounded-full px-3.5 py-2 text-[12px] font-semibold uppercase tracking-[0.08em] transition-colors duration-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#C8911A] ${design === i ? 'bg-[#F4EEE3] text-[#15120D]' : 'text-[#F4EEE3]/70 hover:text-[#F4EEE3]'}`}>
          {d.label}
        </button>
      ))}
    </div>
  );

  const stickyTop = 'sticky top-0 flex h-[100svh] pt-[84px] lg:pt-[124px]';

  return (
    <div ref={root} className="relative isolate font-grotesk text-[#15120D]" style={{ backgroundColor: CREAM }}>
      {immersive && (
        <div ref={canvasLayer} className="pointer-events-none fixed inset-0 z-0">
          <KadaCanvas running={running} mobile={mobile} labels={labels} onReady={onReady} />
        </div>
      )}

      {immersive && !loaded && (
        <div className={`fixed inset-0 z-50 flex flex-col items-center justify-center gap-5 transition-opacity duration-500 ${progress >= 100 ? 'opacity-0' : 'opacity-100'}`} style={{ backgroundColor: CREAM }} role="status" aria-live="polite">
          <p className="text-2xl font-extrabold uppercase tracking-[-0.02em]">SPA Enterprise<span className="text-[#C8911A]">.</span></p>
          <div className="h-[2px] w-56 overflow-hidden rounded bg-[#15120D]/10"><div className="h-full bg-[#15120D] transition-[width] duration-500 ease-out" style={{ width: `${progress}%` }} /></div>
          <p className="text-xs uppercase tracking-[0.24em] text-[#6f6656]">Polishing the gold · {progress}%</p>
        </div>
      )}

      {/* Chapter dots */}
      <nav aria-label="Page sections" className="fixed right-5 top-1/2 z-30 hidden -translate-y-1/2 flex-col gap-3 lg:flex">
        {CHAPTERS.map((c, i) => (
          <button key={c.id} type="button" onClick={() => goTo(c.id)} aria-label={c.label} aria-current={chapter === i ? 'true' : undefined}
            className="group flex items-center justify-end gap-3 focus-visible:outline-none">
            <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-transparent transition group-hover:text-[#15120D]/70 group-focus-visible:text-[#15120D]/70">{c.label}</span>
            <span className={`block rounded-full transition-all duration-500 ${chapter === i ? 'h-2.5 w-2.5 bg-[#C8911A]' : 'h-1.5 w-1.5 bg-[#15120D]/30 group-hover:bg-[#15120D]/60'}`} />
          </button>
        ))}
      </nav>

      {/* Sticky buy button */}
      {current && (
        <div className={`fixed bottom-4 left-4 right-20 z-40 transition-all duration-500 ease-out sm:bottom-auto sm:left-auto sm:right-6 sm:top-[140px] ${pastHero ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-3 opacity-0'}`}>
          <button type="button" onClick={() => addToCart(current)} disabled={current.stock === 0} tabIndex={pastHero ? 0 : -1}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-[#15120D] px-5 py-3 text-sm font-semibold text-[#F4EEE3] shadow-[0_12px_30px_rgba(21,18,13,.25)] transition hover:bg-[#2b251b] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C8911A] disabled:opacity-60 sm:w-auto">
            {added === current.slug ? <><Check size={16} /> Added to cart</> : <><ShoppingBag size={16} /> Buy <span className="text-[#F4EEE3]/60">{DESIGNS[design].label} kada</span> · {inr(current.price)}</>}
          </button>
        </div>
      )}

      {/* 01 · HERO */}
      <section id="top" data-bg={CREAM} className="relative z-10 flex min-h-[calc(100svh-5rem)] items-center overflow-hidden lg:min-h-[calc(100svh-7.75rem)]">
        <div className="container-x grid items-center gap-10 py-10 lg:grid-cols-[1.05fr_1fr]">
          <div data-hero-copy className={immersive && mobile ? 'relative mt-[40svh]' : ''}>
            <div className="mb-7 flex flex-wrap items-center gap-3" data-fade>
              {switcher}
              <span className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[#6f6656]">Choose your design</span>
            </div>
            <Headline as="h1" lines={['Gold that', 'carries your', 'story']} className="text-[clamp(2.7rem,min(6vw,9.5vh),5.6rem)]" />
            <p className="mt-6 max-w-md text-[17px] leading-relaxed text-[#4a4336]" data-fade>
              {current ? <>The <b className="font-semibold text-[#15120D]">{DESIGNS[design].label} kada</b> by Shraddha. Brass with a gold-plated finish, 1-year coating warranty, Cash on Delivery.</> : <>Original Shraddha kadas and bracelets from {inr(fromPrice)}.</>}
            </p>
            <div className="mt-9 flex flex-wrap items-center gap-5" data-fade>
              <MagneticLink href="#buy">Discover the {DESIGNS[design].label} kada <ArrowRight size={18} /></MagneticLink>
              {current && <p className="text-lg font-extrabold">{inr(current.price)} {current.mrp && <span className="ml-1 text-sm font-medium text-[#8b8170] line-through">{inr(current.mrp)}</span>}</p>}
            </div>
          </div>
          {!immersive && current && (
            <div className="relative mx-auto aspect-square w-full max-w-md overflow-hidden rounded-[2rem] shadow-[0_30px_60px_rgba(60,40,10,.18)]">
              <Image src={current.image} alt={`Shraddha ${DESIGNS[design].label} kada`} fill priority sizes="(min-width:1024px) 450px, 90vw" className="object-cover" />
            </div>
          )}
        </div>
      </section>

      {/* 02 · THE PRODUCT – camera orbits, specs appear */}
      <section id="product" data-product data-bg={CREAM} className={`relative z-10 ${immersive ? 'h-[300vh]' : 'py-20'}`}>
        <div className={immersive ? `${stickyTop} items-end pb-10 lg:items-center lg:pb-0` : ''}>
          <div className="container-x grid w-full gap-8 lg:grid-cols-[1fr_auto] lg:items-center">
            <div className="max-w-md">
              <Eyebrow n="02">The product</Eyebrow>
              <Headline lines={['One brass core.', 'One gold finish.', 'Nothing fake']} className="text-[clamp(2rem,4.4vw,3.9rem)]" />
              <p className="mt-5 hidden text-[15px] leading-relaxed text-[#4a4336] sm:block">Shraddha jewellery from the authorised distributor in Delhi, so every piece is original and comes with its warranty.</p>
            </div>
            <dl className="grid grid-cols-2 gap-x-8 gap-y-4 lg:grid-cols-1 lg:gap-y-6 lg:text-right">
              {SPECS.map(([k, v]) => (
                <div key={k} data-spec>
                  <dt className="text-[10px] font-semibold uppercase tracking-[0.26em] text-[#8b8170]">{k}</dt>
                  <dd className="text-xl font-extrabold uppercase tracking-[-0.02em] sm:text-3xl">{v}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </section>

      {/* 03 · DESIGNS – engraving faces you and changes as you scroll */}
      <section id="designs" data-designs data-bg="#EEDDBF" className={`relative z-10 ${immersive ? 'h-[320vh]' : 'py-20'}`}>
        <div className={immersive ? `${stickyTop} items-end pb-10 lg:items-center lg:pb-0` : ''}>
          <div className="container-x">
            <div className="max-w-lg">
              <Eyebrow n="03">Designs with meaning</Eyebrow>
              <Headline lines={['Om. Jai Shri Ram.', 'Mahadev. Radhe']} className="text-[clamp(2rem,4.6vw,4.1rem)]" />
              <p className="mt-5 max-w-sm text-[15px] leading-relaxed text-[#4a4336]">Engraved on a polished gold-finish kada – or keep it plain. Tap a design to see it.</p>
              <div className="mt-7 flex flex-wrap gap-2">
                {DESIGNS.map((d, i) => designs[i] && (
                  <button key={d.key} type="button" onClick={() => setDesign(i)} aria-pressed={design === i}
                    className={`flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#C8911A] ${design === i ? 'border-[#15120D] bg-[#15120D] text-[#F4EEE3]' : 'border-[#15120D]/20 bg-white/50 hover:border-[#15120D]/60'}`}>
                    <span className={`h-2 w-2 rounded-full ${d.liner === 'silver' ? 'bg-gradient-to-r from-[#C8911A] to-[#cfd3d8]' : 'bg-[#C8911A]'}`} />{d.label}
                    <span className={design === i ? 'text-[#F4EEE3]/60' : 'text-[#8b8170]'}>{inr(designs[i]!.price)}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Interlude – a real photo, full bleed */}
      <section data-interlude className="relative z-10 flex min-h-[90svh] items-end overflow-hidden bg-[#0d0b08]">
        <Image src={designs[2]?.image ?? designs[firstAvailable]?.image ?? '/logo.png'} alt="" fill sizes="100vw" className="object-cover opacity-80" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-transparent" />
        <div className="container-x relative pb-16 sm:pb-24">
          <Eyebrow light>Real photo · {designs[2] ? 'Mahadev kada' : 'Shraddha kada'}</Eyebrow>
          <Headline lines={['Made in brass.', 'Finished in gold']} className="text-[clamp(2.4rem,6vw,5.4rem)] text-[#F4EEE3]" />
        </div>
      </section>

      {/* 04 · EVERY DETAIL – exploded view, drag to turn */}
      <section id="details" data-details data-bg="#ECE6DC" className={`relative z-10 ${immersive ? 'h-[400vh]' : 'py-20'}`}>
        <div className={immersive ? `${stickyTop} items-end pb-6 lg:items-center lg:pb-0` : ''}
          onPointerDown={immersive ? onDragStart : undefined} onPointerMove={immersive ? onDragMove : undefined} onPointerUp={onDragEnd} onPointerLeave={onDragEnd} onPointerCancel={onDragEnd}
          style={immersive ? { touchAction: 'pan-y', cursor: 'grab' } : undefined}>
          <div className="container-x">
            <Eyebrow n="04">Every detail matters</Eyebrow>
            <Headline lines={['Turn it.', 'Look closer']} className="text-[clamp(2rem,4.4vw,3.9rem)]" />
            {immersive && (
              <div className="mt-5 hidden items-center gap-2 rounded-full bg-white/70 p-1 pr-4 text-[13px] font-semibold sm:inline-flex">
                <button type="button" onClick={() => turn(-0.6)} aria-label="Turn left" className="flex h-8 w-8 items-center justify-center rounded-full bg-[#15120D] text-[#F4EEE3]"><ChevronLeft size={16} /></button>
                <button type="button" onClick={() => turn(0.6)} aria-label="Turn right" className="flex h-8 w-8 items-center justify-center rounded-full bg-[#15120D] text-[#F4EEE3]"><ChevronRight size={16} /></button>
                Drag to turn
              </div>
            )}
            <ol className={`mt-7 grid gap-2.5 ${immersive ? 'max-w-sm' : 'sm:grid-cols-2 lg:grid-cols-4'}`}>
              {FEATURES.map((f, i) => {
                const on = !immersive || active === i;
                return (
                  <li key={f.title} className={`rounded-2xl border p-4 transition-all duration-700 ease-out ${on ? 'border-[#15120D]/15 bg-white/80 opacity-100 shadow-[0_10px_30px_rgba(60,40,10,.08)]' : 'border-transparent bg-white/30 opacity-50'} ${immersive && mobile && !on ? 'hidden' : ''}`}>
                    <p className="flex items-baseline gap-3"><span className="text-xs font-semibold text-[#C8911A]">0{i + 1}</span><span className="text-lg font-extrabold uppercase tracking-[-0.01em]">{f.title}</span></p>
                    <p className={`overflow-hidden text-[14px] text-[#4a4336] transition-all duration-700 ${on ? 'mt-1.5 max-h-24' : 'max-h-0'}`}>{f.text}</p>
                  </li>
                );
              })}
            </ol>
          </div>
        </div>
      </section>

      <div data-solid className="relative z-10" style={{ backgroundColor: CREAM }}>
        {/* 05 · MAKE IT YOURS – buy without leaving the page */}
        <section id="buy" className="container-x grid items-center gap-10 py-24 lg:grid-cols-2">
          {current && (
            <>
              <div className="relative aspect-square overflow-hidden rounded-[2rem] bg-black shadow-[0_30px_70px_rgba(60,40,10,.2)]" data-fade>
                <Image key={current.image} src={current.image} alt={`Shraddha ${DESIGNS[design].label} kada, real photo`} fill sizes="(min-width:1024px) 600px, 92vw" className="object-cover" />
                <span className="absolute left-4 top-4 rounded-full bg-white/90 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.18em]">Real photo</span>
              </div>
              <div className="rounded-[2rem] bg-white p-6 shadow-[0_20px_60px_rgba(60,40,10,.1)] sm:p-9" data-fade>
                <Eyebrow n="05">Make it yours</Eyebrow>
                <div className="mb-6 grid grid-cols-3 gap-2 sm:grid-cols-5">
                  {DESIGNS.map((d, i) => designs[i] && (
                    <button key={d.key} type="button" onClick={() => setDesign(i)} aria-pressed={design === i}
                      className={`rounded-xl border p-1.5 text-left transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#C8911A] ${design === i ? 'border-[#15120D]' : 'border-[#15120D]/10 hover:border-[#15120D]/40'}`}>
                      <span className="relative block aspect-square overflow-hidden rounded-lg bg-black"><Image src={designs[i]!.image} alt="" fill sizes="90px" className="object-cover" /></span>
                      <span className="mt-1.5 block truncate text-[11px] font-semibold">{d.label}</span>
                      <span className="block text-[11px] text-[#8b8170]">{inr(designs[i]!.price)}</span>
                    </button>
                  ))}
                </div>
                <h2 className="text-3xl font-extrabold uppercase tracking-[-0.03em] sm:text-4xl">{DESIGNS[design].label} kada<span className="text-[#C8911A]">.</span></h2>
                <p className="mt-3 text-[15px] leading-relaxed text-[#4a4336]">{current.line}. Brass with a gold-plated finish. Code {current.sku.replace(/\.$/, '')}.</p>
                <div className="mt-6 flex items-baseline gap-3 border-t border-[#15120D]/10 pt-6">
                  <span className="text-4xl font-extrabold">{inr(current.price)}</span>
                  {current.mrp && current.mrp > current.price && <><span className="text-[#8b8170] line-through">{inr(current.mrp)}</span><span className="rounded-full bg-[#F4EEE3] px-2.5 py-1 text-xs font-bold">{off(current)}% off</span></>}
                </div>
                <p className="mt-2 text-[13px] text-[#6f6656]">
                  {current.stock === 0 ? 'Sold out right now.' : `${current.stock !== null && current.stock <= 5 ? `Only ${current.stock} left · ` : ''}Cash on Delivery · 7-day returns · 1-year coating warranty`}
                </p>
                <div className="mt-6 flex gap-3">
                  <div className="flex items-center rounded-full border border-[#15120D]/15">
                    <button type="button" onClick={() => setQty((n) => Math.max(1, n - 1))} className="p-3.5" aria-label="Decrease quantity"><Minus size={16} /></button>
                    <span className="w-6 text-center font-semibold" aria-live="polite">{qty}</span>
                    <button type="button" onClick={() => setQty((n) => Math.min(current.stock ?? 20, n + 1))} className="p-3.5" aria-label="Increase quantity"><Plus size={16} /></button>
                  </div>
                  <button type="button" disabled={current.stock === 0} onClick={() => addToCart(current, qty)}
                    className="flex flex-1 items-center justify-center gap-2 rounded-full bg-[#15120D] px-6 py-4 font-semibold text-[#F4EEE3] transition hover:bg-[#2b251b] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C8911A] disabled:opacity-50">
                    {added === current.slug ? <><Check size={18} /> Added to cart</> : <><ShoppingBag size={18} /> Add to cart · {inr(current.price * qty)}</>}
                  </button>
                </div>
                <Link href={`/p/${current.slug}`} className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold underline-offset-4 hover:underline">Full details <ArrowRight size={15} /></Link>
              </div>
            </>
          )}
        </section>

        {/* 06 · COLLECTION – compare and buy */}
        <section id="collection" className="border-t border-[#15120D]/10 py-24">
          <div className="container-x">
            <div className="mb-10 flex flex-wrap items-end justify-between gap-6">
              <div>
                <Eyebrow n="06">Our collection</Eyebrow>
                <Headline lines={['Every kada.', 'Every bracelet']} className="text-[clamp(2rem,4.6vw,4rem)]" />
              </div>
              <p className="max-w-sm text-[15px] text-[#4a4336]">{total} original Shraddha designs, all with real photos. Pick yours.</p>
            </div>
            <ul className="-mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-4 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 lg:grid-cols-4">
              {collection.map((p) => (
                <li key={p.slug} className="w-[78%] shrink-0 snap-start sm:w-auto" data-fade>
                  <div className="group flex h-full flex-col">
                    <Link href={`/p/${p.slug}`} className="relative block aspect-[4/5] overflow-hidden rounded-[1.6rem] bg-[#e9e1d2] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#C8911A]">
                      <Image src={p.image} alt={p.title} fill sizes="(min-width:1024px) 300px, 80vw" className="object-cover transition duration-700 ease-out group-hover:scale-[1.04]" />
                      {off(p) > 0 && <span className="absolute left-3 top-3 rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-bold">{off(p)}% off</span>}
                    </Link>
                    <div className="mt-4 flex items-baseline justify-between gap-3">
                      <h3 className="text-[15px] font-extrabold uppercase leading-tight tracking-[-0.01em]">{p.title}</h3>
                      <span className="shrink-0 font-extrabold">{inr(p.price)}</span>
                    </div>
                    <dl className="mt-3 divide-y divide-[#15120D]/10 border-y border-[#15120D]/10 text-[12px]">
                      <div className="flex justify-between py-1.5"><dt className="uppercase tracking-[0.16em] text-[#8b8170]">Code</dt><dd>{p.sku.replace(/\.$/, '')}</dd></div>
                      <div className="flex justify-between py-1.5"><dt className="uppercase tracking-[0.16em] text-[#8b8170]">Finish</dt><dd>Gold-plated brass</dd></div>
                      <div className="flex justify-between py-1.5"><dt className="uppercase tracking-[0.16em] text-[#8b8170]">MRP</dt><dd>{p.mrp ? inr(p.mrp) : '–'}</dd></div>
                    </dl>
                    <div className="mt-4 flex gap-2">
                      <Link href={`/p/${p.slug}`} className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-[#15120D] px-4 py-2.5 text-[13px] font-semibold text-[#F4EEE3] hover:bg-[#2b251b]">Explore <ArrowRight size={14} /></Link>
                      <button type="button" onClick={() => addToCart(p)} disabled={p.stock === 0} aria-label={`Add ${p.title} to cart`}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full border border-[#15120D]/20 px-4 py-2.5 text-[13px] font-semibold hover:border-[#15120D] disabled:opacity-40">
                        {added === p.slug ? <><Check size={14} /> Added</> : 'Add to cart'}
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
            <div className="mt-10 flex justify-center"><MagneticLink href="/shop?brand=shraddha" variant="ghost">View all {total} designs <ArrowRight size={18} /></MagneticLink></div>
          </div>
        </section>

        {/* Brand statement */}
        <section className="bg-[#C8911A] py-20 text-[#15120D] sm:py-28">
          <div className="container-x">
            <Headline lines={['Jewellery is', 'a promise']} className="text-[clamp(2.6rem,7vw,6rem)]" dot={false} />
            <div className="mt-14 grid gap-8 border-t border-[#15120D]/25 pt-8 sm:grid-cols-3">
              {[
                ['The promise', '100% original Shraddha, from the authorised distributor in Delhi.'],
                ['The warranty', 'A 1-year coating warranty on every gold-plated piece.'],
                ['The delivery', 'Cash on Delivery across India, and 7-day returns on unused pieces.'],
              ].map(([t, d]) => (
                <div key={t} data-fade>
                  <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.26em]">{t}</p>
                  <p className="text-[15px] leading-relaxed text-[#15120D]/80">{d}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Also from SPA Enterprise */}
        <section className="container-x grid gap-4 py-20 md:grid-cols-2">
          {[
            { href: '/shop?brand=national-geographic', k: 'Also from us', t: 'National Geographic bags', d: 'Backpacks, sling bags and suitcases – original, shipped from Delhi.', c: 'Shop bags' },
            { href: '/bulk-orders', k: 'For businesses', t: 'Bulk & corporate gifting', d: 'Wholesale prices for Diwali gifts, events and retailers, with GST invoice.', c: 'Get a quote' },
          ].map((b) => (
            <Link key={b.href} href={b.href} className="group rounded-[2rem] bg-white/70 p-8 transition hover:bg-white sm:p-10" data-fade>
              <p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.26em] text-[#8b8170]">{b.k}</p>
              <h3 className="text-2xl font-extrabold uppercase tracking-[-0.02em] sm:text-3xl">{b.t}</h3>
              <p className="mt-3 max-w-sm text-[15px] text-[#4a4336]">{b.d}</p>
              <span className="mt-6 inline-flex items-center gap-2 font-semibold">{b.c} <ArrowRight size={18} className="transition group-hover:translate-x-1" /></span>
            </Link>
          ))}
        </section>

        {/* Social proof – placeholders until real reviews are supplied */}
        <section className="border-t border-[#15120D]/10 py-20" aria-labelledby="reviews-title">
          <div className="container-x">
            <Eyebrow>Customers</Eyebrow>
            <h2 id="reviews-title" className="text-3xl font-extrabold uppercase tracking-[-0.03em] sm:text-4xl">What buyers say<span className="text-[#C8911A]">.</span></h2>
            {/* PLACEHOLDER: replace with real customer reviews (name, city, product, quote). Do not publish made-up reviews. */}
            <div className="mt-10 grid gap-4 md:grid-cols-3">
              {[1, 2, 3].map((n) => (
                <figure key={n} className="rounded-[1.6rem] border border-dashed border-[#15120D]/25 p-7 text-[#8b8170]">
                  <blockquote className="text-lg">[Real customer review {n} goes here]</blockquote>
                  <figcaption className="mt-5 text-sm">[Name · City · Product code]</figcaption>
                </figure>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* Final – the kada comes back together */}
      <section data-final data-bg={CREAM} className={`relative z-10 ${immersive ? 'h-[180vh]' : 'py-24'}`} aria-labelledby="final-title">
        <div className={immersive ? 'sticky top-0 flex h-[100svh] items-end pb-[9svh]' : ''}>
          <div className="container-x text-center">
            <Headline lines={['Wear it. Love it.', 'Or send it back']} className="text-[clamp(2.2rem,5.4vw,4.8rem)]" />
            <p id="final-title" className="mx-auto mt-5 max-w-md text-[15px] text-[#4a4336]">Cash on Delivery across India · 7-day returns on unused pieces · 1-year coating warranty.</p>
            <div className="mt-8 flex justify-center"><MagneticLink href="/shop?brand=shraddha">Shop Shraddha <ArrowRight size={18} /></MagneticLink></div>
          </div>
        </div>
      </section>
    </div>
  );
}
