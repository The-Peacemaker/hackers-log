'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { useRouter } from 'next/navigation';

interface SearchItem {
  title: string;
  description: string;
  url: string;
  type: string;
}

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function CommandPalette({ isOpen, onClose }: CommandPaletteProps) {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [items, setItems] = useState<SearchItem[]>([]);
  const [filtered, setFiltered] = useState<SearchItem[]>([]);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [loading, setLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    setLoading(true);
    setQuery('');
    setSelectedIndex(0);
    fetch('/api/search')
      .then(res => res.json())
      .then((data: SearchItem[]) => {
        if (Array.isArray(data)) {
          setItems(data);
          setFiltered(data);
        }
      })
      .catch(() => setItems([]))
      .finally(() => setLoading(false));

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const focusTimer = window.setTimeout(() => inputRef.current?.focus(), 40);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.clearTimeout(focusTimer);
    };
  }, [isOpen]);

  useEffect(() => {
    if (!query) {
      setFiltered(items);
    } else {
      const q = query.toLowerCase();
      setFiltered(
        items.filter(item =>
          [item.title, item.description, item.type].some(v => v.toLowerCase().includes(q))
        )
      );
    }
    setSelectedIndex(0);
  }, [query, items]);

  const handleSelect = useCallback(
    (item: SearchItem) => {
      router.push(item.url);
      onClose();
    },
    [router, onClose]
  );

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex(prev => (filtered.length ? (prev + 1) % filtered.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex(prev =>
          filtered.length ? (prev - 1 + filtered.length) % filtered.length : 0
        );
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (filtered[selectedIndex]) handleSelect(filtered[selectedIndex]);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, filtered, selectedIndex, onClose, handleSelect]);

  useEffect(() => {
    const activeEl = listRef.current?.children[selectedIndex] as HTMLElement | undefined;
    activeEl?.scrollIntoView({ block: 'nearest' });
  }, [selectedIndex]);

  if (!isOpen) return null;

  return (
    <div
      className="palette-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Search writings"
      onMouseDown={e => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="palette">
        <div className="palette-input-row">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <path d="M20 20l-3.5-3.5" />
          </svg>
          <input
            ref={inputRef}
            type="text"
            className="palette-input"
            placeholder="Search writeups and field notes…"
            value={query}
            onChange={e => setQuery(e.target.value)}
            aria-label="Search query"
          />
          <button type="button" className="palette-esc" onClick={onClose}>
            Esc
          </button>
        </div>

        <div className="palette-list" ref={listRef} role="listbox">
          {loading ? (
            <div className="palette-empty">Building index…</div>
          ) : filtered.length === 0 ? (
            <div className="palette-empty">No results for &ldquo;{query}&rdquo;</div>
          ) : (
            filtered.map((item, index) => (
              <div
                key={`${item.url}-${item.title}`}
                role="option"
                aria-selected={index === selectedIndex}
                className={`palette-item ${index === selectedIndex ? 'is-active' : ''}`}
                onMouseEnter={() => setSelectedIndex(index)}
                onClick={() => handleSelect(item)}
              >
                <span className="palette-item-main">
                  <span className="palette-item-title">{item.title}</span>
                  <span className="palette-item-desc">{item.description}</span>
                </span>
                <span className="palette-item-type">{item.type}</span>
              </div>
            ))
          )}
        </div>

        <div className="palette-foot">
          <span><kbd>↑</kbd><kbd>↓</kbd> navigate</span>
          <span><kbd>↵</kbd> open</span>
          <span><kbd>esc</kbd> close</span>
        </div>
      </div>
    </div>
  );
}
