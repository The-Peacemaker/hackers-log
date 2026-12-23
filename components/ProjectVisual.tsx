export default function ProjectVisual({ kind }: { kind: string }) {
  if (kind === 'lethe') {
    return (
      <div className="pv pv-lethe" aria-hidden="true">
        <svg viewBox="0 0 320 150" className="pv-svg">
          <defs>
            <radialGradient id="pv-lethe-glow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.28" />
              <stop offset="100%" stopColor="var(--accent)" stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle cx="62" cy="75" r="52" fill="url(#pv-lethe-glow)" />
          <circle cx="62" cy="75" r="38" className="pv-dash pv-rotate-slow" />
          <circle cx="62" cy="75" r="27" className="pv-ring-core" />
          <circle cx="62" cy="75" r="10" className="pv-ring-keyhole" />
          <path d="M126 75h34" className="pv-line" />
          <path d="M150 68l8 7-8 7" className="pv-line pv-arrow-head" />
          <g className="pv-chunks">
            <rect x="176" y="50" width="34" height="20" rx="4" className="pv-chunk pv-chunk-1" />
            <rect x="176" y="75" width="34" height="20" rx="4" className="pv-chunk pv-chunk-2" />
            <rect x="176" y="100" width="34" height="20" rx="4" className="pv-chunk pv-chunk-3" />
          </g>
          <path d="M224 75h26" className="pv-line" />
          <path d="M242 68l8 7-8 7" className="pv-line pv-arrow-head" />
          <rect x="260" y="54" width="44" height="42" rx="6" className="pv-shred-box" />
          <text x="282" y="71" textAnchor="middle" className="pv-svg-mono pv-shred-text">0000</text>
          <text x="282" y="86" textAnchor="middle" className="pv-svg-mono pv-svg-dim">VIEW 2</text>
        </svg>
      </div>
    );
  }

  if (kind === 'sentinelmesh') {
    return (
      <div className="pv pv-mesh" aria-hidden="true">
        <svg viewBox="0 0 320 150" className="pv-svg">
          <line x1="32" y1="78" x2="288" y2="78" className="pv-line pv-line-dim" />
          {[
            { x: 40, label: 'IN', cls: 'pv-node-1' },
            { x: 105, label: 'KAFKA', cls: 'pv-node-2' },
            { x: 170, label: 'AI', cls: 'pv-node-3' },
            { x: 235, label: 'CORR', cls: 'pv-node-4' },
            { x: 292, label: 'HUD', cls: 'pv-node-5' },
          ].map(n => (
            <g key={n.label}>
              <circle cx={n.x} cy="78" r="15" className={`pv-node ${n.cls}`} />
              <text x={n.x} y="112" textAnchor="middle" className="pv-svg-mono pv-svg-dim">{n.label}</text>
            </g>
          ))}
          <circle r="3.2" cy="78" fill="var(--accent)" className="pv-pulse-dot" />
          <rect x="40" y="34" width="90" height="12" rx="3" className="pv-bar pv-bar-1" />
          <rect x="40" y="126" width="140" height="6" rx="3" className="pv-bar pv-bar-2" />
          <text x="288" y="30" textAnchor="end" className="pv-svg-mono pv-svg-accent">&lt;10s MTTR</text>
        </svg>
      </div>
    );
  }

  if (kind === 'invigilator') {
    return (
      <div className="pv pv-invigilator" aria-hidden="true">
        <div className="pv-inv-grid">
          {Array.from({ length: 48 }).map((_, i) => (
            <span
              key={i}
              className={`pv-inv-cell ${[10, 19, 27, 28, 36, 44].includes(i) ? 'is-warn' : [28, 37].includes(i) ? 'is-hot' : ''}`}
              style={{ animationDelay: `${(i % 12) * 0.21}s` }}
            />
          ))}
        </div>
        <div className="pv-inv-hud">
          <span className="pv-svg-mono pv-svg-dim">GAZE</span>
          <div className="pv-inv-gaze"><span /></div>
          <span className="pv-svg-mono pv-svg-dim">POSE</span>
          <div className="pv-inv-gaze"><span className="is-tilt" /></div>
          <span className="pv-svg-mono pv-svg-accent">RISK 0.41</span>
        </div>
        <svg viewBox="0 0 320 150" className="pv-svg pv-inv-overlay">
          <rect x="228" y="34" width="56" height="36" rx="4" className="pv-inv-box" />
          <text x="256" y="56" textAnchor="middle" className="pv-svg-mono pv-svg-accent">PHONE</text>
          <path d="M18 120c40-36 80-36 120 0" className="pv-sweep" />
        </svg>
      </div>
    );
  }

  if (kind === 'quantflow') {
    return (
      <div className="pv pv-quant" aria-hidden="true">
        <svg viewBox="0 0 320 150" className="pv-svg">
          <line x1="20" y1="40" x2="300" y2="40" className="pv-grid-line" />
          <line x1="20" y1="78" x2="300" y2="78" className="pv-grid-line" />
          <line x1="20" y1="116" x2="300" y2="116" className="pv-grid-line" />
          <polyline
            points="24,106 52,96 78,102 104,82 132,88 158,68 186,74 214,52 242,60 270,38 296,44"
            className="pv-sparkline"
          />
          {[
            [52, 96, 14, 1], [104, 82, 18, 1], [158, 68, 16, 1], [214, 52, 14, 1], [270, 38, 16, 0],
          ].map(([x, y, h, up], i) => (
            <rect key={i} x={x} y={y} width="6" height={h} rx="1.5" className={up ? 'pv-candle-up' : 'pv-candle-down'} />
          ))}
          <g className="pv-signal">
            <rect x="244" y="104" width="60" height="22" rx="11" className="pv-signal-bg" />
            <text x="274" y="119" textAnchor="middle" className="pv-svg-mono">BULLISH</text>
          </g>
          <text x="24" y="26" className="pv-svg-mono pv-svg-dim">EMA21 &middot; RSI14 &middot; KELLY 0.5</text>
        </svg>
      </div>
    );
  }

  if (kind === 'minicpu') {
    return (
      <div className="pv pv-minicpu" aria-hidden="true">
        <div className="pv-cpu-row">
          {Array.from({ length: 16 }).map((_, i) => (
            <span key={i} className={`pv-bit ${[1, 4, 5, 9, 12, 15].includes(i) ? 'is-on' : ''}`} style={{ animationDelay: `${i * 0.13}s` }}>
              {[1, 4, 5, 9, 12, 15].includes(i) ? '1' : '0'}
            </span>
          ))}
        </div>
        <div className="pv-cpu-meta">
          <span className="pv-svg-mono pv-svg-dim">REG A</span>
          <code className="pv-cpu-code">0xA3F1</code>
          <span className="pv-svg-mono pv-svg-accent">MOV AL, [0x3F]</span>
        </div>
        <div className="pv-cpu-trace">
          {Array.from({ length: 7 }).map((_, i) => (
            <span key={i} style={{ animationDelay: `${i * 0.18}s` }} />
          ))}
        </div>
      </div>
    );
  }

  // sandbox
  return (
    <div className="pv pv-sandbox" aria-hidden="true">
      <div className="pv-syscalls">
        <div className="pv-syscall"><span>openat()</span><b className="ok">allow</b></div>
        <div className="pv-syscall"><span>ptrace()</span><b className="bad">deny</b></div>
        <div className="pv-syscall"><span>mount()</span><b className="bad">deny</b></div>
        <div className="pv-syscall"><span>read(fd)</span><b className="ok">audit</b></div>
      </div>
      <svg viewBox="0 0 110 120" className="pv-svg pv-shield">
        <path d="M55 8l36 14v30c0 26-16 44-36 58C35 96 19 78 19 52V22z" className="pv-shield-path" />
        <path d="M40 58l11 11 20-24" className="pv-shield-check" />
      </svg>
    </div>
  );
}
