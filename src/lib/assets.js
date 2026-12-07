// Supported assets. "kind" selects the address validator and the URI scheme.
//   btc        -> BIP-21  bitcoin:
//   evm-native -> EIP-681 ethereum:<addr>@<chainId>?value=<wei>
//   evm-erc20  -> EIP-681 ethereum:<token>@<chainId>/transfer?address=<to>&uint256=<units>
//   sol-native / sol-spl -> Solana Pay solana:<addr>?amount=<decimal>[&spl-token=<mint>]
// Token contract / mint addresses are the canonical, publicly documented USDC deployments.
export const ASSETS = {
  btc:        { id: 'btc',        symbol: 'BTC',  label: 'Bitcoin (BTC)',            network: 'Bitcoin',  kind: 'btc',        decimals: 8 },
  eth:        { id: 'eth',        symbol: 'ETH',  label: 'Ether (ETH) on Ethereum',  network: 'Ethereum', kind: 'evm-native', decimals: 18, chainId: 1 },
  'eth-base': { id: 'eth-base',   symbol: 'ETH',  label: 'Ether (ETH) on Base',      network: 'Base',     kind: 'evm-native', decimals: 18, chainId: 8453 },
  'usdc-eth': { id: 'usdc-eth',   symbol: 'USDC', label: 'USDC on Ethereum',         network: 'Ethereum', kind: 'evm-erc20',  decimals: 6,  chainId: 1,    token: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48' },
  'usdc-base':{ id: 'usdc-base',  symbol: 'USDC', label: 'USDC on Base',             network: 'Base',     kind: 'evm-erc20',  decimals: 6,  chainId: 8453, token: '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913' },
  sol:        { id: 'sol',        symbol: 'SOL',  label: 'Solana (SOL)',             network: 'Solana',   kind: 'sol-native', decimals: 9 },
  'usdc-sol': { id: 'usdc-sol',   symbol: 'USDC', label: 'USDC on Solana',           network: 'Solana',   kind: 'sol-spl',    decimals: 6,  mint: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v' },
};
export const ASSET_LIST = Object.values(ASSETS);
export const addressFamily = (asset) => asset.kind === 'btc' ? 'btc' : asset.kind.startsWith('evm') ? 'evm' : 'sol';
