// Shareable request <-> URL fragment. The request lives in the #fragment, which browsers
// never send to a server, so PhoneTab (a static site) does not receive request details.
import { ASSETS } from './assets.js';
import { validateAddress, parseAmount } from './validate.js';
import { buildPaymentUri } from './uri.js';

const b64uEncode = (s) => {
  const bytes = new TextEncoder().encode(s); let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const b64uDecode = (s) => {
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4));
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
};
const clip = (v, n) => String(v ?? '').slice(0, n);

/** Validate + normalise raw form input into a canonical request, or return errors. */
export function normalizeRequest(raw) {
  const errors = {};
  const asset = ASSETS[raw.asset];
  if (!asset) return { ok: false, errors: { asset: 'Choose an asset.' } };
  const a = validateAddress(raw.asset, raw.address);
  if (!a.ok) errors.address = a.reason;
  const amt = parseAmount(raw.asset, raw.amount);
  if (!amt.ok) errors.amount = amt.reason;
  if (Object.keys(errors).length) return { ok: false, errors };
  const req = {
    v: 1, asset: raw.asset, address: a.normalized, amount: amt.decimal || '',
    label: clip(raw.label, 60), memo: clip(raw.memo, 140), invoice: clip(raw.invoice, 40),
  };
  return { ok: true, request: req, warning: a.note };
}

export const encodeRequest = (req) => b64uEncode(JSON.stringify(req));

/** Decode + FULLY re-validate (a link is untrusted input). */
export function decodeRequest(fragmentValue) {
  let o;
  try { o = JSON.parse(b64uDecode(fragmentValue)); } catch { return { ok: false, errors: { link: 'This payment link is damaged.' } }; }
  if (!o || o.v !== 1) return { ok: false, errors: { link: 'Unsupported payment link version.' } };
  return normalizeRequest(o);
}

export function requestUri(req) { return buildPaymentUri(req); }

export function shareLink(req, base) { return `${base}#r=${encodeRequest(req)}`; }
