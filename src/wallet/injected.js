// Standard injected EIP-1193 provider (MetaMask, Coinbase Wallet, Rabby, ...).
// The page only calls: eth_requestAccounts, eth_chainId, wallet_switchEthereumChain,
// eth_sendTransaction. Signing happens inside the payer's wallet; no key ever reaches this page.
const hex = (n) => '0x' + BigInt(n).toString(16);
const pad32 = (h) => h.replace(/^0x/, '').toLowerCase().padStart(64, '0');
const provider = () => (typeof window !== 'undefined' ? window.ethereum : undefined);

export function erc20TransferData(to, amountUnits) {
  return '0xa9059cbb' + pad32(to) + pad32(hex(amountUnits));
}

export const injectedAdapter = {
  id: 'injected-eip1193',
  name: 'Browser wallet',
  isAvailable: () => !!provider() && typeof provider().request === 'function',
  supports: (i) => (i.kind === 'evm-native' || i.kind === 'evm-erc20') && i.amountUnits !== null,
  async connect() {
    const accounts = await provider().request({ method: 'eth_requestAccounts' });
    const chainId = parseInt(await provider().request({ method: 'eth_chainId' }), 16);
    return { account: accounts[0], chainId };
  },
  async sendPayment(i) {
    const p = provider();
    const { account, chainId } = await this.connect();
    if (chainId !== i.chainId) {
      await p.request({ method: 'wallet_switchEthereumChain', params: [{ chainId: hex(i.chainId) }] });
    }
    const tx = i.kind === 'evm-erc20'
      ? { from: account, to: i.tokenAddress, value: '0x0', data: erc20TransferData(i.recipient, i.amountUnits) }
      : { from: account, to: i.recipient, value: hex(i.amountUnits) };
    const txHash = await p.request({ method: 'eth_sendTransaction', params: [tx] });
    return { txHash };
  },
};
