import test from 'node:test';
import assert from 'node:assert/strict';
import jsQR from 'jsqr';
import { qrMatrix } from '../src/lib/qr.js';
import { buildPaymentUri } from '../src/lib/uri.js';
import { DUMMY } from './fixtures.js';

// Render the module matrix to RGBA pixels (as the SVG does, with 4-module quiet zone) and decode it back.
function decode(text) {
  const m = qrMatrix(text), n = m.length, q = 4, scale = 6, size = (n + 2 * q) * scale;
  const px = new Uint8ClampedArray(size * size * 4).fill(255);
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (m[r][c])
    for (let y = 0; y < scale; y++) for (let x = 0; x < scale; x++) {
      const i = (((r + q) * scale + y) * size + (c + q) * scale + x) * 4;
      px[i] = px[i + 1] = px[i + 2] = 11; px[i + 3] = 255;
    }
  return jsQR(px, size, size)?.data;
}

test('QR codes decode back to the exact payment URI', () => {
  const reqs = [
    { asset: 'btc', address: DUMMY.btcBech32, amount: '0.015', invoice: 'INV-1', memo: 'x' },
    { asset: 'eth', address: DUMMY.evm, amount: '0.5' },
    { asset: 'usdc-eth', address: DUMMY.evm, amount: '25.5' },
    { asset: 'usdc-base', address: DUMMY.evm, amount: '1' },
    { asset: 'sol', address: DUMMY.sol, amount: '1.25', invoice: 'INV-2' },
    { asset: 'usdc-sol', address: DUMMY.sol, amount: '10', label: 'Dummy Co' },
  ];
  for (const r of reqs) { const uri = buildPaymentUri(r); assert.equal(decode(uri), uri, r.asset); }
});
