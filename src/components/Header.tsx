import { useState } from 'react';
import { TWOGIS } from '../data/menu';
import { Magnetic } from './Magnetic';

type Props = {
  darkInk: boolean;
  hidden?: boolean;
  onJump: (target: string) => void;
};

const LINKS = [
  { id: '#about', label: 'О нас' },
  { id: '#explode', label: 'Состав' },
  { id: '#menu-3d', label: 'Витрина' },
  { id: '#full-menu', label: 'Меню' },
  { id: '#atmosphere', label: 'Атмосфера' },
  { id: '#finale', label: 'Адреса' },
];

export function Header({ darkInk, hidden = false, onJump }: Props) {
  const [open, setOpen] = useState(false);

  const handleNav = (id: string) => {
    setOpen(false);
    onJump(id);
  };

  return (
    <>
      <header className={`site-header ${darkInk ? 'is-dark-ink' : ''} ${hidden && !open ? 'is-hidden' : ''}`}>
        <a
          href="#hero"
          className="brand-mark"
          onClick={(e) => {
            e.preventDefault();
            handleNav('#hero');
          }}
          aria-label="Kofeos — в начало"
        >
          <span className="brand-mark__script">Kofeos</span>
          <span className="brand-mark__city">Иркутск</span>
        </a>

        <nav className="site-nav" aria-label="Навигация по сайту">
          {LINKS.map((l) => (
            <a
              key={l.id}
              href={l.id}
              className="site-nav__link"
              onClick={(e) => {
                e.preventDefault();
                handleNav(l.id);
              }}
            >
              <span>{l.label}</span>
            </a>
          ))}
        </nav>

        <div className="site-header__actions">
          <Magnetic>
            <a
              href={TWOGIS}
              target="_blank"
              rel="noreferrer"
              className="btn-pill btn-pill--header"
              data-cursor="order"
            >
              <span className="btn-pill__dot" />
              Заказать заранее
            </a>
          </Magnetic>
          <button
            type="button"
            className={`burger ${open ? 'is-open' : ''}`}
            aria-label={open ? 'Закрыть меню' : 'Открыть меню'}
            aria-expanded={open}
            onClick={() => setOpen((v) => !v)}
          >
            <span />
            <span />
          </button>
        </div>
      </header>

      <div className={`mobile-drawer ${open ? 'is-open' : ''}`} aria-hidden={!open}>
        <div className="mobile-drawer__nav">
          {LINKS.map((l, idx) => (
            <a
              key={l.id}
              href={l.id}
              className="mobile-drawer__link"
              onClick={(e) => {
                e.preventDefault();
                handleNav(l.id);
              }}
            >
              <span className="mobile-drawer__idx">0{idx + 1}</span>
              <span>{l.label}</span>
            </a>
          ))}
        </div>
        <div className="mobile-drawer__foot">
          <p>ТЦ «Версаль» · ул. Академическая, 31</p>
          <p>ТРЦ «СолнцеМолл» · ул. Байкальская, 265в</p>
          <a href={TWOGIS} target="_blank" rel="noreferrer" className="btn-pill btn-pill--primary">
            Заказать заранее в 2ГИС
          </a>
        </div>
      </div>
    </>
  );
}
