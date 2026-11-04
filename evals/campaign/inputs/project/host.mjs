// Original tiny lifecycle host, no React/build tooling.
export function installRoute(root, mount) {
  const cleanup = mount(root);
  if (typeof cleanup !== 'function') throw new Error('mount must return cleanup');
  return () => cleanup();
}
