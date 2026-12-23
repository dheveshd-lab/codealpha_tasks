import { h } from '../dom.js';

let stackEl = null;

function ensureStack() {
  if (!stackEl || !document.body.contains(stackEl)) {
    stackEl = h('div', { className: 'toast-stack', role: 'status', 'aria-live': 'polite' });
    document.body.appendChild(stackEl);
  }
  return stackEl;
}

export function showToast(message, variant = 'default') {
  const stack = ensureStack();
  const cls =
    variant === 'error' ? 'toast is-error' : variant === 'success' ? 'toast is-success' : 'toast';
  const node = h('div', { className: cls }, message);
  stack.appendChild(node);

  window.setTimeout(() => {
    node.style.opacity = '0';
    node.style.transform = 'translateY(8px)';
    window.setTimeout(() => node.remove(), 220);
  }, 3200);
}
