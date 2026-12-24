'use client';

import { useState } from 'react';
import Link from 'next/link';
import LocalTime from '@/components/LocalTime';
import LogoMark from '@/components/LogoMark';
import ProjectVisual from '@/components/ProjectVisual';

interface PostHeader {
  slug: string;
  title: string;
  date: string;
  category: string;
  categories: string[];
  tags: string[];
  readingTime: string;
  summary: string;
  platform?: string;
  reward?: string;
  severity?: string;
  featured?: boolean;
}

interface LogData {
  id: string;
  date: string;
  contentHtml: string;
}

interface ProjectItem {
  id: string;
  title: string;
  description: string;
  date: string;
  category: string;
  tags: string[];
  visual?: string;
  link?: string;
  github?: string;
}

interface DashboardProps {
  posts: PostHeader[];
  logs: LogData[];
  categories: string[];
  projects: ProjectItem[];
}

const getCategoryIcon = (cat: string) => {
  switch (cat.toLowerCase()) {
    case 'all': return 'nf-md-asterisk';
    case 'security': return 'nf-md-shield_lock_outline';
    case 'open source': return 'nf-md-source_branch';
    case 'computer science': return 'nf-md-chip';
    case 'ai': return 'nf-md-robot_outline';
    default: return 'nf-md-file_document_outline';
  }
};

function ArrowUpRight({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M7 17L17 7" />
      <path d="M8 7h9v9" />
    </svg>
  );
}

export default function Dashboard({ posts, logs, categories, projects }: DashboardProps) {
  const [activeCategory, setActiveCategory] = useState('All');

  const filteredPosts =
    activeCategory === 'All'
      ? posts
      : posts.filter(post => post.categories.includes(activeCategory));

  const formatDate = (date: string) =>
    new Date(date).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });

  const formatShortDate = (date: string) =>
    new Date(date).toLocaleDateString('en-US', {
      month: 'short',
      day: '2-digit',
      year: 'numeric',
    });

  // Publication metrics computed from the archive itself.
  const totalReadingMinutes = posts.reduce(
    (sum, post) => sum + (parseInt(post.readingTime, 10) || 0),
    0
  );
  const disciplineCount = Math.max(0, categories.length - 1);
  const disclosureCount = posts.filter(post =>
    post.tags.some(tag => /vrp|bug bounty|disclosure/i.test(tag))
  ).length;
  const archiveStats = [
    { value: String(posts.length).padStart(2, '0'), label: 'Long-form writeups' },
    { value: `${totalReadingMinutes}`, label: 'Minutes of deep reading' },
    { value: String(disciplineCount).padStart(2, '0'), label: 'Disciplines covered' },
    { value: String(disclosureCount).padStart(2, '0'), label: 'Disclosure case studies' },
    { value: String(logs.length).padStart(2, '0'), label: 'Field log entries' },
  ];

  return (
    <main className="site-wrap home-page">
      {/* ─── Hero ─── */}
      <section className="home-hero-v2">
        <LogoMark className="hv2-watermark" />
        <div className="hv2-top">
          <p className="eyebrow fade-up" style={{ ['--i' as string]: 0 }}>
            <span className="eyebrow-dot" aria-hidden="true" />
            A field notebook of security research, systems &amp; applied cryptography
          </p>
          <div className="hv2-top-right">
            <span className="hv2-clock">
              <span className="status-dot" aria-hidden="true" />
              <LocalTime />
            </span>
            <a href="/feed" className="hv2-rss-link" title="Subscribe via RSS">
              <span className="nf nf-md-rss" aria-hidden="true" />
              RSS
            </a>
          </div>
        </div>

        <div className="hv2-poster">
          <h1 className="hv2-title fade-up" style={{ ['--i' as string]: 1 }}>
            <span className="hv2-title-line hv2-title-line--1">Benedict</span>
            <span className="hv2-title-line hv2-title-line--2">
              <span className="hv2-word">Chacko</span> <span className="hv2-word">Mathew</span>
            </span>
          </h1>
        </div>

        <div className="hv2-bottom">
          <div className="hv2-figcaption">
            <span>
              Fig. 01 <span aria-hidden="true">/</span> <b>Field notebook</b> &mdash; security research,
              systems, applied cryptography
            </span>
            <span className="accent">2026 &middot; Vol. 01 &middot; Kerala, IN</span>
          </div>

          <div className="hv2-strip">
            {archiveStats.map(stat => (
              <div className="hv2-stat" key={stat.label}>
                <span className="hv2-stat-value">{stat.value}</span>
                <span className="hv2-stat-label">{stat.label}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── Latest writeups ─── */}
      <section className="home-section home-writings" id="writings" aria-labelledby="writings-heading">
        <div className="home-section-head">
          <div>
            <p className="eyebrow">
              <span className="eyebrow-dot" aria-hidden="true" />
              The archive
            </p>
            <h2 id="writings-heading" className="home-section-title">
              Latest <em>writeups</em>
            </h2>
          </div>
          <div className="home-section-tools">
            <div className="filter-pills" role="group" aria-label="Filter writings by discipline">
              {categories.map(cat => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setActiveCategory(cat)}
                  aria-pressed={activeCategory === cat}
                  className={`nav-pill ${activeCategory === cat ? 'active' : ''}`}
                >
                  <span className={`nf ${getCategoryIcon(cat)}`} aria-hidden="true" />
                  {cat}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="writing-list" key={activeCategory}>
          {filteredPosts.length === 0 ? (
            <div className="empty-state">No writings filed under this discipline yet.</div>
          ) : (
            filteredPosts.map((post, idx) => (
              <Link
                href={`/blog/${post.slug}`}
                key={post.slug}
                className="writing-item writing-item--v2 fade-up"
                style={{ ['--i' as string]: Math.min(idx, 8) }}
              >
                <span className="writing-index" aria-hidden="true">
                  {String(idx + 1).padStart(2, '0')}
                </span>
                <div className="writing-main">
                  <div className="writing-meta">
                    <span className="meta-category">
                      {post.categories.map((cat, i) => (
                        <span key={cat}>
                          {i > 0 && <span className="meta-dot" aria-hidden="true"> / </span>}
                          {cat}
                        </span>
                      ))}
                    </span>
                    {post.slug === posts[0]?.slug && activeCategory === 'All' && (
                      <span className="writing-badge">New</span>
                    )}
                    {post.featured && <span className="writing-badge writing-badge--accent">Featured</span>}
                  </div>
                  <h3 className="writing-title">{post.title}</h3>
                  {post.summary && <p className="writing-summary">{post.summary}</p>}
                </div>
                <div className="writing-side">
                  <time className="writing-side-date">{formatDate(post.date)}</time>
                  <span className="writing-side-read">{post.readingTime}</span>
                  {(post.platform || post.reward || post.severity) && (
                    <div className="writing-side-pills">
                      {post.platform && <span className="side-pill side-pill--accent">{post.platform}</span>}
                      {post.reward && <span className="side-pill side-pill--reward">{post.reward}</span>}
                      {post.severity && <span className="side-pill">{post.severity}</span>}
                    </div>
                  )}
                </div>
                <span className="writing-arrow" aria-hidden="true">
                  <ArrowUpRight />
                </span>
              </Link>
            ))
          )}
        </div>
      </section>

      {/* ─── Featured projects ─── */}
      <section className="home-section home-projects" id="projects" aria-labelledby="projects-heading">
        <div className="home-section-head">
          <div>
            <p className="eyebrow">
              <span className="eyebrow-dot" aria-hidden="true" />
              Selected work
            </p>
            <h2 id="projects-heading" className="home-section-title">
              Featured <em>projects</em>
            </h2>
          </div>
          <p className="home-section-note">
            Every featured system is written up in full &mdash; and every figure is a diagram that works.
          </p>
        </div>

        <div className="projects-grid projects-grid--visual">
          {projects.slice(0, 4).map((project, index) => (
            <article className="project-card project-card--visual" key={project.id}>
              <div className="project-visual">
                <ProjectVisual kind={project.visual || 'lethe'} />
                <span className="pv-tag">FIG. {String(index + 1).padStart(2, '0')}</span>
                <span className="pv-plus pv-plus--tl" aria-hidden="true">+</span>
                <span className="pv-plus pv-plus--tr" aria-hidden="true">+</span>
                <span className="pv-plus pv-plus--bl" aria-hidden="true">+</span>
                <span className="pv-plus pv-plus--br" aria-hidden="true">+</span>
              </div>
              <div className="project-body">
                <div className="project-card-top">
                  <span className="project-cat">{project.category}</span>
                  <span className="project-index">{project.date}</span>
                </div>
                <h3 className="project-title">{project.title}</h3>
                <p className="project-desc">{project.description}</p>
                <div className="writing-tags">
                  {project.tags.slice(0, 4).map(tag => (
                    <span className="tag" key={tag}>{tag}</span>
                  ))}
                </div>
                <div className="project-links">
                  {project.link && (
                    <Link href={project.link}>
                      Read the writeup
                      <ArrowUpRight />
                    </Link>
                  )}
                  {project.github && (
                    <a href={project.github} target="_blank" rel="noopener noreferrer">
                      <span className="nf nf-md-github" aria-hidden="true" />
                      Source
                    </a>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* ─── Field notes ─── */}
      <section className="home-section home-notes" id="notes" aria-labelledby="notes-heading">
        <div className="home-section-head">
          <div>
            <p className="eyebrow">
              <span className="eyebrow-dot" aria-hidden="true" />
              Activity log
            </p>
            <h2 id="notes-heading" className="home-section-title">
              Field <em>notes</em>
            </h2>
          </div>
          <p className="home-section-note hv2-live-note">
            <span className="status-dot" aria-hidden="true" />
            {logs.length} entries &middot; newest first
          </p>
        </div>

        {logs.length === 0 ? (
          <div className="empty-state">No field notes recorded yet.</div>
        ) : (
          <div className="notes-grid">
            {logs.map((log, i) => (
              <article className="note-card" key={log.id}>
                <div className="note-card-top">
                  <span className="note-index">N&deg; {String(logs.length - i).padStart(2, '0')}</span>
                  <time className="note-date" dateTime={log.date}>
                    {formatShortDate(log.date)}
                  </time>
                </div>
                <div
                  className="note-body"
                  dangerouslySetInnerHTML={{ __html: log.contentHtml }}
                />
              </article>
            ))}
          </div>
        )}
      </section>

    </main>
  );
}
