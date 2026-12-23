'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

type DialogKind = 'shortcuts' | 'colophon' | null;

const SHORTCUTS: { keys: string[]; label: string }[] = [
  { keys: ['/'], label: 'Search the notebook' },
  { keys: ['Ctrl', 'K'], label: 'Search the notebook' },
  { keys: ['?'], label: 'Show keyboard shortcuts' },
  { keys: ['T'], label: 'Toggle light / dark theme' },
  { keys: ['R'], label: 'Open a random writing' },
  { keys: ['Esc'], label: 'Close dialog or search' },
];

export default function FooterTools() {
  const [dialog, setDialog] = useState<DialogKind>(null);
  const router = useRouter();

  useEffect(() => {
    let randomLoading = false;

    const isTyping = (target: EventTarget | null) => {
      const el = target as HTMLElement | null;
      return Boolean(
        el &&
          (el.tagName === 'INPUT' ||
            el.tagName === 'TEXTAREA' ||
            el.tagName === 'SELECT' ||
            el.isContentEditable)
      );
    };

    const openRandomWriting = async () => {
      if (randomLoading) return;
      randomLoading = true;
      try {
        const res = await fetch('/api/search');
        const items: { url: string; type: string }[] = await res.json();
        const articles = items.filter(i => i.type === 'Article' && i.url !== window.location.pathname);
        if (articles.length > 0) {
          const pick = articles[Math.floor(Math.random() * articles.length)];
          router.push(pick.url);
        }
      } catch {
        /* ignore */
      } finally {
        randomLoading = false;
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDialog(null);
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (isTyping(e.target)) return;
      if (e.key === '?') {
        e.preventDefault();
        setDialog(prev => (prev === 'shortcuts' ? null : 'shortcuts'));
      } else if (e.key.toLowerCase() === 't') {
        const root = document.documentElement;
        const next = !root.classList.contains('dark');
        root.classList.toggle('dark', next);
        try {
          localStorage.setItem('notebook-theme', next ? 'dark' : 'light');
        } catch {
          /* ignore */
        }
      } else if (e.key.toLowerCase() === 'r') {
        openRandomWriting();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [router]);

  return (
    <>
      <div className="footer-tools">
        <button type="button" onClick={() => setDialog('shortcuts')} title="Keyboard shortcuts (?)">
          <kbd>?</kbd>
          Shortcuts
        </button>
        <button type="button" onClick={() => setDialog('colophon')}>
          Colophon
        </button>
      </div>

      {dialog && (
        <div
          className="dialog-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={dialog === 'shortcuts' ? 'Keyboard shortcuts' : 'Colophon'}
          onMouseDown={e => {
            if (e.target === e.currentTarget) setDialog(null);
          }}
        >
          <div className="dialog-panel">
            <div className="dialog-head">
              <h2>{dialog === 'shortcuts' ? 'Keyboard shortcuts' : 'Colophon'}</h2>
              <button type="button" className="dialog-close" onClick={() => setDialog(null)} aria-label="Close dialog">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                  <path d="M18 6L6 18M6 6l12 12" />
                </svg>
              </button>
            </div>

            {dialog === 'shortcuts' ? (
              <dl className="dialog-shortcuts">
                {SHORTCUTS.map(s => (
                  <div key={s.keys.join('+') + s.label}>
                    <dt>
                      {s.keys.map(k => (
                        <kbd key={k}>{k}</kbd>
                      ))}
                    </dt>
                    <dd>{s.label}</dd>
                  </div>
                ))}
              </dl>
            ) : (
              <div className="dialog-copy">
                <p>
                  <strong>Benedict&rsquo;s Notebook</strong> is a hand-built research journal: Markdown
                  compiled with Next.js 14, Instrument Serif, Inter and JetBrains Mono, set on warm
                  paper and ink with a single ember accent.
                </p>
                <p>
                  Every figure in every writeup is a working diagram &mdash; HTML, SVG and a little
                  JavaScript. No stock art, no AI imagery. Comments and reactions are self-hosted;
                  diagrams and prose are static, so the pages stay fast.
                </p>
                <p className="dialog-copy-small">
                  Written from Thodupuzha, Kerala. Built with intention.
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
