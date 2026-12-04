(() => {
  "use strict";
  const form = document.querySelector("#configuration");
  const choices = [...document.querySelectorAll("[data-p2-appearance]")];
  const markers = [...document.querySelectorAll("[data-p2-current]")];
  if (!form) return;

  function reflectSelection() {
    const appearance = form.querySelector('input[name="appearance"]:checked');
    const finish = form.querySelector('input[name="finish"]:checked');
    const key = appearance.value + ":" + finish.value;
    markers.forEach(marker => { marker.hidden = marker.dataset.p2Current !== key; });
  }

  choices.forEach(link => link.addEventListener("click", event => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    let focusTarget;
    for (const [name, value] of [["appearance", link.dataset.p2Appearance], ["finish", link.dataset.p2Finish]]) {
      const radio = [...form.querySelectorAll('input[type="radio"]')].find(input => input.name === name && input.value === value);
      if (!radio) return;
      if (name === "appearance") focusTarget = radio;
      if (!radio.checked) {
        radio.checked = true;
        // Let the accepted controller own its summary and stale-file lifecycle.
        radio.dispatchEvent(new Event("input", { bubbles: true }));
        radio.dispatchEvent(new Event("change", { bubbles: true }));
      }
    }
    reflectSelection();
    // Keep native anchor navigation, then place keyboard focus on the chosen control.
    requestAnimationFrame(() => focusTarget.focus({ preventScroll: true }));
  }));
  form.addEventListener("input", reflectSelection);
  form.addEventListener("change", reflectSelection);
  reflectSelection();
})();
