'use client';

import { useEffect, useRef, useState } from 'react';

type ReactionKey = 'fire' | 'interesting' | 'insightful' | 'accurate';
type ReactionCounts = Record<ReactionKey, number>;

const REACTIONS: { key: ReactionKey; label: string; emoji: string }[] = [
  { key: 'fire', label: 'Fire', emoji: '🔥' },
  { key: 'interesting', label: 'Interesting', emoji: '👀' },
  { key: 'insightful', label: 'Insightful', emoji: '💡' },
  { key: 'accurate', label: 'Accurate', emoji: '🎯' },
];

const EMPTY_COUNTS: ReactionCounts = { fire: 0, interesting: 0, insightful: 0, accurate: 0 };

export default function ReactionsBar({ slug }: { slug: string }) {
  const [counts, setCounts] = useState<ReactionCounts>(EMPTY_COUNTS);
  const [views, setViews] = useState<number | null>(null);
  const [mine, setMine] = useState<ReactionKey[]>([]);
  const [busy, setBusy] = useState<ReactionKey | null>(null);
  const [popping, setPopping] = useState<ReactionKey | null>(null);
  const [error, setError] = useState('');
  const popTimer = useRef<number | null>(null);
  const countedSlugRef = useRef<string | null>(null);

  const storageKey = `reactions:${slug}`;

  useEffect(() => {
    let cancelled = false;
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) || '[]');
      if (Array.isArray(saved)) {
        setMine(saved.filter((k): k is ReactionKey => REACTIONS.some(r => r.key === k)));
      }
    } catch {
      /* ignore */
    }
    fetch(`/api/posts/${slug}/interactions`, { cache: 'no-store' })
      .then(res => (res.ok ? res.json() : Promise.reject(new Error('load'))))
      .then(data => {
        if (!cancelled && data?.reactions) {
          setCounts({ ...EMPTY_COUNTS, ...data.reactions });
        }
      })
      .catch(() => {
        if (!cancelled) setError('Reactions are offline right now.');
      });
    return () => {
      cancelled = true;
      if (popTimer.current) window.clearTimeout(popTimer.current);
    };
  }, [slug, storageKey]);

  // View counter: every page load counts as one view.
  // A ref guards against React StrictMode's double effect on the same mount;
  // max() keeps the displayed number correct even if the dev GET races the POST.
  useEffect(() => {
    const isNewMountForSlug = countedSlugRef.current !== slug;
    if (isNewMountForSlug) {
      countedSlugRef.current = slug;
      setViews(null);
    }
    fetch(`/api/posts/${slug}/views`, {
      method: isNewMountForSlug ? 'POST' : 'GET',
      cache: 'no-store',
    })
      .then(res => (res.ok ? res.json() : Promise.reject(new Error('views'))))
      .then(data => {
        if (typeof data?.views === 'number') {
          setViews(prev => Math.max(prev ?? 0, data.views));
        }
      })
      .catch(() => {
        /* leave the count as a dash if unavailable */
      });
  }, [slug]);

  const persistMine = (next: ReactionKey[]) => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      /* ignore */
    }
  };

  const toggleReaction = async (key: ReactionKey) => {
    if (busy) return;
    const wasActive = mine.includes(key);
    const action: 'add' | 'remove' = wasActive ? 'remove' : 'add';
    const nextMine = wasActive ? mine.filter(k => k !== key) : [...mine, key];
    const prevCounts = counts;
    const nextCounts = {
      ...counts,
      [key]: Math.max(0, counts[key] + (action === 'add' ? 1 : -1)),
    };

    setError('');
    setMine(nextMine);
    persistMine(nextMine);
    setCounts(nextCounts);
    setBusy(key);
    setPopping(key);
    if (popTimer.current) window.clearTimeout(popTimer.current);
    popTimer.current = window.setTimeout(() => setPopping(null), 450);

    try {
      const res = await fetch(`/api/posts/${slug}/reactions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: key, action }),
      });
      if (!res.ok) throw new Error('request failed');
      const data = await res.json();
      if (data?.reactions) {
        setCounts({ ...EMPTY_COUNTS, ...data.reactions });
      }
    } catch {
      // Roll back optimistic update
      setCounts(prevCounts);
      const rolled = wasActive ? [...nextMine, key] : nextMine.filter(k => k !== key);
      setMine(rolled);
      persistMine(rolled);
      setError('Could not save your reaction. Try again.');
    } finally {
      setBusy(null);
    }
  };

  return (
    <section className="reactions-bar" aria-label="Engagement with this writing">
      <div className="view-count" title="Views on this article">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M2.036 12.322a1.012 1.012 0 0 1 0-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178Z" />
          <circle cx="12" cy="12" r="3" />
        </svg>
        <span aria-live="polite" aria-label={views === null ? 'Loading view count' : `${views} views`}>
          {views === null ? '\u2014' : views.toLocaleString('en-US')}
        </span>
      </div>

      <div className="reactions-grid" role="group" aria-label="Reactions">
        {REACTIONS.map(reaction => {
          const active = mine.includes(reaction.key);
          return (
            <button
              key={reaction.key}
              type="button"
              title={reaction.label}
              className={`reaction-btn ${active ? 'is-active' : ''} ${popping === reaction.key ? 'is-popping' : ''}`}
              aria-pressed={active}
              aria-label={`${reaction.label}${active ? ' (selected)' : ''}`}
              onClick={() => toggleReaction(reaction.key)}
              disabled={busy !== null && busy !== reaction.key}
            >
              <span className="reaction-emoji" aria-hidden="true">{reaction.emoji}</span>
              <span className="reaction-count" aria-hidden="true">{counts[reaction.key]}</span>
            </button>
          );
        })}
      </div>
      {error && <span className="reactions-error" role="status">{error}</span>}
    </section>
  );
}
