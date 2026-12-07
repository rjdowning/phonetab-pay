// Client-side address FORMAT validation only. This cannot tell whether an address
// is owned by who you think it is. It never queries a network or a balance.
import { base58CheckDecode, base58Decode, segwitDecode } from './encoding.js';
import { keccak256, utf8, toHex } from './hash.js';
import { ASSETS, addressFamily } from './assets.js';

const ok = (normalized, note) => ({ ok: true, normalized, note });
const bad = (reason) => ({ ok: false, reason });

export function eip55(addr40) {
  const lower = addr40.toLowerCase();
  const h = toHex(keccak256(utf8(lower)));
  return [...lower].map((c, i) => (parseInt(h[i], 16) >= 8 ? c.toUpperCase() : c)).join('');
}

export function validateBtc(a) {
  if (/^(bc1|BC1)/.test(a)) {
    const d = segwitDecode(a);
    if (!d || d.hrp !== 'bc') return bad('Not a valid Bitcoin bech32 address (checksum or format error).');
    if (d.version === 1 && d.program.length !== 32) return bad('Invalid Taproot program length.');
    return ok(a.toLowerCase());
  }
  if (/^[13]/.test(a)) {
    const p = base58CheckDecode(a);
    if (!p || p.length !== 21) return bad('Not a valid Bitcoin address (Base58Check checksum or length error).');
    if (p[0] !== 0x00 && p[0] !== 0x05) return bad('Not a Bitcoin mainnet address version.');
    return ok(a);
  }
  return bad('Bitcoin mainnet addresses start with 1, 3, or bc1.');
}

export function validateEvm(a) {
  if (!/^0x[0-9a-fA-F]{40}$/.test(a)) return bad('EVM addresses are 0x followed by 40 hex characters.');
  const body = a.slice(2);
  const mixed = body !== body.toLowerCase() && body !== body.toUpperCase();
  if (mixed && eip55(body) !== body) return bad('Mixed-case address fails the EIP-55 checksum. Check for typos.');
  const note = mixed ? undefined : 'No checksum casing present, so typos cannot be detected. Prefer a checksummed (mixed-case) address.';
  return ok('0x' + eip55(body), note);
}

export function validateSol(a) {
  if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(a)) return bad('Solana addresses are 32-44 Base58 characters.');
  const d = base58Decode(a);
  if (!d || d.length !== 32) return bad('Not a valid Solana public key (must decode to 32 bytes).');
  return ok(a);
}

export function validateAddress(assetId, raw) {
  const asset = ASSETS[assetId];
  if (!asset) return bad('Unknown asset.');
  const a = String(raw ?? '').trim();
  if (!a) return bad('Enter a receiving wallet address.');
  switch (addressFamily(asset)) {
    case 'btc': return validateBtc(a);
    case 'evm': return validateEvm(a);
    default: return validateSol(a);
  }
}

/** Validate a decimal amount string; returns BigInt base units. Empty => null (payer chooses). */
export function parseAmount(assetId, raw) {
  const asset = ASSETS[assetId];
  const s = String(raw ?? '').trim();
  if (s === '') return { ok: true, units: null, decimal: null };
  if (!/^\d+(\.\d+)?$/.test(s)) return { ok: false, reason: 'Amount must be a plain decimal number (e.g. 0.015).' };
  const [i, f = ''] = s.split('.');
  if (f.length > asset.decimals) return { ok: false, reason: `${asset.symbol} supports at most ${asset.decimals} decimal places.` };
  const units = BigInt(i + f.padEnd(asset.decimals, '0'));
  if (units <= 0n) return { ok: false, reason: 'Amount must be greater than zero.' };
  if (units >= 1n << 128n) return { ok: false, reason: 'Amount is too large.' };
  const fd = f.replace(/0+$/, '');
  return { ok: true, units, decimal: BigInt(i).toString() + (fd ? '.' + fd : '') };
}
