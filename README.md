# BENEDICT'S NOTEBOOK

A digital substrate for the inscription of research artifacts, vulnerability disclosures, engineering postmortems, and speculative intelligence projections. Constructed atop Next.js 14 with a custom markdown engine, server-side KaTeX rendering, and a multi-surface taxonomy of knowledge classification.

---

## ARCHITECTURE

The system is decomposed into four operational layers, each with distinct responsibilities and failure modes:

**Layer 1 — Ingestion Pipeline**
Markdown frontmatter parsed through gray-matter. Custom `renderMath()` function transforms LaTeX-delimited expressions (`$$...$$` for display, `$...$$...$` for inline) into server-rendered KaTeX HTML at build time. Shiki syntax highlighter generates dual-theme code blocks (light/dark) with copy-to-clipboard instrumentation.

**Layer 2 — Taxonomy Matrix**
Posts classified along two orthogonal axes: `category` (Open Source, Security, AI, Computer Science) as a YAML list enabling multi-axis membership, and `tags` as an unstructured keyword vector for fine-grained检索. Categories render as icon-anchored badges at the top of each article. Activity logs provide a temporal sidechain for low-latency updates.

**Layer 3 — Rendering Engine**
Interactive elements (risk simulators, latency benchmarks, timeline visualizations) are hydrated client-side through a dedicated `InteractiveContent` wrapper that re-executes embedded script elements post-mount via `requestAnimationFrame`. The `PostInteractions` module manages scroll-linked heading tracking, TOC active-state synchronization, and code-copy event delegation.

**Layer 4 — Surface Topology**
Three client surfaces: homepage dashboard with category-filtered post grid and temporal activity feed, SSG-rendered article pages with sticky scrollable table-of-contents sidebar, and a JSON search API endpoint for client-side retrieval-augmented navigation.

---

## INTELLIGENCE STACK

| Component | Implementation | Purpose |
|---|---|---|
| Framework | Next.js 14 (App Router) | Static site generation with incremental static regeneration |
| Typography | Anton + Inter + JetBrains Mono (+ Instrument Serif pull-quotes) | Full-bleed display poster voice, technical sans body, mono metadata |
| Styling | Tailwind CSS + CSS custom properties | Dark-first design system with CSS variable theming |
| Math | KaTeX (server-side renderToString) | Zero-latency mathematical expression rendering |
| Syntax | Shiki (dual-theme code blocks) | Syntax highlighting matching system color scheme |
| Content | Markdown + gray-matter + marked | Custom pipeline with callout extensions and footnote support |
| Charts | Inline SVG with CSS transitions | Interactive data visualizations without JavaScript dependencies |

---

## POST MASS

The substrate currently hosts 11 primary research artifacts across 4 categories — a writeups-only publication, no résumé or portfolio surface:

**Security**
- AGSA Velour dynact:// Intent Injection — Google VRP finding: inner-intent URI injection via exported gateway activity
- Bazel ProxyHelper Credential Bleed — Google OSS VRP finding: JVM-global Authenticator leaking proxy credentials across boundaries, PR #29736
- Google Family Link TestingTools — Exported debug BroadcastReceiver with 10 permissionless actions, Phenotype-flag gated
- Silent Invigilator — Multi-modal exam surveillance with spatiotemporal risk accumulation (Flask, Flutter, YOLOv8, MediaPipe)

**Open Source / AI**
- LETHE — Offline zero-trust secure file exchange anchored in a wearable NFC ring (Ed25519, X25519, AES-256-GCM, cryptographic erasure; 15/15 self-tests, 15/15 attacks blocked)
- Five Fixes Upstream — Merged fixes in Bazel, Jupyter Notebook, Pangolin, Newt and Filecoin go-f3
- QuantFlow — Algorithmic trading system for Indian equity markets (15+ indicators, Kelly Criterion, Angel One integration)
- Visa Status Prediction — ML pipeline for visa processing time estimation (Random Forest, R² 0.87, React + Flask on serverless)
- Timeline: The Intelligence Explosion (2025–2027) — Eight-quarter projection with compute scaling models
- Singularity Report — Recursive self-improvement analysis with RSI simulation, Fermi paradox taxonomy, and phase transition framework

**Surface highlights**
- Home — full-bleed Anton name poster (`BENEDICT / CHACKO MATHEW`), publication stats ticker, writeup index with platform metadata, featured writeup-backed projects with animated specimens (`components/ProjectVisual.tsx`), field notes changelog, live IST clock, RSS link
- Article — full-bleed Anton title, progress bar, sticky numbered TOC, copy-link, print styles, eye view counter, emoji-only reactions (🔥 👀 💡 🎯), threaded comments, tilted photo author card, prev/next navigation
- Strictly writeups: no About page, no résumé, no portfolio/hunting-grounds sections. External links live only in the footer (GitHub, Email, RSS) and the writer's own project links.
- Theme: **dark mode by default** when no preference is stored (`localStorage.notebook-theme` is only set when the reader toggles); warm paper light theme remains available via the header toggle or `T`
- Brand mark: quill + open book logo sourced from `public/logo-mark.png` (transparent mask) in header/footer/hero watermark with sweep + tilt hover motion; dark rounded-tile favicons generated as `app/icon.png`, `app/apple-icon.png`, `public/favicon.ico`
- Keyboard shortcuts — `/` or `Ctrl/⌘ + K` search, `?` shortcuts, `T` theme toggle, `R` random writeup (colophon dialog included)

---

## ENGAGEMENT LAYER

Every writeup ships with an editorial reading experience: sticky table of contents, progress bar, copy-link, print styles, reactions (Fire / Interesting / Insightful / Accurate), and threaded comments.

| Surface | Implementation | Endpoint |
|---|---|---|
| Views | Eye counter; increments once per article per browser session | `GET / POST /api/posts/[slug]/views` |
| Reactions | Emoji-only toggle, optimistic update, persisted per visitor in `localStorage` | `POST /api/posts/[slug]/reactions` |
| Comments | One-level threads, optional display name, 2,000-char limit, rate limited | `POST /api/posts/[slug]/comments` |
| Hydration | Single fetch for counts + threads (reactions and comments share one store) | `GET /api/posts/[slug]/interactions` |

State is stored in `data/interactions.json` through `lib/interactions.ts` with an in-process write lock. Point `DATA_DIR` at a persistent volume in production, or set `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` to use Upstash Redis instead. The schema (`reactions`, `comments`) is normalized automatically on first read.

All figures inside writeups are functional HTML/SVG diagrams styled by the `.fig` / `.ds-*` system in `app/globals.css` — interactive tabs, sequence traces and state inspectors are wired up in `components/InteractiveContent.tsx`. No static images are used in posts.

---

## LOCOMOTION

```bash
# Install dependencies
npm install

# Activate development server with hot module replacement
npm run dev

# Compile static production bundle
npm run build

# Serve production build
npm start

# Validate type constraints
npm run typecheck
```

The development server materializes at `http://localhost:3000`. Static pages are generated at build time with SSG — each post is an independent compilation unit.

---

## CONTRIBUTION PROTOCOL

Research artifacts are inscribed as Markdown files in `content/posts/` with YAML frontmatter. Each artifact requires:

```yaml
---
title: "Describes the artifact with precision"
date: "YYYY-MM-DD"
category: ["Category1", "Category2"]
tags: ["Keyword1", "Keyword2"]
readingTime: "N min read"
summary: "A compression of the artifact's significance into 2-3 sentences"
---
```

Activity logs reside in `content/logs/` with minimal frontmatter — date only. Content is freeform Markdown, typically 1-3 paragraphs documenting temporal state transitions.

---

## DEPLOYMENT TOPOLOGY

The compiled substrate is deployed to GitHub Pages or any static hosting provider. The `npm run build` command produces an optimized `.next/` directory containing all SSG-generated HTML, JavaScript bundles, and CSS artifacts. No server-side runtime is required post-compilation.

---

## LICENSE

MIT — The substrate is freely forkable, modifiable, and redistributable. Attribution is appreciated but not enforced.

---

## SIGNAL

For inquiries, vulnerability disclosures, or collaboration proposals: `benedictcm1@gmail.com`

---

`> The universe wants to wake up. We are just the alarm clock.`
