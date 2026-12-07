// DUMMY example addresses generated from patterned bytes. Nobody holds keys for these
// and none are real wallets. Used only to exercise format validation and URI building.
import { base58CheckEncode, base58Encode, segwitEncode } from '../src/lib/encoding.js';
import { eip55 } from '../src/lib/validate.js';

const rep = (b, n) => new Uint8Array(n).fill(b);
export const DUMMY = {
  btcP2pkh: base58CheckEncode(Uint8Array.from([0x00, ...rep(0x11, 20)])),
  btcP2sh: base58CheckEncode(Uint8Array.from([0x05, ...rep(0x22, 20)])),
  btcBech32: segwitEncode('bc', 0, rep(0x33, 20)),
  btcTaproot: segwitEncode('bc', 1, rep(0x44, 32)),
  evm: '0x' + eip55('1234567890abcdef1234567890abcdef12345678'),
  sol: base58Encode(rep(0x55, 32)),
};
