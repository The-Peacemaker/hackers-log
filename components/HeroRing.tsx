'use client';

import { useEffect, useRef, useState } from 'react';

const PHASES = [
  {
    key: 'tap1',
    tag: 'TAP 01',
    title: 'Trust crosses the field',
    detail: 'The ring releases 128 bytes of issuer-attested identity, an ephemeral X25519 public key, a nonce and a challenge. No file ever crosses the NFC field.',
    keyHex: null as string | null,
    status: 'RING READ',
  },
  {
    key: 'tap2',
    tag: 'TAP 02',
    title: 'Challenge signed by the keystore',
    detail: 'Bravo answers with an Ed25519 signature over Alpha\u2019s challenge. A cloned ring alone cannot answer; stale taps and replayed nonces are rejected.',
    keyHex: null,
    status: 'MUTUAL AUTH',
  },
  {
    key: 'derive',
    tag: 'X25519 \u2192 HKDF-SHA256',
    title: 'The key is never transmitted',
    detail: 'Both devices independently derive the same 32-byte AES-256 key: shared secret \u2192 HKDF(salt = session id, info = LETHE:AES256-GCM:v1). Nothing to intercept.',
    keyHex: '8f3a\u2026c2d1',
    status: 'KEY MATCH',
  },
  {
    key: 'seal',
    tag: 'AES-256-GCM \u00b7 64 KB',
    title: 'File sealed into verified chunks',
    detail: 'Each 64 KB frame carries a fresh 96-bit nonce, length and GCM tag. A signed one-view policy envelope binds the ciphertext hash to expiry and recipient.',
    keyHex: '8f3a\u2026c2d1',
    status: 'FILE SEALED',
  },
  {
    key: 'erase',
    tag: 'NIST SP 800-88',
    title: 'Access denied. Cryptographic key destroyed.',
    detail: 'The single view is spent. The key buffer and slot are overwritten with zeros; the ciphertext stays on disk as random noise. Mathematically gone.',
    keyHex: '0000\u20260000',
    status: 'ERASED',
  },
];

export default function HeroRing() {
  const [step, setStep] = useState(-1);
  const [running, setRunning] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!running) return;
    if (step >= PHASES.length - 1) {
      setRunning(false);
      return;
    }
    timerRef.current = window.setTimeout(() => {
      setStep(prev => Math.min(prev + 1, PHASES.length - 1));
    }, 1150);
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, [running, step]);

  const start = () => {
    if (running) return;
    setStep(0);
    setRunning(true);
  };

  const phase = step >= 0 ? PHASES[step] : null;
  const state = step < 0 ? 'idle' : running ? 'running' : phase?.key ?? 'idle';
  const done = step === PHASES.length - 1;
  const displayStatus = phase ? phase.status : 'STANDBY';

  return (
    <div className="hero-ring-card" data-state={state}>
      <div className="hero-ring-head">
        <span className="hero-ring-kicker">
          <span className="hero-ring-kicker-dot" aria-hidden="true" />
          Live diagram &middot; Fig. 01
        </span>
        <span className={`hero-ring-status ${done ? 'is-danger' : ''}`}>{displayStatus}</span>
      </div>

      <div className="hero-ring-stage">
        <svg
          className="hero-ring-svg"
          viewBox="0 0 320 320"
          role="img"
          aria-label="Interactive LETHE ring protocol diagram"
        >
          <defs>
            <radialGradient id="ringGlow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.22" />
              <stop offset="55%" stopColor="var(--accent)" stopOpacity="0.05" />
              <stop offset="100%" stopColor="var(--accent)" stopOpacity="0" />
            </radialGradient>
          </defs>

          <g className="hero-ring-scale" aria-hidden="true">
            {Array.from({ length: 72 }).map((_, i) => (
              <line
                key={i}
                x1="160"
                y1={i % 6 === 0 ? 9 : 12}
                x2="160"
                y2="17"
                transform={`rotate(${i * 5} 160 160)`}
                className={`hero-ring-tick ${i % 6 === 0 ? 'hero-ring-tick--major' : ''}`}
              />
            ))}
          </g>

          <g className="hero-ring-cross" aria-hidden="true">
            <line x1="160" y1="0" x2="160" y2="320" />
            <line x1="0" y1="160" x2="320" y2="160" />
          </g>

          <circle cx="160" cy="160" r="148" fill="url(#ringGlow)" className="hero-ring-glow" />
          <circle cx="160" cy="160" r="132" className="hero-ring-orbit hero-ring-orbit--outer" />
          <circle cx="160" cy="160" r="106" className="hero-ring-orbit hero-ring-orbit--mid" />
          <circle cx="160" cy="160" r="80" className="hero-ring-track" />
          <circle cx="160" cy="160" r="80" className="hero-ring-progress" />

          {/* orbiting labels */}
          <g className="hero-ring-rotor">
            <circle cx="160" cy="28" r="3.5" className="hero-ring-sat" />
            <circle cx="292" cy="160" r="3.5" className="hero-ring-sat hero-ring-sat--dim" />
            <circle cx="160" cy="292" r="3.5" className="hero-ring-sat hero-ring-sat--dim" />
            <circle cx="28" cy="160" r="3.5" className="hero-ring-sat hero-ring-sat--dim" />
          </g>

          {/* NFC arcs */}
          <g className="hero-ring-waves" aria-hidden="true">
            <path d="M90 126c-11 20-11 48 0 68" />
            <path d="M72 110c-18 30-18 70 0 100" />
            <path d="M230 126c11 20 11 48 0 68" />
            <path d="M248 110c18 30 18 70 0 100" />
          </g>

          <g className="hero-ring-ticks" aria-hidden="true">
            <line x1="160" y1="74" x2="160" y2="84" />
            <line x1="160" y1="236" x2="160" y2="246" />
            <line x1="74" y1="160" x2="84" y2="160" />
            <line x1="236" y1="160" x2="246" y2="160" />
          </g>

        </svg>

        <span className="hero-ring-corner hero-ring-corner--tl" aria-hidden="true">NFC 13.56</span>
        <span className="hero-ring-corner hero-ring-corner--tr" aria-hidden="true">128 B</span>
        <span className="hero-ring-corner hero-ring-corner--bl" aria-hidden="true">X25519</span>
        <span className="hero-ring-corner hero-ring-corner--br" aria-hidden="true">AES-256-GCM</span>

        <button
          type="button"
          className="hero-ring-trigger"
          onClick={start}
          aria-label={step < 0 ? 'Tap the ring to run the LETHE handshake' : done ? 'Run the LETHE handshake again' : 'Handshake running'}
          disabled={running}
        >
          <span className="hero-ring-trigger-rings" aria-hidden="true" />
          <span className="hero-ring-trigger-text">
            <span className="hero-ring-trigger-title">{done ? 'Run again' : running ? 'Tapping\u2026' : 'Tap the ring'}</span>
            <span className="hero-ring-trigger-sub">{done ? 'replay handshake' : running ? 'protocol running' : 'watch the key die'}</span>
          </span>
        </button>
      </div>

      <div className="hero-ring-readout" aria-live="polite">
        {phase ? (
          <>
            <div className="hero-ring-phase">
              <span className="hero-ring-phase-tag">{phase.tag}</span>
              <span className="hero-ring-phase-num">
                {String(step + 1).padStart(2, '0')} / {String(PHASES.length).padStart(2, '0')}
              </span>
            </div>
            <p className="hero-ring-phase-title">{phase.title}</p>
            <p className="hero-ring-phase-detail">{phase.detail}</p>
            {phase.keyHex && (
              <div className={`hero-ring-key ${done ? 'is-dead' : 'is-live'}`}>
                <span className="hero-ring-key-label">AES-256 SESSION KEY</span>
                <code>{phase.keyHex}</code>
              </div>
            )}
          </>
        ) : (
          <>
            <p className="hero-ring-phase-title">Two devices. One tap. A key destroyed by math.</p>
            <p className="hero-ring-phase-detail">
              Tap the ring to run LETHE&rsquo;s offline handshake: Ed25519 identity &rarr; X25519 ECDH &rarr;
              AES-256-GCM &rarr; cryptographic erasure.
            </p>
          </>
        )}
        <div className="hero-ring-dots" aria-hidden="true">
          {PHASES.map((p, i) => (
            <span key={p.key} className={i <= step ? (i === PHASES.length - 1 ? 'is-erased' : 'is-on') : ''} />
          ))}
        </div>
      </div>
    </div>
  );
}
