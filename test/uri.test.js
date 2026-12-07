import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPaymentUri, parsePaymentUri } from '../src/lib/uri.js';
import { normalizeRequest, encodeRequest, decodeRequest, shareLink } from '../src/lib/request.js';
import { ASSETS } from '../src/lib/assets.js';
import { erc20TransferData } from '../src/wallet/injected.js';
import { DUMMY } from './fixtures.js';

const base = { label: 'Dummy Co', memo: 'Test order & more', invoice: 'INV-1001' };

test('BIP-21 bitcoin:', () => {
  const u = buildPaymentUri({ ...base, asset: 'btc', address: DUMMY.btcBech32, amount: '0.015' });
  const p = parsePaymentUri(u);
  assert.equal(p.scheme, 'bitcoin'); assert.equal(p.target, DUMMY.btcBech32);
  assert.equal(p.params.amount, '0.015'); assert.equal(p.params.label, 'Dummy Co');
  assert.equal(p.params.message, 'Invoice INV-1001 - Test order & more');
});

test('EIP-681 native ETH on Ethereum and Base', () => {
  const u1 = parsePaymentUri(buildPaymentUri({ asset: 'eth', address: DUMMY.evm, amount: '0.5' }));
  assert.equal(u1.scheme, 'ethereum'); assert.equal(u1.target, DUMMY.evm); assert.equal(u1.chainId, 1);
  assert.equal(u1.params.value, '500000000000000000'); assert.equal(u1.fn, undefined);
  const u2 = parsePaymentUri(buildPaymentUri({ asset: 'eth-base', address: DUMMY.evm, amount: '1' }));
  assert.equal(u2.chainId, 8453); assert.equal(u2.params.value, '1000000000000000000');
});

test('EIP-681 ERC-20 transfer form for USDC (Ethereum + Base)', () => {
  for (const id of ['usdc-eth', 'usdc-base']) {
    const u = parsePaymentUri(buildPaymentUri({ asset: id, address: DUMMY.evm, amount: '25.5' }));
    assert.equal(u.scheme, 'ethereum'); assert.equal(u.target, ASSETS[id].token);
    assert.equal(u.chainId, ASSETS[id].chainId); assert.equal(u.fn, 'transfer');
    assert.equal(u.params.address, DUMMY.evm); assert.equal(u.params.uint256, '25500000');
  }
});

test('Solana Pay solana: (SOL + USDC SPL)', () => {
  const s = parsePaymentUri(buildPaymentUri({ ...base, asset: 'sol', address: DUMMY.sol, amount: '1.25' }));
  assert.equal(s.scheme, 'solana'); assert.equal(s.target, DUMMY.sol);
  assert.equal(s.params.amount, '1.25'); assert.equal(s.params.memo, 'INV-1001'); assert.equal(s.params['spl-token'], undefined);
  const t = parsePaymentUri(buildPaymentUri({ asset: 'usdc-sol', address: DUMMY.sol, amount: '10' }));
  assert.equal(t.params['spl-token'], ASSETS['usdc-sol'].mint); assert.equal(t.params.amount, '10');
});

test('no-amount requests omit amount', () => {
  assert.equal(buildPaymentUri({ asset: 'btc', address: DUMMY.btcP2pkh }), `bitcoin:${DUMMY.btcP2pkh}`);
  assert.equal(buildPaymentUri({ asset: 'eth', address: DUMMY.evm }), `ethereum:${DUMMY.evm}@1`);
});

test('request link round-trips and is re-validated', () => {
  const n = normalizeRequest({ asset: 'usdc-base', address: DUMMY.evm.toLowerCase(), amount: '5', ...base, label: 'Café ☕' });
  assert.ok(n.ok);
  const link = shareLink(n.request, 'https://pay.phonetab.com/');
  const frag = link.split('#r=')[1];
  const d = decodeRequest(frag);
  assert.ok(d.ok); assert.deepEqual(d.request, n.request);
  assert.equal(d.request.label, 'Café ☕');
  // tampered: swap in an invalid address
  const evil = encodeRequest({ ...n.request, address: '0xnotanaddress' });
  assert.equal(decodeRequest(evil).ok, false);
  assert.equal(decodeRequest('%%%garbage').ok, false);
});

test('ERC-20 calldata for payer wallet (connect-wallet path)', () => {
  const d = erc20TransferData(DUMMY.evm, 25500000n);
  assert.ok(d.startsWith('0xa9059cbb')); assert.equal(d.length, 2 + 8 + 64 + 64);
  assert.ok(d.endsWith((25500000).toString(16).padStart(64, '0')));
});
