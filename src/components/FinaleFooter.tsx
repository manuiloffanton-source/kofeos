import { LOCATIONS, TWOGIS } from '../data/menu';
import { Magnetic } from './Magnetic';

type Props = {
  onJump: (target: string) => void;
};

export function FinaleSection({ onJump }: Props) {
  return (
    <section id="finale" className="scene-track scene-track--finale" aria-label="Адреса и контакты">
      <div className="finale-sticky">
        <div className="finale-panel">
          <span className="eyebrow">07 · ЖДЁМ В ГОСТИ · ИРКУТСК</span>
          <h2 className="finale-title">
            Загляните в <span className="finale-title__script">Kofeos</span>
          </h2>
          <p className="finale-sub">
            Сварим любимый напиток к вашему приходу или соберём сытный завтрак с собой.
          </p>

          <div className="locations-grid">
            {LOCATIONS.map((loc) => (
              <article key={loc.id} className="loc-card">
                <div className="loc-card__top">
                  <h3>{loc.mall}</h3>
                  <span className="loc-card__floor">{loc.floor}</span>
                </div>
                <p className="loc-card__addr">{loc.address}</p>
                <p className="loc-card__hours">{loc.hours}</p>
                <div className="loc-card__links">
                  <a href={loc.map} target="_blank" rel="noreferrer" className="link-inline link-inline--light">
                    Как добраться ↗
                  </a>
                  {loc.phone && (
                    <a href={`tel:${loc.phone.replace(/[^+\d]/g, '')}`} className="link-inline link-inline--muted">
                      {loc.phone}
                    </a>
                  )}
                </div>
              </article>
            ))}
          </div>

          <div className="finale-actions">
            <Magnetic>
              <a href={TWOGIS} target="_blank" rel="noreferrer" className="btn-pill btn-pill--primary">
                Заказать заранее в 2ГИС
              </a>
            </Magnetic>
            <Magnetic>
              <button type="button" className="btn-pill btn-pill--ghost" onClick={() => onJump('#full-menu')}>
                Посмотреть меню
              </button>
            </Magnetic>
          </div>
        </div>
      </div>
    </section>
  );
}

export function Footer({ onJump }: Props) {
  return (
    <footer className="site-footer">
      <div className="wrap site-footer__inner">
        <div className="site-footer__brand">
          <span className="site-footer__script">Hey, Kofeos</span>
          <p>Кофейни в Иркутске · ТЦ «Версаль» и ТРЦ «СолнцеМолл»</p>
        </div>

        <div className="site-footer__links">
          <button type="button" onClick={() => onJump('#hero')}>
            Вверх ↑
          </button>
          <button type="button" onClick={() => onJump('#full-menu')}>
            Меню
          </button>
          <button type="button" onClick={() => onJump('#atmosphere')}>
            Атмосфера
          </button>
          <a href={TWOGIS} target="_blank" rel="noreferrer">
            2ГИС ↗
          </a>
        </div>

        <div className="site-footer__meta">
          <span>© {new Date().getFullYear()} Kofeos</span>
          <span>С заботой, команда Kofeos</span>
        </div>
      </div>
    </footer>
  );
}
