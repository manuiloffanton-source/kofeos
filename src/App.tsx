import { useCallback, useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import Lenis from 'lenis';
import * as THREE from 'three';
import { Experience, type Anchor, type Quality } from './three/Experience';
import { MENU_ENTRY, clamp01, menuF } from './three/choreo';
import { SHOWCASE, TWOGIS } from './data/menu';
import { Preloader } from './components/Preloader';
import { Header } from './components/Header';
import { CustomCursor } from './components/CustomCursor';
import { StoryHUD, type StoryHUDHandle } from './components/StoryHUD';
import { Interlude } from './components/Interlude';
import { FinaleSection, Footer } from './components/FinaleFooter';
import { Magnetic } from './components/Magnetic';

gsap.registerPlugin(ScrollTrigger, SplitText);

function detectQuality(): Quality {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const mobile = window.innerWidth < 768 || /Mobi|Android/i.test(navigator.userAgent);
  const cores = navigator.hardwareConcurrency || 4;
  const high = !mobile && cores >= 4 && !reduced;
  return {
    high,
    dpr: Math.min(window.devicePixelRatio || 1, high ? 1.5 : 1.25),
    particles: high ? 2000 : 900,
    beans: high ? 12 : 8,
    reduced,
  };
}

const ANCHOR_IDS = ['foam', 'milk', 'esp', 'syrup', 'nuts', 'cup', 'saucer', 'm-foam', 'm-logo', 'm-drip'];
const DRINK_DARK_INK = [true, true, true, true, false, false];

export function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const backdropRef = useRef<HTMLDivElement>(null);
  const hudRef = useRef<StoryHUDHandle>(null);
  const heroOverlayRef = useRef<HTMLDivElement>(null);
  const heroTitleRef = useRef<HTMLHeadingElement>(null);
  const interludeWrapRef = useRef<HTMLDivElement>(null);

  const expRef = useRef<Experience | null>(null);
  const lenisRef = useRef<Lenis | null>(null);
  const tRef = useRef(0);
  const introRef = useRef(0);
  const reducedRef = useRef(false);

  const [preloaderDone, setPreloaderDone] = useState(false);
  const [darkInk, setDarkInk] = useState(false);
  const [headerHidden, setHeaderHidden] = useState(false);
  const [activeDrink, setActiveDrink] = useState(0);
  const [activeChapter, setActiveChapter] = useState(0);
  const [reducedMotion] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  const handleIntroProgress = useCallback((v: number) => {
    introRef.current = v;
    if (expRef.current) expRef.current.intro = v;
  }, []);

  const handleIntroDone = useCallback(() => {
    introRef.current = 1;
    if (expRef.current) expRef.current.intro = 1;
    setPreloaderDone(true);
  }, []);

  // Hero typography SplitText entrance once intro clears
  useEffect(() => {
    if (!preloaderDone || !heroTitleRef.current || reducedMotion) return;
    const split = new SplitText(heroTitleRef.current, { type: 'lines,words', linesClass: 'split-line' });
    const tl = gsap.timeline();
    tl.from(split.words, {
      yPercent: 115,
      opacity: 0,
      duration: 0.9,
      stagger: 0.05,
      ease: 'power3.out',
    }).from(
      '.hero-stagger',
      {
        y: 24,
        opacity: 0,
        duration: 0.7,
        stagger: 0.08,
        ease: 'power3.out',
      },
      '-=0.55',
    );
    return () => {
      tl.kill();
      split.revert();
    };
  }, [preloaderDone, reducedMotion]);

  // Core 3D + Lenis + ScrollTrigger timeline
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const q = detectQuality();
    reducedRef.current = q.reduced;

    const exp = new Experience(canvas, q);
    exp.intro = q.reduced ? 1 : introRef.current;
    expRef.current = exp;

    document.fonts?.ready.then(() => exp.refreshLogo());

    // Cached layout metrics — ZERO getBoundingClientRect() during scroll!
    type TrackMetric = { start: number; end: number; from: number; to: number };
    let metrics: TrackMetric[] = [];
    let interludeTop = 0;
    let interludeBottom = 0;
    let atmoTop = 0;
    let atmoBottom = 0;
    let footerTop = 999999;
    let vh = window.innerHeight;

    const measure = () => {
      vh = window.innerHeight;
      const getRectTop = (sel: string) => {
        const el = document.querySelector(sel) as HTMLElement | null;
        if (!el) return { top: 0, h: vh };
        const r = el.getBoundingClientRect();
        return { top: r.top + window.scrollY, h: r.height };
      };
      const about = getRectTop('#stage-about');
      const macro = getRectTop('#macro');
      const explode = getRectTop('#explode');
      const journey = getRectTop('#journey');
      const menu3d = getRectTop('#menu-3d');
      const finale = getRectTop('#finale');
      metrics = [
        { start: about.top, end: about.top + about.h - vh, from: 0, to: 1 },
        { start: macro.top - vh, end: macro.top + macro.h - vh, from: 1, to: 2 },
        { start: explode.top - vh, end: explode.top + explode.h - vh, from: 2, to: 3 },
        { start: journey.top - vh, end: journey.top + journey.h - vh, from: 3, to: 4 },
        { start: menu3d.top - vh, end: menu3d.top + menu3d.h - vh, from: 4, to: 5 },
        { start: finale.top - vh, end: finale.top + finale.h - vh, from: 5, to: 6 },
      ];
      const iw = interludeWrapRef.current;
      if (iw) {
        const r = iw.getBoundingClientRect();
        interludeTop = r.top + window.scrollY;
        interludeBottom = interludeTop + r.height;
      }
      const atmo = document.getElementById('atmosphere');
      if (atmo) {
        const r = atmo.getBoundingClientRect();
        atmoTop = r.top + window.scrollY;
        atmoBottom = atmoTop + r.height;
      }
      const foot = document.querySelector('.site-footer');
      if (foot) {
        footerTop = foot.getBoundingClientRect().top + window.scrollY;
      }
    };

    const computeTargetT = (sy: number) => {
      if (metrics.length === 0) return 0;
      if (sy <= metrics[0].start) return 0;
      for (let i = 0; i < metrics.length; i++) {
        const m = metrics[i];
        if (sy <= m.end) {
          if (sy < m.start) return m.from;
          const span = Math.max(1, m.end - m.start);
          return m.from + clamp01((sy - m.start) / span) * (m.to - m.from);
        }
      }
      return 6;
    };

    const onResize = () => {
      exp.resize(window.innerWidth, window.innerHeight);
      measure();
      ScrollTrigger.refresh();
    };
    onResize();
    window.addEventListener('resize', onResize);

    // Re-measure if Interlude height changes (e.g. menu tab switched)
    const ro = new ResizeObserver(() => {
      measure();
      ScrollTrigger.refresh();
    });
    if (interludeWrapRef.current) ro.observe(interludeWrapRef.current);

    // Mouse / pointer parallax
    const onMove = (e: MouseEvent) => {
      exp.setMouse((e.clientX / window.innerWidth) * 2 - 1, (e.clientY / window.innerHeight) * 2 - 1);
    };
    window.addEventListener('mousemove', onMove, { passive: true });

    // Lenis smooth scroll (crisp lerp for responsive yet silky 60fps scroll)
    const lenis = q.reduced
      ? null
      : new Lenis({
          lerp: 0.1,
          wheelMultiplier: 0.95,
          smoothWheel: true,
          touchMultiplier: 1.35,
        });
    lenisRef.current = lenis;
    lenis?.on('scroll', ScrollTrigger.update);

    const anchors: Anchor[] = [];
    const tmpA = new THREE.Color();
    const tmpB = new THREE.Color();
    let lastDrink = -1;
    let lastChapter = -1;
    let lastDark = false;
    let lastHidden = false;
    let lastBg = '';
    let lastGlow = '';
    let lastGlowA = '';
    let smoothT = computeTargetT(window.scrollY);
    let lastTime = performance.now();

    const tick = (nowMs: number) => {
      lenis?.raf(nowMs);
      const dt = Math.min(0.05, Math.max(0.001, (nowMs - lastTime) / 1000));
      lastTime = nowMs;

      const sy = lenis ? lenis.scroll : window.scrollY;
      const targetT = computeTargetT(sy);
      // Smoothly damp t so fast wheel jumps never feel choppy
      const damp = q.reduced ? 1 : 1 - Math.exp(-dt * 16);
      smoothT += (targetT - smoothT) * damp;
      if (Math.abs(targetT - smoothT) < 0.0001) smoothT = targetT;
      tRef.current = smoothT;
      const t = smoothT;

      // Pure arithmetic interlude & footer visibility (ZERO layout reads!)
      const inInterlude = sy + vh * 0.55 > interludeTop && sy + vh * 0.45 < interludeBottom;
      const fullyCovered = sy >= interludeTop && sy + vh <= interludeBottom;

      // Update WebGL only when visible
      if (!fullyCovered) {
        exp.update(t, dt);
        // Only project 3D anchors during Exploded View
        if (t > 2.25 && t < 2.86 && !exp.tall) {
          exp.getAnchors(ANCHOR_IDS, anchors);
        }
      }

      // Dynamic studio backdrop color & glow (write only on change!)
      if (backdropRef.current) {
        let bgCss: string;
        let glowCss: string;
        let glowA = exp.ch.glowAmt(t);
        let isDarkInk = exp.ch.inkDark(t) > 0.5;

        if (t >= 3.96 && t < 5.0) {
          const f = menuF(t, SHOWCASE.length);
          const i0 = Math.floor(f);
          const i1 = Math.min(SHOWCASE.length - 1, i0 + 1);
          const k = f - i0;
          tmpA.set(SHOWCASE[i0].bg).lerp(tmpB.set(SHOWCASE[i1].bg), k);
          bgCss = `#${tmpA.getHexString()}`;
          tmpA.offsetHSL(0, 0.04, 0.14);
          glowCss = `#${tmpA.getHexString()}`;
          glowA = 0.65;
          isDarkInk = DRINK_DARK_INK[Math.round(f)] ?? true;
        } else {
          bgCss = `#${exp.ch.bg(t).getHexString()}`;
          glowCss = `#${exp.ch.glow(t).getHexString()}`;
        }

        if (inInterlude) {
          const onDarkAtmo = sy + 72 > atmoTop && sy + 72 < atmoBottom;
          isDarkInk = !onDarkAtmo;
        }

        const glowAStr = glowA.toFixed(2);
        if (bgCss !== lastBg) {
          lastBg = bgCss;
          backdropRef.current.style.setProperty('--bg', bgCss);
        }
        if (glowCss !== lastGlow) {
          lastGlow = glowCss;
          backdropRef.current.style.setProperty('--glow', glowCss);
        }
        if (glowAStr !== lastGlowA) {
          lastGlowA = glowAStr;
          backdropRef.current.style.setProperty('--glow-a', glowAStr);
        }
        if (isDarkInk !== lastDark) {
          lastDark = isDarkInk;
          document.documentElement.dataset.ink = isDarkInk ? 'dark' : 'light';
          setDarkInk(isDarkInk);
        }
      }

      // Hero overlay fade as user scrolls past t = 0
      if (heroOverlayRef.current) {
        const hOp = 1 - clamp01(t / 0.24);
        const showHero = hOp > 0.004;
        heroOverlayRef.current.style.visibility = showHero ? 'visible' : 'hidden';
        heroOverlayRef.current.style.pointerEvents = hOp > 0.1 ? 'auto' : 'none';
        if (showHero) {
          heroOverlayRef.current.style.opacity = hOp.toFixed(3);
          heroOverlayRef.current.style.transform = `translate3d(0, ${(-t * 160).toFixed(1)}px, 0)`;
        }
      }

      // Update 60fps HUD
      hudRef.current?.update(t, anchors, exp.tall, inInterlude);

      // Coarse React state updates (only on index change)
      const drinkIdx = Math.max(0, Math.min(SHOWCASE.length - 1, Math.round(menuF(t, SHOWCASE.length))));
      if (drinkIdx !== lastDrink) {
        lastDrink = drinkIdx;
        setActiveDrink(drinkIdx);
      }

      const chapter =
        t < 0.2 ? 0 : t < 1.0 ? 1 : t < 2.0 ? 2 : t < 3.0 ? 3 : t < 4.0 ? 4 : t < 5.0 ? 5 : 6;
      if (chapter !== lastChapter) {
        lastChapter = chapter;
        setActiveChapter(chapter);
      }

      const hideHdr = sy + vh - 24 > footerTop;
      if (hideHdr !== lastHidden) {
        lastHidden = hideHdr;
        setHeaderHidden(hideHdr);
      }
    };

    const gsapTick = (timeSec: number) => tick(timeSec * 1000);
    gsap.ticker.add(gsapTick);
    gsap.ticker.lagSmoothing(0);

    return () => {
      gsap.ticker.remove(gsapTick);
      ro.disconnect();
      lenis?.destroy();
      window.removeEventListener('resize', onResize);
      window.removeEventListener('mousemove', onMove);
      exp.dispose();
    };
  }, []);

  const handleJump = useCallback((target: string) => {
    const el = document.querySelector(target) as HTMLElement | null;
    if (!el) return;
    // Offset slightly into 3D scenes so the subject lands right in frame
    const offset =
      target === '#about'
        ? window.innerHeight * 1.1
        : target === '#explode'
          ? window.innerHeight * 1.55
          : target === '#menu-3d'
            ? window.innerHeight * 0.45
            : target === '#finale'
              ? window.innerHeight * 1.6
              : 0;
    const top = el.getBoundingClientRect().top + window.scrollY + offset;
    if (lenisRef.current) {
      lenisRef.current.scrollTo(top, { duration: 1.35 });
    } else {
      window.scrollTo({ top, behavior: 'smooth' });
    }
  }, []);

  const handleSelectDrink = useCallback((index: number) => {
    const el = document.getElementById('menu-3d');
    if (!el) return;
    const n = SHOWCASE.length;
    const sp = (index + 0.35) / (n - 1 + 0.7);
    const prog = MENU_ENTRY + sp * (1 - MENU_ENTRY);
    const startY = el.offsetTop - window.innerHeight;
    const totalScroll = el.offsetHeight;
    const top = startY + prog * totalScroll;
    if (lenisRef.current) {
      lenisRef.current.scrollTo(top, { duration: 1.0 });
    } else {
      window.scrollTo({ top, behavior: 'smooth' });
    }
  }, []);

  return (
    <div className="app-root">
      {/* Layer 0: Dynamic Studio Backdrop + Film Grain */}
      <div ref={backdropRef} className="studio-backdrop" aria-hidden="true">
        <div className="studio-backdrop__glow" />
        <div className="studio-backdrop__grain" />
      </div>

      {/* Layer 2: Fixed WebGL 3D Canvas */}
      <canvas ref={canvasRef} className="webgl-canvas" aria-label="Интерактивная 3D-презентация чашки кофе Kofeos" />

      {/* Layer 1 & 5: Kinetic Bg Word + Synchronized HUD */}
      <StoryHUD
        ref={hudRef}
        activeDrink={activeDrink}
        activeChapter={activeChapter}
        onJump={handleJump}
        onSelectDrink={handleSelectDrink}
      />

      {/* Persistent Header */}
      <Header darkInk={darkInk} hidden={headerHidden} onJump={handleJump} />

      {/* Main Scroll Storytelling Flow */}
      <main id="main">
        {/* Hero + Scene 1 (About) seamless 0 -> 1 track */}
        <div id="stage-about" className="scene-track scene-track--about">
          <section id="hero" className="hero-section">
            <div ref={heroOverlayRef} className="hero-overlay">
              <div className="hero-top-meta hero-stagger">
                <span className="eyebrow">ИРКУТСК · ТЦ «ВЕРСАЛЬ» · ТРЦ «СОЛНЦЕМОЛЛ»</span>
                <span className="hero-script">Hey, Kofeos</span>
              </div>

              <div className="hero-bottom">
                <div className="hero-headline-wrap">
                  <h1 ref={heroTitleRef} className="hero-title">
                    Кофе, который хочется <em>рассмотреть</em>
                  </h1>
                </div>

                <div className="hero-cta-col hero-stagger">
                  <p className="hero-lead">
                    Прокрутите страницу — проведём от зелёного зерна и анатомии кедрового латте до авторского меню в Иркутске.
                  </p>
                  <div className="hero-buttons">
                    <Magnetic>
                      <button
                        type="button"
                        className="btn-pill btn-pill--primary"
                        onClick={() => handleJump('#full-menu')}
                      >
                        Открыть меню
                      </button>
                    </Magnetic>
                    <Magnetic>
                      <a href={TWOGIS} target="_blank" rel="noreferrer" className="btn-pill btn-pill--ghost">
                        Заказать заранее
                      </a>
                    </Magnetic>
                  </div>
                </div>
              </div>

              <div className="scroll-cue hero-stagger" aria-hidden="true">
                <span className="scroll-cue__line" />
                <span>ЛИСТАЙТЕ ВНИЗ</span>
              </div>
            </div>
          </section>
          <div id="about" className="scene-anchor" />
        </div>

        {/* Scene 2: Macro (t: 1 -> 2) */}
        <section id="macro" className="scene-track scene-track--macro" aria-label="Макросъёмка напитка" />

        {/* Scene 3: Exploded View (t: 2 -> 3) */}
        <section id="explode" className="scene-track scene-track--explode" aria-label="Состав напитка в разборе" />

        {/* Scene 4: Bean Journey (t: 3 -> 4) */}
        <section id="journey" className="scene-track scene-track--journey" aria-label="Путешествие кофейного зерна" />

        {/* Scene 5: Interactive 3D Menu Showcase (t: 4 -> 5) */}
        <section id="menu-3d" className="scene-track scene-track--menu" aria-label="Интерактивная витрина напитков" />

        {/* Opaque Editorial Curtain: Why Kofeos, Scene 6 Atmosphere, Full Menu */}
        <div ref={interludeWrapRef} className="interlude-wrap">
          <Interlude />
        </div>

        {/* Scene 7: Finale (t: 5 -> 6) */}
        <FinaleSection onJump={handleJump} />
      </main>

      <Footer onJump={handleJump} />

      {/* Intro Preloader Curtain */}
      {!preloaderDone && (
        <Preloader reduced={reducedMotion} onProgress={handleIntroProgress} onDone={handleIntroDone} />
      )}

      {/* Custom Magnetic Cursor */}
      <CustomCursor />
    </div>
  );
}
export default App;
