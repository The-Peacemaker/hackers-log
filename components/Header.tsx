'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import CommandPalette from '@/components/CommandPalette';
import LogoMark from '@/components/LogoMark';
import ThemeToggleButton from '@/components/ThemeToggleButton';

type NavKey = 'writings' | 'projects' | 'notes';

const navItems: { href: string; label: string; key: NavKey }[] = [
  { href: '/', label: 'Writings', key: 'writings' },
  { href: '/#projects', label: 'Projects', key: 'projects' },
  { href: '/#notes', label: 'Field Notes', key: 'notes' },
];

const sectionIds: Record<NavKey, string> = {
  writings: 'writings',
  projects: 'projects',
  notes: 'notes',
};

export default function Header() {
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [activeSection, setActiveSection] = useState<NavKey>('writings');
  const pathname = usePathname();
  const isHome = pathname === '/';
  const navRef = useRef<HTMLElement | null>(null);
  const navAnimatedRef = useRef(false);

  useEffect(() => {
    // Publish the real header height as a CSS variable so full-screen layouts
    // (hero, mobile shells) can size themselves to the exact remaining viewport.
    const header = document.querySelector<HTMLElement>('.site-header');
    if (!header) return;
    const root = document.documentElement;
    const sync = () => {
      const h = header.getBoundingClientRect().height;
      if (h > 0) root.style.setProperty('--header-h', `${Math.round(h * 100) / 100}px`);
    };
    sync();
    const ro = new ResizeObserver(sync);
    ro.observe(header);
    window.addEventListener('resize', sync);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', sync);
    };
  }, []);

  // Scroll-spy on the home page: the active nav item follows the section in view.
  useEffect(() => {
    if (!isHome) {
      setActiveSection('writings');
      return;
    }
    let frame = 0;

    const compute = () => {
      frame = 0;
      const header = document.querySelector<HTMLElement>('.site-header');
      const headerH = header ? header.getBoundingClientRect().height : 62;
      const firstSection = document.getElementById(sectionIds.writings);
      const rootStyle = getComputedStyle(document.documentElement);
      const scrollPad = parseFloat(rootStyle.scrollPaddingTop) || 0;
      const sectionMargin = firstSection ? parseFloat(getComputedStyle(firstSection).scrollMarginTop) || 0 : 0;
      const anchorLanding = scrollPad + sectionMargin;
      // Switch when a section heading crosses the upper third, and always be
      // active immediately after an anchor jump lands below the sticky header.
      const line = Math.max(headerH + Math.max(48, window.innerHeight * 0.26), anchorLanding + 6);

      const doc = document.scrollingElement || document.documentElement;
      if (window.innerHeight + window.scrollY >= doc.scrollHeight - 4) {
        setActiveSection('notes');
        return;
      }

      let current: NavKey = 'writings';
      (Object.keys(sectionIds) as NavKey[]).forEach(key => {
        const el = document.getElementById(sectionIds[key]);
        if (el && el.getBoundingClientRect().top <= line) current = key;
      });
      setActiveSection(current);
    };

    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(compute);
    };

    compute();
    const settle = window.setTimeout(compute, 200);
    if (document.fonts?.ready) document.fonts.ready.then(onScroll).catch(() => {});
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    window.addEventListener('hashchange', onScroll);
    return () => {
      window.clearTimeout(settle);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      window.removeEventListener('hashchange', onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [isHome]);

  let activeKey: NavKey | null = null;
  if (isHome) activeKey = activeSection;
  else if (pathname.startsWith('/blog')) activeKey = 'writings';

  // Slide the shared red underline to sit under the active nav item.
  useEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    let frame = 0;

    const place = () => {
      frame = 0;
      const link = activeKey
        ? nav.querySelector<HTMLElement>(`a[data-nav-key="${activeKey}"]`)
        : null;
      if (!link) {
        nav.classList.remove('has-indicator');
        nav.style.setProperty('--nav-w', '0px');
        return;
      }
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
      const shortLandscape = window.matchMedia('(orientation: landscape) and (max-height: 540px)').matches;
      const compactNav = window.matchMedia('(max-width: 960px)').matches;
      let inset: number;
      if (shortLandscape) inset = 0.42 * rem;
      else if (compactNav) inset = link.offsetWidth * 0.26;
      else inset = 0.7 * rem;

      const x = link.offsetLeft + inset;
      const w = Math.max(0, link.offsetWidth - inset * 2);
      nav.style.setProperty('--nav-x', `${x}px`);
      nav.style.setProperty('--nav-w', `${w}px`);
      nav.classList.add('has-indicator');
      if (!navAnimatedRef.current) {
        navAnimatedRef.current = true;
        // Turn on transitions only after the first placement so it doesn't
        // fly in from the left edge on page load.
        requestAnimationFrame(() => nav.classList.add('is-animated'));
      }
    };

    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(place);
    };

    schedule();
    const ro = new ResizeObserver(schedule);
    ro.observe(nav);
    nav.querySelectorAll('a').forEach(a => ro.observe(a));
    window.addEventListener('resize', schedule);
    const settle = window.setTimeout(schedule, 200);
    if (document.fonts?.ready) document.fonts.ready.then(schedule).catch(() => {});
    return () => {
      window.clearTimeout(settle);
      window.removeEventListener('resize', schedule);
      ro.disconnect();
      if (frame) cancelAnimationFrame(frame);
    };
  }, [activeKey, pathname]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable);

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen(prev => !prev);
      } else if (e.key === '/' && !typing && !paletteOpen) {
        e.preventDefault();
        setPaletteOpen(true);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [paletteOpen]);

  return (
    <>
      <header className="site-header">
        <div className="site-wrap site-header-inner">
          <Link href="/" className="brand" aria-label="Benedict's Notebook — home">
            <span className="brand-mark brand-mark--logo">
              <LogoMark />
            </span>
            <span className="brand-name">
              Benedict&apos;s <em>Notebook</em>
            </span>
          </Link>

          <nav className="site-nav" aria-label="Primary navigation" ref={navRef}>
            {navItems.map(item => {
              const active = item.key === activeKey;
              return (
                <Link
                  key={item.key}
                  href={item.href}
                  data-nav-key={item.key}
                  className={active ? 'is-active' : undefined}
                  aria-current={active ? (isHome ? 'location' : 'page') : undefined}
                >
                  {item.label}
                </Link>
              );
            })}
            <span className="site-nav-indicator" aria-hidden="true" />
          </nav>

          <div className="header-actions">
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="search-trigger"
              aria-label="Search writings"
              title="Search (Ctrl/⌘ + K)"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
                <circle cx="11" cy="11" r="7" />
                <path d="M20 20l-3.5-3.5" />
              </svg>
              <span>Search</span>
              <kbd>⌘K</kbd>
            </button>

            <ThemeToggleButton />

            <a
              href="https://github.com/The-Peacemaker"
              target="_blank"
              rel="noopener noreferrer"
              className="icon-btn header-github"
              title="GitHub"
              aria-label="GitHub"
            >
              <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.1.79-.25.79-.56v-2.17c-3.2.7-3.87-1.36-3.87-1.36-.52-1.33-1.28-1.68-1.28-1.68-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.23-1.28-5.23-5.7 0-1.26.45-2.29 1.19-3.1-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.18 1.18a11.1 11.1 0 0 1 5.79 0c2.21-1.49 3.18-1.18 3.18-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.84 1.19 3.1 0 4.43-2.69 5.41-5.25 5.69.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5z" />
              </svg>
            </a>

            <a
              href="mailto:benedictcm1@gmail.com"
              className="contact-pill"
              title="Get in touch"
            >
              <span>Get in touch</span>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M7 17L17 7" />
                <path d="M8 7h9v9" />
              </svg>
            </a>
          </div>
        </div>
      </header>

      <CommandPalette isOpen={paletteOpen} onClose={() => setPaletteOpen(false)} />
    </>
  );
}
