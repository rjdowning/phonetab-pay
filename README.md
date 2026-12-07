# PHONETAB Pay Link

**PHONETAB™ Pay Link: "A better way to pay™"**, a static, **non-custodial** payment-request page for crypto payments, planned for `https://pay.phonetab.com`. PhoneTab is a service of Cornerstone Crypto, LLC.

> Status: v0.1, built Dec 7 2026. **Private repo. Not published. GitHub Pages is NOT enabled. DNS is NOT changed.** See [Going live](#going-live-needs-richards-approval).

## What it is
A merchant enters a receiving wallet address, asset/network, amount, invoice ID, and memo. The page validates the address format in the browser and produces a shareable payment-request link plus a QR code using open standards (BIP-21 `bitcoin:`, EIP-681 `ethereum:` including the ERC-20 `transfer` form for USDC, Solana Pay `solana:`). The payer opens the link, sees the request under the PHONETAB mark, and pays from their own wallet via **Open in wallet**, the QR, or an optional **Pay with browser wallet** button (payer's own injected EIP-1193 wallet signs and sends).

Supported: BTC, ETH (Ethereum, Base), USDC (Ethereum, Base, Solana), SOL. See [SPEC.md](SPEC.md).

## Non-custodial design
- Static HTML/JS. **No backend, no database, no analytics, no third-party requests** (strict CSP: `connect-src 'none'`).
- **No private keys or seed phrases** are requested, handled, or stored. Only public receiving addresses are entered.
- PhoneTab never holds, receives, or transmits funds, never reads wallet balances, and has no trading, swap, or exchange features. Payments go directly wallet to wallet.
- The request lives in the URL **fragment** (`#r=...`), which browsers do not send to the server.
- The payer view treats links as untrusted: it re-validates everything and rebuilds the payment URI itself.
- The "connect wallet" path only asks the payer's own wallet to confirm the payer's own transaction.

## Layout
```
src/            site root (copied to dist/)
  index.html, about.html, style.css, app.js, logo.svg
  lib/          assets, validation (Base58Check, bech32/m, EIP-55), URI builders, request codec, QR
  wallet/       adapter.js (interface), injected.js (EIP-1193), buny.js (placeholder)
  vendor/       qrcode.mjs (qrcode-generator 2.0.4, MIT, Kazuhiko Arase)
scripts/build.mjs   src -> dist, stamps build date/commit, adds CNAME + .nojekyll
scripts/e2e.mjs     headless-Chrome end-to-end check + timestamped evidence capture
test/               node:test unit tests (validators, URIs, QR decode); dummy addresses only
CNAME               pay.phonetab.com
.github/workflows/pages.yml   manual-only (workflow_dispatch) Pages deploy; not active
```

## Develop / test
```
npm install          # dev deps only (jsqr, pngjs) for tests
npm test             # 14 unit tests: hashes, address validators, BIP-21/EIP-681/Solana Pay, QR decode round-trip
npm run build        # -> dist/
npm run serve        # build and serve dist/ on http://localhost:8080
node scripts/e2e.mjs # needs google-chrome; writes screenshots/HTML + JSON report to $EVIDENCE_DIR
```
Tests use **dummy** addresses generated from patterned bytes (see `test/fixtures.js`). The e2e wallet is a **mock** `window.ethereum` that records the requested transaction. No real wallet, key, balance, or network is touched.

## BUNY integration status
**Not integrated. No BUNY code was copied.** `src/wallet/adapter.js` defines a clean `WalletAdapter` interface and `src/wallet/buny.js` is a disabled placeholder. BUNY (RJ's ERC-6551 "Wallet Abstraction Protocol", github.com/bunyCloud) integration is **pending RJ's OK and a license review** of whichever repo would be reused. Notes: the buny.cloud dapp is MIT but stale since Oct 2023; the ERC6551 repo has no license; `buny-evm-wallet-manager` stores private keys and is GPL, so it must not be used. BUNY's trading platform/bot is out of scope. Only a connection layer fits.

## Going live (needs Richard's approval)
Nothing below has been done.
1. **Hosting choice.** GitHub Pages from this repo is the plan. Pages on a private repo requires a paid GitHub plan. On a free plan the repo must be made public (**needs Richard's OK**), or use another static host (Cloudflare Pages, Netlify, or Vercel from the private repo).
2. **Enable Pages:** repo Settings > Pages > Source: **GitHub Actions**, then run the "Deploy Pay Link to GitHub Pages" workflow (Actions tab > Run workflow). The workflow runs tests, builds `dist/`, and deploys; `CNAME` sets the custom domain `pay.phonetab.com`.
3. **DNS (at GoDaddy, the registrar and current DNS host for phonetab.com):** add one record. Type `CNAME`, Host `pay`, Points to `rjdowning.github.io`, TTL 1 hour. Do not change the apex, `www`, or the Google MX records. (Pages on a custom domain needs this CNAME; do **not** use a wildcard.)
4. After DNS resolves, in repo Settings > Pages confirm Custom domain = `pay.phonetab.com`, wait for the certificate, then tick **Enforce HTTPS**.
5. Smoke test with dummy addresses: create a request, open the payer link on a phone, scan the QR.
6. Only then announce or link it publicly (separate approval).

## License
Proprietary / all rights reserved for now (`UNLICENSED`). Third-party: `src/vendor/qrcode.mjs` is MIT (header retained).
