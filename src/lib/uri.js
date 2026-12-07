// Payment-URI builders (BIP-21, EIP-681, Solana Pay) and an independent parser used by tests.
// All amounts are converted with BigInt string math: never floating point.
import { ASSETS } from './assets.js';
import { parseAmount } from './validate.js';

const enc = encodeURIComponent;
const qs = (pairs) => pairs.filter(([, v]) => v !== undefined && v !== null && v !== '')
  .map(([k, v]) => `${k}=${enc(v)}`).join('&');

/**
 * @param {{asset:string,address:string,amount?:string,label?:string,memo?:string,invoice?:string}} req
 * @returns {string} payment URI
 */
export function buildPaymentUri(req) {
  const asset = ASSETS[req.asset];
  const amt = parseAmount(req.asset, req.amount);
  if (!amt.ok) throw new Error(amt.reason);
  const note = [req.invoice ? `Invoice ${req.invoice}` : '', req.memo || ''].filter(Boolean).join(' - ');
  switch (asset.kind) {
    case 'btc': { // BIP-21
      const q = qs([['amount', amt.decimal], ['label', req.label], ['message', note]]);
      return `bitcoin:${req.address}${q ? '?' + q : ''}`;
    }
    case 'evm-native': { // EIP-681 (no standard memo field; memo stays in the request page)
      const q = amt.units === null ? '' : `?value=${amt.units.toString()}`;
      return `ethereum:${req.address}@${asset.chainId}${q}`;
    }
    case 'evm-erc20': { // EIP-681 ERC-20 transfer form
      const q = qs([['address', req.address], ['uint256', amt.units === null ? undefined : amt.units.toString()]]);
      return `ethereum:${asset.token}@${asset.chainId}/transfer?${q}`;
    }
    case 'sol-native':
    case 'sol-spl': { // Solana Pay transfer request
      const q = qs([
        ['amount', amt.decimal],
        ['spl-token', asset.mint],
        ['label', req.label],
        ['message', note],
        ['memo', req.invoice], // written on-chain by the payer's wallet, so it is public
      ]);
      return `solana:${req.address}${q ? '?' + q : ''}`;
    }
    default: throw new Error('Unsupported asset kind');
  }
}

/** Independent, minimal URI parser (not used to build anything). */
export function parsePaymentUri(uri) {
  const m = /^([a-z][a-z0-9+.-]*):([^?]*)(?:\?(.*))?$/i.exec(uri);
  if (!m) throw new Error('Not a URI');
  const [, scheme, path, query = ''] = m;
  const params = {};
  for (const part of query.split('&').filter(Boolean)) {
    const i = part.indexOf('=');
    params[decodeURIComponent(part.slice(0, i))] = decodeURIComponent(part.slice(i + 1));
  }
  const out = { scheme: scheme.toLowerCase(), params };
  if (out.scheme === 'ethereum') {
    const em = /^(0x[0-9a-fA-F]{40})(?:@(\d+))?(?:\/(\w+))?$/.exec(path);
    if (!em) throw new Error('Bad EIP-681 target');
    out.target = em[1]; out.chainId = em[2] ? Number(em[2]) : undefined; out.fn = em[3];
  } else {
    out.target = path;
  }
  return out;
}
