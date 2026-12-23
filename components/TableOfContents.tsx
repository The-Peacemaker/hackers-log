'use client';

import { useEffect, useRef, useState } from 'react';

interface TocItem {
  id: string;
  text: string;
  level: number;
}

export default function TableOfContents({ toc }: { toc: TocItem[] }) {
  const [activeId, setActiveId] = useState<string>(toc[0]?.id ?? '');
  const mobileRef = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    if (toc.length === 0) return;
    let frame = 0;

    const compute = () => {
      frame = 0;
      const offset = 150;
      let current = toc[0]?.id ?? '';
      for (const item of toc) {
        const el = document.getElementById(item.id);
        if (!el) continue;
        if (el.getBoundingClientRect().top <= offset) {
          current = item.id;
        } else {
          break;
        }
      }
      // If the page is scrolled to the very bottom, highlight the last heading.
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) {
        current = toc[toc.length - 1]?.id ?? current;
      }
      setActiveId(current);
    };

    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(compute);
    };

    compute();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [toc]);

  const closeMobile = () => {
    if (mobileRef.current) mobileRef.current.open = false;
  };

  const renderLinks = () =>
    toc.map((item, index) => (
      <a
        key={item.id}
        href={`#${item.id}`}
        onClick={closeMobile}
        className={`toc-link ${item.level > 2 ? 'is-sub' : ''} ${activeId === item.id ? 'is-active' : ''}`}
        aria-current={activeId === item.id ? 'location' : undefined}
      >
        <span className="toc-num" aria-hidden="true">
          {String(index + 1).padStart(2, '0')}
        </span>
        <span>{item.text}</span>
      </a>
    ));

  return (
    <>
      {/* Desktop sticky contents */}
      <div className="toc-sticky">
        <div className="toc-title">
          <span className="nf nf-md-format_list_bulleted" aria-hidden="true" />
          Contents
        </div>
        <nav className="toc-list" aria-label="Table of contents">
          {renderLinks()}
        </nav>
        <a href="#top" className="toc-top" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
          <span className="nf nf-md-arrow_up" aria-hidden="true" />
          Back to top
        </a>
      </div>

      {/* Mobile collapsible contents */}
      <details className="toc-mobile" ref={mobileRef}>
        <summary>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
            <span className="nf nf-md-format_list_bulleted" aria-hidden="true" />
            Contents &middot; {toc.length} sections
          </span>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M6 9l6 6 6-6" />
          </svg>
        </summary>
        <nav className="toc-list" aria-label="Table of contents">
          {renderLinks()}
        </nav>
      </details>
    </>
  );
}
