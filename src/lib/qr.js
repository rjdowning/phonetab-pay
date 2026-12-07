// QR rendering: encode with the vendored MIT-licensed qrcode-generator, draw as SVG via DOM.
import { qrcode } from '../vendor/qrcode.mjs';

export function qrMatrix(text) {
  const qr = qrcode(0, 'M');
  qr.addData(text, 'Byte');
  qr.make();
  const n = qr.getModuleCount();
  const rows = [];
  for (let r = 0; r < n; r++) { const row = []; for (let c = 0; c < n; c++) row.push(qr.isDark(r, c)); rows.push(row); }
  return rows;
}

export function qrSvgString(text, { quiet = 4, dark = '#0b1b34', light = '#ffffff' } = {}) {
  const m = qrMatrix(text); const n = m.length; const size = n + quiet * 2;
  let d = '';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (m[r][c]) d += `M${c + quiet} ${r + quiet}h1v1h-1z`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges" role="img" aria-label="QR code of the payment request"><rect width="${size}" height="${size}" fill="${light}"/><path d="${d}" fill="${dark}"/></svg>`;
}

/** Build an <svg> element without innerHTML. */
export function qrSvgElement(text, doc = document) {
  const ns = 'http://www.w3.org/2000/svg';
  const m = qrMatrix(text); const n = m.length; const q = 4; const size = n + q * 2;
  const svg = doc.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', `0 0 ${size} ${size}`);
  svg.setAttribute('shape-rendering', 'crispEdges');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', 'QR code of the payment request');
  svg.setAttribute('class', 'qr-svg');
  const bg = doc.createElementNS(ns, 'rect');
  bg.setAttribute('width', size); bg.setAttribute('height', size); bg.setAttribute('fill', '#ffffff');
  svg.appendChild(bg);
  let d = '';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (m[r][c]) d += `M${c + q} ${r + q}h1v1h-1z`;
  const p = doc.createElementNS(ns, 'path');
  p.setAttribute('d', d); p.setAttribute('fill', '#0b1b34');
  svg.appendChild(p);
  return svg;
}
