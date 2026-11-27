import { forwardRef, useImperativeHandle, useRef } from 'react';
import { SHOWCASE, TWOGIS } from '../data/menu';
import { EXPLODE_LABELS, JOURNEY_STAGES, MACRO_BEATS, clamp01, menuF, smooth } from '../three/choreo';
import type { Anchor } from '../three/Experience';
import { Magnetic } from './Magnetic';

export type StoryHUDHandle = {
  update: (t: number, anchors: Anchor[], tall: boolean, inInterlude: boolean) => void;
};

type Props = {
  activeDrink: number;
  activeChapter: number;
  onJump: (target: string) => void;
  onSelectDrink: (index: number) => void;
};

const CHAPTERS = [
  { id: '#hero', label: '01', name: 'Вступление' },
  { id: '#about', label: '02', name: 'О бренде' },
  { id: '#macro', label: '03', name: 'Макро' },
  { id: '#explode', label: '04', name: 'Внутри' },
  { id: '#journey', label: '05', name: 'Зерно' },
  { id: '#menu-3d', label: '06', name: 'Витрина' },
  { id: '#finale', label: '07', name: 'Адреса' },
];

const MACRO_CARDS = [
  { num: '01 / 04', title: 'Шёлковая микропена', body: 'Взбиваем молоко до 62–65 °C — без крупных пузырей, чтобы латте-арт держал форму до последнего глотка.' },
  { num: '02 / 04', title: 'Тактильная керамика', body: 'Тёплая кремовая глазурь с фирменным росчерком «Hey, Kofeos» — толстые стенки сохраняют температуру напитка.' },
  { num: '03 / 04', title: 'Плотное тело эспрессо', body: 'Тягучая крема и насыщенный карамельный профиль — фундамент и для классики, и для авторских рецептов.' },
  { num: '04 / 04', title: 'Свежеобжаренное зерно', body: 'Настраиваем помол каждое утро под влажность и температуру, чтобы чашка оставалась стабильной.' },
];

const EXPLODE_CALLOUTS: { id: string; title: string; sub: string; side: 'left' | 'right'; dx: number; dy: number }[] = [
  { id: 'foam', title: 'Микропена', sub: 'Латте-арт · 65 °C', side: 'right', dx: 110, dy: -26 },
  { id: 'milk', title: 'Тёплое молоко', sub: 'Шёлковая сладость', side: 'right', dx: 120, dy: -4 },
  { id: 'esp', title: 'Эспрессо', sub: '18 г · карамельный баланс', side: 'right', dx: 115, dy: 16 },
  { id: 'syrup', title: 'Кедровый сироп', sub: 'Сибирский акцент', side: 'left', dx: -115, dy: -18 },
  { id: 'nuts', title: 'Кедровый орех', sub: 'Тёплая ореховая нота', side: 'left', dx: -110, dy: -32 },
  { id: 'cup', title: 'Чашка Kofeos', sub: 'Кремовая керамика', side: 'left', dx: -105, dy: 20 },
  { id: 'saucer', title: 'Блюдце', sub: 'Бордовый кант', side: 'left', dx: -95, dy: 34 },
];

const JOURNEY_COPY = [
  { step: '01', tag: 'ЗЕРНО', title: 'Отборная арабика', text: 'Каждая чашка начинается с плотного зелёного зерна с чистой сладостью и орехово-шоколадным потенциалом.' },
  { step: '02', tag: 'ОБЖАРКА', title: 'Карамелизация в росте', text: 'Под действием жара зерно раскрывается, набирает глубокий шоколадный тон и эфирные масла на поверхности.' },
  { step: '03', tag: 'ПОМОЛ', title: 'Точность до микрона', text: 'Зерно превращается в однородную пудру — нужная фракция даёт правильное сопротивление воде.' },
  { step: '04', tag: 'ЭКСТРАКЦИЯ', title: '9 бар и 27 секунд', text: 'Спрессованная таблетка отдаёт концентрированную тягучую струю эспрессо с ореховой крема.' },
  { step: '05', tag: 'ЧАШКА', title: 'Готовый ритуал', text: 'Эспрессо соединяется с молоком, рождая сбалансированный вкус, ради которого возвращаются.' },
];

export const StoryHUD = forwardRef<StoryHUDHandle, Props>(function StoryHUD(
  { activeDrink, activeChapter, onJump, onSelectDrink },
  ref,
) {
  const bgWordRef = useRef<HTMLDivElement>(null);
  const bgWordTextRef = useRef<HTMLSpanElement>(null);
  const aboutRef = useRef<HTMLDivElement>(null);
  const aboutCardsRef = useRef<HTMLDivElement>(null);
  const macroRef = useRef<HTMLDivElement>(null);
  const macroItemsRef = useRef<(HTMLDivElement | null)[]>([]);
  const explodeRef = useRef<HTMLDivElement>(null);
  const explodeSvgRef = useRef<SVGSVGElement>(null);
  const calloutRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const lineRefs = useRef<Record<string, SVGPathElement | null>>({});
  const dotRefs = useRef<Record<string, SVGCircleElement | null>>({});
  const journeyRef = useRef<HTMLDivElement>(null);
  const journeyBarRef = useRef<HTMLDivElement>(null);
  const journeyItemsRef = useRef<(HTMLDivElement | null)[]>([]);
  const menuHudRef = useRef<HTMLDivElement>(null);
  const menuTrackRef = useRef<HTMLDivElement>(null);
  const railRef = useRef<HTMLElement>(null);

  useImperativeHandle(ref, () => ({
    update(t, anchors, tall, inInterlude) {
      const hudVis = inInterlude ? 0 : 1;

      /* 1. Giant background kinetic typography (behind 3D canvas) */
      if (bgWordRef.current && bgWordTextRef.current) {
        let word = 'KOFEOS';
        let op = 0.09;
        let xPct = 0;
        let yPct = 0;
        let scale = 1;

        if (t < 0.28) {
          word = 'KOFEOS';
          const k = t / 0.28;
          op = 0.12 * (1 - k * 0.2);
          yPct = -k * 6;
          scale = 1 + k * 0.06;
        } else if (t < 1.05) {
          word = 'РИТУАЛ';
          const k = clamp01((t - 0.28) / 0.77);
          op = Math.sin(k * Math.PI) * 0.1;
          xPct = 8 - k * 16;
          scale = 1.04;
        } else if (t < 2.02) {
          word = 'ДЕТАЛИ';
          const k = clamp01((t - 1.05) / 0.97);
          op = Math.sin(k * Math.PI) * 0.08;
          xPct = -5 + k * 10;
        } else if (t < 3.0) {
          word = 'ВНУТРИ';
          const k = clamp01((t - 2.05) / 0.9);
          op = Math.sin(k * Math.PI) * 0.16;
          yPct = (0.5 - k) * 8;
          scale = 0.96 + k * 0.1;
        } else if (t < 3.96) {
          const k = clamp01((t - 3.05) / 0.9);
          word = t < 3.3 ? 'ЗЕРНО' : t < 3.48 ? 'ОБЖАРКА' : t < 3.66 ? 'ПОМОЛ' : 'ЭСПРЕССО';
          op = Math.sin(k * Math.PI) * 0.11;
          xPct = (0.5 - k) * 14;
        } else if (t < 5.0) {
          const f = menuF(t, SHOWCASE.length);
          const idx = Math.round(f);
          word = SHOWCASE[idx]?.name.split(' ')[0].toUpperCase() || 'МЕНЮ';
          const inM = smooth(3.96, 4.14, t) * (1 - smooth(4.92, 5.0, t));
          op = inM * 0.13;
          xPct = -(f - idx) * 28;
        } else {
          word = 'KOFEOS';
          const inF = smooth(5.15, 5.5, t);
          op = inF * 0.11;
          scale = 0.95 + inF * 0.08;
        }

        const finalOp = op * hudVis;
        bgWordRef.current.style.display = finalOp > 0.004 ? '' : 'none';
        if (finalOp > 0.004) {
          if (bgWordTextRef.current.textContent !== word) {
            bgWordTextRef.current.textContent = word;
          }
          bgWordRef.current.style.opacity = finalOp.toFixed(3);
          bgWordRef.current.style.transform = `translate3d(${xPct.toFixed(2)}vw, ${yPct.toFixed(2)}vh, 0) scale(${scale.toFixed(3)})`;
        }
      }

      /* 2. Scene 1 — About editorial left panel */
      if (aboutRef.current) {
        const aIn = smooth(0.2, 0.36, t);
        const aOut = 1 - smooth(0.86, 1.02, t);
        const a = aIn * aOut * hudVis;
        const vis = a > 0.004;
        aboutRef.current.style.display = vis ? '' : 'none';
        aboutRef.current.style.pointerEvents = a > 0.25 ? 'auto' : 'none';
        if (vis) {
          aboutRef.current.style.opacity = a.toFixed(3);
          aboutRef.current.style.transform = `translate3d(0, ${((1 - aIn) * 32 - (1 - aOut) * 24).toFixed(1)}px, 0)`;
          if (aboutCardsRef.current) {
            const p = clamp01((t - 0.32) / 0.56);
            const cards = aboutCardsRef.current.children;
            for (let i = 0; i < cards.length; i++) {
              const el = cards[i] as HTMLElement;
              const c = smooth(i * 0.22, i * 0.22 + 0.32, p);
              el.style.opacity = (0.28 + c * 0.72).toFixed(3);
              el.style.transform = `translate3d(${((1 - c) * -14).toFixed(1)}px, 0, 0)`;
            }
          }
        }
      }

      /* 3. Scene 2 — Macro beats (mutually exclusive transitions) */
      if (macroRef.current) {
        const vis = smooth(1.1, 1.16, t) * (1 - smooth(1.88, 1.97, t)) * hudVis;
        const show = vis > 0.004;
        macroRef.current.style.display = show ? '' : 'none';
        if (show) {
          macroRef.current.style.opacity = vis.toFixed(3);
          MACRO_BEATS.forEach((b, i) => {
            const el = macroItemsRef.current[i];
            if (!el) return;
            const active = smooth(b.from - 0.01, b.from + 0.025, t) * (1 - smooth(b.to - 0.025, b.to + 0.005, t));
            el.style.display = active > 0.004 ? '' : 'none';
            if (active > 0.004) {
              el.style.opacity = active.toFixed(3);
              el.style.transform = `translate3d(0, ${((1 - active) * 18).toFixed(1)}px, 0)`;
            }
          });
        }
      }

      /* 4. Scene 3 — Exploded View + 3D-tracked callout lines */
      if (explodeRef.current) {
        const panelVis = smooth(2.14, 2.3, t) * (1 - smooth(2.82, 2.94, t)) * hudVis;
        const show = panelVis > 0.004;
        explodeRef.current.style.display = show ? '' : 'none';
        explodeRef.current.style.pointerEvents = panelVis > 0.25 ? 'auto' : 'none';
        if (show) {
          explodeRef.current.style.opacity = panelVis.toFixed(3);
          const callVis = smooth(EXPLODE_LABELS.from - 0.06, EXPLODE_LABELS.from + 0.06, t) * (1 - smooth(EXPLODE_LABELS.to - 0.06, EXPLODE_LABELS.to + 0.05, t)) * hudVis;
          const showCalls = !tall && callVis > 0.008;
          if (explodeSvgRef.current) {
            explodeSvgRef.current.style.display = showCalls ? '' : 'none';
            if (showCalls) explodeSvgRef.current.style.opacity = callVis.toFixed(3);
          }
          const map = showCalls ? new Map(anchors.map((a) => [a.id, a])) : null;
          EXPLODE_CALLOUTS.forEach((c) => {
            const box = calloutRefs.current[c.id];
            const path = lineRefs.current[c.id];
            const dot = dotRefs.current[c.id];
            const a = map?.get(c.id);
            if (!box || !path || !dot || !a || !showCalls || a.v <= 0) {
              if (box) box.style.display = 'none';
              return;
            }
            const ex = a.x + c.dx;
            const ey = a.y + c.dy;
            const midX = a.x + c.dx * 0.48;
            box.style.display = '';
            box.style.opacity = (callVis * a.v).toFixed(3);
            box.style.transform = `translate3d(${ex.toFixed(1)}px, ${ey.toFixed(1)}px, 0)`;
            path.setAttribute('d', `M ${a.x.toFixed(1)} ${a.y.toFixed(1)} L ${midX.toFixed(1)} ${ey.toFixed(1)} L ${ex.toFixed(1)} ${ey.toFixed(1)}`);
            dot.setAttribute('cx', a.x.toFixed(1));
            dot.setAttribute('cy', a.y.toFixed(1));
          });
        }
      }

      /* 5. Scene 4 — Bean Journey (mutually exclusive sequential card swaps) */
      if (journeyRef.current) {
        const jVis = smooth(3.04, 3.12, t) * (1 - smooth(3.92, 3.99, t)) * hudVis;
        const show = jVis > 0.004;
        journeyRef.current.style.display = show ? '' : 'none';
        if (show) {
          journeyRef.current.style.opacity = jVis.toFixed(3);
          if (journeyBarRef.current) {
            const p = clamp01((t - 3.1) / 0.85);
            journeyBarRef.current.style.transform = `scaleX(${p.toFixed(4)})`;
          }
          JOURNEY_COPY.forEach((_, i) => {
            const el = journeyItemsRef.current[i];
            if (!el) return;
            const s0 = JOURNEY_STAGES[i];
            const s1 = JOURNEY_STAGES[i + 1];
            const enterA = i === 0 ? s0 - 0.02 : s0 + 0.005;
            const enterB = enterA + 0.025;
            const exitA = s1 - 0.03;
            const exitB = s1 - 0.005;
            const active = smooth(enterA, enterB, t) * (1 - smooth(exitA, exitB, t));
            el.style.display = active > 0.004 ? '' : 'none';
            if (active > 0.004) {
              el.style.opacity = active.toFixed(3);
              el.style.transform = `translate3d(0, ${((1 - active) * 16).toFixed(1)}px, 0)`;
            }
          });
        }
      }

      /* 6. Scene 5 — Interactive 3D Menu Overlay */
      if (menuHudRef.current) {
        const mVis = smooth(4.02, 4.16, t) * (1 - smooth(4.92, 5.0, t)) * hudVis;
        const show = mVis > 0.004;
        menuHudRef.current.style.display = show ? '' : 'none';
        menuHudRef.current.style.pointerEvents = mVis > 0.25 ? 'auto' : 'none';
        if (show) {
          menuHudRef.current.style.opacity = mVis.toFixed(3);
        }
      }

      /* 7. Right chapter rail */
      if (railRef.current) {
        railRef.current.style.opacity = inInterlude ? '0' : '1';
        railRef.current.style.pointerEvents = inInterlude ? 'none' : 'auto';
      }
    },
  }));

  const currentDrink = SHOWCASE[activeDrink] ?? SHOWCASE[0];

  return (
    <>
      {/* Layer 1: Giant Kinetic Word BEHIND the 3D Canvas */}
      <div ref={bgWordRef} className="bg-kinetic" aria-hidden="true">
        <span ref={bgWordTextRef} className="bg-kinetic__word">
          KOFEOS
        </span>
      </div>

      {/* Layer 5: Fixed Foreground HUD synchronized with 3D scene */}
      <div className="story-hud" aria-live="polite">
        {/* Scene 1: About Brand (Left Side Editorial Panel) */}
        <div ref={aboutRef} className="hud-about">
          <div className="hud-card">
            <span className="eyebrow">01 · О КОФЕЙНЕ</span>
            <h2 className="hud-title">
              Кофе, в котором важен <em>каждый миллиметр</em>
            </h2>
            <p className="hud-lead">
              Kofeos — две уютные кофейни в Иркутске, где классический эспрессо живёт рядом с кедровым латте, лавандовым рафом, японской матчей и свежими завтраками.
            </p>
            <div ref={aboutCardsRef} className="hud-specs">
              <div className="hud-spec">
                <span className="hud-spec__val">40+</span>
                <span className="hud-spec__lbl">напитков: классика, авторские, матча и фит</span>
              </div>
              <div className="hud-spec">
                <span className="hud-spec__val">2 точки</span>
                <span className="hud-spec__lbl">ТЦ «Версаль» и ТРЦ «СолнцеМолл»</span>
              </div>
              <div className="hud-spec">
                <span className="hud-spec__val">Заранее</span>
                <span className="hud-spec__lbl">заказ к вашему приходу через 2ГИС</span>
              </div>
            </div>
          </div>
        </div>

        {/* Scene 2: Macro Beats */}
        <div ref={macroRef} className="hud-macro">
          <div className="hud-macro__stack">
            {MACRO_CARDS.map((m, i) => (
              <div
                key={m.num}
                ref={(el) => {
                  macroItemsRef.current[i] = el;
                }}
                className="hud-macro__card"
              >
                <span className="eyebrow">{m.num} · МАКРОСЪЁМКА</span>
                <h3 className="hud-macro__title">{m.title}</h3>
                <p className="hud-macro__body">{m.body}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Scene 3: Exploded View + SVG Leader Lines */}
        <div ref={explodeRef} className="hud-explode">
          <div className="hud-explode__intro">
            <span className="eyebrow">03 · АНАТОМИЯ НАПИТКА</span>
            <h2 className="hud-title">
              Латте <em>кедровый</em> в разрезе
            </h2>
            <p className="hud-lead">
              Каждый слой собран в точной пропорции — от плотного эспрессо и сибирского кедрового сиропа до шёлковой молочной пены.
            </p>
            <div className="hud-explode__mobile-tags">
              {EXPLODE_CALLOUTS.slice(0, 5).map((c) => (
                <span key={c.id} className="chip">
                  {c.title}
                </span>
              ))}
            </div>
          </div>

          <svg ref={explodeSvgRef} className="explode-svg" aria-hidden="true">
            {EXPLODE_CALLOUTS.map((c) => (
              <g key={c.id}>
                <circle
                  ref={(el) => {
                    dotRefs.current[c.id] = el;
                  }}
                  r="3.5"
                  className="explode-svg__dot"
                />
                <path
                  ref={(el) => {
                    lineRefs.current[c.id] = el;
                  }}
                  className="explode-svg__line"
                />
              </g>
            ))}
          </svg>

          {EXPLODE_CALLOUTS.map((c) => (
            <div
              key={c.id}
              ref={(el) => {
                calloutRefs.current[c.id] = el;
              }}
              className={`callout callout--${c.side}`}
            >
              <strong className="callout__title">{c.title}</strong>
              <span className="callout__sub">{c.sub}</span>
            </div>
          ))}
        </div>

        {/* Scene 4: Journey of the Coffee Bean */}
        <div ref={journeyRef} className="hud-journey">
          <div className="hud-journey__card">
            <div className="hud-journey__bar-wrap">
              <div ref={journeyBarRef} className="hud-journey__bar" />
            </div>
            <div className="hud-journey__stack">
              {JOURNEY_COPY.map((j, i) => (
                <div
                  key={j.step}
                  ref={(el) => {
                    journeyItemsRef.current[i] = el;
                  }}
                  className="hud-journey__stage"
                >
                  <span className="eyebrow">
                    {j.step} / 05 · {j.tag}
                  </span>
                  <h3 className="hud-journey__title">{j.title}</h3>
                  <p className="hud-journey__body">{j.text}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Scene 5: Interactive 3D Menu Showcase */}
        <div ref={menuHudRef} className="hud-menu">
          <div className="hud-menu__top">
            <span className="eyebrow">05 · ИНТЕРАКТИВНАЯ ВИТРИНА</span>
            <button
              type="button"
              className="link-inline"
              onClick={() => onJump('#full-menu')}
            >
              Открыть всё меню ↓
            </button>
          </div>

          <div ref={menuTrackRef} className="hud-menu__bottom">
            <div className="hud-menu__info">
              <span className="hud-menu__kicker">{currentDrink.kicker}</span>
              <h2 className="hud-menu__name">{currentDrink.name}</h2>
              <p className="hud-menu__desc">{currentDrink.desc}</p>
            </div>

            <div className="hud-menu__meta">
              <div className="hud-menu__prices">
                {currentDrink.sizes.map((s) => (
                  <div key={s.v} className="price-chip">
                    <span className="price-chip__vol">{s.v}{s.v.includes('мл') ? '' : ' мл'}</span>
                    <strong className="price-chip__val">{s.p}{s.p.includes('₽') ? '' : ' ₽'}</strong>
                  </div>
                ))}
              </div>
              <Magnetic>
                <a href={TWOGIS} target="_blank" rel="noreferrer" className="btn-pill btn-pill--contrast">
                  Заказать заранее
                </a>
              </Magnetic>
            </div>
          </div>

          <div className="hud-menu__pills" role="tablist" aria-label="Выбор напитка на витрине">
            {SHOWCASE.map((d, i) => (
              <button
                key={d.name}
                type="button"
                role="tab"
                aria-selected={i === activeDrink}
                className={`drink-pill ${i === activeDrink ? 'is-active' : ''}`}
                onClick={() => onSelectDrink(i)}
              >
                <span className="drink-pill__idx">0{i + 1}</span>
                <span className="drink-pill__name">{d.name}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Vertical Chapter Rail */}
        <nav ref={railRef} className="chapter-rail" aria-label="Сцены презентации">
          {CHAPTERS.map((c, i) => (
            <button
              key={c.id}
              type="button"
              className={`chapter-rail__item ${i === activeChapter ? 'is-active' : ''}`}
              onClick={() => onJump(c.id)}
              title={c.name}
              aria-label={`Перейти к сцене: ${c.name}`}
            >
              <span className="chapter-rail__dot" />
              <span className="chapter-rail__lbl">{c.name}</span>
            </button>
          ))}
        </nav>
      </div>
    </>
  );
});
