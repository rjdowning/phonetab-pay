// ============================================================================
// BUNY ADAPTER: PLACEHOLDER / NOT INTEGRATED
// ----------------------------------------------------------------------------
// Where RJ's BUNY wallet-aggregator plugs in. To integrate:
//   0. PENDING: RJ's explicit OK + license review (see ./adapter.js STATUS). Do NOT use any
//      BUNY repo that stores private keys (e.g. the GPL evm-wallet-manager).
//   1. Obtain BUNY's wallet-connection layer with a license permitting reuse here.
//   2. Implement isAvailable / supports / connect / sendPayment below (see ./adapter.js).
//   3. Keep it connection-only: payer's wallet signs the payer's own transaction.
//      No custody, no keys, no balances, and NO trading / swap / bot features.
//   4. Flip BUNY_ENABLED to true (or remove the guard).
// Until then the button never appears and nothing here runs.
// ============================================================================
export const BUNY_ENABLED = false;

const notIntegrated = () => { throw new Error('BUNY wallet adapter is not integrated yet.'); };

export const bunyAdapter = {
  id: 'buny',
  name: 'BUNY wallet',
  isAvailable: () => BUNY_ENABLED,
  supports: () => false,
  connect: notIntegrated,
  sendPayment: notIntegrated,
};
