'use client';

import Link from 'next/link';
import { useRef } from 'react';

/* أيقونات SVG (بدون إيموجي) */
const svgProps = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
};

const sections = [
  {
    href: '/teacher',
    title: 'أنا معلّم',
    description: 'تقييم طلاب الشعبة',
    icon: (
      <svg {...svgProps}>
        <path d="M12 20h9" />
        <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" />
      </svg>
    ),
    className: 'teacher-entry',
  },
  {
    href: '/computer',
    title: 'أنا من قسم الحاسبات',
    description: 'متابعة الإنجاز وتنزيل التقارير',
    icon: (
      <svg {...svgProps}>
        <rect x="2" y="3" width="20" height="14" rx="2" />
        <path d="M8 21h8M12 17v4" />
        <path d="m7 13 3-3 2 2 4-4" />
      </svg>
    ),
    className: 'computer-entry',
  },
];

/* رسومات الخلفية: منحنى جيبي، حلقة بنزين، ذرّة */
const SKY_SVG = {
  graph: (
    <svg viewBox="0 0 120 80" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
      <path d="M8 40h106M14 74V6" />
      <path className="sky-draw" pathLength="1" d="M14 40 C24 8 34 8 44 40 S64 72 74 40 S94 8 104 40" />
    </svg>
  ),
  benzene: (
    <svg viewBox="0 0 100 100" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round">
      <path d="M50 12 L83 31 L83 69 L50 88 L17 69 L17 31 Z" />
      <circle cx="50" cy="50" r="21" />
      <path d="M50 12V2M83 31l8.6-5M83 69l8.6 5M50 88v10M17 69l-8.6 5M17 31l-8.6-5" />
    </svg>
  ),
  atom: (
    <svg className="sky-spin" viewBox="0 0 100 100" fill="none" stroke="currentColor" strokeWidth="2">
      <ellipse cx="50" cy="50" rx="44" ry="15" />
      <ellipse cx="50" cy="50" rx="44" ry="15" transform="rotate(60 50 50)" />
      <ellipse cx="50" cy="50" rx="44" ry="15" transform="rotate(120 50 50)" />
      <circle cx="50" cy="50" r="5" fill="currentColor" />
    </svg>
  ),
};

/* رموز الخلفية: رياضيات، كيمياء، حاسوب، عربي
   x / y مواقع بالنسبة المئوية، s الحجم، m = تُخفى على الموبايل */
const SKY = [
  { t: 'x² + y² = r²', k: 'math', x: 6, y: 16, s: 22 },
  { t: '∫₀¹ x² dx = ⅓', k: 'math', x: 58, y: 8, s: 20, m: 1 },
  { t: 'π', k: 'math', x: 91, y: 30, s: 66 },
  { t: '√2 ≈ 1.414', k: 'math', x: 36, y: 91, s: 18, m: 1 },
  { t: 'Σ', k: 'math', x: 47, y: 34, s: 54, m: 1 },
  { t: 'e^(iπ) + 1 = 0', k: 'math', x: 9, y: 60, s: 19 },
  { t: 'sin²θ + cos²θ = 1', k: 'math', x: 68, y: 86, s: 18 },
  { t: '∞', k: 'math', x: 27, y: 7, s: 46 },
  { svg: 'graph', k: 'math', x: 82, y: 54, s: 130, m: 1 },
  { t: 'H₂O', k: 'chem', x: 82, y: 11, s: 30 },
  { t: '2H₂ + O₂ → 2H₂O', k: 'chem', x: 40, y: 54, s: 19, m: 1 },
  { t: 'C₆H₁₂O₆', k: 'chem', x: 17, y: 85, s: 22 },
  { t: 'NaCl', k: 'chem', x: 94, y: 73, s: 22, m: 1 },
  { t: 'pH = 7', k: 'chem', x: 3, y: 38, s: 20, m: 1 },
  { svg: 'benzene', k: 'chem', x: 66, y: 31, s: 92 },
  { svg: 'atom', k: 'chem', x: 22, y: 29, s: 100, m: 1 },
  { t: 'CO₂', k: 'chem', x: 52, y: 72, s: 24 },
  { t: '</>', k: 'code', x: 89, y: 91, s: 30 },
  { t: '01001000', k: 'code', x: 63, y: 19, s: 16, m: 1 },
  { t: '{ }', k: 'code', x: 3, y: 92, s: 32 },
  { t: 'if (x > 0) { … }', k: 'code', x: 25, y: 47, s: 17, m: 1 },
  { t: 'for i in range(10):', k: 'code', x: 75, y: 65, s: 16, m: 1 },
  { t: 'ض', k: 'ar', x: 44, y: 15, s: 74 },
  { t: 'ع', k: 'ar', x: 97, y: 47, s: 60, m: 1 },
  { t: 'أ ب ت ث', k: 'ar', x: 31, y: 73, s: 30 },
  { t: 'الفاعلُ مرفوعٌ', k: 'ar', x: 73, y: 45, s: 26, m: 1 },
  { t: 'إنّ وأخواتها', k: 'ar', x: 11, y: 73, s: 26, m: 1 },
  { t: 'ق', k: 'ar', x: 57, y: 95, s: 56 },
  { t: 'كان وأخواتها', k: 'ar', x: 84, y: 3, s: 24, m: 1 },
].map((g, i) => ({
  ...g,
  d: 9 + ((i * 7) % 8),
  dl: -((i * 1.7) % 9),
  r: (i % 2 ? 1 : -1) * (3 + (i % 5)),
  z: 0.4 + ((i * 3) % 7) / 6,
  o: g.k === 'ar' ? 0.09 : g.svg ? 0.12 : 0.13,
  in: 200 + ((i * 113) % 1400),
}));

const TICKER = [
  'a² + b² = c²',
  'H₂SO₄',
  'F = m · a',
  'ض ظ ع غ',
  '01101000',
  'CH₄ + 2O₂ → CO₂ + 2H₂O',
  "f′(x) = 2x",
  'print("حنان")',
  'النحو · الصرف · البلاغة',
  'E = mc²',
  'log₂ 1024 = 10',
  'NaOH + HCl → NaCl + H₂O',
];

export default function HomePage() {
  const rootRef = useRef(null);
  const frame = useRef(0);

  /* الخلفية تتحرك قليلاً مع الفأرة (على الكمبيوتر فقط) */
  function onPointerMove(e) {
    if (e.pointerType !== 'mouse') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const { clientX, clientY } = e;
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      const el = rootRef.current;
      if (!el) return;
      el.style.setProperty('--px', ((clientX / window.innerWidth - 0.5) * -26).toFixed(2));
      el.style.setProperty('--py', ((clientY / window.innerHeight - 0.5) * -26).toFixed(2));
      el.style.setProperty('--mx', `${clientX}px`);
      el.style.setProperty('--my', `${clientY + window.scrollY}px`);
    });
  }
  function onPointerLeave() {
    const el = rootRef.current;
    if (!el) return;
    el.style.setProperty('--px', '0');
    el.style.setProperty('--py', '0');
  }

  return (
    <div
      ref={rootRef}
      className="hanan-landing"
      dir="rtl"
      lang="ar"
      onPointerMove={onPointerMove}
      onPointerLeave={onPointerLeave}
      style={{ minHeight: '100vh', backgroundColor: '#0b2118', color: '#f8f8ee' }}
    >
      {/* ───── الخلفية المتحركة ───── */}
      <div className="hanan-sky" aria-hidden="true">
        <div className="sky-grid" />
        <div className="sky-spot" />
        {SKY.map((g, i) => (
          <span
            key={i}
            className={`sky-item${g.m ? ' sky-hide-sm' : ''}`}
            style={{
              '--x': `${g.x}%`,
              '--y': `${g.y}%`,
              '--z': g.z,
              '--in': `${g.in}ms`,
            }}
          >
            <span
              className={`sky-glyph sky-${g.k}`}
              style={{
                '--s': g.s,
                '--d': `${g.d}s`,
                '--dl': `${g.dl}s`,
                '--r': `${g.r}deg`,
                '--o': g.o,
              }}
            >
              {g.svg ? SKY_SVG[g.svg] : g.t}
            </span>
          </span>
        ))}
        <div className="sky-ticker">
          <div className="sky-ticker-track">
            {[...TICKER, ...TICKER].map((t, i) => (
              <span key={i}>{t}</span>
            ))}
          </div>
        </div>
      </div>

      <header className="hanan-header">
        <div className="hanan-brand">
          <img src="/hanan-logo.png" alt="" width={56} height={46} />
          <span>مدرسة حنان الأهلية</span>
        </div>

        <details className="developer-menu">
          <summary>
            <svg className="dev-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="m16 18 6-6-6-6" />
              <path d="m8 6-6 6 6 6" />
            </svg>
            عن المطوّر
          </summary>

          <div className="developer-profile">
            <h2>أحمد نوزاد</h2>
            <p className="developer-role">متخصص في مجال البرمجيات</p>
            <p>
              طوّرت منصة حنان لخدمة المدرسة. إذا واجهتكم مشكلة في استخدام
              المنصة أو عندكم اقتراح لتطويرها، تواصلوا وياي على تيليجرام.
            </p>
            <a
              className="developer-contact"
              href="https://t.me/Ahmaddnawzad"
              target="_blank"
              rel="noopener noreferrer"
            >
              راسلني على تيليجرام <bdi>@Ahmaddnawzad</bdi>
            </a>
          </div>
        </details>
      </header>

      <main className="hanan-hero">
        <section className="hero-copy" aria-labelledby="hanan-title">
          <div className="hero-intro">
            <p className="hero-label">منصة المتابعة الأسبوعية</p>
            <h1 id="hanan-title">
              متابعة{' '}
              <span className="title-mark">
                الطلاب
                <svg viewBox="0 0 200 20" aria-hidden="true">
                  <path pathLength="1" d="M196 12 C140 3 70 4 4 13" />
                </svg>
              </span>
            </h1>
            <p className="hero-description">
              قيّم طلاب الشعبة، تابع تقدّمهم، وجهّز تقاريرهم الأسبوعية.
            </p>
          </div>

          <nav className="hanan-entries" aria-label="أقسام المنصة">
            {sections.map(section => {
              const cardContent = (
                <>
                  <span className="entry-top" aria-hidden="true">
                    <span className="entry-icon">{section.icon}</span>
                    <span className="entry-arrow">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M19 12H5" />
                        <path d="m12 19-7-7 7-7" />
                      </svg>
                    </span>
                  </span>
                  <strong>{section.title}</strong>
                  <small>{section.description}</small>
                </>
              );

              const className = `hanan-entry ${section.className}`;

              if (section.href === '/computer') {
                return (
                  <a key={section.href} href="/computer?unlock=1" className={className}>
                    {cardContent}
                  </a>
                );
              }

              return (
                <Link key={section.href} href={section.href} className={className}>
                  {cardContent}
                </Link>
              );
            })}
          </nav>
        </section>

        <div className="hanan-scene" aria-hidden="true">
          <div className="scene-glow" />
          <div className="scene-ring ring-outer" />
          <div className="scene-ring ring-inner" />
          <div className="scene-orbit"><i /></div>
          <div className="scene-orbit orbit-second"><i /></div>

          {/* رموز المواد تدور حول الشعار */}
          <div className="scene-subjects">
            <span className="subject s-math"><b>π</b></span>
            <span className="subject s-chem"><b>H₂O</b></span>
            <span className="subject s-code"><b>{'</>'}</b></span>
            <span className="subject s-ar"><b>ض</b></span>
          </div>

          <span className="scene-star star-top">
            <svg viewBox="0 0 24 24"><path d="M12 0C12 7 17 12 24 12C17 12 12 17 12 24C12 17 7 12 0 12C7 12 12 7 12 0Z" /></svg>
          </span>
          <span className="scene-star star-bottom">
            <svg viewBox="0 0 24 24"><path d="M12 0C12 7 17 12 24 12C17 12 12 17 12 24C12 17 7 12 0 12C7 12 12 7 12 0Z" /></svg>
          </span>

          <div className="scene-logo">
            <img
              src="/hanan-logo.png"
              alt=""
              width={240}
              height={195}
              fetchPriority="high"
              style={{
                display: 'block',
                width: '100%',
                maxWidth: 240,
                height: 'auto',
                marginInline: 'auto',
              }}
            />
          </div>
        </div>
      </main>

      <style jsx>{`
        @import url('https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800;900&family=Amiri:wght@700&display=swap');

        .hanan-landing {
          --gold: #f2cc78;
          --ink: #f8f8ee;
          --muted: #bed0c4;
          --sky: #8fe3b0;
          --gutter: clamp(18px, 5vw, 64px);
          --ease-out: cubic-bezier(.16, 1, .3, 1);
          position: relative;
          overflow-x: clip;
          font-family: Cairo, Tahoma, sans-serif;
          background-image:
            radial-gradient(ellipse at 23% 42%, #214f37, transparent 53%),
            radial-gradient(ellipse at 90% 10%, #173f2d, transparent 45%),
            linear-gradient(130deg, #0b2118, #102e22 53%, #081b14);
        }

        .hanan-landing,
        .hanan-landing :global(*) {
          box-sizing: border-box;
        }

        /* ───────── الخلفية المتحركة ───────── */
        .hanan-sky {
          position: absolute;
          inset: 0;
          z-index: 0;
          overflow: hidden;
          pointer-events: none;
          user-select: none;
          color: var(--sky);
        }

        .sky-grid {
          position: absolute;
          inset: -48px;
          background-image:
            linear-gradient(#8fe3b00b 1px, transparent 1px),
            linear-gradient(90deg, #8fe3b00b 1px, transparent 1px);
          background-size: 48px 48px;
          -webkit-mask-image: radial-gradient(ellipse 70% 60% at 50% 45%, #000 15%, transparent 75%);
          mask-image: radial-gradient(ellipse 70% 60% at 50% 45%, #000 15%, transparent 75%);
          animation: sky-grid 30s linear infinite;
        }

        .sky-spot {
          position: absolute;
          inset: 0;
          background: radial-gradient(520px circle at var(--mx, 72%) var(--my, 38%), #49c07f14, transparent 62%);
        }

        .sky-item {
          position: absolute;
          left: var(--x);
          top: var(--y);
          transform: translate(
            calc(-50% + var(--px, 0) * var(--z) * 1px),
            calc(-50% + var(--py, 0) * var(--z) * 1px)
          );
          transition: transform 1s var(--ease-out);
          animation: sky-in 2s ease-out both;
          animation-delay: var(--in);
        }

        .sky-glyph {
          display: block;
          opacity: var(--o);
          font-size: calc(var(--s) * var(--k, 1) * 1px);
          line-height: 1;
          white-space: nowrap;
          animation:
            sky-float var(--d) ease-in-out var(--dl) infinite alternate,
            sky-breathe calc(var(--d) * 1.4) ease-in-out var(--dl) infinite alternate;
        }

        .sky-math,
        .sky-chem,
        .sky-code {
          direction: ltr;
          unicode-bidi: isolate;
        }

        .sky-math {
          font-family: 'Cambria Math', 'Times New Roman', serif;
          font-style: italic;
        }

        .sky-chem {
          font-family: Cairo, sans-serif;
          font-weight: 700;
        }

        .sky-code {
          font-family: Consolas, 'Courier New', monospace;
        }

        .sky-ar {
          font-family: Amiri, 'Traditional Arabic', serif;
          font-weight: 700;
        }

        .sky-glyph :global(svg) {
          display: block;
          width: calc(var(--s) * var(--k, 1) * 1px);
          height: auto;
        }

        .sky-glyph :global(.sky-draw) {
          stroke-dasharray: 1;
          stroke-dashoffset: 1;
          animation: sky-draw 8s ease-in-out infinite;
        }

        .sky-glyph :global(.sky-spin) {
          animation: sky-spin 40s linear infinite;
        }

        .sky-ticker {
          position: absolute;
          left: 0;
          right: 0;
          bottom: 14px;
          direction: ltr;
          overflow: hidden;
          opacity: .1;
          -webkit-mask-image: linear-gradient(90deg, transparent, #000 15%, #000 85%, transparent);
          mask-image: linear-gradient(90deg, transparent, #000 15%, #000 85%, transparent);
        }

        .sky-ticker-track {
          display: flex;
          width: max-content;
          animation: sky-ticker 70s linear infinite;
        }

        .sky-ticker-track span {
          padding-inline: 30px;
          font-family: Consolas, 'Courier New', monospace;
          font-size: 15px;
          white-space: nowrap;
          unicode-bidi: isolate;
        }

        /* ───────── الهيدر ───────── */
        .hanan-header,
        .hanan-hero {
          position: relative;
          width: min(100%, 1320px);
          margin-inline: auto;
          padding-inline: var(--gutter);
        }

        .hanan-header {
          z-index: 3;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          padding-block: 20px;
          border-bottom: 1px solid #e2efd51a;
          animation: hanan-drop 700ms var(--ease-out) both;
        }

        .hanan-header::after {
          content: '';
          position: absolute;
          inset-inline: var(--gutter);
          bottom: -1px;
          height: 1px;
          background: linear-gradient(90deg, transparent, var(--gold), transparent);
          background-size: 40% 100%;
          background-repeat: no-repeat;
          animation: hanan-scan 6s ease-in-out infinite;
          opacity: .6;
        }

        .hanan-brand {
          display: flex;
          align-items: center;
          gap: 10px;
          font-size: clamp(12px, 2vw, 16px);
          font-weight: 800;
        }

        .hanan-brand img {
          flex-shrink: 0;
          object-fit: contain;
        }

        .developer-menu {
          position: relative;
          flex-shrink: 0;
        }

        .developer-menu summary {
          display: inline-flex;
          align-items: center;
          gap: 7px;
          cursor: pointer;
          list-style: none;
          padding: 8px 13px;
          border: 1px solid #e3f1dd33;
          border-radius: 100px;
          background: #eef9e70d;
          font-size: 12px;
          font-weight: 700;
          transition: border-color 200ms ease, color 200ms ease, background 200ms ease;
        }

        .dev-icon {
          width: 15px;
          height: 15px;
          color: var(--gold);
        }

        .developer-menu summary::-webkit-details-marker {
          display: none;
        }

        .developer-menu[open] summary {
          border-color: var(--gold);
          color: var(--gold);
        }

        .developer-profile {
          position: absolute;
          inset-inline-end: 0;
          top: calc(100% + 12px);
          width: min(330px, calc(100vw - 2 * var(--gutter)));
          padding: 20px;
          border: 1px solid #dfebd7;
          border-radius: 18px;
          background: #fbfcf5;
          color: #183c29;
          box-shadow: 0 18px 55px #0006;
        }

        .developer-menu[open] .developer-profile {
          animation: hanan-pop 320ms var(--ease-out) both;
        }

        .developer-profile h2 {
          margin: 0;
          font-size: 22px;
        }

        .developer-profile p {
          margin: 8px 0 0;
          font-size: 14px;
          line-height: 1.85;
        }

        .developer-role {
          color: #2c6b47;
          font-weight: 800;
        }

        .developer-contact {
          display: flex;
          flex-wrap: wrap;
          justify-content: space-between;
          gap: 4px 12px;
          margin-top: 16px;
          padding: 9px 12px;
          border-radius: 9px;
          background: #215c3a;
          color: white;
          font-size: 13px;
          font-weight: 700;
          text-decoration: none;
          transition: background 200ms ease;
        }

        /* ───────── القسم الرئيسي ───────── */
        .hanan-hero {
          z-index: 1;
          display: grid;
          grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr);
          align-items: center;
          gap: clamp(20px, 4vw, 60px);
          min-height: min(660px, calc(100vh - 87px));
          padding-block: 36px 64px;
        }

        .hero-intro > * {
          animation: hanan-rise 800ms var(--ease-out) both;
        }

        .hero-intro > :nth-child(2) { animation-delay: 120ms; }
        .hero-intro > :nth-child(3) { animation-delay: 240ms; }

        .hero-label {
          display: inline-flex;
          align-items: center;
          gap: 10px;
          margin: 0 0 14px;
          color: var(--gold);
          font-size: 13px;
          font-weight: 800;
        }

        .hero-label::before {
          content: '';
          width: 28px;
          height: 1px;
          background: currentColor;
          transform-origin: right;
          animation: hanan-line 900ms 300ms var(--ease-out) both;
        }

        .hero-copy h1 {
          margin: 0;
          font-size: clamp(42px, 6.6vw, 88px);
          font-weight: 900;
          line-height: 1.25;
        }

        .hero-copy h1 .title-mark {
          position: relative;
          display: inline-block;
          color: var(--gold);
          background: linear-gradient(100deg, #f2cc78 30%, #fff3cf 50%, #f2cc78 70%);
          background-size: 250% 100%;
          -webkit-background-clip: text;
          background-clip: text;
          -webkit-text-fill-color: transparent;
          animation: hanan-shine 6s linear infinite;
        }

        .title-mark svg {
          position: absolute;
          left: 0;
          right: 0;
          bottom: -.04em;
          width: 100%;
          height: auto;
          overflow: visible;
        }

        .title-mark path {
          fill: none;
          stroke: var(--gold);
          stroke-width: 4;
          stroke-linecap: round;
          stroke-dasharray: 1;
          stroke-dashoffset: 1;
          opacity: .75;
          animation: hanan-draw 1.1s 700ms cubic-bezier(.65, 0, .35, 1) forwards;
        }

        .hero-description {
          max-width: 42ch;
          margin: 18px 0 28px;
          color: var(--muted);
          font-size: clamp(15px, 1.7vw, 19px);
          line-height: 1.9;
        }

        /* ───────── بطاقات الدخول ───────── */
        .hanan-entries {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 14px;
        }

        .hanan-entries :global(.hanan-entry) {
          --accent: #c4eed2;
          --icon-bg: #bfebce1a;
          position: relative;
          isolation: isolate;
          overflow: hidden;
          display: grid;
          align-content: start;
          gap: 5px;
          min-height: 148px;
          padding: 17px;
          border: 1px solid #b5e4c744;
          border-radius: 18px;
          background: linear-gradient(145deg, #2a5941, #173d2d);
          color: var(--ink);
          text-decoration: none;
          box-shadow: 0 14px 32px #0002;
          animation: hanan-rise 800ms 380ms var(--ease-out) both;
          transition: translate 250ms var(--ease-out), border-color 200ms ease,
            box-shadow 250ms ease;
        }

        .hanan-entries :global(.computer-entry) {
          --accent: #f5d991;
          --icon-bg: #f5d99120;
          border-color: #f0cb754d;
          background: linear-gradient(145deg, #414831, #283828);
          animation-delay: 500ms;
        }

        .hanan-entries :global(.hanan-entry)::before {
          content: '';
          position: absolute;
          z-index: -1;
          inset: 0;
          background: linear-gradient(115deg, transparent 20%, #fff3 48%, transparent 76%);
          transform: translateX(110%);
          transition: transform 650ms ease;
        }

        .hanan-entries :global(.hanan-entry)::after {
          content: '';
          position: absolute;
          z-index: -1;
          width: 140px;
          height: 140px;
          inset-inline-start: -50px;
          bottom: -70px;
          border-radius: 50%;
          background: radial-gradient(circle, var(--accent), transparent 70%);
          opacity: .1;
          animation: hanan-card-glow 5s ease-in-out infinite;
        }

        .entry-top {
          display: flex;
          align-items: center;
          justify-content: space-between;
          margin-bottom: 6px;
          color: var(--accent);
        }

        .entry-icon {
          display: grid;
          place-items: center;
          width: 42px;
          height: 42px;
          border-radius: 12px;
          background: var(--icon-bg);
          transition: transform 350ms var(--ease-out);
        }

        .entry-icon :global(svg) {
          width: 21px;
          height: 21px;
        }

        .entry-arrow {
          display: grid;
          place-items: center;
          transition: transform 250ms var(--ease-out);
        }

        .entry-arrow svg {
          width: 22px;
          height: 22px;
        }

        .hanan-entries strong {
          font-size: 16px;
          font-weight: 800;
        }

        .hanan-entries small {
          color: #e1ecdf;
          font-size: 12px;
          line-height: 1.7;
        }

        @media (hover: hover) {
          .hanan-entries :global(.hanan-entry:hover) {
            translate: 0 -6px;
            border-color: var(--accent);
            box-shadow: 0 22px 40px #0005;
          }

          .hanan-entries :global(.hanan-entry:hover)::before {
            transform: translateX(-110%);
          }

          .hanan-entries :global(.hanan-entry:hover) .entry-arrow {
            transform: translateX(-6px);
          }

          .hanan-entries :global(.hanan-entry:hover) .entry-icon {
            transform: rotate(-8deg) scale(1.08);
          }

          .developer-menu summary:hover {
            border-color: #f2cc7888;
            background: #eef9e714;
          }

          .developer-contact:hover {
            background: #1a4b2f;
          }
        }

        .hanan-landing :global(a:focus-visible),
        .hanan-landing summary:focus-visible {
          outline: 3px solid var(--gold);
          outline-offset: 4px;
        }

        /* ───────── المشهد حول الشعار ───────── */
        .hanan-scene {
          position: relative;
          isolation: isolate;
          display: grid;
          place-items: center;
          width: min(100%, 370px);
          aspect-ratio: 1;
          margin-inline: auto;
          pointer-events: none;
          translate: calc(var(--px, 0) * -0.5px) calc(var(--py, 0) * -0.5px);
          transition: translate 1s var(--ease-out);
          animation: hanan-zoom 1s 150ms var(--ease-out) both;
        }

        .scene-glow,
        .scene-ring,
        .scene-orbit,
        .scene-subjects {
          position: absolute;
          border-radius: 50%;
        }

        .scene-glow {
          inset: 0;
          z-index: -2;
          background: radial-gradient(circle, #f6ce7450, #adc57927 43%, transparent 70%);
          animation: hanan-glow 5s ease-in-out infinite;
        }

        .ring-outer {
          inset: 4%;
          border: 1px dashed #eac56a47;
          animation: hanan-spin 80s linear infinite;
        }

        .ring-inner {
          inset: 12%;
          border: 1px solid #eac56a64;
        }

        .scene-orbit {
          inset: 12%;
          animation: hanan-orbit 14s linear infinite;
        }

        .scene-orbit i {
          position: absolute;
          top: 0;
          left: 50%;
          width: 8px;
          height: 8px;
          border-radius: 50%;
          background: #ffe6a2;
          box-shadow: 0 0 15px 3px #ffe6a2a0;
          transform: translate(-50%, -50%);
        }

        .orbit-second {
          animation: hanan-orbit 19s -6s linear infinite reverse;
        }

        .orbit-second i {
          width: 5px;
          height: 5px;
          background: #c4f0ca;
          box-shadow: 0 0 12px 2px #c4f0ca99;
        }

        .scene-subjects {
          inset: 4%;
          z-index: 2;
          animation: hanan-spin 40s linear infinite;
        }

        .subject {
          position: absolute;
          width: 46px;
          height: 46px;
          margin: -23px;
          display: grid;
          place-items: center;
          border-radius: 50%;
          border: 1px solid #eac56a55;
          background: #0f2c20e6;
          box-shadow: 0 10px 22px #0006, inset 0 0 0 4px #eac56a0d;
          color: var(--gold);
        }

        .subject b {
          display: inline-block;
          direction: ltr;
          font-size: 14px;
          font-weight: 800;
          animation: hanan-spin 40s linear infinite reverse;
        }

        .s-math { top: 0; left: 50%; }
        .s-chem { top: 50%; left: 100%; }
        .s-code { top: 100%; left: 50%; }
        .s-ar { top: 50%; left: 0; }

        .s-chem,
        .s-code {
          color: #c4f0ca;
          border-color: #c4f0ca44;
        }

        .s-math b {
          font-family: 'Cambria Math', 'Times New Roman', serif;
          font-style: italic;
          font-size: 22px;
        }

        .s-ar b {
          font-family: Amiri, 'Traditional Arabic', serif;
          font-size: 22px;
        }

        .s-code b {
          font-family: Consolas, 'Courier New', monospace;
          font-size: 13px;
        }

        .scene-star {
          position: absolute;
          width: clamp(14px, 3vw, 24px);
          color: var(--gold);
          animation: hanan-star 3s ease-in-out infinite;
        }

        .scene-star svg {
          display: block;
          width: 100%;
          height: auto;
          fill: currentColor;
          filter: drop-shadow(0 0 6px #f2cc7899);
        }

        .star-top {
          top: 15%;
          right: 16%;
        }

        .star-bottom {
          bottom: 17%;
          left: 13%;
          width: 15px;
          animation-duration: 4s;
          animation-delay: -1.5s;
        }

        .scene-logo {
          z-index: 1;
          width: min(72%, 240px);
          animation: hanan-float 4s ease-in-out infinite;
        }

        .scene-logo img {
          filter: drop-shadow(0 16px 23px #08140b9c);
        }

        /* ───────── الحركات ───────── */
        @keyframes hanan-rise {
          from { opacity: 0; transform: translateY(22px); filter: blur(4px); }
          to { opacity: 1; transform: translateY(0); filter: blur(0); }
        }

        @keyframes hanan-drop {
          from { opacity: 0; transform: translateY(-16px); }
          to { opacity: 1; transform: translateY(0); }
        }

        @keyframes hanan-pop {
          from { opacity: 0; transform: translateY(-8px) scale(.96); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }

        @keyframes hanan-zoom {
          from { opacity: 0; transform: scale(.86); }
          to { opacity: 1; transform: scale(1); }
        }

        @keyframes hanan-line {
          from { transform: scaleX(0); }
          to { transform: scaleX(1); }
        }

        @keyframes hanan-draw {
          to { stroke-dashoffset: 0; }
        }

        @keyframes hanan-shine {
          from { background-position: 100% 0; }
          to { background-position: 0% 0; }
        }

        @keyframes hanan-scan {
          0% { background-position: 120% 0; }
          100% { background-position: -20% 0; }
        }

        @keyframes hanan-float {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-8px); }
        }

        @keyframes hanan-glow {
          0%, 100% { opacity: .75; }
          50% { opacity: 1; }
        }

        @keyframes hanan-card-glow {
          0%, 100% { opacity: .08; transform: scale(1); }
          50% { opacity: .18; transform: scale(1.15); }
        }

        @keyframes hanan-spin {
          to { transform: rotate(360deg); }
        }

        @keyframes hanan-orbit {
          from { transform: rotate(-105deg); }
          to { transform: rotate(255deg); }
        }

        @keyframes hanan-star {
          0%, 100% { opacity: .55; transform: translateY(0) scale(.85) rotate(0); }
          50% { opacity: 1; transform: translateY(-5px) scale(1.18) rotate(45deg); }
        }

        @keyframes sky-in {
          from { opacity: 0; }
          to { opacity: 1; }
        }

        @keyframes sky-float {
          from { transform: translateY(12px) rotate(calc(var(--r) * -1)); }
          to { transform: translateY(-14px) rotate(var(--r)); }
        }

        @keyframes sky-breathe {
          from { opacity: var(--o); }
          to { opacity: calc(var(--o) * .4); }
        }

        @keyframes sky-draw {
          0% { stroke-dashoffset: 1; }
          45%, 70% { stroke-dashoffset: 0; }
          100% { stroke-dashoffset: -1; }
        }

        @keyframes sky-spin {
          to { transform: rotate(360deg); }
        }

        @keyframes sky-grid {
          to { transform: translate3d(48px, 48px, 0); }
        }

        @keyframes sky-ticker {
          to { transform: translateX(-50%); }
        }

        /* ───────── موبايل ───────── */
        @media (max-width: 760px) {
          .hanan-header { padding-block: 14px; }
          .hanan-brand img { width: 40px; height: 34px; }

          .hanan-hero {
            grid-template-columns: minmax(0, 1fr);
            gap: 16px;
            min-height: auto;
            padding-block: 22px 56px;
          }

          .hanan-scene {
            grid-row: 1;
            width: min(64vw, 250px);
          }

          .subject {
            width: 36px;
            height: 36px;
            margin: -18px;
          }

          .subject b { font-size: 11px; }
          .s-math b, .s-ar b { font-size: 17px; }
          .s-code b { font-size: 10px; }

          .hero-intro { text-align: center; }
          .hero-description { margin: 12px auto 22px; }
          .hanan-entries { max-width: 540px; margin-inline: auto; }

          .hanan-landing { --k: .72; }
          .sky-hide-sm { display: none; }
          .sky-ticker-track span { font-size: 13px; padding-inline: 20px; }
        }

        @media (max-width: 440px) {
          .hanan-entries { grid-template-columns: 1fr; }
          .hanan-entries :global(.hanan-entry) { min-height: 108px; }
          .developer-menu { position: static; }

          .developer-profile {
            inset-inline-end: var(--gutter);
            top: calc(100% + 8px);
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .hanan-landing :global(*),
          .hanan-landing :global(*)::before,
          .hanan-landing :global(*)::after {
            animation: none !important;
            transition: none !important;
          }

          .title-mark path { stroke-dashoffset: 0; }
          .hanan-scene { translate: none; }
          .sky-item { transform: translate(-50%, -50%); }
          .hanan-entries :global(.hanan-entry:hover) { translate: none; }
          .hanan-entries :global(.hanan-entry)::before { display: none; }
          .hanan-entries :global(.hanan-entry:hover) .entry-arrow { transform: none; }
        }
      `}</style>
    </div>
  );
}
