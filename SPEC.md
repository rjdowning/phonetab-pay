# PHONETAB Pay Link: Spec (v0.1, Dec 7 2026)

**Purpose.** A minimal, non-custodial electronic payment-request service for digital-asset payments, offered under the PHONETAB™ name and the slogan "A better way to pay™", at pay.phonetab.com. It is also the real, dated, public use of the mark for electronic payments. Service of Cornerstone Crypto, LLC.

**Non-negotiables.** No custody. No private keys or seed phrases, ever. No backend: static files only. PhoneTab never holds, receives, or transmits value, never reads balances, and offers no trading, swap, or exchange features. Payments go wallet to wallet. No analytics or third-party requests (strict CSP).

## User flows
1. **Merchant** opens `/`, picks asset/network, enters a receiving address, optional amount, invoice ID, payee name, and memo.
2. The page validates the address format client-side, then shows a **shareable link**, a **QR code**, and the raw **payment URI**.
3. **Payer** opens the link (`/#r=<base64url JSON>`). The request is re-validated, then shown under the PHONETAB™ mark with amount, network, invoice, memo, and full address. Actions: **Open in wallet** (URI), QR, copy address/amount/URI, and optional **Pay with browser wallet**.
4. `/about.html` describes the service and gives a short terms summary (specimen support).

## Assets and standards
| Asset | Address check | URI |
|---|---|---|
| BTC | Base58Check (1/3) or bech32/bech32m (bc1), mainnet | BIP-21 `bitcoin:addr?amount=&label=&message=` |
| ETH (Ethereum, Base) | `0x`+40 hex; EIP-55 checksum when mixed case | EIP-681 `ethereum:addr@chainId?value=<wei>` |
| USDC (Ethereum, Base) | as EVM | EIP-681 `ethereum:<usdc>@chainId/transfer?address=<to>&uint256=<units>` |
| SOL / USDC (Solana) | Base58, 32 bytes | Solana Pay `solana:addr?amount=&spl-token=&label=&message=&memo=` |

Amounts are parsed as decimal strings and converted with BigInt (no floats). Format checks catch typos only; they cannot verify ownership.

## Request link
`/#r=` + base64url(JSON `{v:1, asset, address, amount, label, memo, invoice}`). The fragment is never sent to a server. The payer view treats the link as untrusted: it re-validates everything, rebuilds the URI itself, and renders with `textContent` only. An invalid link shows an error and no payable request.

## Connect wallet (optional)
Only for EVM assets with a fixed amount. Through a `WalletAdapter` (`src/wallet/adapter.js`) the page asks the payer's injected EIP-1193 provider to switch chain and `eth_sendTransaction` (native transfer or ERC-20 `transfer`). The payer's wallet signs and sends. The site never sees keys.

## BUNY adapter slot
`src/wallet/buny.js` is a disabled placeholder. BUNY (RJ's ERC-6551 "Wallet Abstraction Protocol") is **not integrated** and no BUNY code is copied. It is pending RJ's OK and a license review. Connection-only, no trading features.

## Footer and stamps
"PhoneTab is a service of Cornerstone Crypto, LLC", build date/commit stamp (`scripts/build.mjs`), a non-custodial disclaimer, and a note that the marks are unregistered (™ not ®).

## Hosting
Static `dist/` on GitHub Pages with `CNAME` = `pay.phonetab.com`. The workflow is manual-only and Pages is not enabled. See README for the DNS record and approvals.

## Out of scope (v0.1)
Accounts, databases, payment confirmation or tracking, fiat, fees, refunds, custody, swaps, trading, bots, KYC, any server code.

## Open items for counsel
Money-transmitter / FinCEN / state analysis; whether a request generator qualifies as "electronic payment" services versus software (class/ID of services); ™ usage and ownership statement; terms and privacy text.
