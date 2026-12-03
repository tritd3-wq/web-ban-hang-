// Các nút × trả khách về vị trí trước khi chuyển đến một khu vực.
const targets = new Map();
let active;
const behavior = () => matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';

export function visitSection(id, trigger = document.activeElement) {
  const target = document.getElementById(id);
  const close = targets.get(id);
  if (!target || !close || target.hidden) return;
  if (active) active.close.hidden = true;
  active = { close, trigger, position: window.scrollY };
  close.hidden = false;
  close.focus({ preventScroll: true });
  target.scrollIntoView({ behavior: id === 'tammi-contact' ? 'instant' : behavior(), block: 'start' });
}

export function setupNavigation() {
  for (const id of ['solutions', 'discover', 'form', 'tammi-contact']) {
    const target = document.getElementById(id);
    const close = target.querySelector(':scope > .section-return, :scope > #register-return, :scope > #tammi-return') || document.createElement('button');
    close.type = 'button';
    close.classList.add('section-return');
    close.textContent = '×';
    close.hidden = true;
    close.setAttribute('aria-label', 'Quay lại vị trí trước');
    if (!close.parentNode) target.prepend(close);
    targets.set(id, close);
    close.onclick = () => {
      if (active?.close !== close) return;
      const { trigger, position } = active;
      active = undefined;
      close.hidden = true;
      trigger?.focus({ preventScroll: true });
      window.scrollTo({ top: position, behavior: behavior() });
    };
  }
  document.addEventListener('click', event => {
    const link = event.target.closest('a[href^="#"]');
    if (!link || event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const id = link.hash === '#register' ? 'form' : link.hash.slice(1);
    if (!targets.has(id)) return;
    event.preventDefault();
    visitSection(id, link);
  });
}
