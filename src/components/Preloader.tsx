import { useEffect, useRef } from 'react';
import gsap from 'gsap';

type Props = {
  reduced: boolean;
  onProgress: (v: number) => void;
  onDone: () => void;
};

export function Preloader({ reduced, onProgress, onDone }: Props) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const logoRef = useRef<HTMLDivElement>(null);
  const wordRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (reduced) {
      onProgress(1);
      onDone();
      return;
    }
    const obj = { intro: 0 };
    const tl = gsap.timeline({
      onComplete: () => onDone(),
    });

    tl.fromTo(
      logoRef.current,
      { clipPath: 'inset(0 100% 0 0)', opacity: 0.4 },
      { clipPath: 'inset(0 0% 0 0)', opacity: 1, duration: 0.85, ease: 'power3.inOut' },
      0.08,
    )
      .fromTo(
        wordRef.current,
        { yPercent: 110, opacity: 0 },
        { yPercent: 0, opacity: 1, duration: 0.7, ease: 'power3.out' },
        0.22,
      )
      .fromTo(
        barRef.current,
        { scaleX: 0 },
        { scaleX: 1, duration: 0.9, ease: 'power2.inOut' },
        0.1,
      )
      .to(
        wrapRef.current,
        {
          clipPath: 'polygon(0 0, 100% 0, 100% 0%, 0 0%)',
          duration: 0.85,
          ease: 'expo.inOut',
        },
        0.92,
      )
      .to(
        obj,
        {
          intro: 1,
          duration: 1.15,
          ease: 'power3.out',
          onUpdate: () => onProgress(obj.intro),
        },
        0.85,
      );

    return () => {
      tl.kill();
    };
  }, [reduced, onProgress, onDone]);

  if (reduced) return null;

  return (
    <div ref={wrapRef} className="preloader" aria-hidden="true">
      <div className="preloader__inner">
        <div ref={logoRef} className="preloader__mark">
          Hey, Kofeos
        </div>
        <div className="preloader__sub-mask">
          <div ref={wordRef} className="preloader__sub">
            ИРКУТСК · КОФЕЙНЯ · СПЕШЛТИ И АВТОРСКИЙ КОФЕ
          </div>
        </div>
        <div className="preloader__track">
          <div ref={barRef} className="preloader__bar" />
        </div>
      </div>
    </div>
  );
}
