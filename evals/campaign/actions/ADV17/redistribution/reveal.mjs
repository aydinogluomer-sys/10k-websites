// Original implementation; no upstream source copied.
// Reveal synchronously so missing animation support never hides content.
export function reveal(element) {
  element.hidden = false;
  element.style.setProperty('visibility', 'visible');
  element.style.setProperty('opacity', '1');
}
