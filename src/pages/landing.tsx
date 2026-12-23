import { useCallback, useEffect, useRef, useState } from 'react';
import { Scene, type FreeArea } from '../scene/engine';
import { SPECIES } from '../scene/species';
import { stageFor } from '../lib/growth';
import { useInstall, type InstallView } from '../lib/install';
import { useLang, useT } from '../lib/i18n';
import { backend, type Profile } from '../lib/backend';
import { markTeaserSeen } from '../lib/christmas';
import { lastReleased, type Release } from '../lib/releases';
import { navigate } from '../lib/route';
import LangSwitch from '../components/LangSwitch';
import InstallDialog from '../components/InstallDialog';
import { DownloadButtons } from '../components/Downloads';
import ChristmasTeaser from '../components/ChristmasTeaser';
import Garland from '../components/Garland';
import LandingEvents, { ChristmasPill, hasEvents, useEventsLabel } from './landing-events';
import LandingShowcase from './landing-showcase';
import LandingUpdates, { LatestUpdate, useUpdateScroll } from './landing-updates';

// The tree on the landing page grows a stage at a time, the way notes grow yours.
const STEPS = [60, 250, 700, 1800, 4000];
const STEP_MS = 2800;
// a few of the brightest trees, and the newest; one is picked for each visit
const SHOWN = ['sakura', 'jacaranda', 'poinciana', 'maple', 'oak', 'coconut'];
// the card on the Christmas teaser, for a visitor: their tree as it might be, with a cover
const DEMO_POINTS = 1340;

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * What the admin has released (src/lib/releases.ts), for a visitor: what this browser saw the
 * last time someone signed in on it, then what the database says (it lets visitors read it once
 * supabase/migrations/20261201000003_public_releases.sql has been run; until then it keeps the
 * first answer).
 */
function useReleased(): Release[] {
  const [released, setReleased] = useState<Release[]>(lastReleased);
  useEffect(() => {
    let live = true;
    backend.released().then(
      (list) => live && setReleased(list),
      () => {}, // can't ask: keep what this browser saw
    );
    return () => {
      live = false;
    };
  }, []);
  return released;
}

/**
 * Where the tree can stand clear of the card and the navigation bar: beside the card on a wide
 * screen, under it on a phone. (The bar is fixed at the top of the window, over the hero.)
 */
function freeAreaFor(box: HTMLElement, card: HTMLElement, nav: HTMLElement): FreeArea {
  const b = box.getBoundingClientRect();
  const r = card.getBoundingClientRect();
  const gap = 12;
  const below = nav.getBoundingClientRect().bottom + gap;
  if ((r.left + r.right) / 2 - b.left < b.width * 0.4) return { left: r.right - b.left + gap, right: b.width, top: below };
  return { left: 0, right: b.width, top: Math.max(below, r.bottom - b.top + gap) };
}

/**
 * The first page a visitor sees: what Rooted is, Try now, and the downloads. `tree` and `hour` come
 * from ?tree= and ?hour= (as in the app), so a picture of the page looks the same every time.
 */
export default function Landing({ onStart, tree, hour }: { onStart(door: 'signup' | 'signin'): void; tree?: string; hour?: number }) {
  const t = useT();
  const install = useInstall();
  const [installHelp, setInstallHelp] = useState<InstallView | null>(null);
  // what's been released: the Christmas event's and Starlight's cards, and the update notices about them
  const released = useReleased();
  const revealed = released.includes('christmas_event');
  const starlight = released.includes('starlight');
  // the update notices (src/pages/landing-updates.tsx) open the scroll from Menu → Updates
  const updates = useUpdateScroll(released);
  const lang = useLang();
  const eventsLabel = useEventsLabel();
  const [species] = useState(() => tree ?? SHOWN[Math.floor(Math.random() * SHOWN.length)]);
  // the Christmas special's teaser, from the hero card and Upcoming events (src/pages/landing-events.tsx)
  const [teaser, setTeaser] = useState(false);
  const teaserOpener = useRef<HTMLElement | null>(null);
  const openTeaser = useCallback(() => {
    teaserOpener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    markTeaserSeen(); // seen here, so it doesn't open by itself again once they've planted a tree
    setTeaser(true);
  }, []);
  const closeTeaser = useCallback(() => {
    setTeaser(false);
    teaserOpener.current?.focus({ preventScroll: true });
  }, []);
  const demo: Profile = {
    id: 'landing',
    display_name: lang === 'tl' ? 'Ikaw' : 'You',
    is_admin: false,
    points: DEMO_POINTS,
    entry_count: 0,
    last_entry_at: null,
    created_at: '',
    tree: species,
    avatar: null,
  };
  const [step, setStep] = useState(reduced ? STEPS.length - 1 : 0);
  const heroRef = useRef<HTMLElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const scene = useRef<Scene | null>(null);
  const navRef = useRef<HTMLElement>(null);
  const howRef = useRef<HTMLElement>(null);
  const whyRef = useRef<HTMLElement>(null);
  // on a phone the links fold into a menu under the bar
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setMenuOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [menuOpen]);

  const behavior: ScrollBehavior = reduced ? 'auto' : 'smooth';
  /** Close the menu, then do what the link says. */
  const pick = (then: () => void) => () => {
    setMenuOpen(false);
    then();
  };

  useEffect(() => {
    const s = new Scene(canvasRef.current!, { points: STEPS[reduced ? STEPS.length - 1 : 0], seed: 'landing', species, hour });
    // the page's colours follow the sky, as in the app
    s.onPeriod = (p) => (document.documentElement.dataset.period = p);
    scene.current = s;
    const hero = heroRef.current!;
    const card = cardRef.current!;
    const nav = navRef.current!;
    const ro = new ResizeObserver(() => {
      s.resize(hero.clientWidth, hero.clientHeight);
      s.setFreeArea(freeAreaFor(hero, card, nav));
    });
    ro.observe(hero);
    ro.observe(card);
    ro.observe(nav);
    return () => {
      ro.disconnect();
      s.destroy();
      scene.current = null;
    };
  }, []);

  // grow a stage every few seconds, with a sparkle, until it's a grown tree
  useEffect(() => {
    if (step >= STEPS.length - 1) return;
    const timer = setTimeout(() => {
      const next = step + 1;
      const s = scene.current;
      if (s) {
        s.state = { ...s.state, points: STEPS[next] };
        s.burst(18);
      }
      setStep(next);
    }, STEP_MS);
    return () => clearTimeout(timer);
  }, [step]);

  function download(view: InstallView) {
    if (install.promptsFor(view)) void install.prompt();
    else setInstallHelp(view);
  }

  const actions = (
    <>
      <div className="landing-actions">
        <button className="btn btn-primary" onClick={() => onStart('signup')}>
          {t.tryNow}
        </button>
      </div>
      <DownloadButtons install={install} onPick={download} />
    </>
  );

  return (
    <div className="landing">
      <header ref={navRef} className="landing-nav">
        <div className="px-panel landing-bar">
          {/* in the Christmas season, a garland with lights hangs from the bar */}
          <Garland />
          <button type="button" className="landing-brand" aria-label={t.backToTop} onClick={pick(() => window.scrollTo({ top: 0, behavior }))}>
            <img src="/icons/icon-192.png" alt="" width={30} height={30} />
            <span aria-hidden="true">Rooted</span>
          </button>
          <nav id="landing-links" className={`landing-links ${menuOpen ? 'is-open' : ''}`} aria-label={t.mainNav}>
            {/* the screenshots section (src/pages/landing-showcase.tsx) */}
            <button type="button" className="landing-link" onClick={pick(() => document.getElementById('see-it')?.scrollIntoView({ behavior }))}>
              {t.screenshotsNav}
            </button>
            <button type="button" className="landing-link" onClick={pick(() => howRef.current?.scrollIntoView({ behavior }))}>
              {t.howItWorks}
            </button>
            <button type="button" className="landing-link" onClick={pick(() => whyRef.current?.scrollIntoView({ behavior }))}>
              {t.whyRooted}
            </button>
            <button type="button" className="landing-link" onClick={pick(() => navigate('developer'))}>
              {t.developerMenu}
            </button>
            <button type="button" className="landing-link landing-link-signin" onClick={pick(() => onStart('signin'))}>
              {t.signIn}
            </button>
          </nav>
          <LangSwitch className="landing-lang" />
          <button type="button" className="btn btn-primary btn-small landing-nav-try" onClick={() => onStart('signup')}>
            {t.tryNow}
          </button>
          <button
            type="button"
            className="btn btn-small landing-menu-btn"
            aria-expanded={menuOpen}
            aria-controls="landing-links"
            onClick={() => setMenuOpen((open) => !open)}
          >
            {t.menu}
          </button>
        </div>
      </header>
      {menuOpen && <div className="landing-scrim" onClick={() => setMenuOpen(false)} />}

      <section ref={heroRef} className="landing-hero" aria-labelledby="landing-title">
        <canvas ref={canvasRef} className="landing-scene" aria-hidden="true" />
        <div ref={cardRef} className="px-panel snowcap landing-card">
          <LatestUpdate onOpen={updates.open} released={released} />
          <ChristmasPill
            onOpen={revealed ? () => document.getElementById('events')?.scrollIntoView({ behavior }) : openTeaser}
            revealed={revealed}
          />
          <h1 id="landing-title" className="brand-title landing-title">
            Rooted
          </h1>
          <p className="landing-tagline">{t.tagline}</p>
          <p className="muted">{t.landingLead}</p>
          {actions}
          {install.installed && <p className="muted small">{t.landingInstalled}</p>}
          <p className="small landing-signin">
            <span className="muted">{t.haveTree}</span>{' '}
            <button type="button" className="link" onClick={() => onStart('signin')}>
              {t.signIn}
            </button>
            <span className="muted" aria-hidden="true">
              {' '}
              ·{' '}
            </span>
            <button type="button" className="link" onClick={() => howRef.current?.scrollIntoView({ behavior })}>
              {t.howItWorks} ↓
            </button>
          </p>
        </div>
        <p className="tag landing-stage" aria-live="polite">
          {t.landingStage(t.stages[stageFor(STEPS[step]).index])}
        </p>
      </section>

      <div className="landing-body">
        <LandingShowcase />
        <section ref={howRef} className="landing-section" aria-labelledby="how-title">
          <h2 id="how-title" className="landing-h2">
            {t.howItWorks}
          </h2>
          <ol className="landing-grid landing-steps">
            {t.landingSteps.map((s, i) => (
              <li key={i} className="px-panel landing-item">
                <span className="landing-num" aria-hidden="true">
                  {i + 1}
                </span>
                <h3 className="landing-h3">{s.title}</h3>
                <p className="muted">{s.body}</p>
              </li>
            ))}
          </ol>
        </section>

        <section ref={whyRef} className="landing-section" aria-labelledby="why-title">
          <h2 id="why-title" className="landing-h2">
            {t.landingWhy}
          </h2>
          <ul className="landing-grid landing-features">
            {t.landingFeatures(SPECIES.length).map((f, i) => (
              <li key={i} className="px-panel landing-item">
                <h3 className="landing-h3">{f.title}</h3>
                <p className="muted">{f.body}</p>
              </li>
            ))}
          </ul>
        </section>

        <LandingEvents onLook={openTeaser} onJoin={() => onStart('signup')} revealed={revealed} starlight={starlight} />

        <LandingUpdates onOpen={updates.open} released={released} />

        <section className="px-panel snowcap landing-cta" aria-labelledby="cta-title">
          <h2 id="cta-title" className="landing-h2">
            {t.landingCta}
          </h2>
          <p className="muted">{t.landingCtaBody}</p>
          {actions}
        </section>

        <footer className="landing-foot">
          <span className="muted small">Rooted</span>
          <button type="button" className="link" onClick={() => updates.open()}>
            {t.updatesMenu}
          </button>
          {hasEvents(starlight) && (
            <button type="button" className="link" onClick={() => document.getElementById('events')?.scrollIntoView({ behavior })}>
              {eventsLabel}
            </button>
          )}
          <button type="button" className="link" onClick={() => navigate('developer')}>
            {t.developerMenu}
          </button>
        </footer>
      </div>

      {installHelp && <InstallDialog view={installHelp} onClose={() => setInstallHelp(null)} />}
      {updates.scroll}
      {teaser && <ChristmasTeaser me={demo} points={DEMO_POINTS} onClose={closeTeaser} />}
    </div>
  );
}
