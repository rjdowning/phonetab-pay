import test from 'node:test';
import assert from 'node:assert/strict';
import { sha256, keccak256, toHex, utf8 } from '../src/lib/hash.js';
import { validateAddress, parseAmount, eip55 } from '../src/lib/validate.js';
import { ASSETS } from '../src/lib/assets.js';
import { DUMMY } from './fixtures.js';

test('sha256 / keccak256 known vectors', () => {
  assert.equal(toHex(sha256(utf8('abc'))), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  assert.equal(toHex(keccak256(new Uint8Array())), 'c5d2460186f7233c927e7db2dcc703c0e500b653ca82273b7bfad8045d85a470');
  assert.equal(toHex(keccak256(utf8('abc'))), '4e03657aea45a94fc7d47ba826c8d667c0d1e6e33a64a036ec44f58fa12d6c45');
});

test('EIP-55: canonical published checksum examples + USDC contracts validate', () => {
  for (const a of ['0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed', '0xfB6916095ca1df60bB79Ce92cE3Ea74c37c5d359', '0xdbF03B407c01E7cD3CBea99509d93f8DDDC8C6FB', '0xD1220A0cf47c7B9Be7A2E6BA89F429762e7b9aDb']) {
    assert.equal('0x' + eip55(a.slice(2)), a);
  }
  for (const id of ['usdc-eth', 'usdc-base']) assert.equal(validateAddress('eth', ASSETS[id].token).ok, true, id);
});

test('BTC: dummy addresses valid; mutations rejected', () => {
  for (const k of ['btcP2pkh', 'btcP2sh', 'btcBech32', 'btcTaproot']) {
    assert.equal(validateAddress('btc', DUMMY[k]).ok, true, k);
    const a = DUMMY[k]; const i = a.length - 3;
    const m = a.slice(0, i) + (a[i] === 'q' ? 'p' : 'q') + a.slice(i + 1);
    assert.equal(validateAddress('btc', m).ok, false, 'mutated ' + k);
  }
  assert.equal(validateAddress('btc', 'tb1qw508d6qejxtdg4y5r3zarvary0c5xw7kxpjzsx').ok, false); // testnet
  assert.equal(validateAddress('btc', DUMMY.evm).ok, false);
  assert.equal(validateAddress('btc', '').ok, false);
});

test('EVM: format + checksum', () => {
  assert.equal(validateAddress('eth', DUMMY.evm).ok, true);
  const lower = DUMMY.evm.toLowerCase();
  const r = validateAddress('eth-base', lower);
  assert.equal(r.ok, true); assert.ok(r.note); assert.equal(r.normalized, DUMMY.evm);
  const bad = DUMMY.evm.replace(/[a-f]/, (c) => c.toUpperCase() === c ? c.toLowerCase() : c.toUpperCase());
  assert.equal(validateAddress('eth', bad).ok, false);
  assert.equal(validateAddress('eth', '0x1234').ok, false);
  assert.equal(validateAddress('eth', DUMMY.sol).ok, false);
});

test('SOL: format', () => {
  assert.equal(validateAddress('sol', DUMMY.sol).ok, true);
  assert.equal(validateAddress('usdc-sol', ASSETS['usdc-sol'].mint).ok, true);
  assert.equal(validateAddress('sol', DUMMY.sol + '0').ok, false); // '0' not base58
  assert.equal(validateAddress('sol', DUMMY.sol.slice(10)).ok, false);
  assert.equal(validateAddress('sol', DUMMY.btcP2pkh).ok, false);
});

test('amounts: BigInt-exact, no float error', () => {
  assert.equal(parseAmount('btc', '0.00000001').units, 1n);
  assert.equal(parseAmount('eth', '1.000000000000000001').units, 1000000000000000001n);
  assert.equal(parseAmount('usdc-eth', '12.5').units, 12500000n);
  assert.equal(parseAmount('btc', '0.000000001').ok, false);
  assert.equal(parseAmount('btc', '-1').ok, false);
  assert.equal(parseAmount('btc', '1e5').ok, false);
  assert.equal(parseAmount('btc', '0').ok, false);
  assert.equal(parseAmount('btc', '').units, null);
  assert.equal(parseAmount('btc', '0.10').decimal, '0.1');
});
