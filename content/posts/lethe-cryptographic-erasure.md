---
title: "LETHE: One Tap, a Key Never Sent, and a File That Destroys Itself"
date: "2026-12-23"
category: ["Open Source", "Security", "Computer Science"]
tags: ["Cryptography", "Ed25519", "X25519", "AES-256-GCM", "NFC", "Zero-Trust", "Cryptographic Erasure", "LETHE"]
readingTime: "20 min read"
platform: "Research prototype"
featured: true
summary: "A wearable NFC ring that stores 128 bytes of trust, two offline devices that independently derive the same AES-256 key without ever transmitting it, and a file that becomes mathematical noise the moment its single view is spent. This is LETHE — built, tested against 15 attacks, and running with no server and no internet."
---

The ring has never seen the file.

It sits on the table: 128 bytes of identity on an NTAG215 tag — an owner ID, an Ed25519 device public key, a recovery-code hash and an issuer signature. No encryption key. No policy. No megabyte of anything. A photograph is three million bytes; the ring could not store the file if it wanted to.

Next to it is a 50 MB mission brief. Phone A encrypts it. Phone B decrypts it. Neither has internet, a cloud account or a pre-shared password. The key that unlocks the brief will exist in two memories at once — and then be overwritten with zeros while the ciphertext stays behind as noise.

That is **LETHE** (named for the river of forgetfulness): an offline, zero-trust file exchange anchored in a wearable NFC token. I built the protocol, the Python implementation and an adversarial battery for it. The cryptography is real — Ed25519, X25519, HKDF-SHA256, AES-256-GCM. The two radio hops are simulated on a PC because the rings are still being procured; everything that touches a key is live.

<div class="fig" data-tabs-root>
<div class="fig-head">
<span class="fig-head-title"><span class="nf nf-md-fingerprint" aria-hidden="true"></span> LETHE &middot; the complete ceremony in eight phases</span>
<span class="fig-head-meta">one tap &rarr; trust &rarr; ciphertext &rarr; erasure</span>
</div>
<div class="fig-controls" role="tablist" aria-label="LETHE phases">
<button type="button" class="fig-btn" role="tab" data-tab="identity" aria-selected="true">01 Identity</button>
<button type="button" class="fig-btn" role="tab" data-tab="ring" aria-selected="false">02 Ring</button>
<button type="button" class="fig-btn" role="tab" data-tab="tap" aria-selected="false">03 Tap</button>
<button type="button" class="fig-btn" role="tab" data-tab="auth" aria-selected="false">04 Auth</button>
<button type="button" class="fig-btn" role="tab" data-tab="key" aria-selected="false">05 Key</button>
<button type="button" class="fig-btn" role="tab" data-tab="transfer" aria-selected="false">06 Transfer</button>
<button type="button" class="fig-btn" role="tab" data-tab="policy" aria-selected="false">07 Policy</button>
<button type="button" class="fig-btn" role="tab" data-tab="erase" aria-selected="false">08 Erase</button>
</div>
<div class="fig-body">
<div class="fig-panel" data-panel="identity">
<div class="ds-row">
<div class="ds-node"><strong>Input</strong><small>First launch on an uncompromised device.</small></div>
<span class="ds-arrow">&rarr;</span>
<div class="ds-node is-accent"><strong>01 &middot; Device identity</strong><small>Generate an Ed25519 keypair. The 32-byte private key is written owner-only — the stand-in for Android Keystore / a secure element — and never leaves the device.</small></div>
<span class="ds-arrow">&rarr;</span>
<div class="ds-node"><strong>Output</strong><small>A 16-byte device UUID and a 32-byte Ed25519 public key. The public key is safe to shout from a rooftop.</small></div>
</div>
</div>
<div class="fig-panel" data-panel="ring" hidden>
<div class="ds-row">
<div class="ds-node"><strong>Input</strong><small>Device public key + a recovery code.</small></div>
<span class="ds-arrow">&rarr;</span>
<div class="ds-node is-accent"><strong>02 &middot; Ring provisioning</strong><small>The issuer signs owner_id &Vert; device_pub &Vert; SHA256(recovery)[:16] with its Ed25519 issuer key and packs 128 bytes into an NTAG215 image.</small></div>
<span class="ds-arrow">&rarr;</span>
<div class="ds-node"><strong>Output</strong><small>A wearable root of trust. Verifying devices only need ISSUER_PUB; the issuer private key stays on the factory machine.</small></div>
</div>
</div>
<div class="fig-panel" data-panel="tap" hidden>
<div class="ds-row">
<div class="ds-node"><strong>Input</strong><small>Sender taps the ring on Phone A.</small></div>
<span class="ds-arrow">&rarr;</span>
<div class="ds-node is-accent"><strong>03 &middot; The tap</strong><small>An <code>NfcField</code> carries only trust information: the ring image, an ephemeral X25519 public key, a 16-byte nonce, a 32-byte challenge and signed metadata (session id, timestamp, trust score).</small></div>
<span class="ds-arrow">&rarr;</span>
<div class="ds-node"><strong>Output</strong><small>No file crosses this channel. Ever. On desktop hardware the field is a signed message file; on phones it is a sub-10 cm NDEF read.</small></div>
</div>
</div>
<div class="fig-panel" data-panel="auth" hidden>
<div class="ds-row">
<div class="ds-node"><strong>Input</strong><small>Phone B receives tap 1.</small></div>
<span class="ds-arrow">&rarr;</span>
<div class="ds-node is-accent"><strong>04 &middot; Mutual authentication</strong><small>Bravo verifies the issuer seal, the tap signature, timestamp freshness (&plusmn;60 s), nonce replay memory (128 entries) and the AOTBC trust gate (&ge; 0.7). It signs Alpha&rsquo;s challenge with its keystore key.</small></div>
<span class="ds-arrow">&rarr;</span>
<div class="ds-node is-ok"><strong>Output</strong><small>Tap 2 carries the signed response back. Alpha verifies it against <code>ring.device_pub</code>. A cloned ring alone cannot answer.</small></div>
</div>
</div>
<div class="fig-panel" data-panel="key" hidden>
<div class="ds-row">
<div class="ds-node"><strong>Input</strong><small>Both ephemeral X25519 keypairs.</small></div>
<span class="ds-arrow">&rarr;</span>
<div class="ds-node is-accent"><strong>05 &middot; Key agreement</strong><small><code>X25519(eph_priv, peer_eph_pub)</code> rejects all-zero peers and low-order results. <code>HKDF-SHA256(shared, salt = session_id, info = LETHE:AES256-GCM:v1)</code> yields 32 bytes.</small></div>
<span class="ds-arrow">&rarr;</span>
<div class="ds-node is-ok"><strong>Output</strong><small>Two identical AES-256 keys. Neither key — nor the shared secret — ever touches the wire.</small></div>
</div>
</div>
<div class="fig-panel" data-panel="transfer" hidden>
<div class="ds-row">
<div class="ds-node"><strong>Input</strong><small>Plaintext file + AES-256 session key.</small></div>
<span class="ds-arrow">&rarr;</span>
<div class="ds-node is-accent"><strong>06 &middot; Sealed transfer</strong><small>64 KB chunks, each encrypted with AES-256-GCM using a fresh 96-bit nonce: <code>nonce(12) &Vert; len(4) &Vert; ciphertext(+16 tag)</code>. A SHA-256 manifest over the ciphertext guards the whole file.</small></div>
<span class="ds-arrow">&rarr;</span>
<div class="ds-node"><strong>Output</strong><small>Receiver checks the manifest before decrypting anything, then verifies every chunk tag. One bad byte rejects the file.</small></div>
</div>
</div>
<div class="fig-panel" data-panel="policy" hidden>
<div class="ds-row">
<div class="ds-node"><strong>Input</strong><small>Policy: max views, expiry, recipient, destruction mode.</small></div>
<span class="ds-arrow">&rarr;</span>
<div class="ds-node is-accent"><strong>07 &middot; Signed envelope</strong><small>A PCCP envelope binds filename + policy + sender public key + ciphertext SHA-256 under the sender&rsquo;s Ed25519 signature.</small></div>
<span class="ds-arrow">&rarr;</span>
<div class="ds-node is-ok"><strong>Output</strong><small>Every access re-verifies the signature, expiry, recipient and view budget. Editing a single field invalidates the signature.</small></div>
</div>
</div>
<div class="fig-panel" data-panel="erase" hidden>
<div class="ds-row">
<div class="ds-node"><strong>Input</strong><small>The one and only view is spent — or the clock expires.</small></div>
<span class="ds-arrow">&rarr;</span>
<div class="ds-node is-bad"><strong>08 &middot; Cryptographic erasure</strong><small><code>KeySlot.destroy()</code> zeroes the mutable key buffer, overwrites the slot file with zeros and unlinks it (NIST SP 800-88 pattern).</small></div>
<span class="ds-arrow">&rarr;</span>
<div class="ds-node is-bad"><strong>Output</strong><small><strong>Access denied. Cryptographic key has been destroyed.</strong> The ciphertext file is still on disk, and it is now random noise.</small></div>
</div>
</div>
</div>
<div class="fig-foot">Identity, tap, key derivation, policy and erasure are real Python in the prototype. The NFC field and Wi-Fi Direct socket are stand-ins until hardware arrives.</div>
</div>

:::insight
The ring is a key, not a container. It opens the door; the file walks through Wi-Fi Direct.
:::

## Run the handshake yourself

Here is what one transfer actually does. Press **Run handshake** and watch both devices agree on the same key from opposite sides of the table. Not one message on that field ever carries the key. Then spend the only view and watch the mathematics disappear.

<div class="fig lethe-demo" data-lethe-demo>
<div class="fig-head">
<span class="fig-head-title"><span class="nf nf-md-fingerprint" aria-hidden="true"></span> One transfer, end to end &middot; protocol replay</span>
<span class="fig-head-meta">synthetic hex values &middot; real protocol shape</span>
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
<div class="lethe-step" data-step="1"><span>01</span>Tap 1 &mdash; ring identity, ephemeral key, nonce + challenge cross the field</div>
<div class="lethe-step" data-step="2"><span>02</span>Tap 2 &mdash; keystore signs the challenge; the response is verified</div>
<div class="lethe-step" data-step="3"><span>03</span>X25519 &mdash; both sides compute the same shared secret; neither sends it</div>
<div class="lethe-step" data-step="4"><span>04</span>HKDF-SHA256 &mdash; identical AES-256 keys appear on both sides</div>
<div class="lethe-step" data-step="5"><span>05</span>AES-256-GCM chunks verified &middot; first and only view granted</div>
<div class="lethe-step" data-step="6"><span>06</span>Policy spent &rarr; key zeroed &rarr; ciphertext remains as noise</div>
</div>
<div class="lethe-file" data-lethe-file>
<div class="lethe-file-head"><span class="micro">mission-brief.pdf.enc</span><span class="ds-pill" data-file-state>sealed</span></div>
<div class="lethe-chunks" aria-hidden="true">
<span class="lethe-chunk">64 KB</span><span class="lethe-chunk">64 KB</span><span class="lethe-chunk">64 KB</span><span class="lethe-chunk">64 KB</span><span class="lethe-chunk">&hellip;</span>
</div>
<div class="lethe-file-foot" data-lethe-message>ciphertext on disk &middot; readable only with the key</div>
</div>
</div>
<div class="fig-foot">Demo values are random hex generated in your browser to show the shape of the trace. In the prototype, those values come from X25519, HKDF and AES-GCM via Python&rsquo;s cryptography library.</div>
</div>

## The math under the table

### Identity: one keypair per device, hidden in the keystore

Everything starts with an Ed25519 identity. The private half simulates an Android Keystore / hardware-backed key: it signs challenges and envelopes, and it never leaves the device.

```python
class DeviceIdentity:
    def __init__(self, name="device"):
        self.uid = uuid.uuid4().bytes          # 16-byte device UUID
        self._priv = Ed25519PrivateKey.generate()

    @property
    def public(self) -> bytes:
        return self._priv.public_key().public_bytes(RAW, PublicFormat.Raw)

    def sign(self, data: bytes) -> bytes:
        return self._priv.sign(data)
```

### The ring: 128 bytes is not a limitation, it is the design

An NTAG215 tag exposes 504 usable bytes. LETHE writes four fields and nothing else.

<div class="fig">
<div class="fig-head">
<span class="fig-head-title"><span class="nf nf-md-nfc" aria-hidden="true"></span> NTAG215 memory map &middot; 504 bytes usable, 128 occupied</span>
<span class="fig-head-meta">issuer-attested identity only</span>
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
<li><i class="mem-dot mem-rec"></i>Recovery code hash <b>16 B</b></li>
<li><i class="mem-dot mem-sig"></i>Issuer signature <b>64 B</b></li>
<li><i class="mem-dot mem-free"></i>Unused <b>376 B</b></li>
</ul>
<div class="ds-grid-2" style="margin-top:1rem">
<div class="ds-node"><strong>What the ring touches</strong><small>Two taps read the same 128-byte identity &mdash; about 0.2 seconds of involvement per transfer. It never sees the file, the session key or the policy.</small></div>
<div class="ds-node is-accent"><strong>What Wi-Fi Direct carries</strong><small>AES-256-GCM ciphertext in 64 KB frames, phone to phone, at full local-link speed. The ring sits on the table during the transfer.</small></div>
</div>
<div class="ds-divider"></div>
<pre class="ds-code"><span class="dim"># ring.py &mdash; 128-byte packed image, signature over the first 64 bytes</span>
struct.pack("!16s32s16s64s", owner_id, device_pub, recovery_hash, issuer_sig)

<span class="dim"># verification on any receiving device needs only the issuer&rsquo;s public key</span>
Ed25519PublicKey.from_public_bytes(<span class="hl">ISSUER_PUB</span>).verify(sig, owner_id + device_pub + recovery_hash)</pre>
</div>
<div class="fig-foot">A stolen ring is not enough to authenticate. Answering a challenge requires the device private key bound inside the ring&rsquo;s signed public key.</div>
</div>

### The tap: freshness, replay memory and an admission gate

The `NfcField` carries signed `TapMessage`s. Each message includes the ring image, the sender&rsquo;s ephemeral X25519 public key, a nonce, a challenge, session metadata and an Ed25519 signature over the canonical concatenation. The receiver audits five things before doing anything else:

```python
def _audit(self, msg: TapMessage):
    if not msg.ring.verify(ISSUER_PUB):
        raise HandshakeError("ring signature invalid -- not made by LETHE")
    if not msg.verify():
        raise HandshakeError("tap signature invalid -- not signed by the ring holder")
    if abs(int(time.time()) - int(msg.meta.get("ts", 0))) > TP_WINDOW:   # 60 s
        raise HandshakeError("tap is stale -- timestamp outside window")
    if msg.nonce in self._seen_nonces:                                   # 128-entry FIFO
        raise HandshakeError("replay detected -- nonce already seen")
    trust = float(msg.meta.get("trust_score", 1.0))
    if trust < AOTBC_MIN:                                                # 0.7
        raise HandshakeError("AOTBC: tap rejected fail-closed")
    self._remember(msg.nonce)
```

The trust score is the **AOTBC** admission gate (Adaptive Out-of-Band Trust Bound Calculator, using RSSI, tap duration and accelerometer signals in the full design). It never enters key derivation — if asymmetric inputs could reach the KDF, the two sides would silently derive different keys. Trust decides *whether* a tap is admitted; the math decides *what* key exists.

### The key that no wire ever carries

This is the centre of the protocol. Derive in two lines:

```python
shared = eph_priv.exchange(X25519PublicKey.from_public_bytes(peer_pub))
aes_key = HKDF(
    algorithm=hashes.SHA256(), length=32,
    salt=session_id, info=b"LETHE:AES256-GCM:v1",
).derive(shared)
```

Alpha computes `X25519(eph_A_priv, eph_B_pub)`. Bravo computes `X25519(eph_B_priv, eph_A_pub)`. They are equal by Diffie–Hellman. Feeding that secret through HKDF-SHA256 with the session id as salt and the LETHE context string as info gives both sides the same 32-byte AES-256 key. The key is never serialized, never sent, never stored on the ring. `shared_x25519()` explicitly rejects malformed peers and all-zero shared secrets, and key derivation is a pure function of `(secret, session_id)`.

The prototype uses **one session key per transfer**, with a fresh 96-bit GCM nonce for every 64 KB chunk. A forward-secure per-chunk ratchet (FSKE) was designed but is intentionally not wired in this phase; that is a stated roadmap item, not a hidden gap.

### Transfer: every chunk is guilty until proven innocent

<div class="fig" data-tabs-root>
<div class="fig-head">
<span class="fig-head-title"><span class="nf nf-md-package_variant_closed" aria-hidden="true"></span> What is actually on disk and on the wire</span>
<span class="fig-head-meta">AES-256-GCM &middot; 64 KB frames &middot; PCCP envelope</span>
</div>
<div class="fig-controls" role="tablist" aria-label="Transfer views">
<button type="button" class="fig-btn" role="tab" data-tab="frame" aria-selected="true">01 &middot; Sealed frame layout</button>
<button type="button" class="fig-btn" role="tab" data-tab="policy" aria-selected="false">02 &middot; Signed policy envelope</button>
<button type="button" class="fig-btn" role="tab" data-tab="checks" aria-selected="false">03 &middot; Fail-closed open path</button>
</div>
<div class="fig-body">
<div class="fig-panel" data-panel="frame">
<div class="ds-row">
<div class="ds-node is-accent" style="flex:0.55"><strong>nonce</strong><small>12 bytes &middot; fresh 96-bit random value for every single chunk.</small></div>
<span class="ds-arrow">|</span>
<div class="ds-node" style="flex:0.4"><strong>length</strong><small>4 bytes &middot; big-endian length of the sealed body.</small></div>
<span class="ds-arrow">|</span>
<div class="ds-node is-ok" style="flex:1.5"><strong>ciphertext + 16-byte GCM tag</strong><small>Up to 64 KB of plaintext, encrypted and authenticated with AES-256-GCM.</small></div>
</div>
<div class="ds-divider"></div>
<div class="ds-seq">
<div class="ds-seq-row"><span class="step">01</span><span class="msg">Read up to 64 KB &rarr; <code>nonce = os.urandom(12)</code> &rarr; <code>AESGCM(key).encrypt(nonce, chunk, None)</code></span><span class="ds-pill accent">seal</span></div>
<div class="ds-seq-row"><span class="step">02</span><span class="msg">Append <code>nonce &Vert; struct.pack(&quot;&gt;I&quot;, len(sealed)) &Vert; sealed</code> to the <code>.enc</code> file</span><span class="ds-pill accent">frame</span></div>
<div class="ds-seq-row"><span class="step">03</span><span class="msg">SHA-256 over the <em>ciphertext</em> is written to <code>file.enc.sha</code> &mdash; never a plaintext oracle</span><span class="ds-pill">manifest</span></div>
</div>
<p class="ds-caption"><strong>Why the manifest hashes ciphertext:</strong> it lets a receiver reject a truncated or swapped file before spending CPU on decryption, without leaking any plaintext hash.</p>
</div>
<div class="fig-panel" data-panel="policy" hidden>
<pre class="ds-code">{
  <span class="hl">"filename"</span>: "mission-brief.pdf.enc",
  <span class="hl">"policy"</span>: {
    "max_views": 1,
    "expires_at": 1798761600,
    "recipient": "bravo",
    "destruction": "cryptographic_erasure"
  },
  <span class="hl">"sender_pub"</span>: "5f2a9c&hellip;",
  <span class="hl">"integrity_hash"</span>: "sha256:9c41d0&hellip;",
  <span class="hl">"signature"</span>: "ed25519:37be12&hellip;"
}</pre>
<p class="ds-caption"><strong>PCCP &mdash; Policy-Constrained Ciphertext Packaging.</strong> The signature covers a canonical JSON rendering of filename, policy, sender key and integrity hash. Flip a view count, an expiry or a recipient and <code>enforce_policy()</code> refuses the envelope.</p>
</div>
<div class="fig-panel" data-panel="checks" hidden>
<div class="ds-seq">
<div class="ds-seq-row is-accent"><span class="step">01</span><span class="msg">Open <code>.enc.sha</code> &rarr; hash the ciphertext &rarr; mismatch raises <code>TransferError</code> before any decryption</span><span class="ds-pill accent">manifest</span></div>
<div class="ds-seq-row"><span class="step">02</span><span class="msg">For every frame: read nonce (12) + length (4) + body &rarr; <code>AESGCM.decrypt</code>. One bad tag rejects the whole file</span><span class="ds-pill ok">per-chunk tag</span></div>
<div class="ds-seq-row"><span class="step">03</span><span class="msg">Before returning the key: <code>enforce_policy()</code> checks signature, expiry, recipient and <code>max_views &ge; 1</code></span><span class="ds-pill warn">policy gate</span></div>
<div class="ds-seq-row is-danger"><span class="step">04</span><span class="msg">If the view budget is gone or expired &rarr; <code>KeySlot.destroy()</code> &rarr; zeroed buffer, zeroed file, unlink</span><span class="ds-pill bad">shred</span></div>
</div>
</div>
</div>
<div class="fig-foot">On the real hardware the transfer rides Wi-Fi Direct; in the prototype it is a local handoff under the identical key. The bytes are bytes.</div>
</div>

### Erasure: deletion is not destruction

Deleting a file is a request to the filesystem. Cryptographic erasure removes the only thing that could make the ciphertext meaningful. LETHE&rsquo;s key slot persists its own policy header and key, counts views, and when the policy is exhausted it wipes the key in memory, overwrites the slot with zeros and unlinks it.

```python
HEAD = struct.Struct(">QIQQII")   # magic | created | views | max_views | expires_at | key_len

def try_view(self):
    if not self.live:                                    # 32 zero bytes? gone.
        raise AccessError(ACCESS_DENIED)
    if self.expires_at and int(time.time()) > self.expires_at:
        self.destroy()
        raise AccessError("policy expired -- " + ACCESS_DENIED)
    if self.views >= self.max_views:                     # budget spent
        self.destroy()
        raise AccessError(ACCESS_DENIED)
    self.views += 1
    self._persist()
    return bytes(self._key)
```

The second attempt raises:

```text
Access denied. Cryptographic key has been destroyed.
```

The `mission-brief.pdf.enc` file is still sitting in the folder. It is just noise now — for the recipient, for an attacker, for everyone.

:::warning
Honest limitation: CPython may keep immutable copies of bytes in memory. Zeroing the mutable buffer and wiping the slot is best-effort, not a memory-safety proof. The security claim is bounded by that reality.
:::

## Fifteen attacks, fifteen clean rejections

The adversarial battery (`lethe_attacks.py`) tries to break every boundary in the stated model. Every attempted attack must fail closed, and the protocol must remain usable afterwards.

<div class="fig">
<div class="fig-head">
<span class="fig-head-title"><span class="nf nf-md-shield_check_outline" aria-hidden="true"></span> Adversarial battery &middot; 15 of 15 blocked</span>
<span class="fig-head-meta">lethe_attacks.py &middot; zero breaches</span>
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
<div class="atk"><span>09</span>Policy edit invalidates PCCP signature<b class="atk-ok">blocked</b></div>
<div class="atk"><span>10</span>Wrong recipient denied by policy<b class="atk-ok">blocked</b></div>
<div class="atk"><span>11</span>Expired policy denied<b class="atk-ok">blocked</b></div>
<div class="atk"><span>12</span>View limit exceeded &rarr; key shredded<b class="atk-ok">blocked</b></div>
<div class="atk"><span>13</span>Weak tap (trust &lt; 0.7) rejected fail-closed<b class="atk-ok">blocked</b></div>
<div class="atk"><span>14</span>Cloned ring + alien keystore cannot answer<b class="atk-ok">blocked</b></div>
<div class="atk"><span>15</span>Malformed / truncated tap fails strict decode<b class="atk-ok">blocked</b></div>
</div>
</div>
<div class="fig-foot">Self-test battery: 15/15 invariants green. Base-paper reproduction (brainpoolP256r1, Maarouf et al. 2024): 14/14 attacks rejected.</div>
</div>

## What LETHE does not claim

No honest security note ends with &ldquo;unhackable&rdquo;. The threat model is explicit:

- **In scope:** passive wireless eavesdropping, MITM during key exchange (with AOTBC trust scoring), replay, file tampering, post-transfer key compromise, ring theft without device compromise, policy tampering, view-limit violations.
- **Out of scope:** a compromised device (malware can read data before encryption or after decryption), physical coercion without the duress PIN (CoRDe is Phase 2), side-channel attacks, implementation bugs (Tamarin verification is planned as a separate track) and quantum adversaries (Curve25519 is not post-quantum; Kyber is on the roadmap).

What is real today versus pending:

| Layer | State |
|---|---|
| Base paper reproduction (brainpoolP256r1, 5-step auth, ECCDHP) | Complete — 14/14 attacks rejected |
| LETHE phases 1–9 on PC: Ed25519, ring attestation, taps, X25519/HKDF, AES-256-GCM, PCCP policy, key slot | Complete — 15/15 self-tests, 15/15 attacks blocked |
| NFC ring hardware read/write | Pending — NTAG215 rings to be procured; the `NfcField` is the seam |
| Android shell + Wi-Fi Direct socket | Pending — Phase 2 |
| TERA ring attestation, CoRDe duress PIN, Tamarin model | Pending — Phase 2 |

The prototype runs offline:

```bash
pip install -r requirements.txt
python lethe_product.py --auto   # eight-scene cinematic demo
python lethe_self_test.py        # protocol invariants, all green
python lethe_attacks.py          # adversarial battery, all blocked
```

Or two terminals, two logical devices:

```bash
python lethe_recv.py   # Terminal 1: receiver waits
python lethe_send.py   # Terminal 2: sender taps, authenticates, transfers
```

Two OS processes with no pre-shared state generate fresh identities, rings and keys, and end up holding the same session key over a shared field directory — exactly the shape two phones will have over radio.

## Why this project exists

Every browser login, every chat app, every cloud drive assumes a server somewhere is reachable and trustworthy. Denied, disrupted, intermittent and limited-bandwidth environments — a forward outpost, a disaster site, a habitat beyond Earth — invert that assumption. Two people in the same room with no internet still need to move a classified file with confidence about *who* they are talking to and *what happens after* the recipient has read it.

LETHE answers with three moves: turn the trust anchor into a piece of jewellery, derive the key on both sides so there is nothing to intercept, and make the file unreadable by destroying the mathematics rather than the bytes.

**The ring holds the key to nothing. And then the file is gone.**

## References

- Maarouf, M., Sakr, M. & Elmougy, S. *An Offline Direct Authentication Scheme for the Internet of Medical Things Based on Elliptic Curve Cryptography.* IEEE Access 12 (2024). DOI: 10.1109/ACCESS.2024.3458424.
- Bernstein, D. J. *Curve25519: new Diffie–Hellman speed records.* PKC 2006.
- Krawczyk, H. & Eronen, P. *HMAC-based Extract-and-Expand Key Derivation Function (HKDF).* RFC 5869.
- McGrew, D. & Viega, J. *The Galois/Counter Mode of Operation (GCM).* NIST.
- NIST SP 800-88 Rev. 1 — *Guidelines for Media Sanitization* (cryptographic erasure).
- LETHE source and verification harness: [github.com/The-Peacemaker/Project_LETHE](https://github.com/The-Peacemaker/Project_LETHE).
