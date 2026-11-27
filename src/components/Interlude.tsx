import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { MENU, TWOGIS } from '../data/menu';
import { Magnetic } from './Magnetic';

const PILLARS = [
  {
    num: '01',
    title: 'Классика и авторские вкусы',
    text: 'От чистого доппио и флэт-уайта до латте «Марципан в шоколаде», «Сырный», «Кедровый» и рафа «Халва».',
  },
  {
    num: '02',
    title: 'Фит-линейка без компромиссов',
    text: 'Капучино Фит, какао без сахара, протеиновые коктейли и смузи с коллагеном и креатином — для тех, кто в ритме.',
  },
  {
    num: '03',
    title: 'Завтраки, брускетты и вафли',
    text: 'Сырники с манго, морской и сытный бранчи, брускетты с лососем и креветкой, а ещё конструктор гонконгских вафель.',
  },
  {
    num: '04',
    title: 'Дружелюбны к гостям и питомцам',
    text: 'В Kofeos можно зайти с собакой, выбрать напиток для ребёнка и заранее оформить заказ в 2ГИС без очереди.',
  },
];

const GALLERY = [
  {
    id: 'interior-wide',
    alt: 'Интерьер кофейни в тёплом свете с деревянной стойкой и эспрессо-машиной',
    caption: 'Тёплый свет, дерево и спокойный ритм',
    span: 'wide',
    speed: -30,
  },
  {
    id: 'barista-pour',
    alt: 'Бариста вливает молоко в чашку, создавая латте-арт розетту',
    caption: 'Ручная работа с каждой чашкой',
    span: 'tall',
    speed: 40,
  },
  {
    id: 'window-seat',
    alt: 'Чашка латте и свежий круассан на столике у окна',
    caption: 'Утренние комбо: кофе и свежая выпечка',
    span: 'mid',
    speed: -24,
  },
  {
    id: 'espresso-shot',
    alt: 'Макро-экстракция эспрессо с карамельной крема',
    caption: 'Плотная экстракция и яркая крема',
    span: 'tall-sm',
    speed: 35,
  },
  {
    id: 'counter-detail',
    alt: 'Детали барной стойки: стопки кремовых чашек и банка со свежим зерном',
    caption: 'Керамика и порядок за стойкой',
    span: 'mid-sm',
    speed: -18,
  },
  {
    id: 'beans-roast',
    alt: 'Свежеобжаренные кофейные зёрна в тёплом боковом свете',
    caption: 'Свежая обжарка и чистый аромат',
    span: 'wide-end',
    speed: 22,
  },
];

function Picture({ id, alt }: { id: string; alt: string }) {
  return (
    <picture>
      <source type="image/webp" srcSet={`./img/${id}-960.webp 960w, ./img/${id}-1920.webp 1920w`} sizes="(max-width: 768px) 92vw, 60vw" />
      <img
        src={`./img/${id}-960.jpg`}
        srcSet={`./img/${id}-960.jpg 960w, ./img/${id}-1920.jpg 1920w`}
        sizes="(max-width: 768px) 92vw, 60vw"
        alt={alt}
        loading="lazy"
        decoding="async"
      />
    </picture>
  );
}

export function Interlude() {
  const rootRef = useRef<HTMLDivElement>(null);
  const [catId, setCatId] = useState(MENU[0].id);
  const [onlyFit, setOnlyFit] = useState(false);

  const activeCategory = MENU.find((c) => c.id === catId) ?? MENU[0];

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const ctx = gsap.context(() => {
      gsap.utils.toArray<HTMLElement>('.atmo-figure').forEach((fig) => {
        const media = fig.querySelector('.atmo-figure__mask');
        const img = fig.querySelector('img');
        const speed = Number(fig.dataset.speed || 0);

        if (media) {
          gsap.fromTo(
            media,
            { clipPath: 'inset(12% 0% 12% 0% round 4px)', opacity: 0.6 },
            {
              clipPath: 'inset(0% 0% 0% 0% round 4px)',
              opacity: 1,
              duration: 0.95,
              ease: 'power3.out',
              scrollTrigger: { trigger: fig, start: 'top 85%', once: true },
            },
          );
        }
        if (img) {
          gsap.fromTo(
            img,
            { scale: 1.14, y: -speed },
            {
              scale: 1.02,
              y: speed,
              ease: 'none',
              scrollTrigger: { trigger: fig, start: 'top bottom', end: 'bottom top', scrub: 0.3 },
            },
          );
        }
      });

      gsap.from('.pillar-row', {
        y: 36,
        opacity: 0,
        stagger: 0.1,
        duration: 0.75,
        ease: 'power3.out',
        scrollTrigger: { trigger: '.why-grid', start: 'top 80%', once: true },
      });
    }, rootRef);

    return () => ctx.revert();
  }, []);

  const filteredGroups = activeCategory.groups
    .map((g) => ({
      ...g,
      rows: onlyFit ? g.rows.filter((r) => r.fit) : g.rows,
    }))
    .filter((g) => g.rows.length > 0);

  return (
    <div ref={rootRef} className="interlude">
      {/* Why Kofeos */}
      <section id="why" className="why-section">
        <div className="wrap">
          <div className="why-head">
            <span className="eyebrow eyebrow--burgundy">ПОЧЕМУ KOFEOS</span>
            <h2 className="editorial-h2">
              Больше, чем просто <em>кофе с собой</em>
            </h2>
          </div>

          <div className="why-grid">
            {PILLARS.map((p) => (
              <article key={p.num} className="pillar-row">
                <span className="pillar-row__num">{p.num}</span>
                <h3 className="pillar-row__title">{p.title}</h3>
                <p className="pillar-row__text">{p.text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Scene 6: Atmosphere Gallery */}
      <section id="atmosphere" className="atmo-section">
        <div className="wrap">
          <div className="atmo-head">
            <span className="eyebrow">06 · АТМОСФЕРА КОФЕЙНИ</span>
            <h2 className="editorial-h2 editorial-h2--light">
              Тепло, которое остаётся <em>после глотка</em>
            </h2>
            <p className="atmo-head__sub">
              Замедлиться посреди дня в ТЦ «Версаль» или зайти за десертом в «СолнцеМолл» — у нас одинаково уютно и с ноутбуком, и с друзьями.
            </p>
          </div>

          <div className="atmo-mosaic">
            {GALLERY.map((g) => (
              <figure key={g.id} className={`atmo-figure atmo-figure--${g.span}`} data-speed={g.speed}>
                <div className="atmo-figure__mask">
                  <Picture id={g.id} alt={g.alt} />
                </div>
                <figcaption className="atmo-figure__cap">{g.caption}</figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>

      {/* Full Interactive Menu */}
      <section id="full-menu" className="menu-section">
        <div className="wrap">
          <div className="menu-head">
            <div>
              <span className="eyebrow eyebrow--burgundy">АКТУАЛЬНОЕ МЕНЮ KOFEOS</span>
              <h2 className="editorial-h2">
                Выбирайте <em>настроение</em>
              </h2>
            </div>
            <div className="menu-head__right">
              <p className="menu-head__note">
                Все позиции готовятся при вас. Можно оформить заказ заранее в 2ГИС и забрать без ожидания.
              </p>
              <Magnetic>
                <a href={TWOGIS} target="_blank" rel="noreferrer" className="btn-pill btn-pill--primary">
                  Заказать заранее в 2ГИС
                </a>
              </Magnetic>
            </div>
          </div>

          <div className="menu-controls">
            <div className="menu-tabs" role="tablist" aria-label="Категории меню">
              {MENU.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  role="tab"
                  aria-selected={c.id === catId}
                  className={`menu-tab ${c.id === catId ? 'is-active' : ''}`}
                  onClick={() => {
                    setCatId(c.id);
                    setOnlyFit(false);
                  }}
                >
                  {c.title}
                </button>
              ))}
            </div>

            {(catId === 'coffee' || catId === 'nocoffee') && (
              <button
                type="button"
                className={`fit-toggle ${onlyFit ? 'is-active' : ''}`}
                onClick={() => setOnlyFit((v) => !v)}
                aria-pressed={onlyFit}
              >
                <span className="fit-toggle__dot" />
                Только фит-линейка
              </button>
            )}
          </div>

          <div className="menu-board" role="tabpanel">
            {filteredGroups.map((g, gi) => (
              <div key={g.title || gi} className="menu-group">
                <div className="menu-group__head">
                  {g.title && <h3 className="menu-group__title">{g.title}</h3>}
                  {g.cols && (
                    <div className="menu-group__cols" aria-hidden="true">
                      {g.cols.map((col) => (
                        <span key={col}>{col}</span>
                      ))}
                    </div>
                  )}
                </div>

                <ul className="menu-list">
                  {g.rows.map((r) => (
                    <li key={r.name} className="menu-row">
                      <div className="menu-row__main">
                        <span className="menu-row__name">
                          {r.name}
                          {r.fit && <span className="fit-badge">FIT</span>}
                        </span>
                        {r.note && <span className="menu-row__note">{r.note}</span>}
                      </div>
                      <div className={`menu-row__prices ${g.cols ? 'is-grid' : ''}`}>
                        {r.prices.map((p, pi) => (
                          <span key={pi} className="menu-row__price">
                            {p === '—' || p.includes('₽') ? p : `${p} ₽`}
                          </span>
                        ))}
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            ))}

            {activeCategory.footnote && <p className="menu-footnote">{activeCategory.footnote}</p>}
          </div>
        </div>
      </section>
    </div>
  );
}
