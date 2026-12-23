'use client';

import { useEffect, useMemo, useRef, useState } from 'react';

interface CommentEntry {
  id: string;
  slug: string;
  name: string;
  body: string;
  createdAt: string;
  parentId: string | null;
}

function timeAgo(iso: string): string {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return '';
  const diff = Math.max(0, Date.now() - then);
  const minute = 60_000;
  const hour = 60 * minute;
  const day = 24 * hour;
  if (diff < minute) return 'just now';
  if (diff < hour) return `${Math.floor(diff / minute)}m ago`;
  if (diff < day) return `${Math.floor(diff / hour)}h ago`;
  if (diff < 30 * day) return `${Math.floor(diff / day)}d ago`;
  return new Date(then).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

const isAuthor = (name: string) => /^benedict(\s+chacko)?$/i.test(name.trim());

export default function CommentsSection({ slug }: { slug: string }) {
  const [comments, setComments] = useState<CommentEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [name, setName] = useState('');
  const [body, setBody] = useState('');
  const [parentId, setParentId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    let cancelled = false;
    try {
      const savedName = localStorage.getItem('comment-name');
      if (savedName) setName(savedName);
    } catch {
      /* ignore */
    }
    fetch(`/api/posts/${slug}/interactions`, { cache: 'no-store' })
      .then(res => (res.ok ? res.json() : Promise.reject(new Error('load'))))
      .then(data => {
        if (!cancelled && Array.isArray(data?.comments)) setComments(data.comments);
      })
      .catch(() => {
        if (!cancelled) setLoadError(true);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [slug]);

  const { roots, repliesByParent } = useMemo(() => {
    const sorted = comments.slice().sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    const replies = new Map<string, CommentEntry[]>();
    const rootList: CommentEntry[] = [];
    for (const c of sorted) {
      if (c.parentId) {
        const list = replies.get(c.parentId) || [];
        list.push(c);
        replies.set(c.parentId, list);
      } else {
        rootList.push(c);
      }
    }
    return {
      roots: rootList.reverse(), // newest conversation first
      repliesByParent: replies, // replies stay chronological
    };
  }, [comments]);

  const parentComment = parentId ? comments.find(c => c.id === parentId) || null : null;

  const focusEditor = () => {
    window.setTimeout(() => {
      textareaRef.current?.focus();
      textareaRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 40);
  };

  const startReply = (comment: CommentEntry) => {
    setParentId(comment.id);
    setStatus(null);
    focusEditor();
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = body.trim();
    if (!trimmed || submitting) {
      if (!trimmed) setStatus({ kind: 'error', text: 'Write a comment first.' });
      return;
    }
    setSubmitting(true);
    setStatus(null);
    try {
      const res = await fetch(`/api/posts/${slug}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, body: trimmed, parentId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Failed to post comment');
      if (Array.isArray(data.comments)) {
        setComments(data.comments);
      } else if (data.comment) {
        setComments(prev => [...prev, data.comment]);
      }
      try {
        localStorage.setItem('comment-name', name.trim());
      } catch {
        /* ignore */
      }
      setBody('');
      setParentId(null);
      setStatus({ kind: 'ok', text: parentComment ? 'Reply posted.' : 'Comment posted.' });
    } catch (err) {
      setStatus({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Failed to post comment. Try again.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const renderComment = (comment: CommentEntry, depth: number) => {
    const replies = repliesByParent.get(comment.id) || [];
    return (
      <li key={comment.id} id={`comment-${comment.id}`}>
        <div className="comment-meta">
          <span className="comment-author">{comment.name}</span>
          {isAuthor(comment.name) && <span className="comment-author-badge">Author</span>}
          <time className="comment-time" dateTime={comment.createdAt} title={new Date(comment.createdAt).toLocaleString()}>
            {timeAgo(comment.createdAt)}
          </time>
        </div>
        <div className="comment-text">{comment.body}</div>
        <div className="comment-actions">
          {depth === 0 && (
            <button type="button" className="comment-action" onClick={() => startReply(comment)}>
              <span className="nf nf-md-reply_outline" aria-hidden="true" />
              Reply
            </button>
          )}
        </div>
        {replies.length > 0 && (
          <ol className="comment-replies">
            {replies.map(reply => renderComment(reply, depth + 1))}
          </ol>
        )}
      </li>
    );
  };

  return (
    <section className="comments-section" id="comments" aria-labelledby="comments-heading">
      <h2 className="comments-heading" id="comments-heading">
        Comments
        <sup aria-label={`${comments.length} comments`}>
          {loading ? '··' : String(comments.length).padStart(2, '0')}
        </sup>
      </h2>

      <form className="comment-form" onSubmit={submit}>
        {parentComment && (
          <div className="replying-banner">
            <span>
              Replying to {parentComment.name}
            </span>
            <button type="button" onClick={() => setParentId(null)}>
              Cancel
            </button>
          </div>
        )}
        <div className="comment-editor">
          <label className="comment-identity">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="12" cy="8" r="4" />
              <path d="M4 21a8 8 0 0 1 16 0" />
            </svg>
            <span className="sr-only">Display name (optional)</span>
            <input
              type="text"
              name="name"
              value={name}
              onChange={e => setName(e.target.value)}
              maxLength={40}
              placeholder="Name (optional)"
              autoComplete="nickname"
            />
          </label>
          <textarea
            ref={textareaRef}
            name="body"
            value={body}
            onChange={e => setBody(e.target.value)}
            rows={4}
            maxLength={2000}
            required
            placeholder="Share a thought, a question, or a correction…"
            aria-label="Comment"
          />
          <div className="comment-editor-foot">
            <span className={`comment-length ${body.length >= 2000 ? 'at-limit' : ''}`}>
              {body.length} / 2000
            </span>
            <button type="submit" className="submit-btn" disabled={submitting || !body.trim()}>
              {submitting ? 'Posting…' : parentComment ? 'Post reply' : 'Post comment'}
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M7 17L17 7" />
                <path d="M8 7h9v9" />
              </svg>
            </button>
          </div>
        </div>
        <p className="comment-note">
          Leave your name blank to post as Anonymous. Be kind &mdash; comments are public and
          stored with this notebook.
        </p>
        <p
          className={`comment-status ${status?.kind === 'error' ? 'is-error' : ''}`}
          role={status?.kind === 'error' ? 'alert' : 'status'}
          aria-live="polite"
        >
          {status?.text || ''}
        </p>
      </form>

      {loading ? (
        <div className="comment-skeleton" aria-hidden="true">
          <span />
          <span />
          <span />
        </div>
      ) : loadError ? (
        <div className="comment-empty">
          Comments could not be loaded. Refresh the page to try again.
        </div>
      ) : roots.length === 0 ? (
        <div className="comment-empty">
          No comments yet. Be the first to leave a note.
        </div>
      ) : (
        <ol className="comment-list">
          {roots.map(root => renderComment(root, 0))}
        </ol>
      )}
    </section>
  );
}
