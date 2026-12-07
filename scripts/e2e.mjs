// Local end-to-end check + evidence capture using headless Chrome over CDP (no extra deps).
// Uses DUMMY addresses only. A MOCK window.ethereum records the transaction the page asks the
// payer's wallet to sign; no real wallet, key, or network is involved.
import http from 'node:http';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { join, extname } from 'node:path';
import { DUMMY } from '../test/fixtures.js';
import { buildPaymentUri } from '../src/lib/uri.js';
import { shareLink } from '../src/lib/request.js';
import { normalizeRequest } from '../src/lib/request.js';
import jsQR from 'jsqr';
import { PNG } from 'pngjs';

const root = new URL('..', import.meta.url).pathname;
const OUT = process.env.EVIDENCE_DIR || '/workspace/phonetab-evidence/paylink';
mkdirSync(OUT, { recursive: true });
const ts = new Date().toLocaleString('sv-SE', { timeZone: 'America/New_York' }).replace(/[: ]/g, (c) => (c === ' ' ? '_' : '')).replace(/-/g, '');
const stamp = `${ts}ET`;
const results = [];
const check = (name, ok, detail = '') => { results.push({ name, ok: !!ok, detail }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`); };

// static server over dist/
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' };
const server = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0].split('#')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = join(root, 'dist', p);
  if (!f.startsWith(join(root, 'dist')) || !existsSync(f)) { r.writeHead(404); return r.end('nf'); }
  r.writeHead(200, { 'content-type': mime[extname(f)] || 'application/octet-stream' }); r.end(readFileSync(f));
});
await new Promise((res) => server.listen(0, '127.0.0.1', res));
const base = `http://127.0.0.1:${server.address().port}/`;

const chrome = spawn('/usr/bin/google-chrome', ['--headless=new', '--no-sandbox', '--disable-gpu', '--remote-debugging-port=9333', '--user-data-dir=/tmp/pt-chrome-' + Date.now(), '--window-size=1000,1500', 'about:blank'], { stdio: 'ignore' });
let wsUrl;
for (let i = 0; i < 50 && !wsUrl; i++) {
  await new Promise((r) => setTimeout(r, 200));
  try { wsUrl = (await (await fetch('http://127.0.0.1:9333/json')).json()).find((t) => t.type === 'page')?.webSocketDebuggerUrl; } catch {}
}
const ws = new WebSocket(wsUrl); await new Promise((r) => (ws.onopen = r));
let id = 0; const pending = new Map(); const consoleErrors = []; const requests = [];
ws.onmessage = (m) => {
  const d = JSON.parse(m.data);
  if (d.id && pending.has(d.id)) { pending.get(d.id)(d); pending.delete(d.id); }
  if (d.method === 'Runtime.exceptionThrown') consoleErrors.push(d.params.exceptionDetails.text + ' ' + (d.params.exceptionDetails.exception?.description || ''));
  if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') consoleErrors.push(d.params.args.map((a) => a.value).join(' '));
  if (d.method === 'Network.requestWillBeSent') requests.push(d.params.request.url);
};
const send = (method, params = {}) => new Promise((res) => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (expr) => (await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true })).result.result.value;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const shot = async (name) => { const r = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true }); const f = join(OUT, `${stamp}_${name}.png`); writeFileSync(f, Buffer.from(r.result.data, 'base64')); return f; };
const html = async (name) => { const f = join(OUT, `${stamp}_${name}.html`); writeFileSync(f, '<!-- captured ' + new Date().toISOString() + ' from ' + (await ev('location.href')).replace(/#.*/, '#…') + ' -->\n' + await ev('document.documentElement.outerHTML')); return f; };
const nav = async (url) => { await send('Page.navigate', { url }); await sleep(900); };
const decodeShot = (file, selector) => null;

await send('Page.enable'); await send('Runtime.enable'); await send('Network.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1000, height: 900, deviceScaleFactor: 1, mobile: false });
// MOCK payer wallet: records the request, holds no keys.
await send('Page.addScriptToEvaluateOnNewDocument', { source: `
  window.__txs = [];
  window.ethereum = { request: async ({method, params}) => {
    if (method === 'eth_requestAccounts') return ['0x00000000000000000000000000000000000000aa'];
    if (method === 'eth_chainId') return '0x1';
    if (method === 'wallet_switchEthereumChain') { window.__switched = params[0].chainId; return null; }
    if (method === 'eth_sendTransaction') { window.__txs.push(params[0]); return '0x' + 'ab'.repeat(32); }
    throw new Error('unexpected ' + method);
  } };` });

const files = [];
// ---- 1. merchant view: create a USDC-on-Base request through the real form
await nav(base);
check('merchant view renders brand + slogan', await ev(`document.querySelector('.wordmark').textContent.includes('PHONETAB') && document.querySelector('.slogan').textContent === 'A better way to pay™'`));
check('footer carries Cornerstone Crypto, LLC + build date stamp', await ev(`document.querySelector('.site-footer').textContent.includes('PhoneTab is a service of Cornerstone Crypto, LLC') && /Build: \\d{4}-\\d{2}-\\d{2} \\d{2}:\\d{2} UTC/.test(document.querySelector('.site-footer').textContent)`));
check('no ® symbol anywhere', !(await ev('document.documentElement.outerHTML')).includes('®'));
await ev(`(()=>{const s=document.getElementById('asset'); s.value='usdc-base'; s.dispatchEvent(new Event('input',{bubbles:true}));
  const set=(i,v)=>{const e=document.getElementById(i); e.value=v; e.dispatchEvent(new Event('input',{bubbles:true}));};
  set('address','0xnotvalid'); })()`);
check('invalid address shows inline error', (await ev(`document.getElementById('address-err').textContent`)).length > 0);
files.push(await shot('01_merchant_invalid_address'));
await ev(`(()=>{const set=(i,v)=>{const e=document.getElementById(i); e.value=v; e.dispatchEvent(new Event('input',{bubbles:true}));};
  set('address','${DUMMY.evm}'); set('amount','25.50'); set('invoice','INV-1001'); set('label','Example Coffee Co (dummy)'); set('memo','Two lattes (test)');
  document.getElementById('generate').click(); })()`);
await sleep(300);
const link = await ev(`document.getElementById('share-link').value`);
const uri = await ev(`document.getElementById('uri-out').value`);
check('merchant result: link + URI generated', link.includes('#r=') && uri.startsWith('ethereum:'), uri);
const expected = buildPaymentUri({ asset: 'usdc-base', address: DUMMY.evm, amount: '25.5' });
check('EIP-681 ERC-20 URI matches expected', uri === expected, uri);
check('QR svg rendered in merchant view', await ev(`!!document.querySelector('#qr-create svg path') && document.querySelector('#qr-create svg path').getAttribute('d').length > 500`));
files.push(await shot('02_merchant_request_generated'), await html('02_merchant_request_generated'));

// ---- 2. payer view from the generated link
await nav(link);
check('payer view shows PHONETAB mark beside service', await ev(`document.querySelector('.pay-head').textContent.includes('PHONETAB™') && document.querySelector('.pay-head').textContent.includes('Pay Link')`));
check('payer view fields', await ev(`document.getElementById('p-amount').textContent==='25.5 USDC' && document.getElementById('p-network').textContent.startsWith('Base') && document.getElementById('p-address').textContent==='${DUMMY.evm}' && document.getElementById('p-invoice').textContent==='INV-1001'`));
check('open-in-wallet href is the payment URI', (await ev(`document.getElementById('open-wallet').getAttribute('href')`)) === expected);
// decode the rendered QR from a real screenshot of the payer page
const pshot = await shot('03_payer_view_usdc_base'); files.push(pshot, await html('03_payer_view_usdc_base'));
const rect = await ev(`(()=>{const r=document.querySelector('#qr-pay svg').getBoundingClientRect(); return {x:r.x,y:r.y+scrollY,w:r.width,h:r.height}})()`);
const png = PNG.sync.read(readFileSync(pshot));
const crop = new Uint8ClampedArray(Math.round(rect.w) * Math.round(rect.h) * 4);
for (let y = 0; y < Math.round(rect.h); y++) for (let x = 0; x < Math.round(rect.w); x++) {
  const si = ((Math.round(rect.y) + y) * png.width + Math.round(rect.x) + x) * 4, di = (y * Math.round(rect.w) + x) * 4;
  for (let k = 0; k < 4; k++) crop[di + k] = png.data[si + k];
}
const dec = jsQR(crop, Math.round(rect.w), Math.round(rect.h));
check('QR decoded from rendered screenshot equals payment URI', dec?.data === expected, dec?.data);

// ---- 3. connect-wallet (mock payer wallet): ERC-20 transfer calldata + chain switch
check('connect-wallet button visible', await ev(`!document.getElementById('connect-wallet').hidden`));
await ev(`document.getElementById('connect-wallet').click()`); await sleep(400);
const tx = JSON.parse(await ev(`JSON.stringify(window.__txs[0]||null)`));
const wantData = '0xa9059cbb' + DUMMY.evm.slice(2).toLowerCase().padStart(64, '0') + (25500000).toString(16).padStart(64, '0');
check('wallet asked to send ERC-20 transfer to USDC(Base) contract', tx && tx.to === '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913' && tx.value === '0x0' && tx.data === wantData, JSON.stringify(tx));
check('wallet asked to switch to Base (0x2105)', (await ev('window.__switched')) === '0x2105');
check('status shows tx hash from payer wallet', (await ev(`document.getElementById('pay-status').textContent`)).includes('0x' + 'ab'.repeat(32)));
files.push(await shot('04_payer_connect_wallet_mock'));

// ---- 4. every asset: payer view + QR + parse
for (const [asset, address, amount] of [['btc', DUMMY.btcBech32, '0.015'], ['eth', DUMMY.evm, '0.5'], ['usdc-eth', DUMMY.evm, '12'], ['sol', DUMMY.sol, '1.25'], ['usdc-sol', DUMMY.sol, '10']]) {
  const n = normalizeRequest({ asset, address, amount, invoice: 'INV-' + asset, label: 'Example (dummy)' });
  await nav(shareLink(n.request, base));
  const href = await ev(`document.getElementById('open-wallet').getAttribute('href')`);
  const svgOk = await ev(`!!document.querySelector('#qr-pay svg path')`);
  check(`payer view ${asset}: URI + QR`, href === buildPaymentUri(n.request) && svgOk, href);
  if (asset === 'btc') files.push(await shot('05_payer_view_btc'));
  if (asset === 'sol') files.push(await shot('06_payer_view_sol'));
}
// ---- 5. tampered / bad link
await nav(base + '#r=' + Buffer.from(JSON.stringify({ v: 1, asset: 'eth', address: '0xbad' })).toString('base64url'));
check('tampered link refuses to render a payable request', await ev(`!document.getElementById('pay-error').hidden && document.getElementById('pay-body').hidden`));
files.push(await shot('07_bad_link_refused'));
// ---- 6. about page
await nav(base + 'about.html');
check('about page describes electronic payment-request service', await ev(`document.body.textContent.includes('electronic payment-request service') && document.body.textContent.includes('does not hold, custody')`));
files.push(await shot('08_about_page'), await html('08_about_page'));
// ---- 7. no network calls beyond own origin, no JS errors
check('no external network requests', requests.every((u) => u.startsWith(base) || u.startsWith('data:') || u.startsWith('about:') || u.startsWith('chrome-extension:')), requests.filter((u) => !u.startsWith(base)).join(','));
check('no JS errors / CSP violations', consoleErrors.length === 0, consoleErrors.join(' | '));

const failed = results.filter((r) => !r.ok).length;
const report = { captured_at_ET: new Date().toLocaleString('en-US', { timeZone: 'America/New_York' }), stamp, base, passed: results.length - failed, failed, results, files };
writeFileSync(join(OUT, `${stamp}_e2e-report.json`), JSON.stringify(report, null, 2));
console.log(`\n${results.length - failed}/${results.length} passed; evidence in ${OUT}`);
ws.close(); chrome.kill(); server.close(); process.exit(failed ? 1 : 0);
