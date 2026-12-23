---
title: "Five Fixes Upstream: What Merging Code into Bazel, Jupyter, Pangolin, Newt and Filecoin Taught Me"
date: "2026-12-20"
category: ["Open Source", "Security", "Computer Science"]
tags: ["Bazel", "Jupyter Notebook", "Pangolin", "Newt", "Filecoin go-f3", "Open Source", "Regression Tests"]
readingTime: "12 min read"
platform: "Open Source"
summary: "A JVM-global credential leak, a tree-view route that broke on a folder named notebooks, a non-transactional admin bootstrap, a holepunch that never re-resolved DNS, and two LRUs aliasing one cache. Five merged fixes, one shared shape."
---

None of these were glamorous. Five repositories, five different languages and codebases, and one recurring pattern: an invariant nobody wrote down, a boundary that leaked across it, and a regression test that now remembers the rule.

Between April and December 2026 I merged five upstream fixes — a security patch in **Google Bazel** (which earned a Google Patch Reward), and bug fixes in **Jupyter Notebook**, **Pangolin**, **Newt** and **Filecoin's go-f3**. Each had to pass a maintainer's review on its own terms, not mine.

Here is the tour, with a diagram that switches between them.

<div class="fig" data-tabs-root>
<div class="fig-head">
<span class="fig-head-title"><span class="nf nf-md-source_branch" aria-hidden="true"></span> Five upstream fixes &middot; symptom &rarr; root cause &rarr; proof</span>
<span class="fig-head-meta">merged 2026 &middot; every patch carries a test</span>
</div>
<div class="fig-controls" role="tablist" aria-label="Choose a repository">
<button type="button" class="fig-btn" role="tab" data-tab="bazel" aria-selected="true">01 Bazel</button>
<button type="button" class="fig-btn" role="tab" data-tab="jupyter" aria-selected="false">02 Jupyter</button>
<button type="button" class="fig-btn" role="tab" data-tab="pangolin" aria-selected="false">03 Pangolin</button>
<button type="button" class="fig-btn" role="tab" data-tab="newt" aria-selected="false">04 Newt</button>
<button type="button" class="fig-btn" role="tab" data-tab="f3" aria-selected="false">05 go-f3</button>
</div>
<div class="fig-body">
<div class="fig-panel" data-panel="bazel">
<div class="ds-row">
<div class="ds-node is-bad"><strong>Bug</strong><small>ProxyHelper installs a JVM-global <code>Authenticator</code> once; every later proxy endpoint receives the first proxy&rsquo;s credentials.</small></div>
<span class="ds-arrow">&rarr;</span>
<div class="ds-node"><strong>Fix</strong><small>Host:port-keyed <code>ConcurrentHashMap</code> of credentials, requestor-type filtering, no global fallback. JUnit coverage for exact host/port match and mismatch.</small></div>
<span class="ds-arrow">&rarr;</span>
<div class="ds-node is-ok"><strong>Proof</strong><small>Merged commit <code>dc50161</code> &middot; PR #29736 &middot; Google Patch Reward (OSS VRP tracker 502632524).</small></div>
</div>
<div class="ds-note" style="margin-top:0.85rem"><strong>Lesson:</strong> a process-global singleton is a security boundary nobody signed off on. <a href="/blog/bazel-credential-bleed">Full Bazel writeup &rarr;</a></div>
</div>
<div class="fig-panel" data-panel="jupyter" hidden>
<div class="ds-row">
<div class="ds-node is-bad"><strong>Bug</strong><small>Jupyter&rsquo;s tree view mis-routed nested paths that contained a directory literally named <code>notebooks</code>.</small></div>
<span class="ds-arrow">&rarr;</span>
<div class="ds-node"><strong>Fix</strong><small>Anchored the TypeScript route regex so it only matches the tree-view prefix, not any embedded segment.</small></div>
<span class="ds-arrow">&rarr;</span>
<div class="ds-node is-ok"><strong>Proof</strong><small>Playwright regression test &middot; merged PR #7903 &middot; shipped in Notebook 7.7.0.</small></div>
</div>
<div class="ds-note" style="margin-top:0.85rem"><strong>Lesson:</strong> an unanchored route regex is a path-routing bug waiting for a user with an ordinary folder name.</div>
</div>
<div class="fig-panel" data-panel="pangolin" hidden>
<div class="ds-row">
<div class="ds-node is-bad"><strong>Bug</strong><small><code>set-admin-credentials</code> could leave partially written state: admin rows, collisions and live sessions diverged.</small></div>
<span class="ds-arrow">&rarr;</span>
<div class="ds-node"><strong>Fix</strong><small>Wrapped it in a transaction: atomic inserts, deterministic oldest-admin selection, email-collision guard and post-commit session invalidation.</small></div>
<span class="ds-arrow">&rarr;</span>
<div class="ds-node is-ok"><strong>Proof</strong><small>Three regression tests &middot; 286/286 tests pass &middot; merged PR #4322.</small></div>
</div>
<div class="ds-note" style="margin-top:0.85rem"><strong>Lesson:</strong> admin bootstrapping is a state machine, not a few convenience queries. Make it deterministic and make it atomic.</div>
</div>
<div class="fig-panel" data-panel="newt" hidden>
<div class="ds-row">
<div class="ds-node is-bad"><strong>Bug</strong><small>Newt&rsquo;s holepunch resolved exit-node hostnames once at startup and never again &mdash; after DNS failover or migration it kept hammering stale IPs.</small></div>
<span class="ds-arrow">&rarr;</span>
<div class="ds-node"><strong>Fix</strong><small>TTL-based refresh of exit-node hostnames, keeping the last known-good addresses when DNS itself fails.</small></div>
<span class="ds-arrow">&rarr;</span>
<div class="ds-node is-ok"><strong>Proof</strong><small>Regression test for re-resolution and DNS-failure fallback &middot; merged PR #518.</small></div>
</div>
<div class="ds-note" style="margin-top:0.85rem"><strong>Lesson:</strong> caching DNS forever is easy; surviving a failover requires a TTL and a fallback policy.</div>
</div>
<div class="fig-panel" data-panel="f3" hidden>
<div class="ds-row">
<div class="ds-node is-bad"><strong>Bug</strong><small>In Filecoin&rsquo;s <code>go-f3</code> chainexchange, the <code>wanted</code> and <code>discovered</code> LRUs shared a single cache &mdash; entries aliased across two budgets.</small></div>
<span class="ds-arrow">&rarr;</span>
<div class="ds-node"><strong>Fix</strong><small>Separated the caches so each LRU accounts for its own entries independently.</small></div>
<span class="ds-arrow">&rarr;</span>
<div class="ds-node is-ok"><strong>Proof</strong><small>Regression test &middot; Go test, vet and build clean &middot; merged PR #1096.</small></div>
</div>
<div class="ds-note" style="margin-top:0.85rem"><strong>Lesson:</strong> &ldquo;shared cache&rdquo; sounds efficient until two eviction policies quietly disagree about what lives where.</div>
</div>
</div>
<div class="fig-foot">Bazel &middot; Jupyter &middot; Pangolin &middot; Newt &middot; Filecoin go-f3. Four more patches are in review: gVisor, Node.js, FlatBuffers and nsjail.</div>
</div>

## The merged record

| Repository | Change | Type | Proof |
|---|---|---|---|
| [bazelbuild/bazel](https://github.com/bazelbuild/bazel/commit/dc50161) | ProxyHelper credential bleed (CWE-522) | Security fix | JUnit tests · Google Patch Reward |
| [jupyter/notebook](https://github.com/jupyter/notebook/pull/7903) | Tree-view routing for nested `notebooks` paths | Bug fix | Playwright test · shipped in 7.7.0 |
| [fosrl/pangolin](https://github.com/fosrl/pangolin/pull/4322) | Transactional, deterministic `set-admin-credentials` | Correctness | 3 regression tests · 286/286 pass |
| [fosrl/newt](https://github.com/fosrl/newt/pull/518) | TTL-based exit-node hostname re-resolution | Reliability | Regression test + DNS-failure fallback |
| [filecoin-project/go-f3](https://github.com/filecoin-project/go-f3/pull/1096) | Separate wanted/discovered chainexchange caches | State bug | Regression test · `go test` / `vet` clean |

## The pattern behind all five

The surface details differ, but the workflow that produced merges was identical.

1. **Write down the invariant.** The bug exists in the gap between what the code assumes and what the interface promises. Bazel assumed one proxy per JVM. Jupyter assumed no directory would be called `notebooks`. Pangolin assumed a retry would see clean state. Newt assumed DNS answers never change. go-f3 assumed one cache could serve two eviction policies.
2. **Make the failure reproducible offline.** A minimal test that fails on `main` and passes with the patch is worth more than a long explanation. It is also the artifact maintainers actually want.
3. **Keep the diff narrow.** Fix the boundary, not the surrounding architecture. The Bazel patch replaced the global authenticator plumbing cleanly rather than rewriting the downloader. The Jupyter fix anchored one regex. The Newt fix added a TTL refresh without changing startup semantics.
4. **Respect the project&rsquo;s idioms.** Java tests in Bazel&rsquo;s runner, a Playwright test for a Jupyter TypeScript route, Go table tests in go-f3. A patch that ignores house style asks the reviewer to do extra work.
5. **Write the commit message for the next person.** State the symptom, the root cause, the fix, and the verification command. Six months later that paragraph is the only thing between a reader and the same bug.

## In review

Patches in flight as of publication:

- **gVisor** — ptrace access modes
- **Node.js** — permission model
- **FlatBuffers** — verifier bounds
- **nsjail** — host-local route isolation

## Why it matters for security research

Every security finding I have disclosed — the AGSA `dynact://` inner-intent injection, the Family Link debug broadcast receiver, the Bazel credential bleed — ended in the same place: a maintainer decides whether the finding is real, and then whether the proposed fix is safe. Writing the fix is part of proving the finding. It forces the report to be precise about the boundary, the preconditions and the residual risk.

If a dependency you build on routes through an untrusted network, resolves names or wraps around a credential, go read its grey edges. Then send a patch.

## References

- Google Open Source Software Vulnerability Reward Program rules: [bughunters.google.com/open-source-security](https://bughunters.google.com/open-source-security)
- Bazel commit `dc50161`: [github.com/bazelbuild/bazel/commit/dc50161](https://github.com/bazelbuild/bazel/commit/dc50161)
- Jupyter Notebook PR #7903: [github.com/jupyter/notebook/pull/7903](https://github.com/jupyter/notebook/pull/7903)
- Pangolin PR #4322: [github.com/fosrl/pangolin/pull/4322](https://github.com/fosrl/pangolin/pull/4322)
- Newt PR #518: [github.com/fosrl/newt/pull/518](https://github.com/fosrl/newt/pull/518)
- Filecoin go-f3 PR #1096: [github.com/filecoin-project/go-f3/pull/1096](https://github.com/filecoin-project/go-f3/pull/1096)
