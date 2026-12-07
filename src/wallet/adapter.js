// ============================================================================
// WALLET ADAPTER INTERFACE  (BUNY plug-in point)
// ----------------------------------------------------------------------------
// PhoneTab Pay Link is NON-CUSTODIAL. An adapter only ASKS THE PAYER'S OWN WALLET
// to sign and send the PAYER'S OWN transaction. Adapters MUST NOT:
//   - ask for, receive, store, or transmit private keys / seed phrases
//   - hold, pool, route, or transmit funds on PhoneTab's behalf
//   - read or display balances, or offer swaps / trading
//
// STATUS: BUNY (RJ's "Wallet Abstraction Protocol", ERC-6551 token-bound accounts,
// public org github.com/bunyCloud) is NOT integrated, and NO BUNY code was copied here.
// ERC-6551 integration is pending (1) RJ's explicit OK and (2) a license review of the
// specific BUNY repo(s) to reuse (the buny.cloud dapp is MIT but stale since Oct 2023; the
// ERC6551 repo has no license; the evm-wallet-manager repo handles private keys and is GPL,
// so it must NOT be used). `./buny.js` is a clearly marked stub for that future work.
// The built-in adapter is the standard injected EIP-1193 provider (`./injected.js`).
//
// A WalletAdapter is a plain object:
//   id:          string            unique, e.g. 'injected-eip1193', 'buny'
//   name:        string            shown on the Connect button
//   isAvailable(): boolean|Promise<boolean>     false => button is hidden
//   supports(intent): boolean                   can this adapter pay this intent?
//   connect(): Promise<{ account: string, chainId: number|null }>
//   sendPayment(intent): Promise<{ txHash: string }>
//
// PaymentIntent (built by app.js from an already-validated request):
//   { assetId, kind, chainId, recipient, amountUnits: string (base units, decimal), tokenAddress: string|null }
// ============================================================================

const REQUIRED = ['id', 'name', 'isAvailable', 'supports', 'connect', 'sendPayment'];
const registry = new Map();

export function assertAdapter(a) {
  for (const k of REQUIRED) {
    if (!(k in a)) throw new Error(`WalletAdapter "${a?.id ?? '?'}" is missing "${k}"`);
  }
  return a;
}

export function registerAdapter(adapter) {
  registry.set(adapter.id, assertAdapter(adapter));
  return adapter;
}

export function listAdapters() { return [...registry.values()]; }
export function getAdapter(id) { return registry.get(id); }

export async function availableAdaptersFor(intent) {
  const out = [];
  for (const a of registry.values()) {
    try { if ((await a.isAvailable()) && a.supports(intent)) out.push(a); } catch { /* hide broken adapter */ }
  }
  return out;
}
