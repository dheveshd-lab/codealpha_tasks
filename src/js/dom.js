// Safe XSS-proof DOM builder, icon helpers, and minimalist studio SVG plates.

const ALLOWED_URL_PROTOCOLS = new Set(['http:', 'https:']);

export function sanitizeUrl(raw) {
  if (!raw || typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (trimmed.startsWith('/uploads/') || trimmed.startsWith('/src/assets/')) {
    return trimmed.includes('..') ? '' : trimmed;
  }
  try {
    const parsed = new URL(trimmed, window.location.origin);
    if (ALLOWED_URL_PROTOCOLS.has(parsed.protocol)) {
      return parsed.href;
    }
  } catch {
    return '';
  }
  return '';
}

export function h(tag, props = null, ...children) {
  const el = document.createElement(tag);
  if (props) {
    for (const [key, value] of Object.entries(props)) {
      if (value === null || value === undefined || value === false) continue;
      if (key === 'className') {
        el.className = value;
      } else if (key === 'dataset' && typeof value === 'object') {
        for (const [dk, dv] of Object.entries(value)) {
          el.dataset[dk] = String(dv);
        }
      } else if (key === 'style' && typeof value === 'object') {
        Object.assign(el.style, value);
      } else if (key.startsWith('on') && typeof value === 'function') {
        el.addEventListener(key.slice(2).toLowerCase(), value);
      } else if (key === 'href' || key === 'src') {
        const safe = sanitizeUrl(String(value));
        if (safe) el.setAttribute(key, safe);
      } else if (key === 'checked' || key === 'disabled' || key === 'selected' || key === 'required') {
        el[key] = Boolean(value);
      } else if (key === 'value') {
        el.value = String(value);
      } else {
        el.setAttribute(key, value === true ? '' : String(value));
      }
    }
  }
  appendChildren(el, children);
  return el;
}

function appendChildren(parent, children) {
  for (const child of children.flat(Infinity)) {
    if (child === null || child === undefined || child === false) continue;
    if (child instanceof Node) {
      parent.appendChild(child);
    } else {
      parent.appendChild(document.createTextNode(String(child)));
    }
  }
}

export function svgEl(tag, attrs = {}, ...children) {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [key, value] of Object.entries(attrs)) {
    el.setAttribute(key, String(value));
  }
  for (const child of children.flat(Infinity)) {
    if (child instanceof Node) el.appendChild(child);
  }
  return el;
}

export function icon(name, size = 18) {
  const base = { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.8', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' };
  switch (name) {
    case 'bag':
      return svgEl('svg', base,
        svgEl('path', { d: 'M6 7h12l1 13H5L6 7z' }),
        svgEl('path', { d: 'M9 7a3 3 0 0 1 6 0' })
      );
    case 'search':
      return svgEl('svg', base,
        svgEl('circle', { cx: 11, cy: 11, r: 7 }),
        svgEl('line', { x1: 16.5, y1: 16.5, x2: 21, y2: 21 })
      );
    case 'close':
      return svgEl('svg', base,
        svgEl('line', { x1: 6, y1: 6, x2: 18, y2: 18 }),
        svgEl('line', { x1: 18, y1: 6, x2: 6, y2: 18 })
      );
    case 'menu':
      return svgEl('svg', base,
        svgEl('line', { x1: 4, y1: 7, x2: 20, y2: 7 }),
        svgEl('line', { x1: 4, y1: 12, x2: 20, y2: 12 }),
        svgEl('line', { x1: 4, y1: 17, x2: 20, y2: 17 })
      );
    case 'arrowRight':
      return svgEl('svg', base,
        svgEl('line', { x1: 5, y1: 12, x2: 19, y2: 12 }),
        svgEl('polyline', { points: '13 6 19 12 13 18' })
      );
    case 'upload':
      return svgEl('svg', base,
        svgEl('path', { d: 'M12 15V4' }),
        svgEl('polyline', { points: '7 9 12 4 17 9' }),
        svgEl('path', { d: 'M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3' })
      );
    default:
      return svgEl('svg', base);
  }
}

export function createProductPlate(plateKey, label) {
  const wrap = h('div', { className: 'svg-plate-wrap', role: 'img', 'aria-label': label || 'Product illustration' });
  const attrs = { viewBox: '0 0 260 190', fill: 'none' };

  if (plateKey === 'speaker') {
    wrap.appendChild(
      svgEl('svg', attrs,
        svgEl('ellipse', { cx: 130, cy: 162, rx: 56, ry: 10, fill: '#cfd4dc' }),
        svgEl('rect', { x: 86, y: 32, width: 88, height: 128, rx: 14, fill: '#d6dbe2', stroke: '#4a515d', 'stroke-width': 1.6 }),
        svgEl('rect', { x: 86, y: 32, width: 88, height: 16, rx: 6, fill: '#eef0f4', stroke: '#4a515d', 'stroke-width': 1.4 }),
        svgEl('line', { x1: 96, y1: 62, x2: 164, y2: 62, stroke: '#6c7482', 'stroke-width': 1, 'stroke-dasharray': '2 3' }),
        svgEl('line', { x1: 96, y1: 72, x2: 164, y2: 72, stroke: '#6c7482', 'stroke-width': 1, 'stroke-dasharray': '2 3' }),
        svgEl('line', { x1: 96, y1: 82, x2: 164, y2: 82, stroke: '#6c7482', 'stroke-width': 1, 'stroke-dasharray': '2 3' }),
        svgEl('line', { x1: 96, y1: 92, x2: 164, y2: 92, stroke: '#6c7482', 'stroke-width': 1, 'stroke-dasharray': '2 3' }),
        svgEl('line', { x1: 96, y1: 102, x2: 164, y2: 102, stroke: '#6c7482', 'stroke-width': 1, 'stroke-dasharray': '2 3' }),
        svgEl('line', { x1: 96, y1: 112, x2: 164, y2: 112, stroke: '#6c7482', 'stroke-width': 1, 'stroke-dasharray': '2 3' }),
        svgEl('circle', { cx: 130, cy: 134, r: 10, fill: '#f8fafc', stroke: '#1d4ed8', 'stroke-width': 1.8 }),
        svgEl('circle', { cx: 130, cy: 134, r: 3, fill: '#111318' })
      )
    );
  } else if (plateKey === 'charger') {
    wrap.appendChild(
      svgEl('svg', attrs,
        svgEl('ellipse', { cx: 130, cy: 160, rx: 68, ry: 11, fill: '#cfd4dc' }),
        svgEl('rect', { x: 74, y: 142, width: 112, height: 18, rx: 4, fill: '#353c48', stroke: '#111318', 'stroke-width': 1.4 }),
        svgEl('rect', { x: 122, y: 84, width: 16, height: 60, rx: 2, fill: '#9ca3af', stroke: '#353c48', 'stroke-width': 1.4 }),
        svgEl('circle', { cx: 130, cy: 76, r: 36, fill: '#eef0f4', stroke: '#353c48', 'stroke-width': 1.6 }),
        svgEl('circle', { cx: 130, cy: 76, r: 22, stroke: '#1d4ed8', 'stroke-width': 2 }),
        svgEl('line', { x1: 130, y1: 100, x2: 130, y2: 110, stroke: '#1d4ed8', 'stroke-width': 2 }),
        svgEl('rect', { x: 142, y: 146, width: 32, height: 8, rx: 4, fill: '#555b66' })
      )
    );
  } else if (plateKey === 'tray') {
    wrap.appendChild(
      svgEl('svg', attrs,
        svgEl('polygon', { points: '44,132 186,154 218,122 86,104', fill: '#cfd4dc' }),
        svgEl('polygon', { points: '46,118 184,138 214,108 78,90', fill: '#303642', stroke: '#111318', 'stroke-width': 1.5 }),
        svgEl('polygon', { points: '78,52 214,70 214,108 78,90', fill: '#475060', stroke: '#111318', 'stroke-width': 1.5 }),
        svgEl('polygon', { points: '104,104 168,113 182,99 118,90', fill: '#6c7482' }),
        svgEl('line', { x1: 108, y1: 58, x2: 118, y2: 100, stroke: '#1d4ed8', 'stroke-width': 4, 'stroke-linecap': 'round' }),
        svgEl('rect', { x: 150, y: 40, width: 32, height: 52, rx: 2, fill: '#fafafa', stroke: '#303642', 'stroke-width': 1.2 })
      )
    );
  } else if (plateKey === 'halo') {
    wrap.appendChild(
      svgEl('svg', attrs,
        svgEl('ellipse', { cx: 130, cy: 162, rx: 58, ry: 10, fill: '#cfd4dc' }),
        svgEl('circle', { cx: 130, cy: 84, r: 58, fill: '#fffdf7', opacity: 0.72 }),
        svgEl('path', { d: 'M78 106a52 52 0 1 1 104 0z', fill: '#f9f9fb', stroke: '#4a515d', 'stroke-width': 1.5 }),
        svgEl('rect', { x: 104, y: 106, width: 52, height: 48, rx: 6, fill: '#3c4350', stroke: '#111318', 'stroke-width': 1.5 }),
        svgEl('line', { x1: 104, y1: 118, x2: 156, y2: 118, stroke: '#d4af37', 'stroke-width': 2.2 })
      )
    );
  } else {
    wrap.appendChild(
      svgEl('svg', attrs,
        svgEl('rect', { x: 70, y: 42, width: 120, height: 106, rx: 8, fill: '#e5e7eb', stroke: '#4a515d', 'stroke-width': 1.5 }),
        svgEl('line', { x1: 94, y1: 95, x2: 166, y2: 95, stroke: '#1d4ed8', 'stroke-width': 1.8 }),
        svgEl('circle', { cx: 130, cy: 95, r: 24, stroke: '#4a515d', 'stroke-width': 1.4 })
      )
    );
  }
  return wrap;
}

export function createProductMedia(item, className = '') {
  const safeSrc = sanitizeUrl(item.imageUrl);
  if (safeSrc) {
    const img = h('img', {
      src: safeSrc,
      alt: item.name || 'ShopSphere product',
      className,
      loading: 'lazy',
      referrerPolicy: 'no-referrer',
    });
    img.addEventListener('error', () => {
      const parent = img.parentElement;
      if (parent) {
        parent.replaceChildren(createProductPlate(item.svgPlate || 'minimal', item.name));
      }
    });
    return img;
  }
  return createProductPlate(item.svgPlate || 'minimal', item.name);
}

export function formatMoney(amount) {
  const value = Number(amount);
  if (!Number.isFinite(value)) return '$0.00';
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
  }).format(value);
}

export function formatDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
}

export function stockMeta(stock) {
  if (stock <= 0) return { label: 'Out of stock', className: 'stock-text-out' };
  if (stock <= 5) return { label: `Low stock · ${stock} left`, className: 'stock-text-low' };
  return { label: `In stock · ${stock} available`, className: 'stock-text-ok' };
}
