// Original native adaptation for the route host. No framework dependency.
export function mount(root) {
  const toggle = root.querySelector('.toggle');
  const panel = root.querySelector('.panel');
  if (!toggle || !panel) throw new Error('Expected .toggle and .panel');
  const initialHidden = panel.hidden;
  const initialExpanded = toggle.getAttribute('aria-expanded');
  const view = root.ownerDocument?.defaultView;
  let animation;
  let disposed = false;
  const sync = () => toggle.setAttribute('aria-expanded', String(!panel.hidden));
  const onClick = () => {
    animation?.cancel();
    panel.hidden = !panel.hidden;
    sync();
    if (!panel.hidden && typeof panel.animate === 'function' &&
        !view?.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      animation = panel.animate([{ opacity: 0 }, { opacity: 1 }], {
        duration: 160, easing: 'ease-out'
      });
    }
  };
  sync();
  toggle.addEventListener('click', onClick);
  return () => {
    if (disposed) return;
    disposed = true;
    toggle.removeEventListener('click', onClick);
    animation?.cancel();
    panel.hidden = initialHidden;
    if (initialExpanded === null) toggle.removeAttribute('aria-expanded');
    else toggle.setAttribute('aria-expanded', initialExpanded);
  };
}
