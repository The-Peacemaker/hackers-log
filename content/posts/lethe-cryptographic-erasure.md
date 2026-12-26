---
title: "LETHE: One Tap, a Key Never Sent, and a File That Destroys Itself"
date: "2026-12-26"
category: ["Open Source", "Security", "Computer Science"]
tags: ["Cryptography", "Ed25519", "X25519", "HKDF", "AES-256-GCM", "NFC", "Zero-Trust", "Cryptographic Erasure", "LETHE", "Protocol Design", "Threat Modeling", "Research Paper"]
readingTime: "55 min read"
platform: "Research prototype"
featured: true
summary: "The build-state dossier for LETHE: the exact nine-phase protocol, byte-level wire formats, protocol mathematics, game-based security argument and proof obligations, module map, frozen benchmark results, 15/15 invariants and 15/15 blocked attacks — plus the honest list of what is implemented, what is specified, and what the paper still has to prove."
---

The ring has never seen the file.

It sits on the table: **128 bytes** of issuer-attested identity on an NTAG215 tag — a 16-byte owner ID, a 32-byte Ed25519 device public key, a 16-byte recovery-code hash prefix, and a 64-byte issuer signature. No symmetric key. No ciphertext. No policy. A photograph is three million bytes; a 504-byte NTAG215 could not store the file if it wanted to. The ring is an identity artefact and an authenticity proof. The file travels phone to phone over a separate channel, encrypted under a key that both devices derive independently and neither ever transmits.

This is **LETHE** (named for the river of forgetting): an offline, zero-trust, wearable-rooted file-exchange protocol whose final act is cryptographic erasure of the decryption key. It is being built as a research prototype and written up as a paper — not a product pitch. This document is the **build-state technical dossier** for the collaborators, co-authors, reviewers, and future maintainers: what the system is, what every byte means, what the mathematics claims, what the code actually does, what the tests actually checked, and what remains unproven.

<div class="callout callout-warning">
<div class="callout-title">warning</div>
<div class="callout-content">
<p><strong>Read this first — evidentiary discipline.</strong> This dossier uses three labels consistently:</p>
<ul>
<li><strong>Implemented / Checked</strong> — exists in <code>lethe/</code> reference core and was executed by the test harness on the date stated.</li>
<li><strong>Specified</strong> — written into the design or paper draft as a mechanism or requirement, but not implemented or measured yet.</li>
<li><strong>Formally verified</strong> — backed by a machine-checked symbolic or computational proof. <strong>Nothing in LETHE is formally verified yet.</strong> Tamarin verification is planned work. Do not write &ldquo;formally verified&rdquo;, &ldquo;Tamarin verified&rdquo;, or &ldquo;unhackable&rdquo; in any draft until the artefacts exist.</li>
</ul>
<p>The current reference core is a <strong>PC prototype</strong>. The NFC radio hop is emulated by signed JSON files in a field directory, and the Wi-Fi Direct hop by a local file/socket handoff. All cryptography — Ed25519, X25519, HKDF-SHA256, AES-256-GCM — is the real library implementation. Timings are local-channel prototype timings, not radio benchmarks.</p>
</div>
</div>

---

## The paper we are actually writing

The current paper drafts — a 12-page Springer LNNS manuscript and a shorter IEEE conference version with the latest scope and caveat wording — are titled:

**LETHE: Wearable NFC-Anchored Offline Secure File Exchange with Policy-Bound Cryptographic Erasure for IoT and DDIL Environments**

### Thesis

In denied, disrupted, intermittent, or limited-bandwidth (DDIL) environments, two devices that have never met and share no pre-shared secret must still (i) establish authenticated trust without a server, cloud identity provider, or reachable certificate authority, (ii) exchange a file with per-chunk integrity, and (iii) make the file unreadable on a cooperating receiver after a sender-defined access policy is consumed. LETHE addresses this as a **systems and protocol composition**: a wearable NFC ring binds device identity to a physical tap; a signed two-tap challenge–response composes with ephemeral X25519 ECDH and HKDF-SHA256 to derive an AES-256 key on both sides without transmitting it; 64 KiB AES-256-GCM frames protect the flight; a signed Policy-Constrained Ciphertext Packaging (PCCP) envelope binds the access contract; and a self-wiping `KeySlot` turns consumption or expiry into cryptographic erasure of the key.

Formally, the research question is:

> Can two unauthenticated, computationally bounded devices, with access only to a short-range out-of-band channel and a local peer-to-peer data channel, agree on a fresh authenticated session key and exchange a file such that authenticity, confidentiality, integrity, and a post-transfer access policy are enforced without any online authority — and without ever transmitting the session key?

### The four contributions in the draft

- **C1 — Construction.** A nine-phase offline protocol with explicit message formats, states, failure handling, and a clear separation between *trust admission* and *key derivation*.
- **C2 — Threat model and audit.** An explicit in-scope / out-of-scope boundary, including the enforcement boundary, proximity caveats, and the admission-score caveat, plus a 15-scenario adversarial battery.
- **C3 — Prototype and evaluation.** A runnable Python reference core with no server and no internet: 15/15 invariant checks, 15/15 attacks blocked within the stated model, a two-process sender/receiver run with zero pre-shared state, and frozen file-flight timings for 0.1, 1, 5, and 20 MiB files.
- **C4 — Reproducibility and roadmap.** Source, tests, captured artefacts, paper drafts, and a concrete hardware / Android / formal-verification plan.

### What is new — and what is not

LETHE does **not** invent a block cipher, a hash, a curve, a signature scheme, or a key-exchange primitive. It uses vetted primitives (`cryptography` 46.0.7): Ed25519 from RFC 8032, X25519 from RFC 7748, HKDF-SHA256 from RFC 5869, and AES-256-GCM from NIST SP 800-38D. Its contribution is the **composition and the lifecycle**:

1. **Issuer-attested wearable identity as an OOB root of trust.** The ring certifies that a device public key belongs to a provisioned ring; it is public, cloneable data, not a secret. Authentication security comes from the device-held private key plus the physical tap, not from the ring hiding anything.
2. **Signed tap transcript carrying the ephemeral exchange.** Tap1 and Tap2 carry ephemeral X25519 public keys, nonces, challenges, and metadata inside Ed25519-signed messages. The key agreement is authenticated by signatures bound to the ring's device key.
3. **Policy-Constrained Ciphertext Packaging (PCCP).** Access policy (view budget, expiry, recipient, destruction mode) is serialized canonically and signed with the ciphertext hash under the sender's Ed25519 key, so policy edits invalidate the envelope signature.
4. **A policy-bound key-lifecycle endpoint.** `KeySlot` tracks the per-package view budget and erases the key on consumption/expiry in a cooperating runtime, converting the ciphertext into noise.
5. **Separation of admission from derivation.** The Adaptive Out-of-Band Trust Bound Calculator (AOTBC) is an admission gate only. Its score is deliberately **excluded** from HKDF input so that two peers who complete the same handshake cannot silently derive different keys. In the current build the score is supplied as a parameter (placeholder), not measured from radio or motion; the paper says so.

### The evidentiary ladder

Let every security property carry one of four statuses. Most overclaiming in student papers comes from collapsing the last two.

| Rung | Meaning | LETHE examples today |
|---|---|---|
| **Specified** | Written as a design obligation | TERA monotonic-counter attestation; CoRDe duress PIN/decoy; per-chunk FSKE ratchet; deterministic nonces + AAD; full-transcript signature; measured AOTBC; Tamarin lemmas; Android Keystore port; radio transport |
| **Mechanically checked** | Executed in a prototype/test | Ed25519 sign/verify; issuer ring seal; signed two-tap flow; X25519+HKDF key equality and freshness; AES-256-GCM round-trip and tamper rejection; PCCP signature/edit/destination/expiry checks; `KeySlot` destroy; 15 scripted attack scenarios; two-process key agreement |
| **Statistically evaluated** | Repeated trials / measurable distribution | Prototype latency medians and min–max ranges (5 handshake/ECDH runs; 10 file flights per size). Attacks are **deterministic scripted scenarios run once per run**, not statistical trials |
| **Formally verified** | Machine-checked symbolic or computational proof | **None yet.** Tamarin model and proofs are Phase 2 |

### Claim ledger: what we can write, and what each claim assumes

| Claim in the draft | Mechanism that backs it | Scope / caveat that must accompany it |
|---|---|---|
| Mutual authentication across a physical tap | Ring issuer signature → ring-bound device signature on Tap1/Tap2 → signed challenge response | Checked in PC core with simulated field files. Not relay-resistant; AOTBC score is caller-supplied. Responders are authenticated as issuer-provisioned rings, but the human-readable receiver name is not yet pinned to a specific ring key |
| Session key derived twice, never transmitted | Ephemeral X25519 ECDH + HKDF-SHA256 (session ID salt, fixed context) | Checked equality/freshness. No computational secrecy proof yet; X25519 classical security ≈ 128 bits, not post-quantum; per-chunk ratchet not enabled |
| Per-chunk authenticated encryption | AES-256-GCM, 64 KiB frames, fresh 96-bit random nonce per frame | Checked tamper/wrong-key rejection. AAD is empty; frame index/session/policy are not AEAD-bound; manifest is unkeyed; partial output on late failure must be removed by caller; nonce collision bound applies |
| Signed policy envelope | Ed25519 signature over canonical JSON of filename + policy + sender_pub + ciphertext hash | Checked policy-edit/recipient/expiry rejection. Enforcement requires a cooperating trusted runtime; envelope `sender_pub` is not yet checked against the handshake peer key; `integrity_hash` is not cross-checked in the demo/receiver path |
| Cryptographic erasure after policy consumption | Mutable `bytearray` zeroed; slot file overwritten with 64 zero bytes and unlinked | Checked in prototype. Destruction is **lazy**: triggered by the first `try_view()` attempt after the budget is spent, or by an expiry check, not instantly on granting the last view. CPython may retain copies; filesystem journaling/wear-levelling means NIST SP 800-88 media sanitisation is not proven. Guarantee holds for a cooperating receiver |
| 15/15 invariants, 15/15 attacks blocked | `lethe_self_test.py`, `lethe_attacks.py` executed 26 Dec 2026 | Deterministic scripted checks, one execution each. They validate protocol logic, not statistical robustness, not radio, not implementation memory safety |

### Testable hypotheses for the empirical paper

The companion scoping review, *Trust Without Infrastructure*, defines the hypotheses that turn the prototype into a measured research programme. They are useful for framing future work; none except parts of H3 has an implemented measurement today.

- **H1a (performance):** a wearable OOB tap establishes trust in median time well under the two-second interactive budget. The PC prototype measures 31.1 ms on local files; hardware/RF remains unmeasured.
- **H1b (device authentication):** a signed ring-bound challenge–response lowers successful impersonation using cloned tag data relative to a numeric-comparison baseline. The scripted clone test passes; no user/attack study exists.
- **H2 (relay resistance):** an adaptive trust score over observable tap proxies lowers relay success relative to a binary accept rule. **Not tested** — AOTBC is a supplied parameter, not a measurement.
- **H3 (policy integrity):** a signed policy envelope prevents policy tampering that succeeds against external-metadata formats. Exercised by the scripted `attack_policy_edit`; no comparative baseline study.
- **H4 (transfer compromise containment):** forward-secure sub-key evolution limits exposure when a key is compromised mid-transfer. **Not implemented** — single session key only; FSKE is future.
- **H5 (erasure):** on specified flash hardware, cryptographic erasure yields lower residual recovery than a physical-overwrite baseline. **Not tested**; prototype tests only logical slot removal and best-effort buffer wiping.

### Companion artefacts

| Artefact | What it is | How to use it |
|---|---|---|
| `README.md` | Project overview, module map, quickstart | First stop for running the code |
| `lethe/` | Reference core (`identity.py`, `ring.py`, `tap.py`, `handshake.py`, `keys.py`, `transfer.py`, `policy.py`, `erasure.py`) | Source of truth for implemented behaviour |
| `lethe_self_test.py` | 15 invariant checks | Run after every change |
| `lethe_attacks.py` | 15 scripted adversarial scenarios | Run after every change |
| `lethe_product.py` | 8-scene staged demo | Records the ceremony; writes local demo artefacts |
| `lethe_send.py`, `lethe_recv.py` | Two-process sender/receiver ceremony | Demonstrates key agreement with zero pre-shared state |
| `basepaper/` | Faithful reproduction of Maarouf et al. (IEEE Access 2024) | Lineage baseline: brainpoolP256r1 arithmetic, 5-step auth, ECCDHP, 14 rejected attacks |
| 12-page LNNS manuscript + benchmark log | Frozen submission draft and measured results (Oct 2026) | Cite the frozen numbers; do not mix older figures |
| Shorter IEEE conference draft | Revised claim wording and scope caveats | Source for honest limitation paragraphs |
| Phase-1 technical report | System design, survey, diagrams | Background; older measurements are superseded |
| Companion scoping review (*Trust Without Infrastructure*) | Taxonomy G1–G7, hypotheses, erasure levels, AEAD critique | Formal-vs-checked framing and next-paper measurement plan |

<div class="callout callout-insight">
<div class="callout-title">insight</div>
<div class="callout-content"><strong>One-line thesis for the paper:</strong> LETHE composes a wearable, issuer-attested physical OOB identity proof, signed ECDH key agreement, chunked AES-256-GCM transport, signed policy-bound ciphertext packaging, and policy-triggered key erasure into a serverless offline file exchange — evaluated as a PC prototype with disclosed boundaries, not as a fielded or formally verified product.</div>
</div>

---

## The build, from file tree to trust boundary

### Deployment and channel separation

<div class="fig">
<div class="fig-head">
<span class="fig-head-title"><span class="nf nf-md-sitemap" aria-hidden="true"></span> Deployment &middot; two devices, one wearable root, two offline channels</span>
<span class="fig-head-meta">no server &middot; no cloud &middot; no internet</span>
</div>
<div class="fig-body">
<div class="ds-row">
<div class="ds-node"><strong>Issuer (factory)</strong><small>Holds Ed25519 issuer private key. Signs the 128-byte ring payload once during provisioning. Verifiers need only the 32-byte issuer public key.</small></div>
<span class="ds-arrow">&rarr;</span>
<div class="ds-node is-accent"><strong>Wearable ring</strong><small>NTAG215 passive tag. 128 bytes used of 504. Public data only: owner ID, device pubkey, recovery-code hash prefix, issuer signature. No key material. No file.</small></div>
<span class="ds-arrow">&rarr;</span>
<div class="ds-node"><strong>Device A (Alpha)</strong><small>Keystore-bound Ed25519 identity. Private key never leaves keystore. Generates ephemeral X25519 keypair per handshake. Holds plaintext file initially.</small></div>
</div>
<div class="ds-divider"></div>
<div class="ds-row">
<div class="ds-node is-ok"><strong>NFC tap channel</strong><small>Tap1 and Tap2 only. Carries ring image, ephemeral X25519 public key, 16 B nonce, 32 B challenge, small metadata, Ed25519 signatures. No file bytes. Emulated by JSON files in <code>NfcField</code>.</small></div>
<span class="ds-arrow">&harr;</span>
<div class="ds-node is-ok"><strong>Key agreement (logical)</strong><small>Both sides compute X25519 shared secret locally and run HKDF-SHA256 with session ID salt and fixed context. The 32-byte AES-256 key exists in two memories; never crosses either channel.</small></div>
<span class="ds-arrow">&harr;</span>
<div class="ds-node is-accent"><strong>Flight channel</strong><small>64 KiB AES-256-GCM frames <code>nonce(12) | len(4) | ct+tag(16)</code>. Ciphertext only. Emulated by local handoff/channel directory. No implicit trust in any byte.</small></div>
</div>
<div class="ds-divider"></div>
<div class="ds-row">
<div class="ds-node"><strong>Device B (Bravo)</strong><small>Keystore-bound identity + provisioned ring. Verifies Tap1, signs challenge as Tap2, derives same key, verifies manifest + every GCM tag, enforces signed policy in trusted runtime.</small></div>
<span class="ds-arrow">&rarr;</span>
<div class="ds-node is-bad"><strong>KeySlot lifecycle</strong><small>Header + 32-byte key persisted on receiver. View budget incremented per open. On over-budget or expiry attempt: buffer zeroed, slot overwritten with zeros, unlinked. Ciphertext remains as noise.</small></div>
<span class="ds-arrow">&rarr;</span>
<div class="ds-node"><strong>Paper boundary</strong><small>Enforcement assumes a trusted viewer runtime. A malicious endpoint that skips the gate or captures the device before consumption is outside the cryptographic guarantee.</small></div>
</div>
</div>
<div class="fig-foot">Two channels, one direction of trust: physical tap authenticates identities and ephemeral keys; the flight carries only authenticated ciphertext; the key is local to both ends and then erased on the receiver.</div>
</div>

### The nine phases and where the code puts them

| Phase | Paper name | Module(s) | Input → Output | Secret / state owned | Failure path in code |
|---|---|---|---|---|---|
| **P1** | Device Identity | `lethe/identity.py` | First-launch entropy → 16 B UUID + Ed25519 keypair | Device Ed25519 private key (keystore-only) | Python exceptions on keygen (not a protocol error) |
| **P2** | Ring Initialisation | `lethe/ring.py` | Device public key + recovery code + issuer key → 128 B ring payload | Issuer private key at factory; ring data is public | `RingError` on wrong field length / truncated / oversized image |
| **P3** | Secure Handshake (Tap) | `lethe/tap.py`, `lethe/handshake.py` (`bootstrap_tap`) | Device identity + ring + receiver label → signed Tap1 | Ephemeral X25519 private key; nonce history on receiver | `TapError`, `HandshakeError` (ring/signature/stale/replay/trust) |
| **P4** | Mutual Authentication | `lethe/handshake.py` (`receive_tap`, `complete_handshake`) | Tap1 → Tap2 signed challenge response → verification | Each side's ephemeral private key; replay memory (128) | `HandshakeError` on addressing/session/challenge/response failure |
| **P5** | Session Key Generation | `lethe/keys.py`, `handshake.derive` | Ephemeral X25519 keypairs → shared secret → HKDF → 32 B AES key | X25519 shared secret and AES key (memory only) | `ValueError` on invalid peer length/all-zero peer/all-zero shared; `HandshakeError` upstream |
| **P6** | High-Speed Transfer | `lethe/transfer.py` (`Transfer.seal_stream`) | Plaintext file + key → 64 KiB GCM frames + SHA-256 manifest | One session key per flight; fresh 96-bit nonce per chunk | `TransferError` wraps I/O errors; no per-chunk AAD |
| **P7** | Zero-Trust Continuous Verification | `lethe/transfer.py` (`open_stream`) — no separate module | Sealed stream + manifest + key → verified plaintext chunks | Per-chunk header/length checks | `TransferError` manifest/header/body/tag failure; partial output caveat |
| **P8** | Policy Engine (PCCP) | `lethe/policy.py` | Metadata + policy + ciphertext + sender key → signed JSON envelope; access query → allow/deny | Policy is public metadata bound by signature; gate does not hold key | `PolicyError` on signature/expiry/recipient/view-limit validity |
| **P9** | Cryptographic Destruction | `lethe/erasure.py`, `lethe/keys.py` (`zero_buf`) | Key + policy → `KeySlot`; consumed budget → destroyed slot | 32-byte key buffer, header/counters on local disk | `AccessError("Access denied. Cryptographic key has been destroyed.")` |

> **Mapping note:** the earlier eight-tab explorer folded P7 into P6. In the code, sealing is P6 and the receiver's verification loop is P7's implementation; there is no standalone `verify.py`.

### Module map and symbol ownership

| File | Key symbols | Responsibility | Verified by |
|---|---|---|---|
| `lethe/identity.py` | `DeviceIdentity`, `identity_from_file`, `identity_to_file`, `priv_bytes` | Ed25519 keygen/sign/verify; 32 B raw private key persisted with `chmod 0600` as keystore stand-in | `lethe_self_test.test_identity` |
| `lethe/ring.py` | `Ring`, `provision_ring`, `ISSUER_PUB`, `RING_MAX_BYTES = 504` | Issuer keypair lazy creation/persistence; 128 B pack/unpack; issuer attestation verification | `test_ring`, `test_ring_replay_proof` |
| `lethe/tap.py` | `NfcField`, `TapMessage`, `sign_message`, `verify_message` | File-backed simulated NFC field; canonical signed tap messages; strict-ish JSON decode | `test_tap_pipeline`, attack 11, 15 |
| `lethe/handshake.py` | `LetheDevice`, `bootstrap_tap`, `receive_tap`, `complete_handshake`, `HandshakeError`, `TP_WINDOW = 60`, `REPLAY_MEMORY = 128`, `AOTBC_MIN = 0.7` | Two-tap state machine, audit gate, challenge response, key derivation trigger | `test_tap_pipeline`, `test_mutual_auth_and_key`, `test_trust_levels_agree`, `test_replay_rejected`, attacks 4–10, 15 |
| `lethe/keys.py` | `new_eph`, `eph_pub_bytes`, `shared_x25519`, `derive_aes_keys`, `zero_buf`, `AES_LEN = 32`, `CTX` | X25519 keygen/DH with zero checks; HKDF-SHA256; buffer zeroisation helper | `test_ecdhe_agreement`, `test_mutual_auth_and_key`, `test_zero_peer_rejected` |
| `lethe/transfer.py` | `Transfer`, `seal_file`, `open_file`, `TransferError`, `CHUNK = 65536`, `NONCE = 12` | 64 KiB AES-256-GCM frame sealing/opening, ciphertext SHA-256 manifest, strict frame checks | `test_transfer`, `test_tamper_rejected`, attacks 1–3 |
| `lethe/policy.py` | `Policy`, `SignedEnvelope`, `seal_package`, `enforce_policy`, `PolicyError` | Canonical JSON PCCP envelope, Ed25519 signature, recipient/expiry/view-validity gate | `test_policy`, `test_policy_recipient_and_expiry`, attacks 12–14 |
| `lethe/erasure.py` | `KeySlot`, `AccessError`, `ACCESS_DENIED`, `shred` | Persistent key slot header + key, view accounting, overwrite/unlink destruction | `test_erasure_capacity`, `test_erasure_lockdown`, attack 15 |
| `lethe_product.py` | `prep`, `main` (8 scenes) | Human-readable staged run through all phases | Manual/recorded run |
| `lethe_send.py` / `lethe_recv.py` | `main`, `wait_for` | Two OS processes sharing only field and channel directories | Two-terminal ceremony; bench log |
| `basepaper/` | `curve.py` (brainpoolP256r1 Jacobian), `primitives.py` (ECIES-style, h_ext), `entities.py` | Faithful reproduction of Maarouf et al. 2024 for lineage and baseline | `self_test.py` (5 checks), `attacks.py` (14 rejected) |

### Storage and artefact map (PC prototype)

| Artefact | Where | Contents | Notes |
|---|---|---|---|
| Device identity | keystore stand-in file (when `identity_to_file` is used) | 32 B raw Ed25519 private key | `chmod 0600`; in-memory demo generates fresh keys per run |
| Issuer keypair | `lethe/issuer.key` + `lethe/issuer.pub` | 32 B Ed25519 private / public | Private loaded only in provisioning; `.gitignore` excludes `issuer.key`; public shipped to verifiers |
| Ring image | in-memory `Ring.pack()` / NFC file | 128 B packed payload | `unpack` rejects > 504 B and truncated images |
| NFC field | `tap1.json`, `tap2.json` in the field directory | Signed JSON `TapMessage` | `NfcField.put` writes `<tag>.json`; `take(expected_tag)` reads exactly that tag; `flush` unlinks all files |
| Channel flight | `*.enc`, `*.enc.sha` | GCM frames, 64-char hex SHA-256 of ciphertext `.enc` | Manifest unkeyed; no `.enc.sha` signature in prototype |
| PCCP envelope | `brief.envelope.json` | `filename`, `policy`, `sender_pub`, `integrity_hash`, `signature` | JSON, public metadata |
| KeySlot | `keyslot` (path) | 36 B header (`>QIQQII`) + 32 B key = 68 B | Persisted to disk; destroyed by overwrite + unlink |

### One transfer as an executable call graph

The **product demo** (`lethe_product.py`) runs a single process through eight scenes. The **two-process** variant (`lethe_send.py`, `lethe_recv.py`) keeps the same protocol but separates Alpha and Bravo into independent OS processes that share only directories. A normal single-process transfer is:

1. `alpha = DeviceIdentity("officer-alpha")`, `bravo = DeviceIdentity("officer-bravo")` — each generates an Ed25519 keypair.
2. `ring_a = provision_ring(alpha, "recovery-secret-alpha")`, `ring_b = provision_ring(bravo, "recovery-secret-bravo")` — issuer signs each 128 B payload.
3. `alpha_d = LetheDevice("officer-alpha", alpha, ring_a)`; same for Bravo.
4. `eph_a, m1 = bootstrap_tap(alpha_d, field, "officer-bravo")` — Alpha writes signed Tap1; `eph_a` stays in Alpha memory.
5. `reply, key_b = receive_tap(bravo_d, field)` — Bravo verifies Tap1, signs `m1.challenge`, writes Tap2, derives `key_b`.
6. `key_a, session_id = complete_handshake(alpha_d, field, eph_a, m1)` — Alpha verifies Tap2 + challenge response and derives `key_a`; `assert key_a == key_b`.
7. `seal_file(key_a, src, enc)` — plaintext is read in 64 KiB chunks, each sealed to `enc`; SHA-256 of `enc` is written to `enc.sha`.
8. `env = seal_package(filename, Policy(max_views=1, recipient="officer-bravo"), open(enc, "rb").read(), alpha.raw_priv())` — PCCP envelope signed by Alpha.
9. `env.save(envelope_path)`; on Bravo: `env = SignedEnvelope.load(...)`; `enforce_policy(env, "officer-bravo")`.
10. `slot = KeySlot(slot_path, key_b, max_views=env.policy.max_views)`; first `slot.try_view()` returns the key; `open_file(key, enc, dec)` verifies manifest and every GCM tag and writes plaintext.
11. Second `slot.try_view()` raises `AccessError` and destroys the key slot; ciphertext stays on disk.

Two nuances that belong in every technical description:

- In the current demo flow, the receiver constructs `KeySlot` from its locally derived `key_b`, not by unwrapping a sealed key handed over in the envelope. The envelope's `sender_pub` is not checked to equal the handshake peer's ring key, and its `integrity_hash` is not compared against `.enc.sha` during open. Those are integration gaps flagged in the punch list.
- `try_view()` does **not** destroy the slot immediately after granting the final permitted view; it persists `views = max_views` and returns the key. Destruction happens on the first over-budget `try_view()` call (or on an expiry check during a later call).

---

## The protocol, phase by phase

This is the working reference for anyone implementing, testing, or writing about LETHE. The tabs walk the nine phases with the actual data each phase consumes and produces; the sections after give the byte-level specification, equations, and the exact code paths.

<div class="fig" data-tabs-root>
<div class="fig-head">
<span class="fig-head-title"><span class="nf nf-md-fingerprint" aria-hidden="true"></span> LETHE &middot; the complete ceremony in nine phases</span>
<span class="fig-head-meta">tap &rarr; mutual auth &rarr; key &rarr; flight &rarr; policy &rarr; erasure</span>
</div>
<div class="fig-controls" role="tablist" aria-label="LETHE phases">
<button type="button" class="fig-btn" role="tab" data-tab="p1" aria-selected="true">01 Identity</button>
<button type="button" class="fig-btn" role="tab" data-tab="p2" aria-selected="false">02 Ring</button>
<button type="button" class="fig-btn" role="tab" data-tab="p3" aria-selected="false">03 Tap</button>
<button type="button" class="fig-btn" role="tab" data-tab="p4" aria-selected="false">04 Auth</button>
<button type="button" class="fig-btn" role="tab" data-tab="p5" aria-selected="false">05 Key</button>
<button type="button" class="fig-btn" role="tab" data-tab="p6" aria-selected="false">06 Transfer</button>
<button type="button" class="fig-btn" role="tab" data-tab="p7" aria-selected="false">07 Verify</button>
<button type="button" class="fig-btn" role="tab" data-tab="p8" aria-selected="false">08 Policy</button>
<button type="button" class="fig-btn" role="tab" data-tab="p9" aria-selected="false">09 Erase</button>
</div>
<div class="fig-body">
<div class="fig-panel" data-panel="p1">
<div class="ds-row">
<div class="ds-node"><strong>Input</strong><small>First launch on an uncompromised device; CSPRNG entropy.</small></div>
<span class="ds-arrow">&rarr;</span>
<div class="ds-node is-accent"><strong>P1 &middot; Device identity</strong><small>Generate Ed25519 keypair. 16-byte device UUID. 32-byte raw private key persisted keystore-only (owner-only file in the prototype, <code>chmod 0600</code>); never serialized in any message.</small></div>
<span class="ds-arrow">&rarr;</span>
<div class="ds-node"><strong>Output</strong><small>32-byte Ed25519 public key <code>pk_D</code> + device ID. The public key is safe to publish and is bound into the ring.</small></div>
</div>
</div>
<div class="fig-panel" data-panel="p2" hidden>
<div class="ds-row">
<div class="ds-node"><strong>Input</strong><small>Device public key, owner UUID, recovery code, issuer private key (factory only).</small></div>
<span class="ds-arrow">&rarr;</span>
<div class="ds-node is-accent"><strong>P2 &middot; Ring provisioning</strong><small>Layout <code>owner_id(16) | device_pub(32) | recovery_hash(16) | issuer_sig(64)</code> = 128 B. Issuer signs the first 64 bytes: <code>Ed25519.Sign(sk_I, owner_id || device_pub || recovery_hash)</code>.</small></div>
<span class="ds-arrow">&rarr;</span>
<div class="ds-node"><strong>Output</strong><small>A wearable root of trust in 128 of 504 NTAG215 bytes. Verifiers need only <code>ISSUER_PUB</code>; the issuer private key is touched only by <code>provision_ring()</code>.</small></div>
</div>
</div>
<div class="fig-panel" data-panel="p3" hidden>
<div class="ds-row">
<div class="ds-node"><strong>Input</strong><small>Alpha chooses receiver label, fresh X25519 ephemeral keypair, 16 B nonce, 32 B challenge, 16 B session ID, timestamp, trust score.</small></div>
<span class="ds-arrow">&rarr;</span>
<div class="ds-node is-accent"><strong>P3 &middot; Tap1</strong><small><code>TapMessage(tag="tap1", sender_id, ring, eph_pub, nonce, challenge, meta, signature)</code>. Canonical concatenation signed with Alpha&rsquo;s Ed25519 key. Written to the field directory as <code>tap1.json</code>.</small></div>
<span class="ds-arrow">&rarr;</span>
<div class="ds-node"><strong>Output</strong><small>Only trust information: ring identity, ephemeral public key, nonce, challenge, metadata, signature. The plaintext file never touches this channel.</small></div>
</div>
</div>
<div class="fig-panel" data-panel="p4" hidden>
<div class="ds-row">
<div class="ds-node"><strong>Input</strong><small>Bravo reads Tap1 and runs <code>_audit</code>: issuer seal, tap signature under ring key, 60 s freshness, replay memory, trust &ge; 0.7.</small></div>
<span class="ds-arrow">&rarr;</span>
<div class="ds-node is-accent"><strong>P4 &middot; Mutual auth</strong><small>Bravo signs <code>challenge</code> with its keystore key &rarr; <code>response</code>. Generates its own ephemeral X25519 keypair, nonce, and writes signed Tap2 echoing session and challenge with <code>response</code> in the signature coverage.</small></div>
<span class="ds-arrow">&rarr;</span>
<div class="ds-node is-ok"><strong>Output</strong><small>Alpha checks Tap2 addressing, session equality, challenge equality, audits it, and verifies <code>response</code> under the ring-bound Bravo key. Both sides now know the peer answered with the keystore key.</small></div>
</div>
</div>
<div class="fig-panel" data-panel="p5" hidden>
<div class="ds-row">
<div class="ds-node"><strong>Input</strong><small>Both ephemeral X25519 keypairs + peer ephemeral public keys; 16 B session ID used as HKDF salt.</small></div>
<span class="ds-arrow">&rarr;</span>
<div class="ds-node is-accent"><strong>P5 &middot; Session key</strong><small><code>shared = X25519(eph_priv, peer_eph_pub)</code>; reject all-zero peer/shared. <code>HKDF-SHA256(shared, salt=session_id, info="LETHE:AES256-GCM:v1", L=32)</code>.</small></div>
<span class="ds-arrow">&rarr;</span>
<div class="ds-node is-ok"><strong>Output</strong><small>Two identical 32-byte AES-256 keys, independently derived, never sent. Ephemeral keys are fresh per handshake; one session key seals the whole flight in this build.</small></div>
</div>
</div>
<div class="fig-panel" data-panel="p6" hidden>
<div class="ds-row">
<div class="ds-node"><strong>Input</strong><small>Plaintext file + AES-256 session key.</small></div>
<span class="ds-arrow">&rarr;</span>
<div class="ds-node is-accent"><strong>P6 &middot; Seal flight</strong><small>Read up to 65,536 bytes; fresh 12 B nonce; <code>AES-GCM.encrypt(nonce, chunk, None)</code>; frame = <code>nonce(12) | BE32(len(sealed)) | sealed(ct+tag)</code>. 32 B overhead per chunk.</small></div>
<span class="ds-arrow">&rarr;</span>
<div class="ds-node"><strong>Output</strong><small><code>.enc</code> frame stream + <code>.enc.sha</code> = SHA-256 hex over complete ciphertext. The manifest is computed over ciphertext, never plaintext.</small></div>
</div>
</div>
<div class="fig-panel" data-panel="p7" hidden>
<div class="ds-row">
<div class="ds-node"><strong>Input</strong><small>Sealed stream, manifest, session key, destination path.</small></div>
<span class="ds-arrow">&rarr;</span>
<div class="ds-node is-accent"><strong>P7 &middot; Continuous verification</strong><small>Before any decryption: hash <code>.enc</code>, compare to <code>.enc.sha</code>. Per frame: read 12 B nonce, 4 B length, body; check lengths; GCM verify+decrypt. Any failure raises <code>TransferError</code>.</small></div>
<span class="ds-arrow">&rarr;</span>
<div class="ds-node is-ok"><strong>Output</strong><small>Plaintext written only for chunks whose tag verified. Fail-closed at the exception level; callers must remove a partially written output on late failure in this build.</small></div>
</div>
</div>
<div class="fig-panel" data-panel="p8" hidden>
<div class="ds-row">
<div class="ds-node"><strong>Input</strong><small>Filename, policy (max views, expiry, recipient, destruction, note), ciphertext hash, sender Ed25519 private key.</small></div>
<span class="ds-arrow">&rarr;</span>
<div class="ds-node is-accent"><strong>P8 &middot; PCCP envelope</strong><small>Canonical JSON over filename + policy + sender_pub + integrity_hash; Ed25519 signature stored as <code>ed25519:&lt;hex&gt;</code>. <code>enforce_policy()</code> verifies signature, expiry, recipient, and <code>max_views &ge; 1</code>.</small></div>
<span class="ds-arrow">&rarr;</span>
<div class="ds-node"><strong>Output</strong><small>A tamper-evident access contract bound to the ciphertext hash. Any post-seal policy edit invalidates the sender signature.</small></div>
</div>
</div>
<div class="fig-panel" data-panel="p9" hidden>
<div class="ds-row">
<div class="ds-node"><strong>Input</strong><small>Derived session key + <code>max_views</code> from the verified envelope; receiver creates <code>KeySlot</code>.</small></div>
<span class="ds-arrow">&rarr;</span>
<div class="ds-node is-bad"><strong>P9 &middot; Erasure</strong><small><code>try_view()</code>: check <code>live</code>, expiry, views &ge; max_views. On over-budget or expiry: <code>zero_buf(bytearray key)</code>, overwrite slot file with 64 zero bytes, unlink, clear <code>_key</code>. Raises <code>AccessError</code>.</small></div>
<span class="ds-arrow">&rarr;</span>
<div class="ds-node is-bad"><strong>Output</strong><small><strong>Access denied. Cryptographic key has been destroyed.</strong> The ciphertext remains on disk as random noise. In this build destruction is triggered lazily by the next over-budget or expiry-checked attempt.</small></div>
</div>
</div>
</div>
<div class="fig-foot">Implemented in the Python reference core. NFC field and flight transport are file/handoff simulations; all cryptographic primitives are real. The 128-byte ring is public data; the issuer signature is verified on every Tap1/Tap2 audit.</div>
</div>

<div class="callout callout-insight">
<div class="callout-title">insight</div>
<div class="callout-content">The ring is a key, not a container. It opens the door; the file walks through a separate channel under a key that exists only in the two endpoints&rsquo; memories.</div>
</div>

### P1 — Identity: Ed25519 and the keystore boundary

Ed25519 is defined over the twisted Edwards curve

$$ -x^2 + y^2 \equiv 1 + d x^2 y^2 \pmod{p}, \qquad p = 2^{255}-19, \qquad d = -\frac{121665}{121666} \bmod p, $$

with base point $B$ of prime order $\ell = 2^{252} + 27742317777372353535851937790883648493$. In RFC 8032, a 32-byte seed is expanded through SHA-512 and clamped into a secret scalar $a$; the public key is $A = [a]B$. A signature on message $M$ is

$$ r = \operatorname{SHA512}(\mathrm{prefix} \| M) \bmod \ell, \qquad R = [r]B, \qquad k = \operatorname{SHA512}(R \| A \| M) \bmod \ell, $$

$$ S = (r + k a) \bmod \ell, \qquad \sigma = (R, S), \qquad \operatorname{Verify}(A, \sigma, M) \iff [S]B = R + [k]A. $$

The implementation uses the audited `cryptography` library (`Ed25519PrivateKey`, `Ed25519PublicKey`), not hand-rolled arithmetic:

```python
class DeviceIdentity:
    def __init__(self, name="device"):
        self.uid = uuid.uuid4().bytes              # 16-byte device UUID
        self.name = name
        self._priv = Ed25519PrivateKey.generate()

    @property
    def public(self) -> bytes:                     # 32-byte raw Ed25519 public key
        return self._priv.public_key().public_bytes(RAW, serialization.PublicFormat.Raw)

    def sign(self, data: bytes) -> bytes:          # 64-byte signature
        return self._priv.sign(data)

    def priv_bytes(self) -> bytes:                 # 32-byte secret, keystore-only
        return self._priv.private_bytes(RAW, serialization.PrivateFormat.Raw,
                                        serialization.NoEncryption())
```

What the code guarantees: 32-byte public keys, 64-byte signatures, and a 32-byte raw private key persisted with `os.chmod(path, 0o600)` when `identity_to_file` is used. What it only simulates: Android Keystore / hardware-backed isolation. On real Android the key must be generated inside the Keystore so the private bytes never enter app memory; the RFC 8032 check inside the library handles verification. Knowledge of the private key is equivalent to being the device in this protocol. **Device compromise is explicitly out of scope.**

### P2 — Ring provisioning: 128 bytes of public, issuer-attested identity

An NTAG215 exposes 504 usable bytes. LETHE writes exactly 128 and leaves 376 undefined. The fixed-width layout is

<div class="fig">
<div class="fig-head">
<span class="fig-head-title"><span class="nf nf-md-nfc" aria-hidden="true"></span> Ring memory map &middot; 128 of 504 bytes occupied</span>
<span class="fig-head-meta">issuer-attested identity only &middot; zero secret material</span>
</div>
<div class="fig-body">
<div class="mem-bar" role="img" aria-label="Ring memory map: owner ID 16 bytes, device public key 32 bytes, recovery hash 16 bytes, issuer signature 64 bytes, unused 376 bytes">
<span class="mem-seg mem-owner" style="flex:16 1 0"></span>
<span class="mem-seg mem-pub" style="flex:32 1 0"></span>
<span class="mem-seg mem-rec" style="flex:16 1 0"></span>
<span class="mem-seg mem-sig" style="flex:64 1 0"></span>
<span class="mem-seg mem-free" style="flex:376 1 0"></span>
</div>
<ul class="mem-legend">
<li><i class="mem-dot mem-owner"></i>Owner ID <b>16 B</b></li>
<li><i class="mem-dot mem-pub"></i>Device public key <b>32 B</b></li>
<li><i class="mem-dot mem-rec"></i>Recovery hash <b>16 B</b></li>
<li><i class="mem-dot mem-sig"></i>Issuer signature <b>64 B</b></li>
<li><i class="mem-dot mem-free"></i>Unused <b>376 B</b></li>
</ul>
<div class="ds-grid-2" style="margin-top:1rem">
<div class="ds-node"><strong>What the ring is</strong><small>A public certificate-like statement: &ldquo;this device public key belongs to a ring manufactured by the LETHE issuer.&rdquo; Anyone may read and copy it.</small></div>
<div class="ds-node is-accent"><strong>What the ring is not</strong><small>A secret store, secure element, file vault, key generator, or clone-proof token. A clone copies all 128 bytes and verifies; only the device-held private key answering the challenge prevents imposture.</small></div>
</div>
</div>
<div class="fig-foot">A photograph is three million bytes; the ring could not hold the file if it wanted to. It holds identity. The file travels over the peer flight channel.</div>
</div>

Provisioning is the map

$$ \begin{aligned}
&\text{owner-id} \leftarrow \{0,1\}^{128} \text{ (uniform)}, \qquad pk_D = \text{device public key}, \qquad r = \operatorname{SHA256}(\text{recovery code})[0:16], \\
&\sigma_I = \operatorname{EdSign}\!\left(sk_I,\; \text{owner-id} \,\|\, pk_D \,\|\, r\right), \qquad R = \text{owner-id} \,\|\, pk_D \,\|\, r \,\|\, \sigma_I.
\end{aligned} $$

Because every field before the signature has fixed width (16, 32, 16), the preimage is unambiguous without length prefixes: $|R| = 16 + 32 + 16 + 64 = 128$ bytes. In code:

```python
# ring.py
LAYOUT = f"!{OWNER}s{DEVPUB}s{REC}s{SIG}s"     # OWNER=16 DEVPUB=32 REC=16 SIG=64
struct.pack(LAYOUT, owner_id, device_pub, recovery_hash, issuer_sig)

# verification on any receiving device needs only the issuer public key
Ed25519PublicKey.from_public_bytes(ISSUER_PUB).verify(sig, owner_id + device_pub + recovery_hash)
```

The issuer public key is persisted in `lethe/issuer.pub`; the private key is in `lethe/issuer.key`, loaded lazily only inside `provision_ring()` (and git-ignored). The prototype's `Ring.unpack` rejects payloads larger than 504 bytes and payloads shorter than 128 bytes (`RingError`), but it does **not** check that unused bytes are absent or that the tag is a genuine NTAG215. The `recovery_hash` is stored/verified only as part of the signed payload; no recovery workflow consumes it yet. The issuer key has no rotation or revocation mechanism in this build.

**Security statement.** Ring authenticity follows from Ed25519 unforgeability under chosen-message attack (EUF-CMA): without $sk_I$, an adversary cannot produce a valid $\sigma_I$ for a new $(owner\_id, pk_D, r)$ tuple. Possession of a valid ring only proves that $pk_D$ was provisioned; authentication of the *holder* additionally requires an Ed25519 signature from $sk_D$ during the tap. Copying the ring bytes yields a valid ring that still cannot sign as $pk_D$. A relay that forwards the real device's signature is a different attack (proximity/relay, out of this mechanism's scope).

### P3 — The tap message: canonical bytes, freshness, replay memory, admission

`TapMessage` is the signed envelope for both taps. Its fields:

| Field | Type / length | Tap1 | Tap2 | Notes |
|---|---|---|---|---|
| `tag` | string `tap1` / `tap2` | yes | yes | Included in signed bytes |
| `sender_id` | UTF-8 string, variable | `dev.name` | `dev.name` | Human label, signed but not a cryptographic identity |
| `ring` | 128 B packed image | sender ring | responder ring | Carried in full; issuer + device seals verified |
| `eph_pub` | 32 B X25519 public | ephemeral key | ephemeral key | Fresh per handshake |
| `nonce` | 16 B random | fresh | fresh | Stored in 128-entry FIFO replay memory |
| `challenge` | 32 B random | fresh challenge | echoes challenge | Tap2 response signs Tap1's challenge |
| `meta` | JSON object | receiver, sender, session (32 hex chars for 16 B), ts, trust_score | sender, receiver, session, ts, trust_score | Canonicalized via `json.dumps(meta, sort_keys=True)` |
| `response` | 64 B Ed25519 sig or `null` | `null` | `EdSign(sk_B, challenge)` | Only Tap2 |
| `signature` | 64 B Ed25519 sig | yes | yes | By sender's device key, verified under `ring.device_pub` |

The canonical signed byte string is

$$ \operatorname{canon}(M) = \operatorname{enc}(\text{tag}) \,\|\, \operatorname{enc}(\text{sender\_id}) \,\|\, R \,\|\, eph_{pub} \,\|\, nonce \,\|\, challenge \,\|\, \mathrm{JSON}_{sorted}(meta) \,\|\, (\text{response if present}). $$

`sign_message()` constructs the message, computes `canon()`, and sets `signature = identity.sign(canon)`. Verification is:

$$ \operatorname{VerifyTap}(M) \iff \operatorname{EdVerify}\!\left(M.ring.device\_pub,\; M.signature,\; \operatorname{canon}(M)\right) = 1. $$

The receiver's audit gate in `LetheDevice._audit(msg)` runs, in order:

1. **Issuer seal:** `msg.ring.verify(ISSUER_PUB)` — reject if the ring was not issued by LETHE.
2. **Device signature:** `msg.verify()` using `msg.ring.device_pub` — reject if the tap was not signed by the device bound in the ring.
3. **Freshness:** `abs(now - int(msg.meta["ts"])) > TP_WINDOW` with `TP_WINDOW = 60` seconds — reject stale or too-far-future taps.
4. **Replay memory:** reject if `msg.nonce` is already in the receiver's ordered nonce set (`REPLAY_MEMORY = 128`); otherwise remember it, evicting oldest in FIFO order.
5. **AOTBC admission:** `float(msg.meta.get("trust_score", 1.0)) < AOTBC_MIN = 0.7` → reject fail-closed.

```python
# handshake.py — simplified, exact checks
if not msg.ring.verify(ISSUER_PUB):
    raise HandshakeError("ring signature invalid -- not made by LETHE")
if not msg.verify():
    raise HandshakeError("tap signature invalid -- not signed by the ring holder")
if abs(int(time.time()) - int(msg.meta.get("ts", 0))) > TP_WINDOW:
    raise HandshakeError("tap is stale -- timestamp outside window")
if msg.nonce in self._seen_nonces:
    raise HandshakeError("replay detected -- nonce already seen")
if float(msg.meta.get("trust_score", 1.0)) < AOTBC_MIN:
    raise HandshakeError("AOTBC: tap rejected fail-closed ...")
self._remember(msg.nonce)
```

Design notes that matter for the paper and Tamarin:

- **The nonce is 128 bits and random** (`os.urandom(16)`), the **challenge 256 bits**, the **session identifier 128 bits** (stored as 32 lowercase hex characters in metadata and converted back with `bytes.fromhex`).
- **The timestamp is unauthenticated wall-clock** from the sending process. Clock skew beyond 60 s breaks liveness; within the window, replay is blocked by nonce memory. A future timestamp up to +60 s is accepted by `abs`; a production receiver should reject an excessive future skew and persist replay state.
- **The AOTBC score is an input**, not a measurement: `bootstrap_tap(..., trust_score=1.0)` lets the caller supply any float. `_audit` implements only the fail-closed gate. The paper's admission-score caveat is correct and must remain until a real estimator (RSSI/tap duration/motion/read retries) is implemented and calibrated.
- **JSON canonicalization is Python-specific.** `json.dumps(meta, sort_keys=True)` uses default separators and float formatting; a Kotlin/Android implementation must reproduce identical bytes or switch to a cross-language canonical form (e.g., a binary encoding, CBOR deterministic encoding, or RFC 8785 JCS) before signing. This is a real interoperability requirement for Phase 2.
- **Canonical concatenation has no domain tags or length prefixes** around variable-length fields (`sender_id`, JSON). The signature domain is effectively the whole canonical byte string; introducing a versioned, length-prefixed transcript is a paper/Tamarin hardening item.

A captured Tap1 from an actual prototype run shows the exact JSON transport shape. Values are public signature inputs; the base64 ring image decodes to the 128-byte layout above:

```json
{
  "tag": "tap1",
  "sender_id": "officer-alpha",
  "ring": "bW4ZCaf7KbT2lkWQprvUDdzIN+VdHo3Ir0Ju0vSoxnzqY50olXcUOMr0CZm2mCqlnUnrF9IVwZ7AdPF1C42waFAZOH8yra5ZlnzUk5F7t/F/JluYxNZkjDNBNdrvvWmQqE8BXmffVYx9IZthwK1jyroarXf6AQSC7PO4GrK3qg8=",
  "eph_pub": "x8QO3RGHKuwUgv5xDdhMxDjd5lOyG9umbwpN3E/3pXE=",
  "nonce": "LiCMXp3Xgz36vPe1zC0tiw==",
  "challenge": "4Av6Qcvzb0pZNbvqOBAC7zDfBB9ORyfn0UyQVI/S/u0=",
  "meta": {"receiver": "officer-bravo", "sender": "officer-alpha", "session": "0efb2fa4e101ab1f30036d4f89f581f5", "ts": 1793522316, "trust_score": 1.0},
  "signature": "UxOpjyWZrhHbF5jv0GQOxNHVSb6cNMRzSRXDB7q069JdCzIN9NVvLU6H0zxWnPPEzzoqUCSN8zRfdE+3Sa18Bw==",
  "response": null
}
```

### P4 — Mutual authentication: who signs what, against which key

The two-tap flow is a signed challenge–response with ephemeral keys embedded. Let $A$ be the initiator (Alpha) and $B$ the responder (Bravo):

$$ \begin{aligned}
M_1 &= \big(\texttt{"tap1"},\; A,\; R_A,\; epk_A,\; n_A,\; c_A,\; meta_1,\; \sigma_A\big), \\
\sigma_A &= \operatorname{EdSign}\!\left(sk_A,\; \operatorname{canon}(M_1)\right).
\end{aligned} $$

$B$ accepts Tap1 only if `RingVerify(R_A)`, `TapVerify(M1)`, freshness, nonce uniqueness and trust gate all pass. Then $B$ chooses fresh `(esk_B, epk_B)`, signs the challenge

$$ \rho_B = \operatorname{EdSign}\!\left(sk_B,\; c_A\right), $$

and sends

$$ \begin{aligned}
M_2 &= \big(\texttt{"tap2"},\; B,\; R_B,\; epk_B,\; n_B,\; c_A,\; meta_2,\; \rho_B,\; \sigma_B\big), \\
\sigma_B &= \operatorname{EdSign}\!\left(sk_B,\; \operatorname{canon}(M_2)\right),
\end{aligned} $$

where `meta_2.receiver = A`, `meta_2.sender = B`, `meta_2.session = meta_1.session`, `meta_2.ts = now`, `meta_2.trust_score = 1.0`. The responder derives the key after writing Tap2.

$A$'s `complete_handshake` checks, in order:

1. `msg.tag == "tap2"`.
2. `msg.meta["receiver"] == sender.name` (addressing).
3. `msg.meta["session"] == original.meta["session"]` (session binding).
4. `msg.response` is present and `msg.challenge == original.challenge` (challenge binding).
5. `sender._audit(msg)` — issuer seal, Tap2 signature under `M2.ring.device_pub`, freshness, nonce, trust gate.
6. `Ed25519PublicKey.from_public_bytes(msg.ring.device_pub).verify(msg.response, original.challenge)` — explicit challenge–response proof.
7. Derive the session key from `esk_A` and `epk_B`.

**Authentication statement.** If no Ed25519 forgery occurs and the local state is honest, completion of both sides implies: (a) the peer held $sk_A$ (resp. $sk_B$) for the key bound to an issuer-valid ring; (b) both sides agree on the challenge $c_A$, session identifier, and ephemeral public keys carried in the signed taps; (c) neither side received a valid signature on a challenge it did not issue in a fresh session (nonce + session binding + freshness, within replay-memory limits).

**Trust boundary notes.**

- **Challenge-only signature.** `response` signs the raw 32-byte challenge, not a domain-separated transcript. Message-level binding comes from Tap2's signature covering `response`, `epk_B`, session metadata, and ring. A formal model needs the composition to be stated explicitly; the paper flags promotion to a domain-separated transcript signature as a Tamarin target.
- **Receiver name is a label, not a key pin.** `bootstrap_tap` receives a string `receiver_id`, stores it in `meta.receiver`, but `receive_tap` does not check it against its own name, and $A$ checks only `meta.receiver == sender.name` and the response under *some* valid ring's device key. Thus the protocol as coded authenticates "a peer holding an issuer-provisioned ring key" and binds a self-asserted name label, not "specifically the ring key I call officer-bravo." Pinning the intended receiver key or checking a key confirmation closes this naming gap.
- **No explicit key-confirmation round.** The paper calls GCM tag verification implicit confirmation; there is no dedicated Finished MAC. If keys mismatch, the first GCM tag fails.

### P5 — Key agreement: X25519, HKDF-SHA256, derived twice and never sent

Both devices use Curve25519 in Montgomery form for ECDH:

$$ v^2 = u^3 + 486662 u^2 + u \pmod{p}, \qquad p = 2^{255}-19. $$

`new_eph()` generates an X25519 keypair per handshake. Given private scalar $a$ and peer public $B_{pub}$, `shared_x25519(eph_priv, peer_pub)` returns the 32-byte X25519 shared secret; the code rejects a wrong-length peer, an all-zero peer public key, and an all-zero resulting secret:

$$ s_A = \operatorname{X25519}(esk_A, epk_B), \qquad s_B = \operatorname{X25519}(esk_B, epk_A), \qquad s_A = s_B. $$

Because both ephemeral public keys are carried inside signed Tap1/Tap2 messages and verified under ring-bound Ed25519 keys, replacing them in transit breaks the signature. Each side's ephemeral private key never leaves that process. A new handshake generates fresh ephemeral keys and a fresh 128-bit session identifier; five consecutive handshakes yield five distinct 32-byte keys in the self-tests.

The session key is the HKDF-SHA256 output:

$$ \mathrm{PRK} = \operatorname{HMAC\text{-}SHA256}\!\left(\mathrm{salt} = session\_id,\; \mathrm{IKM} = s\right), $$

$$ T_1 = \operatorname{HMAC\text{-}SHA256}\!\left(\mathrm{PRK},\; \mathrm{info} \,\|\, \texttt{0x01}\right), \qquad K_{\mathrm{AES}} = T_1[0:32], $$

with `info = b"LETHE:AES256-GCM:v1"` and `length = 32`. In code:

```python
def derive_aes_keys(shared_secret: bytes, session_id: bytes):
    hk = HKDF(algorithm=hashes.SHA256(), length=32,
              salt=session_id, info=b"LETHE:AES256-GCM:v1")
    return hk.derive(shared_secret)
```

Both sides independently compute $K_{\mathrm{AES}}$; the value is never serialized, never put in Tap1/Tap2, never stored on the ring, and never sent over the flight. The trust score is deliberately **not** an input to HKDF: including an asymmetric local estimate would silently fork the key (the `LETHE-001` bug class fixed in the October gatekeeper surgery and tested by `test_trust_levels_agree`).

**What the key schedule does and does not provide.**

- **Session-level forward secrecy, by design:** ephemeral X25519 private keys are not stored; if they are erased after the handshake, later compromise of long-term Ed25519 keys does not reveal the session key. *Implementation caveat:* CPython does not guarantee secure erasure of ephemeral key objects; this is a design property pending a memory-safe implementation.
- **No per-chunk forward secrecy in this build:** FSKE (Forward-Secure Session Key Evolution) was specified in early notes and is intentionally not enabled. One session key seals the entire flight with a fresh random 96-bit GCM nonce per chunk. Any ratchet language in old drafts must be removed or marked future work.
- **Key confirmation is implicit:** the first successfully verified GCM tag confirms both sides derived the same key; no extra round exists.
- **Classical security, not post-quantum:** Curve25519's classical security level is roughly 128 bits. It is not secure against a cryptographically relevant quantum computer; ML-KEM/Kyber migration is future work.

### Interactive: watch the shape of one transfer

The browser illustration below animates the same six-step shape as the Python core: Tap1 → Tap2 challenge response → X25519 equality → HKDF → verified GCM chunks → view spent and key zeroised. Its hex values are generated in your browser as placeholders to show the shape of the trace; the real bytes come from the Python `cryptography` calls and are captured in the prototype artefacts and benchmark section later.

<div class="fig lethe-demo" data-lethe-demo>
<div class="fig-head">
<span class="fig-head-title"><span class="nf nf-md-fingerprint" aria-hidden="true"></span> One transfer, end to end &middot; browser illustration</span>
<span class="fig-head-meta">placeholder hex &middot; protocol shape</span>
</div>
<div class="lethe-demo-body">
<div class="lethe-demo-controls">
<button type="button" class="fig-btn" data-lethe-run>Run handshake</button>
<button type="button" class="fig-btn" data-lethe-spend disabled>Spend the only view</button>
<button type="button" class="fig-btn" data-lethe-reset>Reset</button>
<span class="lethe-demo-status" data-lethe-status>Idle &middot; no keys in memory</span>
</div>
<div class="lethe-demo-grid">
<div class="lethe-peer">
<div class="lethe-peer-head"><span class="ds-pill accent">ALPHA &middot; sender</span><span class="micro">keystore + ring</span></div>
<dl class="ds-kv">
<dt>Ephemeral pub</dt><dd data-alpha-eph>&mdash;</dd>
<dt>Shared secret</dt><dd data-alpha-shared>&mdash;</dd>
<dt>AES-256 key</dt><dd data-alpha-key>&mdash;</dd>
</dl>
</div>
<div class="lethe-field">
<div class="lethe-field-ring" aria-hidden="true"><span></span><span></span><span></span></div>
<div class="ds-kicker" data-lethe-caption>waiting for tap</div>
</div>
<div class="lethe-peer">
<div class="lethe-peer-head"><span class="ds-pill accent">BRAVO &middot; receiver</span><span class="micro">keystore + ring</span></div>
<dl class="ds-kv">
<dt>Ephemeral pub</dt><dd data-bravo-eph>&mdash;</dd>
<dt>Shared secret</dt><dd data-bravo-shared>&mdash;</dd>
<dt>AES-256 key</dt><dd data-bravo-key>&mdash;</dd>
</dl>
</div>
</div>
<div class="lethe-steps">
<div class="lethe-step" data-step="1"><span>01</span>Tap1 &mdash; ring image, ephemeral key, nonce and challenge cross the field, signed by Alpha</div>
<div class="lethe-step" data-step="2"><span>02</span>Tap2 &mdash; Bravo audits Tap1, signs Alpha&rsquo;s challenge, returns key and response signed</div>
<div class="lethe-step" data-step="3"><span>03</span>X25519 &mdash; both sides compute the same shared secret from opposite sides; neither sends it</div>
<div class="lethe-step" data-step="4"><span>04</span>HKDF-SHA256 &mdash; salt = session id, info = fixed context; identical AES-256 keys appear in both memories</div>
<div class="lethe-step" data-step="5"><span>05</span>AES-256-GCM &mdash; 64 KiB frames sealed and verified; first and only view granted</div>
<div class="lethe-step" data-step="6"><span>06</span>Policy spent &rarr; key zeroed, slot overwritten and unlinked &rarr; ciphertext remains as noise</div>
</div>
<div class="lethe-file" data-lethe-file>
<div class="lethe-file-head"><span class="micro">mission-brief.pdf.enc</span><span class="ds-pill" data-file-state>sealed</span></div>
<div class="lethe-chunks" aria-hidden="true">
<span class="lethe-chunk">64 KB</span><span class="lethe-chunk">64 KB</span><span class="lethe-chunk">64 KB</span><span class="lethe-chunk">64 KB</span><span class="lethe-chunk">&hellip;</span>
</div>
<div class="lethe-file-foot" data-lethe-message>ciphertext on disk &middot; readable only with the key</div>
</div>
</div>
<div class="fig-foot">Browser animation: random hex is illustrative only and is never used by the Python prototype. Real artefacts use X25519, HKDF-SHA256, AES-256-GCM, and Ed25519 through <code>cryptography 46.0.7</code>.</div>
</div>

### P6 — The flight: AES-256-GCM frames and the ciphertext manifest

The plaintext file is processed in fixed 64 KiB pieces: `CHUNK = 64 * 1024 = 65536` bytes. Each piece $P_i$ is sealed under the session key $K$ with a fresh random 96-bit nonce $N_i$ and empty associated data:

$$ (C_i, T_i) = \operatorname{AESGCM.Enc}(N_i, P_i, \mathrm{AAD}=\varnothing), \qquad |C_i| = |P_i|, \quad |T_i| = 16. $$

The wire/store frame is

$$ F_i = N_i(12) \,\|\, \operatorname{BE32}\!\left(|C_i| + 16\right) \,\|\, C_i \,\|\, T_i, \qquad |F_i| = |P_i| + 32. $$

For a file of length $L > 0$ bytes, the number of chunks is $m = \lceil L / 65536 \rceil$ and the sealed size is exactly

$$ |\text{.enc}| = L + 32m = L + 32\left\lceil \frac{L}{65536} \right\rceil. $$

This matches the frozen benchmark bytes: $L = 20\,\text{MiB} = 20{,}971{,}520$ B → $m = 320$ chunks → $20{,}971{,}520 + 320 \times 32 = 20{,}981{,}760$ B; $L = 5\,\text{MiB} = 5{,}242{,}880$ B → $m = 80$ → $5{,}245{,}440$ B; $L = 1\,\text{MiB}$ → $16$ chunks → $1{,}049{,}088$ B; $L = 0.1\,\text{MiB} = 104{,}857.6$ bytes → $m = 2$ → sealed $104{,}921$ B (integer file size $104{,}857$ + 64 = $104{,}921$). Note that the benchmark labels MiB values as MB; the exact script uses `int(sz_mb * 1024 * 1024)`.

Sealing (`Transfer.seal_stream`) then computes an unkeyed SHA-256 over the complete `.enc` file and writes its 64-character hex digest to `dst + ".sha"`:

$$ H_{\text{manifest}} = \operatorname{SHA256}(\text{.enc bytes}), \qquad \text{stored in } \texttt{file.enc.sha}. $$

Why hash ciphertext rather than plaintext? A plaintext digest would be an offline confirmation oracle for a guessed/known plaintext and would leak information about the content. Ciphertext hashing leaks no plaintext check value. But be precise about its role: **the manifest is an integrity consistency check, not an authenticator.** A passive or active attacker who can rewrite `.enc` in transit but not `.sha` triggers a pre-decryption manifest mismatch; an attacker who can rewrite both can make the manifest agree with modified ciphertext — at which point the keyed GCM tags are the actual cryptographic defence. In the final design the manifest should be MACed under the session key or bound to the signed envelope; today the envelope's `integrity_hash` carries the signed ciphertext digest but the receiver path does not cross-check it.

**Nonce collision bound.** With random 96-bit nonces under one key, the probability of at least one collision among $q$ chunks is bounded by the birthday approximation

$$ \Pr[\text{nonce collision}] \lesssim \frac{q(q-1)}{2^{97}}. $$

For $q = 320$: $320 \cdot 319 / 2^{97} \approx 6.4 \times 10^{-25}$. For the NIST-style operational cap $q = 2^{32}$: $\approx 2^{-33} \approx 1.16 \times 10^{-10}$. This is one reason not to encrypt arbitrarily large files under a single key with random nonces; a production build should bound chunks per key, or move to deterministic per-chunk nonces plus an authenticated chunk index/AAD.

**What the frame authenticates and what it does not (current build):**

- Authenticated by the GCM tag: chunk plaintext, the supplied nonce, and key possession. The ciphertext tag is 128 bits.
- **Not** in GCM AAD: chunk index, total chunk count, session ID, file ID, recipient, policy digest. These are implicitly ordered by file position and (partly) covered by the unkeyed manifest, but not cryptographically bound into the AEAD context. The companion review's AEAD critique applies exactly: set AAD to version, session/file/recipient/direction IDs, policy digest, chunk index and total count, and use deterministic nonces or a guaranteed-unique counter per key in production.
- **No resumable transfer:** an interrupted flight restarts from the first chunk.
- **Manifest/truncation nuance:** GCM tags cannot detect truncation at a chunk boundary by themselves; the manifest provides that check only while the manifest itself is trusted.

```python
# transfer.py — seal loop (one key, fresh 12-byte nonce per chunk)
while True:
    piece = fin.read(CHUNK)
    if not piece:
        break
    nonce = os.urandom(12)
    sealed = self.box.encrypt(nonce, piece, None)          # ct || 16-byte tag
    fout.write(nonce + struct.pack(">I", len(sealed)) + sealed)
```

### P7 — Continuous verification: the open path as a state machine

P7 is a receiver-side checking discipline, implemented inside `Transfer.open_stream`. Its check order is:

1. **Manifest pre-check (before any decryption):** stream through `src` computing SHA-256; read `src + ".sha"`; if missing or if `expected != hex(digest)` raise `TransferError("ciphertext manifest mismatch -- file rejected")` (or missing-manifest error).
2. **For each frame:** read 12-byte nonce; if EOF stop; check exactly 12 bytes; read 4-byte big-endian length; read body of that length; check body length; call `AESGCM.decrypt(nonce, body, None)`; on failure raise `TransferError("chunk tag failed -- file was tampered in flight")`.
3. **Write verified plaintext chunk** to destination; return `(chunk_count, digest_hex)`.

The invariants this intends to maintain at the receiver are:

$$ \begin{aligned}
&\textbf{I1 (issuer)} && \forall \text{ accepted ring } R:\; \operatorname{EdVerify}(pk_I, R.\sigma_I, \operatorname{canon}_{ring}(R)) = 1 \\
&\textbf{I2 (device sig)} && \forall \text{ audited tap } M:\; \operatorname{EdVerify}(M.ring.device\_pub, M.\sigma, \operatorname{canon}(M)) = 1 \\
&\textbf{I3 (freshness)} && |t_{\text{now}} - M.meta.ts| \le 60 \quad \text{and } M.nonce \notin Seen \\
&\textbf{I4 (admission)} && M.meta.trust\_score \ge 0.7 \\
&\textbf{I5 (agreement)} && K_A = K_B = \operatorname{HKDF}\!\left(\operatorname{X25519}(esk_A,epk_B),\; sid,\; \text{info=ctx}\right) \\
&\textbf{I6 (manifest)} && \operatorname{SHA256}(\text{.enc}) = \text{manifest hex} \\
&\textbf{I7 (frame)} && |N_i| = 12 \;\land\; |body_i| = BE32^{-1}(len_i) \;\land\; \operatorname{AESGCM.Dec}_{K}(N_i,body_i) \ne \bot \\
&\textbf{I8 (policy)} && \operatorname{VerifySig}(E) = 1 \;\land\; \text{not expired} \;\land\; \text{recipient allowed} \;\land\; max\_views \ge 1 \\
&\textbf{I9 (erasure)} && \neg live(slot) \Rightarrow slot.key = \text{zero} \;\land\; \neg \exists\, slot\ file
\end{aligned} $$

**Implementation nuances that must not be papered over:**

- **Partial plaintext on late failure.** `open_stream` opens `dst` with `"wb"` and writes each verified chunk as it goes. If a later frame fails a GCM tag (or a malformed frame triggers an exception after earlier chunks), previous plaintext chunks remain in `dst`. The call raises `TransferError`, so the *operation* is rejected, but the destination file is not rolled back. A production `open_file` should write to a temporary file, verify the entire stream and manifest, and atomically rename on success (and remove the temp file on any failure).
- **Malformed-tail exception types.** The code wraps truncated bodies/headers in `TransferError` in most places, but a short 4-byte length read in the loop can raise `struct.error`, and a truncated ring in the field can raise `RingError` (which propagates out of `NfcField.take`). All paths still fail closed by raising; the exception taxonomy should be normalised and fuzzed for the Android port.
- **Manifest is not a MAC.** See P6. Do not describe the `.sha` check as authenticating the file against an active adversary; GCM tags do that.
- **Envelope integrity is not cross-checked at runtime.** `SignedEnvelope.check_integrity()` exists and is called in `test_policy`, but neither `lethe_product.py` nor `lethe_recv.py` compares the signed envelope's `integrity_hash` against the `.enc` bytes or `.sha` digest. The signed hash and the checked hash are currently two parallel facts.

### P8 — PCCP: access policy as a signed, canonical envelope

A `Policy` contains `max_views` (int), `expires_at` (Unix seconds or `None`), `recipient` (string, `"*"` allows any viewer), `destruction` (default `"cryptographic_erasure"`), and `note` (string). The signed envelope carries the filename, the full policy object, the sender Ed25519 public key, the ciphertext integrity hash, and the signature. Its canonical preimage is compact, sorted-key JSON over four fields:

$$ \operatorname{canon}(E) = \mathrm{JSON}_{sort,compact}\!\left(\{\text{filename},\; \text{policy},\; \text{sender\_pub},\; \text{integrity\_hash}\}\right), $$

$$ \sigma_E = \operatorname{EdSign}(sk_S, \operatorname{canon}(E)), \qquad \text{stored as } \texttt{"ed25519:"} \| \operatorname{hex}(\sigma_E), $$

$$ \texttt{integrity\_hash} = \texttt{"sha256:"} \| \operatorname{hex}\!\left(\operatorname{SHA256}(\text{ciphertext})\right). $$

The policy gate is the predicate

$$ \mathrm{Accept}(E, v, t) \iff \operatorname{EdVerify}\!\left(E.sender\_pub, E.\sigma_E, \operatorname{canon}(E)\right) \land \left(E.expires\_at = \bot \lor t \le E.expires\_at\right) \land \left(E.recipient = \texttt{"*"} \lor E.recipient = v\right) \land E.max\_views \ge 1. $$

Actual captured envelope from a prototype run:

```json
{
  "filename": "Officer_Alpha_Brief.txt.enc",
  "policy": {
    "max_views": 1,
    "expires_at": null,
    "recipient": "officer-bravo",
    "destruction": "cryptographic_erasure",
    "note": "one view, then ash"
  },
  "sender_pub": "dcc837e55d1e8dc8af426ed2f4a8c67cea639d2895771438caf40999b6982aa5",
  "integrity_hash": "sha256:d642843f14c95ecf1d96d64d7bd4ffbfcdbc8d5859e9ba8f9a9db86003f87372",
  "signature": "ed25519:bce2c68494561a9aef3de211f9dd79e1f670a9aab3b0555b7886d7df3edba8de41b4b1d33af26c180eaab4455db819caaf2c2dd53df869a88e9b4d568c75de01"
}
```

**Division of labour between `policy.py` and `erasure.py` (verified):**

- `enforce_policy(env, viewer_id, now)` performs the signature check, expiry check, recipient check, and only checks that `max_views >= 1`. It does **not** track how many views have been consumed.
- The per-open budget is enforced by `KeySlot.try_view()`, created with `max_views = env.policy.max_views` after the gate accepts. If you describe the architecture, keep those two responsibilities separate: gate validates the immutable policy; KeySlot counts consumption and destroys the key on violation.

**Boundaries and gaps:**

- **Metadata is public.** Filename, policy, sender public key, ciphertext hash, and note are cleartext JSON; the envelope provides integrity/authenticity, not confidentiality. The ciphertext and packet sizes leak file length (indeed frame count is derivable).
- **The gate trusts its runtime.** `viewer_id` is a string passed by the local application. Nothing in `policy.py` authenticates the viewer to a device key. Enforcement is meaningful only inside a cooperating trusted viewer runtime bound to the handshake-authenticated identity.
- **Sender binding gap (prototype).** `verify_signature()` uses `sender_pub` embedded inside the envelope; no code checks `env.sender_pub == peer_ring.device_pub` or binds the envelope to the session ID. A signed envelope from a different key does not by itself decrypt under the session key, but the protocol should state and check the binding explicitly.
- **Runtime doesn't check `integrity_hash`.** See P7. The signature binds the digest, but the receiver opens using `.enc` + unsigned `.sha` without comparing to the signed digest. Bind them.
- **`destruction` is descriptive only.** The field is signed but `KeySlot` does not branch on it; the only implemented destruction mode is key zeroisation/unlink.
- **Policy canonicalization is Python-specific** (`json.dumps(..., sort_keys=True, separators=(",", ":"))`). Cross-language implementations need an identical canonical JSON scheme; `note` is included in the signed policy even though it is free text.

### P9 — KeySlot: binary layout, state transitions, and the death of the key

`KeySlot` persists a 36-byte header followed by the 32-byte AES key. The header struct is `>QIQQII`:

| Offset | Size | Field | Meaning |
|---|---|---|---|
| 0 | 8 | `magic` | `0x4C45544845` = ASCII `"LETHE"` in the low 5 bytes of a big-endian QWORD |
| 8 | 4 | `created` | Unix timestamp at slot creation (`I`) |
| 12 | 8 | `views` | Number of views granted so far (`Q`) |
| 20 | 8 | `max_views` | Signed/view budget copied from the accepted envelope (`Q`) |
| 28 | 4 | `expires_at` | Unix timestamp or 0 (`I`) |
| 32 | 4 | `key_len` | Length of key bytes (`I`, 32) |
| 36 | 32 | `key` | Raw AES-256 session key bytes |

Total persisted size in the reference core: 36 + 32 = 68 bytes (written via temp file + `os.replace` on each `_persist()`).

The state machine is small enough to write down exactly:

```python
@property
def live(self):
    return len(self._key) == 32 and any(self._key)

def try_view(self):
    if not self.live:
        raise AccessError(ACCESS_DENIED)
    if self.expires_at is not None and int(time.time()) > self.expires_at:
        self.destroy()
        raise AccessError("policy expired -- " + ACCESS_DENIED)
    if self.views >= self.max_views:
        self.destroy()
        raise AccessError(ACCESS_DENIED)
    self.views += 1
    self._persist()
    return bytes(self._key)

def destroy(self, reason=None):
    if self._key:
        zero_buf(self._key)                      # bytearray zeroed in place
    with open(self.path, "wb") as f:
        f.write(b"\x00" * 64)                     # overwrite slot file
    os.remove(self.path)                         # unlink
    self._key = b""
```

In state notation, with states $S_0$ = fresh (`views=0`), $S_k$ = `views=k`, and $S_\dagger$ = destroyed:

$$ \begin{aligned}
&\text{try\_view}: S_k \to S_{k+1} \text{ returning } K && \text{if } k < max\_views \land t \le expires\_at \\
&\text{try\_view}: S_k \to S_\dagger \text{ raising AccessError} && \text{if } k \ge max\_views \lor t > expires\_at \\
&\text{try\_view from } S_\dagger \to S_\dagger \text{ raising AccessError}.
\end{aligned} $$

**Critical implementation nuance — lazy destruction.** With `max_views = 1`, the **first** `try_view()` returns the key and persists `views = 1`; the key buffer and slot file still exist. Destruction happens on the **second** `try_view()` attempt (or on an expiry check in a later call). There is also no background timer: an expired slot is destroyed only when someone calls `try_view()`. The demo's dramatic line appears on that retry, which matches the code; but the claim "the key is destroyed immediately upon the final permitted view" is not what the prototype does today. Either:
- implement eager destruction after the final permitted use (e.g., consume/return key and wipe immediately after decryption completes), or
- state precisely in the paper: "the next access attempt after budget exhaustion destroys the slot and denies access."

Either is defensible; conflating them is not. The hardening punch list marks this P0.

**Erasure levels (from the companion scoping review).**

1. **Logical deletion** — drop references/keys. Implemented.
2. **Best-effort memory zeroisation** — mutate the `bytearray` to zeros; CPython may still have immutable copies (e.g., `bytes(self._key)` handed to callers/AESGCM, allocator arenas, swap). Implemented partially by design.
3. **Persistent media sanitisation** — overwrite the key on all storage copies including filesystems journals, snapshots, backups, flash remapping/wear-levelling. **Not proven** by overwriting and unlinking a file; NIST SP 800-88 Rev. 1 media sanitisation requires addressing the actual storage medium. The slot file on the prototype's filesystem is not a secure element.
4. **Verified/attested erasure** — hardware root/HSM attests destruction. **Not implemented.**

So the honest claim is: *on a cooperating receiver that follows the protocol, the only key this application manages is logically destroyed and best-effort zeroised; residual ciphertext cannot be decrypted from the application's own state without breaking AES-256-GCM or recovering the key elsewhere.* The ciphertext persists as noise. Unconditional "mathematically unrecoverable in all circumstances" is too strong; the paper's own scope ("on a cooperating receiver"; device compromise/coercion/side channels out of scope) is the right level.

**Brute-force framing.** Once the key is destroyed and no copy exists, generic key recovery requires searching a 256-bit AES key space, expected work $\sim 2^{255}$ AES evaluations for a random 256-bit key. That is a statement about AES key-space search, not a claim that LETHE has "256-bit security" end-to-end: the protocol derives its key from Curve25519 ECDH, whose classical security level is about 128 bits, and Ed25519 signatures are about 128-bit classical. Formally, overall security is bounded by the weakest primitive (~128-bit classical) plus implementation caveats, not $2^{256}$.

### Byte atlas: the formats you will implement against

<div class="fig" data-tabs-root>
<div class="fig-head">
<span class="fig-head-title"><span class="nf nf-md-code-braces" aria-hidden="true"></span> Byte atlas &middot; tap transcript, AEAD frame, PCCP envelope, KeySlot</span>
<span class="fig-head-meta">frozen from the reference core &middot; Python 3.11.9 / cryptography 46.0.7</span>
</div>
<div class="fig-controls" role="tablist" aria-label="Byte atlas">
<button type="button" class="fig-btn" role="tab" data-tab="atlas-tap" aria-selected="true">01 Tap canonical</button>
<button type="button" class="fig-btn" role="tab" data-tab="atlas-frame" aria-selected="false">02 AEAD frame</button>
<button type="button" class="fig-btn" role="tab" data-tab="atlas-pccp" aria-selected="false">03 PCCP canon</button>
<button type="button" class="fig-btn" role="tab" data-tab="atlas-slot" aria-selected="false">04 KeySlot</button>
</div>
<div class="fig-body">
<div class="fig-panel" data-panel="atlas-tap">
<div class="ds-row">
<div class="ds-node" style="flex:0.7"><strong>tag</strong><small>UTF-8 &ldquo;tap1&rdquo; or &ldquo;tap2&rdquo;</small></div>
<span class="ds-arrow">|</span>
<div class="ds-node" style="flex:1"><strong>sender_id</strong><small>UTF-8 label, variable length</small></div>
<span class="ds-arrow">|</span>
<div class="ds-node is-accent" style="flex:1.4"><strong>ring</strong><small>128 bytes packed image</small></div>
<span class="ds-arrow">|</span>
<div class="ds-node" style="flex:0.8"><strong>eph_pub</strong><small>32 B X25519</small></div>
</div>
<div class="ds-divider"></div>
<pre class="ds-code">canon(M) = tag || sender_id || ring || eph_pub || nonce || challenge
         || json.dumps(meta, sort_keys=True) || (response if present)
signature = Ed25519.Sign(sk_D, canon(M))          # 64 bytes
verify    = Ed25519.Verify(ring.device_pub, signature, canon(M))
meta      = {receiver, sender, session(hex16B), ts, trust_score}
tap2 adds response = Ed25519.Sign(sk_B, tap1.challenge)</pre>
<p class="ds-caption"><strong>Interop warning:</strong> default Python JSON spacing/float formatting is part of the signed bytes here. A second implementation must use a cross-language canonical encoding or byte-identical serializer.</p>
</div>
<div class="fig-panel" data-panel="atlas-frame" hidden>
<div class="ds-row">
<div class="ds-node" style="flex:0.7"><strong>nonce</strong><small>12 B &middot; fresh random per chunk</small></div>
<span class="ds-arrow">|</span>
<div class="ds-node" style="flex:0.5"><strong>len</strong><small>4 B big-endian length of sealed body</small></div>
<span class="ds-arrow">|</span>
<div class="ds-node is-ok" style="flex:1.6"><strong>sealed</strong><small>ciphertext (same length as plaintext chunk) + 16 B GCM tag</small></div>
</div>
<div class="ds-divider"></div>
<pre class="ds-code">chunk size       = 65536 bytes (last chunk may be shorter)
frame overhead   = 12 + 4 + 16 = 32 bytes per chunk
sealed file size = L + 32 * ceil(L / 65536)
manifest         = SHA256(entire .enc bytes), hex in file.enc.sha
AAD              = None (empty) in this prototype</pre>
<p class="ds-caption">For 20 MiB: 320 chunks, sealed 20,981,760 B. GCM tag is the authenticator; manifest is an unkeyed pre-decryption consistency check.</p>
</div>
<div class="fig-panel" data-panel="atlas-pccp" hidden>
<pre class="ds-code">canon(E) = compact_sorted_json({
  "filename": "...",
  "policy": {"max_views": 1, "expires_at": null,
             "recipient": "officer-bravo",
             "destruction": "cryptographic_erasure", "note": "..."},
  "sender_pub": "&lt;hex of 32-byte Ed25519 pub&gt;",
  "integrity_hash": "sha256:&lt;hex SHA-256 of ciphertext&gt;"
})
signature = "ed25519:" + hex(Ed25519.Sign(sender_priv, canon(E)))
verify with sender_pub contained in envelope</pre>
<p class="ds-caption">Signature covers filename + policy + sender_pub + integrity_hash. Gate validates signature, expiry, recipient, max_views&ge;1; KeySlot enforces per-view consumption.</p>
</div>
<div class="fig-panel" data-panel="atlas-slot" hidden>
<pre class="ds-code">header = struct.pack("&gt;QIQQII",
    magic=0x4C45544845,   # "LETHE" in 8-byte QWORD
    created,              # uint32 unix seconds
    views,                # uint64
    max_views,            # uint64
    expires_at or 0,      # uint32
    key_len=32)           # uint32
blob = header (36 bytes) || key (32 bytes)      # total 68 bytes
on destroy: zero bytearray; write 64 zero bytes to slot; unlink slot; _key = b""</pre>
<p class="ds-caption">State transition on try_view(): grant + increment if live and views &lt; max_views and not expired; otherwise destroy and raise AccessError. Destruction is lazy on the next attempt.</p>
</div>
</div>
<div class="fig-foot">These are the four formats a Kotlin/Android implementation must reproduce byte-for-byte, preferably replacing Python JSON defaults with a versioned canonical encoding before cross-language signing.</div>
</div>

---

## Security model, games, and the proof obligations

This section is the bridge between the code and the paper's security claims. It is deliberately written as a **proof sketch and obligation register**, not as a finished theorem statement. No Tamarin or computational proof exists in the repository as of 26 Dec 2026. The literature survey's warning applies: "specified" and "mechanically checked" are not "formally verified."

### Adversary and standard assumptions

We model a Dolev–Yao adversary on both offline channels. The adversary sees every byte on the NFC field (when in range / relaying) and on the flight channel; can drop, reorder, duplicate, inject, modify, or replay messages; can present rogue, cloned, or stolen rings; can capture ciphertext files and envelopes; and can choose arbitrary policy edits, recipient identities, and timing within its capabilities. The adversary cannot break the underlying primitives, and cannot read or write device private keys inside an honest keystore without compromising the device.

The computational instantiation uses the standard assumptions below. The mapping is the one the paper should make explicit in a table:

| Primitive | Concrete use | Required property | Classical security sketch |
|---|---|---|---|
| Ed25519 (RFC 8032) | Long-term device identity; ring issuer seal; tap signatures; challenge response; PCCP signature | SUF-CMA / EUF-CMA under chosen-message attack | ~128-bit classical signatures; 64 B signatures, 32 B keys |
| X25519 (RFC 7748) | Ephemeral ECDH in P5 | CDH / PRF-ODH-style assumption for key secrecy (to be stated carefully) | ~128-bit classical; RFC 7748 scalar clamping and Montgomery ladder; all-zero shared-secret check in code |
| HKDF-SHA256 (RFC 5869) | Shared secret + 128-bit session salt + fixed info → 256-bit AES key | PRF / random-oracle model for the proof sketch | Uses HMAC-SHA256 extend-then-expand; salt = 16 B `bytes.fromhex(meta.session)` |
| AES-256-GCM (SP 800-38D) | 64 KiB frame AEAD | INT-CTXT (authenticity) + IND-CPA; nonce-respecting | 128-bit tags; key 256 bits; random 96-bit nonces in this build |
| SHA-256 | Ciphertext manifest; recovery-code hash prefix | Collision resistance (manifest), preimage resistance (no plaintext oracle) | ~128-bit collision resistance; 64 hex chars in `.sha` |
| CSPRNG (`os.urandom`) | Ephemeral seeds, nonces, challenges, session IDs, owner IDs, recovery seeds | Unpredictability | OS CSPRNG assumed; no deterministic seeds in protocol paths |

**Out of scope, as stated in the paper:** device malware or compromised OS (the reader can read plaintext before encryption or after decryption), physical coercion without CoRDe, side-channel attacks without constant-time hardware isolation, implementation bugs (why formal verification and audits are needed), and quantum adversaries (Curve25519 is not post-quantum; ML-KEM migration is future work). Enforcement of policy and erasure assumes a **cooperating trusted viewer runtime**.

### Security games (definitions to put in the paper)

Let $\mathcal{A}$ be a PPT adversary, $q_s$ the number of sessions, $q_c$ chunks processed, and "fresh" mean not revealed by the adversary.

- **$G^{\mathrm{auth}}$ (mutual authentication).** The challenger runs honest devices $A$ and $B$ with issuer-provisioned rings. $\mathcal{A}$ schedules and modifies messages on both channels. $\mathcal{A}$ wins if an honest party completes a session believing it has authenticated a peer with matching session transcript and challenge, but either (a) no honest peer instance with that ring key completed the matching session, or (b) the matching event occurred without a fresh challenge generated by the initiator. In Lowe's taxonomy we want injective agreement (each completion has a distinct matching partner event), not merely aliveness.

$$
\mathrm{Adv}^{\mathrm{auth}}_{\mathcal A} = \Pr\!\left[\mathcal{A}\text{ triggers an unmatched or non-injective completion}\right].
$$

- **$G^{\mathrm{key}}$ (session-key secrecy).** After a completed handshake, the challenger flips $b \in \{0,1\}$; if $b=0$ it returns the real 32-byte HKDF key $K$, if $b=1$ an independent uniform key of the same length. $\mathcal{A}$ gets the full transcript and wins by guessing $b$. This models an active adversary who modifies taps before the session; stronger PRF-ODH-style variants cover related-key/partial-secret cases and must be spelled out for the chosen reduction.

$$
\mathrm{Adv}^{\mathrm{key}}_{\mathcal A} = \left|\Pr[b'=b] - \frac{1}{2}\right|.
$$

- **$G^{\mathrm{int}}$ (chunk/stream integrity).** After a handshake with key $K$, the adversary outputs a ciphertext stream (and optionally a manifest) that the receiver accepts in `open_stream` but which was not sealed by the honest sender under $K$ with the intended order/count. Win if `open_stream` returns plaintext without error.
- **$G^{\mathrm{pol}}$ (policy authenticity).** The sender signs an envelope $E$ for policy $P$; the adversary outputs $E', P'$ accepted by `enforce_policy` where $P' \ne P$ or the signature was not produced by the sender.
- **$G^{\mathrm{erase}}$ (post-destruction unrecoverability).** The receiver destroys its `KeySlot`; the adversary receives the residual disk image of the application (ciphertext, envelope, deleted-slot state, any caches we model) but no pre-destruction memory copy or hardware extraction. Adversary wins if it recovers the plaintext or the erased key. This game is only meaningful with an explicit memory/storage model; in the symbolic model it is a state-freshness property.

### Lemma sketches and where each can fail

These are the proof sketches to turn into rigorous claims (and Tamarin lemmas). Each sketch names the reduction and the caveat that prevents the sketch from being a theorem today.

**Lemma 1 (Ring and device authentication).** *Assume Ed25519 is EUF-CMA, issuer and device private keys are uncompromised, and the honest receiver's audit runs before accepting a tap. Then any accepted ring was issued by the issuer for its contained $(owner\_id, pk_D, r)$, and any accepted Tap1/Tap2 was produced by a holder of the private key corresponding to that ring's $pk_D$.*

*Sketch.* Acceptance of $R$ implies a valid issuer signature on $\operatorname{canon}_{ring}(R)$; without $sk_I$ this is a forgery. Acceptance of a tap implies a valid signature under $R.device\_pub = pk_D$ on $\operatorname{canon}(M)$; without $sk_D$ this is a forgery. The challenge response $\rho_B=\operatorname{EdSign}(sk_B,c_A)$ verified under the responder ring key is a third EUF-CMA instance. Therefore no party without the keystore private key can impersonate a ring-bound device in a fresh session.

*Caveats.* (i) The signature verifies under the ring key, but the human label `sender_id` / `meta.receiver` is not bound to a directory entry; see the receiver-pinning gap. (ii) The key is not required to be hardware-isolated in the PC prototype. (iii) The issuer key distribution is assumed pinned; no revocation. (iv) A relay can forward valid signatures in real time (proximity assumption); AOTBC currently adds no measured defence.

**Lemma 2 (Session-key agreement and secrecy).** *If both honest parties complete a matching handshake with fresh ephemeral keys and no EUF-CMA forgery occurs, then both output the same key $K$. Moreover, under CDH on Curve25519 and an appropriate PRF/random-oracle assumption for HKDF-SHA256, no efficient adversary that modifies the tap channel can distinguish $K$ from a uniform 32-byte string.*

*Sketch.* Completeness: $\operatorname{X25519}(a, [b]G)=\operatorname{X25519}(b, [a]G^{'}) = s$, and HKDF is deterministic in $(s, sid, \text{info})$, so both derives equal keys (this is tested with 5 sessions plus trust-level sweeps). Authentication of ephemeral keys: $epk_A$ is inside Tap1's signature under Alpha's ring key and $epk_B$ inside Tap2's signature under Bravo's ring key; an active adversary replacing either value breaks EUF-CMA. Secrecy: a passive observer or active man-in-the-middle sees only the signed ephemeral public keys; CDH makes $s$ indistinguishable from random without either ephemeral private key; HKDF with a fresh random 128-bit salt and fixed context extracts a pseudorandom 256-bit key. Fresh ephemeral keypairs and session IDs give distinct keys per session (tests show 5 distinct keys in 5 handshakes).

*Caveats.* (i) No key-confirmation message; acceptance is implicit in the first valid GCM tag, which is fine for a proof if modelled as an event. (ii) The thumbnail bound is schematic:
$$
\mathrm{Adv}^{\mathrm{key}}_{\mathcal A}
\;\le\; \mathrm{Adv}^{\mathrm{EUF\text{-}CMA}}_{\mathrm{Ed25519}}(\mathcal B_1)
+ \mathrm{Adv}^{\mathrm{CDH}}_{\mathrm{X25519}}(\mathcal B_2)
+ \mathrm{Adv}^{\mathrm{PRF}}_{\mathrm{HKDF}}(\mathcal B_3)
+ \mathrm{negl},
$$
but the exact PRF-ODH/random-oracle statement and the concrete reduction remain to be written. (iii) Receiver-name pinning and transcript-bound signatures must be fixed before a Tamarin model can express the intended injective agreement. (iv) No per-chunk ratchet, so mid-transfer key compromise exposes the whole flight from that point (and all chunks under the single key).

**Lemma 3 (Transport integrity and replay/freshness).** *If the receiver accepts a stream in `open_stream`, then either the stream was produced by the honest sender under the session key with the intended sequence, or the adversary forged an AES-GCM tag or exploited a context not bound by the protocol (manifest substitution, reordering/truncation at chunk boundaries).*

*Sketch.* For an individual frame, acceptance requires a valid 128-bit GCM tag under $K$ on the ciphertext and nonce; forging without $K$ breaks INT-CTXT (or requires a nonce collision; see birthday bound below). The manifest pre-check detects a modified ciphertext when the manifest is trusted; the prototype's manifest is unkeyed and therefore only an error-detecting check against an adversary who cannot modify it. The first and second taps carry fresh 128/256-bit random values; the receiver rejects a nonce it has recorded within its 128-entry FIFO memory and taps whose timestamps fall outside $\pm 60$ s.

*Caveats.* (i) With empty AAD, tags do not bind chunk index, total count, session ID, file ID, or policy digest. If the adversary can replace the unkeyed manifest, it can reorder whole valid chunks or truncate at a boundary and still pass per-chunk GCM checks. Fix: deterministic/chunk-index binding in AAD and a signed/MACed manifest, bound to envelope hash. (ii) Replay memory is finite: after 128 newer valid taps (or across a restart if memory is only in process), an old nonce is forgotten; the 60 s timestamp window is the second barrier, and clock skew/future timestamps need tightening. (iii) Nonce randomness gives only a probabilistic guarantee:
$$
\Pr[\exists \text{ chunks } i\ne j : N_i=N_j] \le \frac{q(q-1)}{2^{97}},
$$
which is $\approx 6.4\times10^{-25}$ for $q=320$ and $\approx 1.16\times10^{-10}$ at the common $q=2^{32}$ cap. (iv) Partial plaintext output on a late tag failure must be cleaned up by callers; atomic temp-file-then-rename is the fix.

**Lemma 4 (Policy enforcement and erasure).** *Within a trusted receiver runtime that calls `enforce_policy` and `KeySlot.try_view()` as specified, an envelope accepted for viewer $v$ at time $t$ carries a policy signed by the holder of $E.sender\_pub$; any access beyond `max_views`, after `expires_at`, or to a non-recipient fails. After `KeySlot.destroy()` completes, no key bytes remain in the application's modeled key slot, and the residual ciphertext is decryptable only by recovering the key (or breaking AES-GCM).*

*Sketch.* Policy acceptance is an EUF-CMA verification of the canonical envelope; changing any signed field (including `max_views`, `expires_at`, or `recipient`) changes the canonical bytes and invalidates the signature over that field. `expires_at` and `recipient` are checked before decryption. `KeySlot` increments `views` before releasing the key on each grant; when `views \ge max\_views` (or expiry) the next call destroys the slot (zeroed `bytearray`, overwritten and unlinked file) and raises. After destruction, a receiver with only ciphertext/envelope needs to invert AES-256-GCM without the key; generic key recovery is about $2^{255}$ expected trials for a uniform 256-bit key, though overall protocol security is constrained by Curve25519's ~128-bit classical level, not by $2^{256}$.

*Caveats.* (i) Lazy destruction leaves the key and slot file alive after the final granted view until the next attempt; eager destruction or a separate "consume" step is needed for the stated "on consumption" claim. (ii) CPython can retain copies in immutable `bytes`, allocator arenas, or swap; storage media may retain deleted blocks due to journaling/wear-levelling. True media sanitisation and attested erasure are unproven. (iii) The gate trusts the `viewer_id` string supplied by local code; envelope sender key is not pinned to the handshake peer's ring key and `integrity_hash` is not compared to the opened file in the demo path. (iv) A malicious receiver that skips the gate or copies the key out is outside the guarantee — cryptography cannot revoke a key already exfiltrated from a compromised endpoint.

### Probability, bounds, and what "secure" means here

Put these numbers in the paper's evaluation/security section rather than writing "unhackable" anywhere:

| Quantity | Expression / value | Interpretation |
|---|---|---|
| Random 96-bit GCM nonce collision | $\le q(q-1)/2^{97}$; $q=320 \Rightarrow 6.4\times 10^{-25}$; $q=2^{32} \Rightarrow 1.16\times 10^{-10}$ | Acceptable for prototype file sizes; cap invocations per key or use deterministic/counter nonces with AAD in production |
| Single GCM tag forgery | $\approx 2^{-128}$ per adversarial attempt under nonce-respecting key | 128-bit authentication tag; repeated/online attacks must be counted in the full INT-CTXT bound |
| Ed25519 / X25519 classical | ~$2^{128}$ work (roughly) | No claim of post-quantum security; ML-KEM/Kyber migration roadmap |
| SHA-256 collision / preimage | ~$2^{128}$ / ~$2^{256}$ | Manifest collision resistance is $2^{128}$ if treated as binding; manifest is unkeyed today |
| Generic AES-256 key search | $\approx 2^{255}$ expected | Only relevant after successful erasure of all key copies; protocol-level security is not 256-bit due to ECDH |
| Replay memory eviction | after 128 newer valid nonces; timestamp window 60 s | Finite memory trade-off; state should persist in production and clock skew bounded |

### Machine-checkable proof obligations (Tamarin / ProVerif / computational)

No `.spthy` or ProVerif model exists yet. The following is the concrete model plan, including the protocol changes needed *before* modeling so the lemmas state the intended property rather than a weaker one.

**Model setup.** Sort `Agent`, `Key`, `Nonce`, `Data`; function symbols for `sign`, `pk`, `exp`/Diffie–Hellman exponentiation, `hkdf`, `aead_enc`, `aead_dec`, `sha256`; equations for signature verification and DH commutativity; a free term algebra for JSON-like transcripts (or an injective encoding). Long-term keys for issuer, Alpha, Bravo; ephemeral keys created per session with freshness; ring certificate as a signed tuple; compromised-long-term-key and reveal-session-key oracles as needed. Model AEAD as an idealized deterministic keyed encryption function with decryption failure on wrong key/associated data, and model manifest binding separately. Model `KeySlot` as linear state facts `Slot(key, views, max, expiry)` consumed by `TryView` and `Destroy`; a `Destroyed()` state fact is terminal.

**Lemmas to state (after model exists):**

- `lemma executable`: honest ceremonies complete with key agreement.
- `lemma auth_A_to_B` / `auth_B_to_A`: injective agreement on ring identity, session ID, challenge, and ephemeral keys; alpha/beta correspondence.
- `lemma key_secrecy`: a session key is never derivable by the adversary without revealing an honest party's ephemeral/long-term secret; with forward-secrecy variant after ephemeral reveal (session-level).
- `lemma policy_auth`: accepted envelope policy equals the policy signed by the sender; no post-seal modification accepted.
- `lemma replay_rejection`: the model with timestamps/replay cache rejects replayed taps within the freshness window (or makes replay detectable; the finite-cache bound needs explicit modeling if desired).
- `lemma erasure_state`: after `Destroy(slot)` no fact containing the key remains; note Tamarin proves symbolic state consumption, not memory zeroisation or filesystem sanitisation.
- `lemma no_cross_session`: keys/tags from one session cannot be accepted in another (tests session/challenge/salt binding).

**Pre-model fixes (also in the punch list):** check `tap1.meta.receiver == dev.name`; pin intended receiver key or key-confirm; domain-separate and sign a full transcript; bind envelope to handshake identity/session and bind `integrity_hash` to the checked manifest; add deterministic chunk AAD/index and an authenticated manifest; eager destruction on final allowed view; unify canonical encoding; document that AOTBC is not modelled as a security mechanism until measured.

**What symbolic verification will not prove:** computational secrecy bounds (needs game-based proof/proof assistant), memory zeroisation, side-channel resistance, hardware keystore properties, or user-facing coercion resistance (CoRDe needs separate design, implementation, and ideally a user study).

---

## The adversarial battery, mapped to the code

The script `lethe_attacks.py` runs 15 deterministic scenarios. Each is executed once per run; 15/15 means every scripted scenario was rejected by its expected mechanism in the run on 26 Dec 2026, not a statistical attack-success rate. The grid below is the paper's visual summary; the table after maps every label to the actual code path and assertion.

<div class="fig">
<div class="fig-head">
<span class="fig-head-title"><span class="nf nf-md-shield_check_outline" aria-hidden="true"></span> Adversarial battery &middot; 15 of 15 blocked</span>
<span class="fig-head-meta">lethe_attacks.py &middot; deterministic scripted scenarios &middot; zero breaches</span>
</div>
<div class="fig-body">
<div class="atk-grid">
<div class="atk"><span>01</span>Passive wiretap sees GCM noise<b class="atk-ok">blocked</b></div>
<div class="atk"><span>02</span>Tampered chunk fails manifest / GCM tag<b class="atk-ok">blocked</b></div>
<div class="atk"><span>03</span>Wrong session key refused<b class="atk-ok">blocked</b></div>
<div class="atk"><span>04</span>Forged ring fails issuer signature<b class="atk-ok">blocked</b></div>
<div class="atk"><span>05</span>Signature forgery / swapped key detected<b class="atk-ok">blocked</b></div>
<div class="atk"><span>06</span>Replayed tap hits nonce memory<b class="atk-ok">blocked</b></div>
<div class="atk"><span>07</span>Stale timestamp outside 60 s window<b class="atk-ok">blocked</b></div>
<div class="atk"><span>08</span>MITM editing a tap breaks its signature<b class="atk-ok">blocked</b></div>
<div class="atk"><span>09</span>Weak tap (trust &lt; 0.7) rejected fail-closed<b class="atk-ok">blocked</b></div>
<div class="atk"><span>10</span>Cloned ring + alien keystore cannot authenticate<b class="atk-ok">blocked</b></div>
<div class="atk"><span>11</span>Malformed / truncated tap fails strict decode<b class="atk-ok">blocked</b></div>
<div class="atk"><span>12</span>Policy edit invalidates PCCP signature<b class="atk-ok">blocked</b></div>
<div class="atk"><span>13</span>Wrong recipient denied by policy<b class="atk-ok">blocked</b></div>
<div class="atk"><span>14</span>Expired policy denied<b class="atk-ok">blocked</b></div>
<div class="atk"><span>15</span>View limit consumed &rarr; key crypto-shredded<b class="atk-ok">blocked</b></div>
</div>
</div>
<div class="fig-foot">Self-test battery: 15/15 invariants green. Base-paper reproduction (brainpoolP256r1, Maarouf et al. 2024): 5/5 self-checks pass, 14/14 attacks rejected. Both executed 26 Dec 2026.</div>
</div>

| # | Script scenario | Actual rejection path in the prototype | Assertion |
|---|---|---|---|
| 1 | `attack_wiretap` | Seals a known message with session key; checks plaintext substring absent from `.enc`; key never in channel. Ciphertext head differs. | `head != "the minutes of"` |
| 2 | `attack_tamper` | Flips one byte at offset 70,000 in 3 × 64 KiB file; `open_stream` manifest check fails before decrypt (or GCM tag if manifest ignored). Raises `TransferError`. | exception caught |
| 3 | `attack_wrong_key` | `open_file(os.urandom(32), enc, dec)`; manifest passes (ciphertext unchanged), then first GCM decrypt fails, wrapping in `TransferError`. | exception caught |
| 4 | `attack_forged_ring` | Mallory signs Tap1 using a zero ring; `_audit` calls `msg.ring.verify(ISSUER_PUB)` → false → `HandshakeError`. | exception caught |
| 5 | `attack_signature_forgery` | Eve swaps `m1.eph_pub`, re-signs canonical message with Eve's key while ring still holds Alice's `device_pub`; `msg.verify()` under `ring.device_pub` fails. | exception caught |
| 6 | `attack_replay` | Run a valid handshake to record Tap1, flush, re-put recorded Tap1; Bravo `_audit` sees `msg.nonce` in `_seen_nonces` → `HandshakeError` (`"replay"` in message). | replay text asserted |
| 7 | `attack_stale` | Tap1 with `ts = now - 3600`; `_audit` rejects via 60 s window. | exception caught |
| 8 | `attack_mitm_tap_edit` | Replaces `eph_pub` in on-disk Tap1 JSON without re-signing; `_audit` signature check fails. | exception caught |
| 9 | `attack_weak_tap` | Signed Tap1 with `trust_score = 0.41 < 0.7`; `_audit` raises with `"fail-closed"` in message. Note: score is supplied, so this checks the gate path, not a measured relay defence. | message contains fail-closed |
| 10 | `attack_cloned_ring` | Thief copies ring bytes and signs Tap1 with thief's key; `msg.verify()` uses clone's `device_pub` (Alice's) and fails immediately; cannot even start the challenge exchange. | exception caught |
| 11 | `attack_malformed` | (a) Field holds non-JSON text: `NfcField.take` catches `ValueError` → `TapError`. (b) Well-formed JSON with `ring` base64 `"short"`: `Ring.unpack` raises `RingError("truncated ring image")`. Both raise, no session state created. | both rejections true |
| 12 | `attack_policy_edit` | After `seal_package`, mutate `env.policy.max_views = 999`; `enforce_policy` recomputes canonical JSON and signature verification fails → `PolicyError`. | exception caught |
| 13 | `attack_wrong_recipient` | Signed envelope for `recipient="bravo"`, gate called with `viewer_id="charlie"`; recipient predicate fails → `PolicyError`. | exception caught |
| 14 | `attack_expired` | `expires_at = now - 5`; expiry check `now > expires_at` fails → `PolicyError`. | exception caught |
| 15 | `attack_view_forest` | `KeySlot(max_views=1)`: first `try_view()` returns key; second raises `AccessError`, calls `destroy()`. Assertion checks `not exists(slot.path)` and `not slot.live` and `"destroyed"` in error. | wiped + message |

The 15 self-tests in `lethe_self_test.py` cover the complementary positive/negative invariants: Ed25519 roundtrip; ring attestation/pack/unpack/504 B bound; cloned ring cannot produce a valid tap signature; tap1→tap2 pipeline; stale/future timestamp rejection; 5-session mutual auth with fresh pairwise-equal keys; ECDHE+HKDF agreement; keys agree at trust scores 1.0/0.9/0.8/0.7 and weak 0.41 refused; all-zero X25519 peer rejected; 200 KB (>3 chunks) roundtrip exact; single-byte tamper rejected; PCCP signature + integrity + edit invalidation; recipient + expiry enforcement; view-limit shred; post-shred file is noise. The run on 26 Dec 2026 printed `15 passed, 0 failed.` and `15 attacks blocked, 0 breaches.` The base-paper reproduction separately printed 5 `[ok]` checks and 14 `SAFE` attack results.

The self-test `test_ring_replay_proof` and `attack_cloned_ring` both verify a subtle point: a copied ring payload still verifies under the issuer key (the issuer signed the public bytes), but a thief with an alien keystore cannot produce `Tap1`'s signature under `ring.device_pub`, so authentication fails at the first tap. The ring's issuer attestation is **not** a clone detector; the device key is the authentication factor. TERA (if built) would address clone *presence* separately.

## Evaluation: frozen prototype numbers and what they mean

### Frozen benchmark table (11 Oct 2026 prototype run)

Measured on a commodity Windows 11 laptop with the Python prototype; medians and min–max across repeated runs on local filesystem (no radio, no Android, no power model). The numbers below are the ones the paper cites; earlier working notes contain stale numbers that must not be mixed in.

| Metric | Runs | Result |
|---|---|---|
| Handshake end-to-end (Tap1 + Tap2 + verify) | 5 | mean **31.1 ms**, min 26.8, max 34.0; keys equal every run |
| X25519 ECDH + HKDF-SHA256 alone | 5 | mean **0.26 ms**, min 0.24, max 0.29 |
| Key freshness | 5 handshakes | 5/5 distinct 32-byte keys, pairwise equal between Alpha/Bravo |

| File size (script label) | Plaintext bytes | Chunks | Sealed bytes | Seal median ms (min–max) | Open median ms (min–max) |
|---|---:|---:|---:|---:|---:|
| 0.1 MB (0.1 MiB) | 104,857 | 2 | 104,921 | 29.9 (25.1–62.7) | 21.4 (15.2–25.5) |
| 1 MB (1 MiB) | 1,048,576 | 16 | 1,049,088 | 30.3 (25.4–34.1) | 23.1 (19.2–28.4) |
| 5 MB (5 MiB) | 5,242,880 | 80 | 5,245,440 | 45.6 (40.1–49.4) | 36.7 (33.6–83.5) |
| 20 MB (20 MiB) | 20,971,520 | 320 | 20,981,760 | 96.9 (74.1–159.2) | 85.6 (70.0–98.4) |

These match the closed-form sizes $L + 32\lceil L/65536\rceil$ exactly. The seal/open medians grow roughly linearly in chunk count beyond small fixed overhead; 0.1/1 MB are dominated by fixed Python/OS costs, and the spread on shared laptop hardware is wide (e.g., 20 MB seal 74.1–159.2 ms). Treat them as **order-of-magnitude feasibility latency on a local channel**, not radio throughput, not Android performance, and not a comparison against any other system. The benchmark driver (`reproduce-bench.py`) reproduces them (file streams in a temp directory; `seal_file`/`open_file`; 10 iterations per size for file flights).

**Two-process run (recorded 10 Oct 2026).** `lethe_send.py` and `lethe_recv.py` split Alpha and Bravo into two OS processes with only `field` and `channel` directories in common. No identity, ring, nonce, or key is pre-shared; each process generates fresh keys and rings. The recorded run produced matching session-key prefixes on both sides, granted exactly one view, and the retry produced the destruction message. `lethe_send.py` deletes/recreates its `--field`/`--channel` directories, so a fresh ceremony namespace is created on each sender invocation; `lethe_recv.py` removes stale `tap1.json`/`tap2.json` at start. The run also illustrates state hygiene: stale leftovers fail closed.

**Lineage baseline (base paper).** `basepaper/` reproduces Maarouf, Sakr & Elmougy (IEEE Access 2024) on brainpoolP256r1 arithmetic from scratch in Jacobian projective coordinates, 5-step offline mutual authentication with ECCDHP and single-use sessions, strict 65-byte point decoding, with 5/5 self-checks and 14/14 attacks rejected. LETHE's delta is not a replacement of that authentication primitive — it replaces the server-assisted IoMT registry setting with an issuer-attested wearable physical token, adds signed ephemeral ECDH/HKDF, chunked AEAD transport, PCCP policy, and key destruction. Never present LETHE's evaluation as directly comparable to the base paper's settings or timings; different curves, primitives, and threat models.

**Numbers not to cite as current:** early notes/Phase-1 report contains 46.0 ms handshake, 0.41 ms ECDH+HKDF, 14/14 tests, and an 18.3 MB/s throughput figure from a different run/model. The frozen Oct 11 bench (31.1 ms, 0.26 ms, 15/15, table above) supersedes those. Report/paper also contain section-level wording ("sub-millisecond") that refers only to individual cryptographic operations (ECDH+HKDF 0.26 ms), not the whole handshake.

## The punch list: prototype → trustworthy paper → Phase 2

These are concrete items found by reading the current `lethe/*.py` against the paper draft on 26 Dec 2026. They are explicit engineering issues; collaborators should pick them up before camera-ready or before making a stronger claim. Priority P0 = claim integrity or security-critical; P1 = Phase 2 research/hardware; P2 = polish/operations.

| Pri | Area | Current state / evidence | Required action | Why it matters |
|---|---|---|---|---|
| **P0** | Erasure timing | `KeySlot.try_view()` persists `views=max_views` and returns key; destruction occurs only on the next `try_view()` (or expiry-checked call). No background timer. | Decide eager vs lazy semantics. Prefer wipe/consume immediately after final permitted view (e.g., a `consume()` flow after decryption) or change paper wording to "first attempt after budget exhaustion". Add test for exact moment. | Current code contradicts "destroyed on consumption" if asserted without caveat; captured device in window retains key |
| **P0** | Policy ↔ handshake binding | `enforce_policy` verifies `sender_pub` embedded in envelope; no check that it equals the handshake peer's ring key; no session ID in envelope; demo/recv never calls `env.check_integrity()` or compares signed hash to `.enc.sha`. | Bind envelope to authenticated peer identity and session ID; compare envelope `integrity_hash` to the manifest/hash the receiver checks before opening; bind `max_views`/policy digest into key derivation if desired. | Prevents cross-context/detached-policy ambiguity; makes signed hash actually used |
| **P0** | Tap addressing and receiver pinning | `receive_tap` does not check `tap1.meta.receiver == dev.name`; sender checks Tap2 `meta.receiver == sender.name` and verifies under whatever valid ring key answered; `meta.receiver` is a self-asserted label. | Check receiver field on Tap1; pin expected receiver ring key or add explicit key confirmation; add tests for wrong-receiver and misbinding attempts. | Closes name/key binding gap and avoids acting as a challenge-signing responder for unintended taps |
| **P0** | Transcript signature & canonicalization | Response signs raw 32-byte `challenge`; message-level binding from Tap2 signature; canonical bytes are Python `json.dumps` default formatting; no domain/version tag or length-prefixed fields. | Define versioned transcript (both identities, ephemeral keys, nonces, session ID, roles); domain-separate challenge signing; adopt cross-language canonical encoding or binary format; test vectors in Kotlin and Python. | Needed for Tamarin agreement/secrecy lemmas and Android interoperability |
| **P0** | Manifest & frame context | `.enc.sha` is unkeyed SHA-256 over ciphertext; GCM AAD is empty (no chunk index/total/session/file/policy); truncation/reordering at chunk boundaries possible if manifest rewritten; random nonces have birthday bound. | Authenticate manifest (MAC/signature or bind to signed envelope); set AAD to version/session/file/recipient/direction/policy digest/chunk index/total; deterministic or unique counter nonces with per-key cap; test truncation/reordering/tamper. | Moves stream integrity from "manifest consistency + chunk tags" to actual context-bound AEAD |
| **P0** | Atomic open / cleanup | `open_stream` opens `dst` `"wb"` and writes each verified chunk; late failure leaves partial plaintext. Short frame-header reads can raise `struct.error`; ring truncation raises `RingError` outside `TapError`. | Write to temp file, verify complete stream + manifest against signed hash, atomically rename on success; unlink on any failure; normalize error taxonomy and fuzz malformed frames/taps. | Prevents partial plaintext persistence and improves fail-closed API |
| **P0** | Claims hygiene | Some legacy notes/report have overstated wording ("unhackable", "formally verified", "FSKE enabled", 14/14, 46 ms, 18.3 MB/s, unconditional 2^256). The current conference draft fixes most. | Use the current draft's caveat paragraphs; add the exact lazy-destroy/trusted-runtime/AOTBC-placeholder/manifest notes to any camera-ready; mark Tamarin/TERA/CoRDe/FSKE as future; cite only frozen bench numbers. | Reviewers reject overclaims; consistency between paper, report, slides, and repo is part of credibility |
| **P1** | AOTBC measurement | `trust_score` is supplied by caller (default 1.0); only threshold gate exists. No RSSI/tap-duration/motion estimator; Android NFC stack may not expose RSSI. | Implement observable proxies (timing, retries, motion) and calibrate; state limitations; model admission separately in Tamarin; design relay/distance experiments (H2). | Without measurement, the gate is a placeholder and cannot be claimed as relay defence |
| **P1** | Tamarin formal model | No `.spthy`; none claimed. | After P0 fixes, model symbolic protocol; write executable, agreement, key secrecy, policy auth, replay, erasure-state lemmas; publish model + outputs. | Converts proof sketches into machine-checked evidence |
| **P1** | TERA / CoRDe / FSKE | TERA counter attestation, duress PIN/decoy, per-chunk FSKE are design-only (FSKE deliberately not enabled; one key + nonces). | Specify precise protocols and security goals; prototype, test, measure; CoRDe needs ethics/UX/user study; FSKE needs forward-secrecy proof and nonce/AAD design. | They are currently roadmap items, not contributions; never list as implemented |
| **P1** | Android + hardware | Keystore simulated by file; NFC field & Wi-Fi Direct simulated; no rings procured; Android Ed25519/X25519 provider availability varies (probe at runtime; API/device restrictions). | Probe runtime features (Keystore security level / provider); hardware-backed ECDSA P-256 fallback or wrapped software key if needed; real NDEF ring provisioning + taps; Wi-Fi Direct socket preserving frame bytes; benchmark phone latency/energy. | Required for the empirical H1a/H4/H5 programme and honest hardware claims |
| **P1** | Key storage & zeroisation | Session key persisted raw in local `keyslot` file; Python memory can retain copies; overwrite/unlink not media sanitisation. | Seal slot under Keystore/TEE key; implement zeroisation in a memory-safe native component; test flash wear-levelling/journaling recovery; state NIST levels achieved. | Makes the erasure claim defensible beyond "cooperating app forgot its reference" |
| **P1** | Post-quantum & side channels | Curve25519/Ed25519 classical only; no constant-time claim for Python. | Hybrid ML-KEM/Kyber + X25519 key schedule; side-channel review/constant-time native primitives; document migration. | Prevents "harvest now, decrypt later" exposure; required for future-proof claim |
| **P2** | Reproducible artefacts | Local demo artefacts and the issuer private key are git-ignored; benchmark logs exist; no scripted CI; the staged demo overwrites previous demo artefacts. | Add CI target running self-test + attack battery; keep bench artefacts versioned; deterministic test vectors; clean-room two-process run guide. | Reviewers and collaborators can reproduce without guesswork |
| **P2** | Docs | The Phase-1 report, README, and paper drafts differ in places. | Single source of truth table (like this dossier's module map); update old docs or mark superseded; keep claim ledger current. | Prevents shipping contradictory numbers/claims |

### Runbook (PC prototype, no server, no internet)

From the project's implementation directory (tested with Python 3.11.9 and `cryptography==46.0.7`):

```bash
python -m pip install -r requirements.txt
python lethe_self_test.py        # 15 checks: expect "15 passed, 0 failed."
python lethe_attacks.py          # 15 scenarios: expect "15 attacks blocked, 0 breaches."
python self_test.py              # basepaper: 5 checks, all [ok]
python attacks.py                # basepaper: 14 SAFE, no vulnerability found
python lethe_product.py --auto   # 8-scene staged demo (rewrites local demo artefacts)
```

Two independent processes (run receiver first; sender resets its field/channel directories):

```bash
# Terminal 1 — receiver waits, verifies, opens once, then meets denial
python lethe_recv.py --field ./field --channel ./channel

# Terminal 2 — sender generates fresh identity + ring, taps, seals, ships envelope
python lethe_send.py --field ./field --channel ./channel
```

Benchmark reproduction (the `reproduce-bench.py` driver; writes only to temporary directories):

```bash
python reproduce-bench.py
```

Expect output matching the frozen table (small machine-dependent variation). Keep the issuer private key, generated ciphertext/plaintext artefacts, and key-slot files out of version control; the repository's ignore rules cover them.

### Reading order for a new collaborator

1. This dossier, sections "The paper we are actually writing" and "The build, from file tree to trust boundary."
2. The project `README.md` and the eight reference-core module docstrings (`lethe/*.py`).
3. Run `lethe_self_test.py` and `lethe_attacks.py`; read those two files side by side with the punch list.
4. The frozen benchmark log and `reproduce-bench.py`; then the shorter IEEE conference draft for the paper's claim wording and caveats.
5. The companion scoping review's sections on the AEAD critique, erasure levels, formal verification status, and hypotheses — they tell you what the next paper must measure.
6. Pick a P0 item from the punch list; open an issue with the exact expected test first.

<div class="callout callout-warning">
<div class="callout-title">warning</div>
<div class="callout-content"><strong>One-paragraph abstract-safe claim.</strong> LETHE is a zero-trust offline file-exchange framework in which two devices use a wearable issuer-attested NFC token as a physical root of identity, mutually authenticate through a signed two-tap challenge–response, independently derive an AES-256 session key via X25519 ECDH and HKDF-SHA256, exchange 64 KiB AES-256-GCM ciphertext frames with per-chunk verification, and enforce a sender-signed access policy that culminates in key erasure on a cooperating receiver. A PC prototype with simulated NFC and transport hops passes 15 invariant checks and blocks 15 scripted attacks within the stated threat model; the key is never transmitted. Hardware, Android integration, measured out-of-band trust scoring, formal verification, and stronger erasure guarantees remain future work. No claim of unhackability, post-quantum security, or unconditional physical erasure is made.</div>
</div>

## References and primary sources

Standards and papers cited in the current draft (the 22-entry bibliography was checked entry-by-entry against published records):

- J. S. Yalli et al., "A systematic review for evaluating IoT security: a focus on authentication, protocols and enabling technologies," *IEEE Internet of Things Journal*, vol. 12, no. 12, pp. 18908–18928, 2025.
- C. Peng et al., "From magnetic to optical: NFC-to-camera side-channel communication via standards-compliant barcodes," *IEEE Internet of Things Journal*, 2026.
- M. Shi et al., "Formal analyzing, attacking, and patching of Bluetooth pairing protocols," *IEEE Internet of Things Journal*, vol. 12, no. 7, pp. 7955–7968, 2025.
- P. Onumadu and H. Abroshan, "Near-field communication cyber threats and mitigation in payment transactions: a review," *Sensors*, vol. 24, no. 23, Art. 7423, 2024.
- A. Maarouf, R. Sakr, and S. Elmougy, "An offline direct authentication scheme for the Internet of medical things based on elliptic curve cryptography," *IEEE Access*, vol. 12, pp. 134902–134925, 2024. (Base-paper reproduction in `basepaper/`.)
- A. K. Pandey et al., "Post-quantum secure lattice-based authentication scheme for IoT-enabled contactless smart payments," in *Proc. 7th IEEE ComComAp*, 2025, pp. 228–235.
- J. Kim, N. Woo, and J. Ryu, "A post-quantum resistant lightweight key authentication and exchange protocol for smart home environments," *IEEE Access*, vol. 14, pp. 59439–59453, 2026.
- A. Golder et al., "A novel framework for end-to-end encrypted peer-to-peer communication," in *Proc. IEEE QPAIN*, 2025.
- Z. Shen et al., "WCDCAnalyzer: scalable security analysis of Wi-Fi certified device connectivity protocols," in *Proc. NDSS*, 2026.
- A. A. Ebrahim and N. O. Tippenhauer, "Protocol prying: systematic vulnerability research in the AirDrop and Android Quick Share proximity transfer protocols," in *Proc. 20th USENIX WOOT*, 2026, pp. 385–398.
- H. Alsop, L. Maglaras, and N. Moradpoor, "Ember: a serverless peer-to-peer end-to-end encrypted messaging system with per-message forward secrecy over an IPv6 mesh network," *Computers, Materials & Continua*, vol. 89, no. 3, Art. 9, 2026.
- M. Darwish, E. A. Markatou, and G. Smaragdakis, "A policy-based conjunctive scheme for digital forgetting of co-owned data," *ACM Transactions on Privacy and Security*, vol. 29, no. 3, Art. 28, 2026.
- L. Wang et al., "SStore: an efficient and secure provable data auditing platform for cloud," *IEEE Transactions on Information Forensics and Security*, vol. 19, pp. 4572–4584, 2024.
- H. Guo et al., "BFT-DSN: a Byzantine fault-tolerant decentralized storage network," *IEEE Transactions on Computers*, vol. 73, no. 5, pp. 1300–1312, 2024.
- M. Stute et al., "A billion open interfaces for Eve and Mallory: MitM, DoS, and tracking attacks on iOS and macOS through Apple Wireless Direct Link," in *Proc. 28th USENIX Security Symposium*, 2019, pp. 37–54.
- D. Balfanz et al., "Talking to strangers: authentication in ad-hoc wireless networks," in *Proc. NDSS*, 2002.
- S. Rose et al., "Zero trust architecture," NIST SP 800-207, 2020.
- NIST SP 800-88 Rev. 1, "Guidelines for media sanitization," 2014; and NIST SP 800-88 Rev. 2 draft materials on key sanitisation and cryptographic hardware as cited in the companion survey.
- A. Langley et al., "Elliptic curves for security (Curve25519)," RFC 7748, 2016.
- S. Josefsson and I. Liusvaara, "Edwards-curve digital signature algorithm (EdDSA)," RFC 8032, 2017.
- H. Krawczyk and P. Eronen, "HMAC-based extract-and-expand key derivation function (HKDF)," RFC 5869, 2010.
- NIST FIPS 197, "Advanced encryption standard (AES)," 2001; NIST SP 800-38D, "Galois/counter mode (GCM)," 2007.

**Repository and companion review.** Reference implementation, verification harness, and manuscript drafts: [github.com/The-Peacemaker/Project_LETHE](https://github.com/The-Peacemaker/Project_LETHE). Companion scoping review: *Trust Without Infrastructure: A Scoping Review of Out-of-Band Authentication, Offline Peer-to-Peer Transfer, and Cryptographic Erasure for Secure Communication in Denied Environments*.

**The bottom line.** The ring holds a key to nothing; the file is sealed under a key that exists briefly in two memories and then is made unrecoverable; and the paper's job is to state precisely the boundary within which that sentence is true. Everything else — the byte layouts, the equations, the code map, the tests, and the punch list above — is how we make that statement defensible.
