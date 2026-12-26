'use client';

import { useEffect, useRef } from 'react';

function initSimulator(root: HTMLElement) {
  const simPhone = root.querySelector('#sim-phone') as HTMLInputElement | null;
  const simBook = root.querySelector('#sim-book') as HTMLInputElement | null;
  const simGaze = root.querySelector('#sim-gaze') as HTMLInputElement | null;
  const simHead = root.querySelector('#sim-head') as HTMLInputElement | null;
  const simDown = root.querySelector('#sim-down') as HTMLInputElement | null;
  const simTemp = root.querySelector('#sim-temp') as HTMLInputElement | null;
  const resetBtn = root.querySelector('#sim-reset') as HTMLElement | null;
  const gauge = root.querySelector('#gauge-active') as HTMLElement | null;
  const scoreDisplay = root.querySelector('#sim-score-display') as HTMLElement | null;
  const tier = root.querySelector('#sim-tier') as HTMLElement | null;
  const composition = root.querySelector('#sim-composition') as HTMLElement | null;
  const heatmap = root.querySelector('#temporal-heatmap') as HTMLElement | null;
  const activeFramesEl = root.querySelector('#sim-active-frames') as HTMLElement | null;

  if (!gauge || !scoreDisplay || !tier || !composition || !heatmap || !activeFramesEl) return;

  let html = '';
  for (let i = 0; i < 90; i++) html += '<div class="frame-cell" style="aspect-ratio:3/1;border-radius:2px;transition:all 0.3s ease;background:var(--border);opacity:0.15"></div>';
  heatmap.innerHTML = html;

  const compute = () => {
    const phone = simPhone?.checked || false;
    const book = simBook?.checked || false;
    const gaze = simGaze?.checked || false;
    const head = simHead?.checked || false;
    const down = simDown?.checked || false;
    const temp = simTemp?.checked || false;

    const O = phone ? 1.0 : (book ? 0.45 : 0.0);
    const E = gaze ? 0.35 : 0;
    const H = head ? 0.30 : 0;
    const D = down ? 0.25 : 0;
    const C = temp ? 0.20 : 0;

    let score = 100 * (0.40 * O + 0.22 * E + 0.16 * H + 0.14 * D + 0.08 * C);
    if (phone) score = Math.max(score, 85);
    score = Math.min(score, 100);

    scoreDisplay.textContent = Math.round(score).toString();

    const circumference = 314;
    gauge.setAttribute('stroke-dasharray', `${(score / 100) * circumference} ${circumference}`);

    let color = '#22c55e';
    let tierText = 'Normal — No Anomalies Detected';
    if (score >= 90) { color = '#ef4444'; tierText = 'Critical Escalation — Immediate Intervention Required'; }
    else if (score >= 80) { color = '#f97316'; tierText = 'High Alert — Escalating to Admin'; }
    else if (score >= 60) { color = '#eab308'; tierText = 'Alert — Suspicious Activity Detected'; }
    gauge.setAttribute('stroke', color);

    tier.style.background = `${color}20`;
    tier.style.color = color;
    tier.textContent = tierText;

    composition.textContent = `0.40·${O.toFixed(2)} + 0.22·${E.toFixed(2)} + 0.16·${H.toFixed(2)} + 0.14·${D.toFixed(2)} + 0.08·${C.toFixed(2)} = ${score.toFixed(1)}`;

    const cells = heatmap?.querySelectorAll('.frame-cell') || [];
    const active = [phone, book, gaze, head, down, temp].filter(Boolean).length * 15;
    activeFramesEl.textContent = Math.min(active, 90).toString();
    cells.forEach((cell, i) => {
      const el = cell as HTMLElement;
      if (i < Math.min(active, 90)) {
        const intensity = Math.min(1, (score / 100) * (1 - i / 90));
        if (intensity > 0.6) el.style.background = '#ef4444';
        else if (intensity > 0.3) el.style.background = '#f59e0b';
        else el.style.background = '#22c55e';
        el.style.opacity = (0.4 + 0.6 * (1 - i / 90)).toString();
      } else {
        el.style.background = 'var(--border)';
        el.style.opacity = '0.15';
      }
    });
  };

  const triggers = [simPhone, simBook, simGaze, simHead, simDown, simTemp].filter(Boolean) as HTMLInputElement[];
  triggers.forEach(cb => cb.addEventListener('change', compute));
  resetBtn?.addEventListener('click', () => {
    triggers.forEach(cb => { cb.checked = false; });
    compute();
  });

  compute();
}

function initBenchmark(root: HTMLElement) {
  const tabs = root.querySelectorAll('.bench-tab');
  const container = document.getElementById('bench-container');
  const fpsEl = document.getElementById('bench-fps');
  if (!tabs.length || !container || !fpsEl) return;

  const colors = ['#3b82f6', '#6366f1', '#8b5cf6', '#d946ef', '#06b6d4'];
  const pipelineStagesCpu = [
    { name: 'Frame Ingestion', ms: 2.1 },
    { name: 'MediaPipe FaceMesh', ms: 24.5 },
    { name: 'YOLOv8n (every N=15)', ms: 5.5 },
    { name: 'ByteTrack + HUD', ms: 12.3 },
    { name: 'Async Logger', ms: 0.1 },
  ];
  const pipelineStagesGpu = [
    { name: 'Frame Ingestion', ms: 1.8 },
    { name: 'MediaPipe FaceMesh', ms: 8.2 },
    { name: 'YOLOv8n (every N=15)', ms: 1.4 },
    { name: 'ByteTrack + HUD', ms: 4.1 },
    { name: 'Async Logger', ms: 0.1 },
  ];

  const updateBars = (mode: string) => {
    const data = mode === 'gpu' ? pipelineStagesGpu : pipelineStagesCpu;
    const total = data.reduce((s, d) => s + d.ms, 0);

    const rows = container.querySelectorAll('.bench-row');
    rows.forEach((r, i) => {
      const el = r as HTMLElement;
      const val = parseFloat(el.dataset[mode] || '0');
      const pct = Math.max(1, (val / Math.max(...data.map(d => d.ms))) * 100);
      const bar = el.querySelector('.bench-bar') as HTMLElement | null;
      const valEl = el.querySelector('.bench-val') as HTMLElement | null;
      if (bar) { bar.style.width = pct + '%'; bar.style.background = colors[i % colors.length]; }
      if (valEl) valEl.textContent = val.toFixed(1) + ' ms';
    });

    fpsEl.textContent = `~${(1000 / total).toFixed(1)} FPS (${mode.toUpperCase()}) · ${total.toFixed(1)} ms total latency`;
  };

  const handleClick = (e: Event) => {
    const btn = e.currentTarget as HTMLElement;
    tabs.forEach(t => t.classList.remove('active'));
    btn.classList.add('active');
    updateBars(btn.dataset.mode || 'cpu');
  };

  tabs.forEach(tab => tab.addEventListener('click', handleClick));
  (tabs[0] as HTMLElement)?.classList.add('active');
  updateBars('cpu');
}

function initCopyButtons(root: HTMLElement) {
  const handleCopy = (e: MouseEvent) => {
    const btn = (e.target as HTMLElement).closest('.copy-code-btn') as HTMLElement | null;
    if (!btn) return;
    const code = decodeURIComponent(btn.getAttribute('data-code') || '');
    navigator.clipboard.writeText(code).then(() => {
      const oldHTML = btn.innerHTML;
      btn.innerHTML = '<span class="nf nf-fa-check" aria-hidden="true"></span>Copied';
      btn.classList.add('is-done');
      window.setTimeout(() => {
        btn.innerHTML = oldHTML;
        btn.classList.remove('is-done');
      }, 2000);
    }).catch(() => {
      /* clipboard unavailable */
    });
  };

  root.addEventListener('click', handleCopy);
  return () => root.removeEventListener('click', handleCopy);
}

// Generic tabbed diagram controller. Markup:
// <div data-tabs-root> <button data-tab="a">…</button> <div data-panel="a">…</div> </div>
function initTabbedDiagrams(root: HTMLElement) {
  const roots = root.querySelectorAll<HTMLElement>('[data-tabs-root]');
  const cleanups: (() => void)[] = [];

  roots.forEach(diagram => {
    const buttons = Array.from(diagram.querySelectorAll<HTMLButtonElement>('[data-tab]'));
    const panels = Array.from(diagram.querySelectorAll<HTMLElement>('[data-panel]'));
    if (buttons.length === 0) return;

    const activate = (name: string) => {
      buttons.forEach(btn => {
        btn.setAttribute('aria-selected', btn.dataset.tab === name ? 'true' : 'false');
      });
      panels.forEach(panel => {
        // Only toggle panels that belong to this diagram, not nested diagrams.
        if (panel.closest('[data-tabs-root]') !== diagram) return;
        panel.hidden = panel.dataset.panel !== name;
      });
    };

    buttons.forEach(btn => {
      const onClick = () => {
        if (btn.dataset.tab) activate(btn.dataset.tab);
      };
      btn.addEventListener('click', onClick);
      cleanups.push(() => btn.removeEventListener('click', onClick));
    });

    const initial = buttons.find(b => b.getAttribute('aria-selected') === 'true') || buttons[0];
    if (initial?.dataset.tab) activate(initial.dataset.tab);
  });

  return () => cleanups.forEach(fn => fn());
}

function initLetheDemo(root: HTMLElement) {
  const demos = Array.from(root.querySelectorAll<HTMLElement>('[data-lethe-demo]'));
  const cleanups: (() => void)[] = [];

  const randomHex = (bytes: number) => {
    const arr = new Uint8Array(bytes);
    if (window.crypto?.getRandomValues) {
      window.crypto.getRandomValues(arr);
    } else {
      for (let i = 0; i < bytes; i++) arr[i] = Math.floor(Math.random() * 256);
    }
    return Array.from(arr, b => b.toString(16).padStart(2, '0')).join('');
  };
  const shortHex = (hex: string) => `${hex.slice(0, 4)} ${hex.slice(4, 8)} … ${hex.slice(-4)}`;

  demos.forEach(demo => {
    const q = <T extends Element>(sel: string) => demo.querySelector<T>(sel);
    const runBtn = q<HTMLButtonElement>('[data-lethe-run]');
    const spendBtn = q<HTMLButtonElement>('[data-lethe-spend]');
    const resetBtn = q<HTMLButtonElement>('[data-lethe-reset]');
    const status = q<HTMLElement>('[data-lethe-status]');
    const caption = q<HTMLElement>('[data-lethe-caption]');
    const fileState = q<HTMLElement>('[data-file-state]');
    const fileMessage = q<HTMLElement>('[data-lethe-message]');
    const aEph = q<HTMLElement>('[data-alpha-eph]');
    const bEph = q<HTMLElement>('[data-bravo-eph]');
    const aShared = q<HTMLElement>('[data-alpha-shared]');
    const bShared = q<HTMLElement>('[data-bravo-shared]');
    const aKey = q<HTMLElement>('[data-alpha-key]');
    const bKey = q<HTMLElement>('[data-bravo-key]');
    const steps = Array.from(demo.querySelectorAll<HTMLElement>('.lethe-step'));
    if (!runBtn || !spendBtn || !status) return;

    let timers: number[] = [];
    const clearTimers = () => {
      timers.forEach(t => window.clearTimeout(t));
      timers = [];
    };
    const setText = (el: HTMLElement | null, text: string) => {
      if (el) el.textContent = text;
    };
    const markSteps = (n: number) => {
      steps.forEach(step => {
        const num = Number(step.dataset.step || '0');
        step.classList.toggle('is-done', num <= n);
      });
    };

    const reset = () => {
      clearTimers();
      demo.dataset.state = 'idle';
      markSteps(0);
      [aEph, bEph, aShared, bShared, aKey, bKey].forEach(el => {
        if (el) {
          el.textContent = '—';
          el.classList.remove('is-live', 'is-dead');
        }
      });
      setText(status, 'Idle · no keys in memory');
      setText(caption, 'waiting for tap');
      setText(fileState, 'sealed');
      setText(fileMessage, 'ciphertext on disk · readable only with the key');
      fileMessage?.classList.remove('is-dead');
      runBtn.disabled = false;
      runBtn.textContent = 'Run handshake';
      spendBtn.disabled = true;
      spendBtn.classList.remove('is-ready');
    };

    const run = () => {
      reset();
      demo.dataset.state = 'running';
      runBtn.disabled = true;
      runBtn.textContent = 'Running…';
      const ephA = randomHex(16);
      const ephB = randomHex(16);
      const shared = randomHex(16);
      const key = randomHex(16);

      timers.push(window.setTimeout(() => {
        setText(aEph, shortHex(ephA));
        aEph?.classList.add('is-live');
        markSteps(1);
        setText(caption, 'tap 1 → ring + eph_pub + nonce + challenge');
        setText(status, 'TAP 1 · trust information only');
      }, 160));

      timers.push(window.setTimeout(() => {
        setText(bEph, shortHex(ephB));
        bEph?.classList.add('is-live');
        markSteps(2);
        setText(caption, 'tap 2 → signed challenge + eph_pub');
        setText(status, 'TAP 2 · challenge signed by keystore');
      }, 1080));

      timers.push(window.setTimeout(() => {
        setText(aShared, shortHex(shared));
        setText(bShared, shortHex(shared));
        aShared?.classList.add('is-live');
        bShared?.classList.add('is-live');
        markSteps(3);
        setText(caption, 'X25519 shared secret agrees');
        setText(status, 'X25519 · shared secret agrees');
      }, 2000));

      timers.push(window.setTimeout(() => {
        setText(aKey, shortHex(key));
        setText(bKey, shortHex(key));
        aKey?.classList.add('is-live');
        bKey?.classList.add('is-live');
        markSteps(4);
        setText(caption, 'HKDF → identical AES-256 keys');
        setText(status, 'KEY MATCH · AES-256 derived twice');
      }, 2920));

      timers.push(window.setTimeout(() => {
        markSteps(5);
        setText(fileState, 'view 1 / 1');
        setText(fileMessage, 'plaintext released · policy consumed · key ready to be wiped');
        setText(status, 'VIEW GRANTED · 64 KB GCM chunks verified');
        setText(caption, 'view 1 / 1 granted');
        spendBtn.disabled = false;
        spendBtn.classList.add('is-ready');
        runBtn.disabled = false;
        runBtn.textContent = 'Run again';
        demo.dataset.state = 'viewed';
      }, 3840));
    };

    const spend = () => {
      if (spendBtn.disabled) return;
      spendBtn.disabled = true;
      spendBtn.classList.remove('is-ready');
      markSteps(6);
      [aShared, bShared, aKey, bKey].forEach(el => {
        if (el) {
          el.textContent = '0000 0000 … 0000';
          el.classList.remove('is-live');
          el.classList.add('is-dead');
        }
      });
      setText(fileState, 'unreadable');
      setText(fileMessage, 'Access denied. Cryptographic key has been destroyed.');
      fileMessage?.classList.add('is-dead');
      setText(caption, 'buffer zeroed · slot wiped · noise remains');
      setText(status, 'ERASED · key zeroed + slot unlinked (prototype)');
      demo.dataset.state = 'erased';
    };

    const onRun = () => run();
    const onSpend = () => spend();
    const onReset = () => reset();
    runBtn.addEventListener('click', onRun);
    spendBtn.addEventListener('click', onSpend);
    resetBtn?.addEventListener('click', onReset);
    cleanups.push(() => {
      clearTimers();
      runBtn.removeEventListener('click', onRun);
      spendBtn.removeEventListener('click', onSpend);
      resetBtn?.removeEventListener('click', onReset);
    });
    reset();
  });

  return () => cleanups.forEach(fn => fn());
}

function initBazelLab(root: HTMLElement) {
  const labs = Array.from(root.querySelectorAll<HTMLElement>('[data-bazel-lab]'));
  const cleanups: (() => void)[] = [];
  const B64 = 'Q29ycFVzZXI6U3VwZXJTZWNyZXRDb3JwUGFzczEyMyE='; // CorpUser:SuperSecretCorpPass123!

  labs.forEach(lab => {
    const q = <T extends Element>(sel: string) => lab.querySelector<T>(sel);
    const routeBtns = Array.from(lab.querySelectorAll<HTMLButtonElement>('[data-bzl-route]'));
    const scopeInput = q<HTMLInputElement>('[data-bzl-scope]');
    const scopeLabel = q<HTMLElement>('[data-bzl-scope-label]');
    const guard = q<HTMLElement>('[data-bzl-guard]');
    const scopeVal = q<HTMLElement>('[data-bzl-scope-val]');
    const userEl = q<HTMLElement>('[data-bzl-user]');
    const passEl = q<HTMLElement>('[data-bzl-pass]');
    const answerEl = q<HTMLElement>('[data-bzl-answer]');
    const bootBtn = q<HTMLButtonElement>('[data-bzl-step="boot"]');
    const reqBtn = q<HTMLButtonElement>('[data-bzl-step="request"]');
    const resetBtn = q<HTMLButtonElement>('[data-bzl-reset]');
    const wire = q<HTMLElement>('[data-bzl-wire]');
    const verdict = q<HTMLElement>('.bzl-verdict');
    const vTag = q<HTMLElement>('[data-bzl-verdict-tag]');
    const vText = q<HTMLElement>('[data-bzl-verdict-text]');
    if (!bootBtn || !reqBtn || !wire || !vTag || !vText) return;

    let booted = false;
    let scoped = Boolean(scopeInput?.checked);
    let route: 'a' | 'b' = 'a';

    const ROUTES = {
      a: { label: 'Proxy-A · proxy-a.corp.com:8080', host: 'proxy-a.corp.com', port: '8080', configured: true },
      b: { label: 'Proxy-B · proxy-b.attacker.com:8443', host: 'proxy-b.attacker.com', port: '8443', configured: false },
    };

    const setText = (el: Element | null, text: string) => {
      if (el) el.textContent = text;
    };
    const setVerdict = (kind: string, tag: string, text: string) => {
      if (verdict) verdict.dataset.kind = kind;
      setText(vTag, tag);
      setText(vText, text);
    };
    const syncScopeLabel = () => {
      setText(scopeLabel, scoped ? 'ON — host:port map (the patch)' : 'OFF — JVM-global closure (vulnerable)');
    };
    const paintRoutes = () => {
      routeBtns.forEach(btn => {
        const on = btn.dataset.bzlRoute === route;
        btn.classList.toggle('is-active', on);
        btn.setAttribute('aria-pressed', String(on));
      });
    };

    const reset = (note?: string) => {
      booted = false;
      scoped = Boolean(scopeInput?.checked);
      syncScopeLabel();
      setText(guard, 'authenticatorSet = false');
      setText(scopeVal, '—');
      setText(userEl, '—');
      setText(passEl, '—');
      setText(answerEl, '—');
      bootBtn.disabled = false;
      reqBtn.disabled = true;
      lab.dataset.state = scoped ? 'scoped' : 'idle';
      setText(wire, 'idle — no connection attempted');
      setVerdict(
        'idle',
        'STANDBY',
        note ||
          'Pick a route, install the authenticator, then open a CONNECT request. Watch who receives the credentials.'
      );
    };

    const boot = () => {
      if (booted) return;
      booted = true;
      scoped = Boolean(scopeInput?.checked);
      syncScopeLabel();
      setText(guard, 'authenticatorSet = true');
      setText(scopeVal, scoped ? 'proxy-a.corp.com:8080' : 'JVM-GLOBAL · any proxy');
      setText(userEl, 'CorpUser');
      setText(passEl, 'SuperSecretCorpPass123!');
      setText(answerEl, scoped ? 'map.get(host:port) or null' : 'every PROXY challenge');
      bootBtn.disabled = true;
      reqBtn.disabled = false;
      lab.dataset.state = scoped ? 'scoped' : 'booted';
      setText(
        wire,
        '> Authenticator.setDefault(new ProxyHelperAuthenticator())\n> first call wins — later installAuthenticator() calls are ignored'
      );
      setVerdict(
        'installed',
        scoped ? 'SCOPED' : 'INSTALLED',
        scoped
          ? 'Credentials stored under proxy-a.corp.com:8080. Any other proxy resolves to null.'
          : 'The anonymous Authenticator closes over CorpUser and SuperSecretCorpPass123! and answers every PROXY challenge — regardless of host or port.'
      );
    };

    const request = () => {
      if (!booted) return;
      const r = ROUTES[route];
      const lines = [
        `> route: ${r.label}`,
        `→ TCP connect ${r.host}:${r.port}`,
        '→ CONNECT download.bazel.io:443 HTTP/1.1',
        '← HTTP/1.1 407 Proxy Authentication Required',
        '   Proxy-Authenticate: Basic realm="corp-proxy"',
      ];
      if (r.configured || !scoped) {
        lines.push(
          '→ CONNECT download.bazel.io:443',
          `   Proxy-Authorization: Basic ${B64}`,
          scoped ? '   host:port match → credentials released' : '   getRequestingHost() never checked',
          '← HTTP/1.1 200 Connection Established',
          '→ TLS ClientHello (inside tunnel)'
        );
        setText(wire, lines.join('\n'));
        if (r.configured) {
          setVerdict(
            'ok',
            'EXPECTED',
            'Proxy-A is the configured endpoint. getPasswordAuthentication() returns the CorpUser credentials — the legitimate path.'
          );
          lab.dataset.state = 'ok';
        } else {
          setVerdict(
            'leak',
            'LEAK',
            `Proxy-B is not the configured proxy, yet getPasswordAuthentication() returned the cached credential. Basic ${B64} decodes to CorpUser:SuperSecretCorpPass123! — the attacker proxy now holds your corporate credentials.`
          );
          lab.dataset.state = 'leak';
        }
      } else {
        lines.push(
          '   lookup key = "proxy-b.attacker.com:8443"',
          '   no entry in proxyCredentials map',
          '   getPasswordAuthentication() → null',
          '← connection closed · Bazel download fails closed'
        );
        setText(wire, lines.join('\n'));
        setVerdict(
          'blocked',
          'BLOCKED',
          'Scoped lookup finds no credentials for proxy-b.attacker.com:8443. The authenticator returns null and the connection fails closed. Nothing leaks.'
        );
        lab.dataset.state = 'blocked';
      }
    };

    const onRoute = (btn: HTMLButtonElement) => {
      const next = btn.dataset.bzlRoute === 'b' ? 'b' : 'a';
      if (next === route) return;
      route = next;
      paintRoutes();
      if (!booted) {
        setVerdict('idle', 'ROUTE SET', `Traffic will be sent through ${ROUTES[route].label}. Install the authenticator and open CONNECT.`);
      } else {
        setText(wire, `> route: ${ROUTES[route].label}\n> authenticator installed — press "open CONNECT"`);
        setVerdict('idle', 'ROUTE SET', `Traffic will be sent through ${ROUTES[route].label}.`);
      }
    };

    const onScopeChange = () => {
      const next = Boolean(scopeInput?.checked);
      if (next === scoped) return;
      scoped = next;
      syncScopeLabel();
      if (booted) {
        reset('JVM reset — Authenticator.setDefault() cannot be uninstalled without reflection. Scope policy changed.');
      } else {
        setVerdict(
          'idle',
          'STANDBY',
          scoped
            ? 'Scoped mode armed: each proxy entry is keyed by host:port; unknown proxies receive null.'
            : 'Legacy mode armed: one JVM-global closure will answer for every proxy.'
        );
      }
    };

    const routeHandlers = routeBtns.map(btn => {
      const fn = () => onRoute(btn);
      btn.addEventListener('click', fn);
      return () => btn.removeEventListener('click', fn);
    });
    const onBoot = () => boot();
    const onReq = () => request();
    const onReset = () => reset();
    bootBtn.addEventListener('click', onBoot);
    reqBtn.addEventListener('click', onReq);
    resetBtn?.addEventListener('click', onReset);
    scopeInput?.addEventListener('change', onScopeChange);

    paintRoutes();
    syncScopeLabel();
    reset();

    cleanups.push(() => {
      routeHandlers.forEach(fn => fn());
      bootBtn.removeEventListener('click', onBoot);
      reqBtn.removeEventListener('click', onReq);
      resetBtn?.removeEventListener('click', onReset);
      scopeInput?.removeEventListener('change', onScopeChange);
    });
  });

  return () => cleanups.forEach(fn => fn());
}

function initHeadingAnchors(root: HTMLElement) {
  const headings = root.querySelectorAll<HTMLElement>('h2[id], h3[id], h4[id]');
  const timers: number[] = [];

  headings.forEach(heading => {
    if (heading.querySelector('.heading-anchor')) return;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'heading-anchor';
    btn.setAttribute('aria-label', 'Copy link to this section');
    btn.title = 'Copy link to section';
    btn.textContent = '#';
    btn.addEventListener('click', async () => {
      const url = `${window.location.origin}${window.location.pathname}#${heading.id}`;
      try {
        await navigator.clipboard.writeText(url);
      } catch {
        /* ignore */
      }
      history.replaceState(null, '', `#${heading.id}`);
      btn.textContent = '✓';
      btn.classList.add('is-done');
      const timer = window.setTimeout(() => {
        btn.textContent = '#';
        btn.classList.remove('is-done');
      }, 1600);
      timers.push(timer);
    });
    heading.appendChild(btn);
  });

  return () => timers.forEach(t => window.clearTimeout(t));
}

export default function InteractiveContent({ html }: { html: string }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const cleanupCopy = initCopyButtons(el);
    const cleanupTabs = initTabbedDiagrams(el);
    const cleanupAnchors = initHeadingAnchors(el);
    const cleanupLethe = initLetheDemo(el);
    const cleanupBazel = initBazelLab(el);

    // Use rAF to ensure DOM is fully committed
    const id = requestAnimationFrame(() => {
      initSimulator(el);
      initBenchmark(el);
    });

    return () => {
      cleanupCopy();
      cleanupTabs();
      cleanupAnchors();
      cleanupLethe();
      cleanupBazel();
      cancelAnimationFrame(id);
    };
  }, [html]);

  return (
    <article
      ref={ref}
      className="prose"
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
