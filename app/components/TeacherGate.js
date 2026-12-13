'use client';
import { createContext, useContext, useEffect, useRef, useState } from 'react';

const Context = createContext(null);
export const useTeacher = () => useContext(Context);

/* ───────────── أيقونات SVG خفيفة ───────────── */
const Icon = ({ children, ...p }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    {...p}
  >
    {children}
  </svg>
);
const UserIcon = () => (
  <Icon>
    <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
    <circle cx="12" cy="7" r="4" />
  </Icon>
);
const LockIcon = () => (
  <Icon>
    <rect x="3" y="11" width="18" height="11" rx="2" />
    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
  </Icon>
);
const EyeIcon = () => (
  <Icon>
    <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
    <circle cx="12" cy="12" r="3" />
  </Icon>
);
const EyeOffIcon = () => (
  <Icon>
    <path d="M9.88 9.88a3 3 0 1 0 4.24 4.24" />
    <path d="M10.73 5.08A10.4 10.4 0 0 1 12 5c7 0 10 7 10 7a13 13 0 0 1-1.67 2.68" />
    <path d="M6.61 6.61A13.5 13.5 0 0 0 2 12s3 7 10 7a9.7 9.7 0 0 0 5.39-1.61" />
    <path d="M2 2l20 20" />
  </Icon>
);
const ArrowLeft = () => (
  <Icon>
    <path d="M19 12H5" />
    <path d="m12 19-7-7 7-7" />
  </Icon>
);
const ArrowRight = () => (
  <Icon>
    <path d="M5 12h14" />
    <path d="m12 5 7 7-7 7" />
  </Icon>
);
const LogoutIcon = () => (
  <Icon>
    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
    <path d="m16 17 5-5-5-5" />
    <path d="M21 12H9" />
  </Icon>
);
const AlertIcon = () => (
  <Icon>
    <circle cx="12" cy="12" r="10" />
    <path d="M12 8v4" />
    <path d="M12 16h.01" />
  </Icon>
);

/* نجمة ثمانية (زخرفة هندسية) تدور ببطء في الخلفية */
const Star = ({ className }) => (
  <svg className={className} viewBox="0 0 200 200" aria-hidden="true">
    <g fill="none" stroke="currentColor" strokeWidth="1">
      <rect x="45" y="45" width="110" height="110" />
      <rect x="45" y="45" width="110" height="110" transform="rotate(45 100 100)" />
      <circle cx="100" cy="100" r="36" />
      <circle cx="100" cy="100" r="78" />
      <circle cx="100" cy="100" r="96" strokeDasharray="2 6" />
    </g>
  </svg>
);

/* جزيئات صاعدة بقيم ثابتة (حتى لا يختلف الخادم عن المتصفح) */
const PARTICLES = Array.from({ length: 22 }, (_, i) => ({
  x: (i * 37 + 11) % 100,
  s: 3 + ((i * 7) % 5),
  d: 10 + ((i * 5) % 10),
  dl: -((i * 2.3) % 16),
  sway: ((i % 2 ? 1 : -1) * (20 + ((i * 13) % 50))),
  gold: i % 4 === 0,
}));

function Backdrop() {
  return (
    <div className="tg-bg" aria-hidden="true">
      <span className="tg-aurora tg-a1" />
      <span className="tg-aurora tg-a2" />
      <span className="tg-aurora tg-a3" />
      <span className="tg-grid" />
      <Star className="tg-star tg-star-1" />
      <Star className="tg-star tg-star-2" />
      {PARTICLES.map((p, i) => (
        <span
          key={i}
          className={`tg-p${p.gold ? ' tg-p-gold' : ''}`}
          style={{
            '--x': `${p.x}%`,
            '--s': `${p.s}px`,
            '--d': `${p.d}s`,
            '--dl': `${p.dl}s`,
            '--sway': `${p.sway}px`,
          }}
        />
      ))}
    </div>
  );
}

function Logo({ small = false }) {
  return (
    <div className={`tg-logo${small ? ' tg-logo-sm' : ''}`}>
      <span className="tg-logo-glow" />
      <span className="tg-logo-orbit" />
      <span className="tg-logo-ring" />
      <img src="/hanan-logo.png" width="124" height="124" alt="شعار حنان" />
    </div>
  );
}

export default function TeacherGate({ children }) {
  const [account, setAccount] = useState(undefined);
  const [error, setError] = useState('');
  const [errorTick, setErrorTick] = useState(0);
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const cardRef = useRef(null);

  async function check() {
    try {
      const r = await fetch('/api/auth', { cache: 'no-store' });
      setAccount(r.ok ? await r.json() : null);
      if (r.status !== 401 && !r.ok) setError('تعذر تحميل الحساب.');
    } catch {
      setAccount(null);
      setError('تعذر الاتصال بالخادم.');
    }
  }

  useEffect(() => {
    check();
  }, []);

  async function login(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    const f = new FormData(e.currentTarget);
    try {
      const r = await fetch('/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: f.get('username'),
          password: f.get('password'),
        }),
      });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) throw Error(data.error || 'تعذر تسجيل الدخول.');
      await check();
    } catch (e) {
      setError(e.message);
      setErrorTick(t => t + 1);
    } finally {
      setBusy(false);
    }
  }

  async function logout() {
    if (!window.confirm('تسجيل الخروج؟ تأكد من حفظ التغييرات أولاً.')) return;
    try {
      const r = await fetch('/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'logout' }),
      });
      if (!r.ok) throw Error('تعذر تسجيل الخروج.');
      setAccount(null);
      window.location.assign('/');
    } catch (e) {
      setError(e.message);
    }
  }

  /* ميلان ثلاثي الأبعاد + بقعة ضوء تتبع الفأرة (للكمبيوتر فقط) */
  function onPointerMove(e) {
    const el = cardRef.current;
    if (!el || e.pointerType !== 'mouse') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    const y = (e.clientY - r.top) / r.height;
    el.style.setProperty('--mx', `${x * 100}%`);
    el.style.setProperty('--my', `${y * 100}%`);
    el.style.setProperty('--rx', `${(0.5 - y) * 3}deg`);
    el.style.setProperty('--ry', `${(x - 0.5) * 4}deg`);
  }
  function onPointerLeave() {
    const el = cardRef.current;
    if (!el) return;
    el.style.setProperty('--rx', '0deg');
    el.style.setProperty('--ry', '0deg');
  }

  /* ───────────── شاشة التحميل ───────────── */
  if (account === undefined)
    return (
      <div dir="rtl" className="tg-root">
        <Backdrop />
        <div className="tg-loading" role="status" aria-live="polite">
          <Logo small />
          <strong>جارٍ التحقق من الحساب</strong>
          <span className="tg-dots" aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
        </div>
        <style dangerouslySetInnerHTML={{ __html: css }} />
      </div>
    );

  /* ───────────── بعد تسجيل الدخول ───────────── */
  if (account) {
    const initial = String(account.name || '').trim().charAt(0) || '؟';
    return (
      <Context.Provider value={account}>
        <header dir="rtl" className="tg-bar">
          <div className="tg-bar-user">
            <span className="tg-avatar" aria-hidden="true">
              {initial}
            </span>
            <div className="tg-bar-text">
              <small>مرحباً بعودتك</small>
              <strong>{account.name}</strong>
            </div>
          </div>
          {error && (
            <span role="alert" className="tg-bar-error">
              {error}
            </span>
          )}
          <button type="button" onClick={logout} className="tg-logout" aria-label="تسجيل الخروج">
            <LogoutIcon />
            <span>تسجيل الخروج</span>
          </button>
        </header>
        {children}
        <style dangerouslySetInnerHTML={{ __html: css }} />
      </Context.Provider>
    );
  }

  /* ───────────── صفحة الدخول ───────────── */
  return (
    <div
      dir="rtl"
      className="tg-root"
      onPointerMove={onPointerMove}
      onPointerLeave={onPointerLeave}
    >
      <Backdrop />

      <section className="tg-card" ref={cardRef}>
        <div className="tg-brand">
          <span className="tg-brand-pattern" aria-hidden="true" />

          <div className="tg-in" style={{ '--i': 0 }}>
            <Logo />
          </div>
          <span className="tg-kicker tg-in" style={{ '--i': 1 }}>
            ثانوية حنان الأهلية للبنين
          </span>
          <h1 className="tg-title" style={{ '--i': 2 }}>
            دخول المعلم
          </h1>
          <p className="tg-sub tg-in" style={{ '--i': 3 }}>
            سجّل الدخول للمتابعة إلى لوحتك
          </p>

          <div className="tg-waves" aria-hidden="true">
            <div className="tg-wave tg-wave-1">
              <svg viewBox="0 0 1440 120" preserveAspectRatio="none">
                <path d="M0,64 C240,120 480,0 720,48 C960,96 1200,16 1440,64 L1440,120 L0,120Z" />
              </svg>
              <svg viewBox="0 0 1440 120" preserveAspectRatio="none">
                <path d="M0,64 C240,120 480,0 720,48 C960,96 1200,16 1440,64 L1440,120 L0,120Z" />
              </svg>
            </div>
            <div className="tg-wave tg-wave-2">
              <svg viewBox="0 0 1440 120" preserveAspectRatio="none">
                <path d="M0,80 C320,30 520,110 760,70 C1000,30 1180,100 1440,80 L1440,120 L0,120Z" />
              </svg>
              <svg viewBox="0 0 1440 120" preserveAspectRatio="none">
                <path d="M0,80 C320,30 520,110 760,70 C1000,30 1180,100 1440,80 L1440,120 L0,120Z" />
              </svg>
            </div>
          </div>
        </div>

        <form className="tg-form" onSubmit={login}>
          <div className="tg-form-head tg-in" style={{ '--i': 2 }}>
            <h2>
              أهلاً بك <span className="tg-hand" aria-hidden="true">👋</span>
            </h2>
            <p>أدخل بيانات حسابك للمتابعة</p>
          </div>

          <div className="tg-field tg-in" style={{ '--i': 3 }}>
            <label className="tg-label" htmlFor="tg-username">
              اسم المستخدم
            </label>
            <div className="tg-input">
              <span className="tg-ico">
                <UserIcon />
              </span>
              <input
                id="tg-username"
                name="username"
                autoComplete="username"
                required
                maxLength={64}
                placeholder="أدخل اسم المستخدم"
              />
            </div>
          </div>

          <div className="tg-field tg-in" style={{ '--i': 4 }}>
            <label className="tg-label" htmlFor="tg-password">
              كلمة المرور
            </label>
            <div className="tg-input">
              <span className="tg-ico">
                <LockIcon />
              </span>
              <input
                id="tg-password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                required
                maxLength={256}
                placeholder="أدخل كلمة المرور"
              />
              <button
                type="button"
                className="tg-eye"
                onClick={() => setShowPassword(v => !v)}
                aria-label={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                aria-pressed={showPassword}
              >
                <span key={showPassword ? 'off' : 'on'} className="tg-eye-swap">
                  {showPassword ? <EyeOffIcon /> : <EyeIcon />}
                </span>
              </button>
            </div>
          </div>

          {error && (
            <p role="alert" className="tg-error" key={errorTick}>
              <AlertIcon />
              <span>{error}</span>
            </p>
          )}

          <button className="tg-submit tg-in" style={{ '--i': 5 }} disabled={busy}>
            <span>{busy ? 'جارٍ تسجيل الدخول…' : 'تسجيل الدخول'}</span>
            {busy ? (
              <span className="tg-spinner" aria-hidden="true" />
            ) : (
              <span className="tg-arrow">
                <ArrowLeft />
              </span>
            )}
          </button>

          <a href="/" className="tg-back tg-in" style={{ '--i': 6 }}>
            <ArrowRight />
            العودة إلى حنان
          </a>
        </form>
      </section>

      <style dangerouslySetInnerHTML={{ __html: css }} />
    </div>
  );
}

/* ───────────── التنسيقات والحركات ───────────── */
const css = `
@import url('https://fonts.googleapis.com/css2?family=Tajawal:wght@400;500;700;800&display=swap');

@property --tg-ang { syntax: '<angle>'; inherits: false; initial-value: 0deg; }

.tg-root, .tg-bar {
  --g900:#04140f; --g700:#0f3d30; --g500:#1b7a60; --g400:#2aa181; --g300:#5fd0ac;
  --mint:#c9f2df; --gold:#e3bf62; --ink:#12352b; --muted:#5f7d72; --paper:#fbfdfb;
  --ease-out: cubic-bezier(.16,1,.3,1);
  font-family: 'Tajawal', Tahoma, Arial, sans-serif;
  -webkit-font-smoothing: antialiased;
}
.tg-root *, .tg-root *::before, .tg-root *::after,
.tg-bar *, .tg-bar *::before, .tg-bar *::after { box-sizing: border-box; }

/* ── الصفحة والخلفية ── */
.tg-root {
  position: relative;
  isolation: isolate;
  overflow: hidden;
  min-height: 100vh;
  min-height: 100dvh;
  width: 100%;
  margin: 0;
  box-sizing: border-box;
  display: grid;
  place-items: center;
  padding: clamp(16px, 4vw, 40px);
  padding-bottom: max(clamp(16px, 4vw, 40px), env(safe-area-inset-bottom));
  color: var(--ink);
  background:
    radial-gradient(120% 80% at 100% 0%, #135c47 0%, transparent 55%),
    radial-gradient(90% 70% at 0% 100%, #0e4a39 0%, transparent 60%),
    linear-gradient(160deg, #04140f, #0a2a21 45%, #0c3328);
}
.tg-bg { position: absolute; inset: 0; z-index: -1; overflow: hidden; pointer-events: none; }
.tg-aurora {
  position: absolute; border-radius: 50%;
  will-change: transform;
  animation: tg-drift 18s ease-in-out infinite alternate;
}
.tg-a1 { width: 60vmax; height: 60vmax; top: -25vmax; right: -15vmax;
  background: radial-gradient(circle, rgba(64,214,164,.32), transparent 62%); }
.tg-a2 { width: 50vmax; height: 50vmax; bottom: -22vmax; left: -14vmax;
  background: radial-gradient(circle, rgba(227,191,98,.16), transparent 60%);
  animation-duration: 22s; animation-delay: -6s; }
.tg-a3 { width: 36vmax; height: 36vmax; top: 30%; left: 35%;
  background: radial-gradient(circle, rgba(95,208,172,.14), transparent 60%);
  animation-duration: 26s; animation-delay: -12s; }
.tg-grid {
  position: absolute; inset: -56px;
  background-image:
    linear-gradient(rgba(255,255,255,.05) 1px, transparent 1px),
    linear-gradient(90deg, rgba(255,255,255,.05) 1px, transparent 1px);
  background-size: 56px 56px;
  -webkit-mask-image: radial-gradient(ellipse at center, #000 10%, transparent 70%);
          mask-image: radial-gradient(ellipse at center, #000 10%, transparent 70%);
  animation: tg-grid 24s linear infinite;
}
.tg-star { position: absolute; color: rgba(201,242,223,.10); animation: tg-spin 70s linear infinite; }
.tg-star-1 { width: 560px; top: -180px; left: -180px; }
.tg-star-2 { width: 320px; bottom: -100px; right: -90px; color: rgba(227,191,98,.13);
  animation-duration: 50s; animation-direction: reverse; }
.tg-p {
  position: absolute; bottom: -20px; left: var(--x);
  width: var(--s); height: var(--s); border-radius: 50%;
  background: rgba(201,242,223,.75);
  box-shadow: 0 0 12px rgba(95,208,172,.9);
  opacity: 0;
  animation: tg-rise var(--d) linear infinite;
  animation-delay: var(--dl);
}
.tg-p-gold { background: rgba(243,217,143,.85); box-shadow: 0 0 12px rgba(227,191,98,.9); }

/* ── البطاقة ── */
.tg-card {
  position: relative;
  width: min(1040px, 100%);
  display: grid;
  grid-template-columns: 1.05fr 1fr;
  border-radius: 32px;
  overflow: hidden;
  background: var(--paper);
  box-shadow: 0 40px 100px -20px rgba(0,0,0,.6), 0 0 0 1px rgba(255,255,255,.08);
  transform: perspective(1600px) rotateX(var(--rx, 0deg)) rotateY(var(--ry, 0deg));
  transition: transform .5s var(--ease-out);
  animation: tg-card-in 1s var(--ease-out) backwards;
}
/* بقعة ضوء تتبع الفأرة */
.tg-card::before {
  content: ''; position: absolute; inset: 0; z-index: 4; pointer-events: none;
  background: radial-gradient(520px circle at var(--mx, 50%) var(--my, 50%), rgba(95,208,172,.14), transparent 45%);
  opacity: 0; transition: opacity .4s;
}
.tg-card:hover::before { opacity: 1; }
/* إطار مضيء يدور حول البطاقة */
.tg-card::after {
  content: ''; position: absolute; inset: 0; z-index: 5; pointer-events: none;
  border-radius: inherit; padding: 2px;
  background: conic-gradient(from var(--tg-ang), transparent 0 62%, rgba(95,208,172,.95) 76%, rgba(227,191,98,.95) 86%, transparent 100%);
  -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
  -webkit-mask-composite: xor;
          mask-composite: exclude;
  animation: tg-ang 7s linear infinite;
}

/* ── الجانب التعريفي ── */
.tg-brand {
  position: relative;
  overflow: hidden;
  min-height: 620px;
  display: flex; flex-direction: column; align-items: center; justify-content: center;
  text-align: center;
  padding: 56px 44px 110px;
  color: #fff;
  background:
    radial-gradient(circle at 20% 15%, rgba(95,208,172,.35), transparent 45%),
    radial-gradient(circle at 85% 85%, rgba(227,191,98,.22), transparent 40%),
    linear-gradient(160deg, #0f4636, #0a2e24 60%, #08241c);
}
.tg-brand-pattern {
  position: absolute; inset: 0; opacity: .4;
  background-image: radial-gradient(rgba(255,255,255,.2) 1px, transparent 1.5px);
  background-size: 22px 22px;
  -webkit-mask-image: linear-gradient(180deg, #000, transparent 85%);
          mask-image: linear-gradient(180deg, #000, transparent 85%);
  animation: tg-pan 30s linear infinite;
}

.tg-logo {
  position: relative; width: 168px; height: 168px; margin: 0 auto 18px;
  display: grid; place-items: center;
  animation: tg-float 6s ease-in-out infinite;
}
.tg-logo-glow {
  position: absolute; inset: -18px; border-radius: 50%;
  background: radial-gradient(circle, rgba(95,208,172,.55), transparent 65%);
  animation: tg-pulse 3.2s ease-in-out infinite;
}
.tg-logo-ring {
  position: absolute; inset: 0; border-radius: 50%;
  background: conic-gradient(from 0deg, #5fd0ac, #e3bf62, transparent 40%, #5fd0ac 70%, #e3bf62);
  -webkit-mask: radial-gradient(farthest-side, transparent calc(100% - 4px), #000 calc(100% - 3px));
          mask: radial-gradient(farthest-side, transparent calc(100% - 4px), #000 calc(100% - 3px));
  animation: tg-spin 4s linear infinite;
}
.tg-logo-orbit {
  position: absolute; inset: -14px; border-radius: 50%;
  border: 1px dashed rgba(201,242,223,.3);
  animation: tg-spin 16s linear infinite reverse;
}
.tg-logo-orbit::before, .tg-logo-orbit::after {
  content: ''; position: absolute; border-radius: 50%;
}
.tg-logo-orbit::before {
  top: -5px; left: 50%; width: 10px; height: 10px; margin-left: -5px;
  background: var(--gold); box-shadow: 0 0 14px var(--gold);
}
.tg-logo-orbit::after {
  bottom: 18%; right: -3px; width: 7px; height: 7px;
  background: var(--g300); box-shadow: 0 0 12px var(--g300);
}
.tg-logo img {
  position: relative; z-index: 1;
  width: 124px; height: 124px; object-fit: contain;
  border-radius: 50%; background: #fff; padding: 8px;
  box-shadow: 0 16px 40px rgba(0,0,0,.35);
}

.tg-kicker {
  position: relative;
  display: inline-flex; align-items: center; gap: 8px;
  padding: 6px 16px; border-radius: 999px;
  background: rgba(255,255,255,.08); border: 1px solid rgba(255,255,255,.15);
  color: var(--mint); font-size: 15px; font-weight: 500;
}
.tg-kicker::before {
  content: ''; width: 8px; height: 8px; border-radius: 50%;
  background: var(--g300);
  animation: tg-ping 2s ease-out infinite;
}
.tg-title {
  position: relative;
  margin: 16px 0 6px;
  font-size: clamp(42px, 4.8vw, 66px);
  font-weight: 800;
  line-height: 1.2;
  background: linear-gradient(100deg, #fff 25%, #c9f2df 40%, #f3d98f 50%, #c9f2df 60%, #fff 75%);
  background-size: 250% 100%;
  -webkit-background-clip: text; background-clip: text;
  color: transparent;
  animation-name: tg-up, tg-shine;
  animation-duration: .8s, 5s;
  animation-timing-function: var(--ease-out), linear;
  animation-iteration-count: 1, infinite;
  animation-fill-mode: backwards, none;
  animation-delay: calc(var(--i, 0) * 90ms + 250ms), 0s;
}
.tg-sub { position: relative; margin: 0; color: rgba(230,245,238,.8); font-size: clamp(16px, 1.6vw, 20px); }

/* أمواج متحركة أسفل الجانب التعريفي */
.tg-waves { position: absolute; left: 0; right: 0; bottom: -1px; height: 90px; pointer-events: none; direction: ltr; overflow: hidden; }
.tg-wave { position: absolute; top: 0; bottom: 0; left: 0; width: 200%; display: flex; }
.tg-wave svg { width: 50%; height: 100%; display: block; }
.tg-wave-1 { animation: tg-wave 14s linear infinite; }
.tg-wave-1 path { fill: rgba(95,208,172,.16); }
.tg-wave-2 { animation: tg-wave 9s linear infinite reverse; top: 22px; }
.tg-wave-2 path { fill: rgba(255,255,255,.07); }

/* ── النموذج ── */
.tg-form {
  position: relative;
  display: flex; flex-direction: column; justify-content: center;
  gap: 20px;
  padding: 56px 48px;
  background: var(--paper);
}
.tg-form-head h2 { margin: 0 0 4px; font-size: 32px; font-weight: 800; color: var(--ink); line-height: 1.3; }
.tg-form-head p { margin: 0; color: var(--muted); font-size: 17px; }
.tg-hand { display: inline-block; transform-origin: 70% 70%; animation: tg-hand 2.6s ease-in-out infinite; }

.tg-field { display: block; }
.tg-label {
  display: block; margin-bottom: 8px;
  font-weight: 700; font-size: 16px; color: #28473d;
  transition: color .2s;
}
.tg-field:focus-within .tg-label { color: var(--g500); }
.tg-input {
  position: relative;
  display: flex; align-items: center; gap: 12px;
  height: 64px; padding: 0 9px;
  background: #f1f7f4;
  border: 1.5px solid #e2ece7;
  border-radius: 18px;
  transition: background .25s, border-color .25s, box-shadow .25s, transform .25s var(--ease-out);
}
.tg-input::after {
  content: ''; position: absolute; left: 18px; right: 18px; bottom: -1.5px; height: 2px; border-radius: 2px;
  background: linear-gradient(90deg, var(--gold), var(--g400), var(--gold));
  transform: scaleX(0); transition: transform .45s var(--ease-out);
}
.tg-input:focus-within {
  background: #fff; border-color: var(--g400);
  box-shadow: 0 0 0 5px rgba(42,161,129,.13), 0 14px 30px -12px rgba(21,84,67,.35);
  transform: translateY(-2px);
}
.tg-input:focus-within::after { transform: scaleX(1); }
.tg-ico {
  flex: none; width: 46px; height: 46px; display: grid; place-items: center;
  border-radius: 14px; background: #fff; color: #4f7a6c;
  box-shadow: 0 2px 8px rgba(16,60,47,.08);
  transition: background .3s, color .3s, transform .4s var(--ease-out);
}
.tg-ico svg { width: 21px; height: 21px; }
.tg-input:focus-within .tg-ico {
  background: linear-gradient(135deg, var(--g500), var(--g400)); color: #fff;
  transform: rotate(-8deg) scale(1.06);
}
.tg-input input {
  flex: 1; min-width: 0; height: 100%;
  border: 0; outline: 0; background: transparent;
  font: inherit; font-size: 18px; color: var(--ink);
}
.tg-input input::placeholder { color: #9db1a9; transition: opacity .2s; }
.tg-input input:focus::placeholder { opacity: .45; }
.tg-input input:-webkit-autofill {
  -webkit-box-shadow: 0 0 0 100px #fff inset;
  -webkit-text-fill-color: var(--ink);
}
.tg-eye {
  flex: none; width: 46px; height: 46px; display: grid; place-items: center;
  border: 0; border-radius: 13px; background: transparent; color: var(--muted);
  cursor: pointer; transition: background .2s, color .2s;
}
.tg-eye svg { width: 21px; height: 21px; display: block; }
.tg-eye-swap { display: block; animation: tg-pop .35s var(--ease-out); }
.tg-eye:active { transform: scale(.9); }

.tg-error {
  display: flex; align-items: center; gap: 10px; margin: 0;
  padding: 12px 14px; border-radius: 14px;
  background: #fff4f0; border: 1px solid #f6d3c4; color: #a3401a;
  font-size: 15px; line-height: 1.6;
  animation: tg-shake .55s cubic-bezier(.36,.07,.19,.97);
}
.tg-error svg { flex: none; width: 20px; height: 20px; }

.tg-submit {
  position: relative; overflow: hidden;
  width: 100%; height: 64px; margin-top: 4px;
  display: flex; align-items: center; justify-content: center; gap: 12px;
  border: 0; border-radius: 18px; cursor: pointer;
  font: inherit; font-size: 21px; font-weight: 800; color: #fff;
  background: linear-gradient(135deg, #2aa181, #187a61 45%, #0f4f3e);
  background-size: 200% 200%; background-position: 0% 50%;
  box-shadow: 0 18px 34px -14px rgba(21,107,84,.8), inset 0 1px 0 rgba(255,255,255,.22);
  transition: transform .25s var(--ease-out), box-shadow .25s, background-position .6s;
}
.tg-submit::before {
  content: ''; position: absolute; top: 0; bottom: 0; left: 0; width: 35%;
  background: linear-gradient(100deg, transparent, rgba(255,255,255,.38), transparent);
  transform: translateX(-150%) skewX(-20deg);
  animation: tg-sweep 3.4s ease-in-out infinite 1.4s;
}
.tg-submit > span { position: relative; }
.tg-arrow { display: grid; place-items: center; transition: transform .3s var(--ease-out); }
.tg-arrow svg { width: 24px; height: 24px; }
.tg-submit:active:not(:disabled) { transform: scale(.98); }
.tg-submit:disabled { cursor: progress; opacity: .85; }
.tg-spinner {
  width: 22px; height: 22px; border-radius: 50%;
  border: 3px solid rgba(255,255,255,.35); border-top-color: #fff;
  animation: tg-spin .8s linear infinite;
}

.tg-back {
  align-self: center;
  display: inline-flex; align-items: center; gap: 8px;
  padding: 8px 16px; border-radius: 999px;
  color: #3d6a5b; text-decoration: none; font-weight: 700; font-size: 16px;
  transition: background .25s, color .25s;
}
.tg-back svg { width: 18px; height: 18px; transition: transform .3s var(--ease-out); }

/* تأثيرات المرور بالفأرة فقط على الأجهزة التي تدعمها */
@media (hover: hover) {
  .tg-input:hover:not(:focus-within) { background: #ecf4f0; border-color: #d3e3db; }
  .tg-eye:hover { background: rgba(42,161,129,.1); color: var(--g500); }
  .tg-submit:hover:not(:disabled) {
    transform: translateY(-3px);
    background-position: 100% 50%;
    box-shadow: 0 24px 44px -14px rgba(21,107,84,.9), inset 0 1px 0 rgba(255,255,255,.22);
  }
  .tg-submit:hover:not(:disabled) .tg-arrow { transform: translateX(-6px); }
  .tg-back:hover { background: #eaf3ee; color: #0f4636; }
  .tg-back:hover svg { transform: translateX(5px); }
  .tg-logout:hover { background: #fff1ec; border-color: #f3cdbd; color: #a3401a; }
  .tg-logout:hover svg { transform: scaleX(-1) translateX(3px); }
}
.tg-root :focus-visible, .tg-bar :focus-visible { outline: 3px solid var(--gold); outline-offset: 3px; }
.tg-input input:focus-visible { outline: none; }

/* دخول العناصر بالتتابع */
.tg-in {
  animation: tg-up .8s var(--ease-out) backwards;
  animation-delay: calc(var(--i, 0) * 90ms + 250ms);
}

/* ── شاشة التحميل ── */
.tg-loading {
  display: flex; flex-direction: column; align-items: center; gap: 10px;
  padding: 40px 48px; border-radius: 30px; text-align: center; color: #fff;
  background: rgba(255,255,255,.06); border: 1px solid rgba(255,255,255,.12);
  -webkit-backdrop-filter: blur(14px); backdrop-filter: blur(14px);
  box-shadow: 0 30px 80px rgba(0,0,0,.35);
  animation: tg-card-in .8s var(--ease-out) backwards;
}
.tg-loading strong { font-size: 22px; font-weight: 700; }
.tg-logo-sm { width: 120px; height: 120px; margin-bottom: 10px; }
.tg-logo-sm img { width: 88px; height: 88px; }
.tg-dots { display: inline-flex; gap: 7px; }
.tg-dots i { width: 9px; height: 9px; border-radius: 50%; background: var(--g300); animation: tg-bounce 1.2s ease-in-out infinite; }
.tg-dots i:nth-child(2) { animation-delay: .15s; background: var(--mint); }
.tg-dots i:nth-child(3) { animation-delay: .3s; background: var(--gold); }

/* ── شريط المعلم بعد الدخول ── */
.tg-bar {
  position: relative;
  display: flex; align-items: center; justify-content: space-between; gap: 12px;
  padding: 10px clamp(14px, 4vw, 48px);
  background: linear-gradient(90deg, #eef6f1, #f8fbf9 50%, #eef6f1);
  color: #205e49;
  border-bottom: 1px solid #dce9e2;
  animation: tg-bar-in .6s var(--ease-out) backwards;
}
.tg-bar::after {
  content: ''; position: absolute; left: 0; right: 0; bottom: -1px; height: 2px;
  background: linear-gradient(90deg, transparent, var(--g400), var(--gold), var(--g400), transparent);
  background-size: 200% 100%;
  animation: tg-line 4s linear infinite;
}
.tg-bar-user { display: flex; align-items: center; gap: 12px; min-width: 0; }
.tg-avatar {
  position: relative; flex: none;
  width: 42px; height: 42px; border-radius: 50%;
  display: grid; place-items: center;
  font-weight: 800; font-size: 19px; color: #fff;
  background: linear-gradient(135deg, var(--g400), var(--g700));
  box-shadow: 0 6px 16px -6px rgba(15,61,48,.6);
}
.tg-avatar::after {
  content: ''; position: absolute; inset: -4px; border-radius: 50%;
  border: 2px solid var(--g300); opacity: 0;
  animation: tg-ring 2.6s ease-out infinite;
}
.tg-bar-text { display: flex; flex-direction: column; line-height: 1.3; min-width: 0; }
.tg-bar-text small { color: #6c8b80; font-size: 13px; }
.tg-bar-text strong { font-size: 17px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.tg-bar-error { color: #a3401a; font-size: 14px; animation: tg-shake .55s; }
.tg-logout {
  flex: none;
  display: inline-flex; align-items: center; gap: 8px;
  padding: 9px 14px; border-radius: 12px;
  border: 1px solid #d6e5dd; background: #fff; color: #205e49;
  font: inherit; font-size: 15px; font-weight: 700; cursor: pointer;
  transition: background .2s, color .2s, border-color .2s;
}
.tg-logout svg { width: 18px; height: 18px; transform: scaleX(-1); transition: transform .3s var(--ease-out); }

/* ── الكيفريمات ── */
@keyframes tg-drift { 0% { transform: translate3d(0,0,0) scale(1); } 50% { transform: translate3d(-4vmax,3vmax,0) scale(1.08); } 100% { transform: translate3d(3vmax,-2vmax,0) scale(.95); } }
@keyframes tg-grid { to { transform: translate3d(56px,56px,0); } }
@keyframes tg-spin { to { transform: rotate(360deg); } }
@keyframes tg-rise {
  0% { transform: translate3d(0,0,0); opacity: 0; }
  10% { opacity: .9; }
  85% { opacity: .5; }
  100% { transform: translate3d(var(--sway), -110vh, 0); opacity: 0; }
}
@keyframes tg-card-in { from { opacity: 0; transform: perspective(1600px) translateY(40px) rotateX(8deg) scale(.96); } }
@keyframes tg-ang { to { --tg-ang: 360deg; } }
@keyframes tg-pan { to { background-position: 220px 220px; } }
@keyframes tg-float { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-10px); } }
@keyframes tg-pulse { 0%, 100% { transform: scale(.92); opacity: .65; } 50% { transform: scale(1.08); opacity: 1; } }
@keyframes tg-ping { 0% { box-shadow: 0 0 0 0 rgba(95,208,172,.75); } 80%, 100% { box-shadow: 0 0 0 9px rgba(95,208,172,0); } }
@keyframes tg-shine { from { background-position: 100% 0; } to { background-position: 0% 0; } }
@keyframes tg-wave { from { transform: translateX(0); } to { transform: translateX(-50%); } }
@keyframes tg-up { from { opacity: 0; transform: translate3d(0,24px,0); filter: blur(6px); } }
@keyframes tg-hand { 0%, 60%, 100% { transform: rotate(0); } 10%, 30% { transform: rotate(16deg); } 20%, 40% { transform: rotate(-10deg); } }
@keyframes tg-pop { from { opacity: 0; transform: scale(.4) rotate(-30deg); } }
@keyframes tg-shake { 10%, 90% { transform: translateX(-2px); } 20%, 80% { transform: translateX(4px); } 30%, 50%, 70% { transform: translateX(-7px); } 40%, 60% { transform: translateX(7px); } }
@keyframes tg-sweep { 0% { transform: translateX(-150%) skewX(-20deg); } 45%, 100% { transform: translateX(400%) skewX(-20deg); } }
@keyframes tg-bounce { 0%, 80%, 100% { transform: translateY(0); opacity: .5; } 40% { transform: translateY(-9px); opacity: 1; } }
@keyframes tg-bar-in { from { opacity: 0; transform: translateY(-100%); } }
@keyframes tg-line { from { background-position: 200% 0; } to { background-position: 0 0; } }
@keyframes tg-ring { 0% { transform: scale(.9); opacity: .8; } 100% { transform: scale(1.35); opacity: 0; } }

/* ── تابلت وموبايل ── */
@media (max-width: 860px) {
  .tg-root { padding: 18px; }
  .tg-card { grid-template-columns: 1fr; width: min(560px, 100%); border-radius: 28px; }
  .tg-brand { min-height: 0; padding: 40px 24px 84px; }
  .tg-logo { width: 128px; height: 128px; margin-bottom: 12px; }
  .tg-logo img { width: 94px; height: 94px; }
  .tg-title { font-size: 40px; margin-top: 12px; }
  .tg-waves { height: 70px; }
  .tg-wave-2 { top: 18px; }
  .tg-wave-2 path { fill: var(--paper); }
  .tg-form { padding: 10px 26px 30px; gap: 18px; }
  .tg-form-head h2 { font-size: 26px; }
  .tg-star-1 { width: 360px; top: -120px; left: -140px; }
  .tg-star-2 { width: 220px; }
}
@media (max-width: 480px) {
  .tg-root { padding: 12px; padding-bottom: max(12px, env(safe-area-inset-bottom)); }
  .tg-card { border-radius: 24px; }
  .tg-brand { padding: 30px 18px 72px; }
  .tg-logo { width: 108px; height: 108px; }
  .tg-logo img { width: 80px; height: 80px; }
  .tg-kicker { font-size: 13px; padding: 5px 12px; }
  .tg-title { font-size: 34px; }
  .tg-sub { font-size: 15px; }
  .tg-form { padding: 6px 18px 24px; gap: 16px; }
  .tg-form-head h2 { font-size: 23px; }
  .tg-form-head p { font-size: 15px; }
  .tg-input { height: 58px; border-radius: 16px; }
  .tg-ico, .tg-eye { width: 42px; height: 42px; }
  .tg-input input { font-size: 17px; }
  .tg-submit { height: 58px; font-size: 19px; border-radius: 16px; }
  .tg-p:nth-child(2n) { display: none; }
  .tg-logout span { display: none; }
  .tg-logout { padding: 10px; }
  .tg-loading { padding: 32px 28px; }
}

/* احترام إعداد تقليل الحركة */
@media (prefers-reduced-motion: reduce) {
  .tg-root *, .tg-root *::before, .tg-root *::after,
  .tg-bar, .tg-bar *, .tg-bar *::before, .tg-bar *::after {
    animation: none !important;
    transition: none !important;
  }
  .tg-card { transform: none !important; }
  .tg-p { display: none; }
}
`;
