import { ASSET_LIST, ASSETS } from './lib/assets.js';
import { validateAddress, parseAmount } from './lib/validate.js';
import { normalizeRequest, decodeRequest, requestUri, shareLink } from './lib/request.js';
import { qrSvgElement } from './lib/qr.js';
import { availableAdaptersFor } from './wallet/index.js';

const $ = (id) => document.getElementById(id);
const show = (el, on) => { el.hidden = !on; };
const setText = (id, t) => { $(id).textContent = t || '-'; };
const baseUrl = () => location.origin + location.pathname;

async function copy(text, btn) {
  try { await navigator.clipboard.writeText(text); } catch {
    const t = document.createElement('textarea'); t.value = text; document.body.appendChild(t); t.select(); document.execCommand('copy'); t.remove();
  }
  const old = btn.textContent; btn.textContent = 'Copied'; setTimeout(() => { btn.textContent = old; }, 1200);
}

function route() {
  const m = /^#r=(.+)$/.exec(location.hash);
  show($('view-create'), !m); show($('view-pay'), !!m);
  if (m) renderPayer(m[1]); else initCreate();
}

// ---------------- merchant view ----------------
let createReady = false;
function initCreate() {
  if (createReady) return; createReady = true;
  const sel = $('asset');
  for (const a of ASSET_LIST) { const o = document.createElement('option'); o.value = a.id; o.textContent = a.label; sel.appendChild(o); }
  const live = () => {
    const raw = $('address').value.trim();
    const v = raw ? validateAddress(sel.value, raw) : { ok: true };
    $('address-err').textContent = v.ok ? '' : v.reason;
    const am = parseAmount(sel.value, $('amount').value);
    $('amount-err').textContent = am.ok ? '' : am.reason;
  };
  ['asset', 'address', 'amount'].forEach((id) => $(id).addEventListener('input', live));
  $('form').addEventListener('submit', (e) => {
    e.preventDefault();
    const res = normalizeRequest({
      asset: sel.value, address: $('address').value, amount: $('amount').value,
      label: $('label').value, memo: $('memo').value, invoice: $('invoice').value,
    });
    $('address-err').textContent = res.errors?.address || '';
    $('amount-err').textContent = res.errors?.amount || '';
    if (!res.ok) { show($('result'), false); return; }
    const req = res.request;
    const link = shareLink(req, baseUrl());
    const uri = requestUri(req);
    $('share-link').value = link; $('uri-out').value = uri;
    $('open-payer').href = link;
    const qr = $('qr-create'); qr.replaceChildren(qrSvgElement(uri));
    const w = $('result-warning'); w.textContent = res.warning || ''; show(w, !!res.warning);
    show($('result'), true);
  });
  $('copy-link').addEventListener('click', (e) => copy($('share-link').value, e.currentTarget));
  $('copy-uri').addEventListener('click', (e) => copy($('uri-out').value, e.currentTarget));
}

// ---------------- payer view ----------------
async function renderPayer(fragment) {
  const res = decodeRequest(fragment);
  const err = $('pay-error'), body = $('pay-body');
  if (!res.ok) {
    err.textContent = Object.values(res.errors)[0] + ' Do not send funds. Ask the requester for a new link.';
    show(err, true); show(body, false); return;
  }
  show(err, false); show(body, true);
  const r = res.request, asset = ASSETS[r.asset];
  const uri = requestUri(r);
  setText('p-label', r.label || 'Payee (see address)');
  setText('p-amount', r.amount ? `${r.amount} ${asset.symbol}` : `Amount chosen by you (${asset.symbol})`);
  setText('p-network', `${asset.network}${asset.kind === 'evm-erc20' || asset.kind === 'sol-spl' ? ' (token)' : ''}`);
  setText('p-invoice', r.invoice); setText('p-memo', r.memo);
  $('p-address').textContent = r.address;
  const w = $('p-warning'); w.textContent = res.warning || ''; show(w, !!res.warning);
  $('qr-pay').replaceChildren(qrSvgElement(uri));
  $('open-wallet').href = uri;
  $('copy-address').onclick = (e) => copy(r.address, e.currentTarget);
  $('copy-amount').onclick = (e) => copy(r.amount || '', e.currentTarget);
  $('copy-pay-uri').onclick = (e) => copy(uri, e.currentTarget);

  // Optional connect-wallet: asks the PAYER'S wallet to sign the PAYER'S transaction.
  const btn = $('connect-wallet'); show(btn, false);
  const units = parseAmount(r.asset, r.amount).units;
  const intent = {
    assetId: r.asset, kind: asset.kind, chainId: asset.chainId ?? null, recipient: r.address,
    amountUnits: units === null ? null : units.toString(), tokenAddress: asset.token ?? null,
  };
  const adapters = await availableAdaptersFor(intent);
  if (adapters.length) {
    const a = adapters[0];
    btn.textContent = `Pay with ${a.name}`; show(btn, true);
    btn.onclick = async () => {
      const st = $('pay-status'); st.textContent = 'Check your wallet to review and confirm...';
      try { const { txHash } = await a.sendPayment(intent); st.textContent = `Submitted from your wallet. Transaction: ${txHash}`; }
      catch (e) { st.textContent = `Not sent: ${e?.message || 'wallet request was rejected.'}`; }
    };
  }
}

window.addEventListener('hashchange', route);
route();
