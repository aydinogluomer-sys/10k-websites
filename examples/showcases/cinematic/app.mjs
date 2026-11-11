import { createScrollVideo, createTimeline } from '../../../assets/runtime/scroll-video.mjs';
const $ = selector => document.querySelector(selector);
const params = new URLSearchParams(location.search);
if (params.get('variant') === 'before') document.body.classList.add('calibration-bad');
for (const dial of ['density', 'experimentation']) document.body.dataset[dial] = params.get(dial) || 'medium';
const selections = () => ({ material: $('input[name=material]:checked').value, finish: $('input[name=finish]:checked').value });
let downloadUrl;
function updateSelection() {
  const { material, finish } = selections();
  $('.config-preview').dataset.material = material === 'Çelik' ? 'steel' : 'aluminium';
  $('.config-preview').dataset.finish = finish === 'Grafit' ? 'graphite' : 'natural';
  $('#config-image').alt = `ROTOR 01, ${material}, ${finish} görünüm`;
  $('#preview-caption').textContent = `${material} · ${finish} görünüm`;
  $('#selection-summary').textContent = `ROTOR 01 · ${material} · ${finish}`;
  $('#form-success').hidden = true;
}
document.querySelectorAll('input[type=radio]').forEach(input => input.addEventListener('change', updateSelection));
$('#request-form').addEventListener('submit', async event => {
  event.preventDefault();
  const name = $('#project').value.trim();
  if (!name) {
    $('#form-error').textContent = 'Çalışma dosyası için bir proje adı yaz.';
    $('#form-error').hidden = false; $('#project').setAttribute('aria-invalid', 'true'); $('#project').focus(); return;
  }
  $('#project').removeAttribute('aria-invalid'); $('#form-error').hidden = true; $('#form-success').hidden = true;
  const button = $('#request-form button'), { material, finish } = selections(), note = $('#note').value.trim();
  const origin = document.activeElement;
  let focusMoved = false, completed = false;
  const trackFocus = event => { if (event.target !== origin && event.target !== document.body) focusMoved = true; };
  document.addEventListener('focusin', trackFocus);
  button.disabled = true; button.textContent = 'Dosya hazırlanıyor…'; $('#request-form').setAttribute('aria-busy', 'true');
  document.querySelectorAll('.config-controls fieldset').forEach(fieldset => fieldset.disabled = true);
  await new Promise(resolve => setTimeout(resolve, 250));
  try {
    const description = `AXIS — ROTOR 01\nProje: ${name}\nMalzeme görünümü: ${material}\nYüzey: ${finish}\nNot: ${note}\nKurgusal tasarım çalışması; üretim veya sipariş onayı değildir.\n`;
    if (downloadUrl) URL.revokeObjectURL(downloadUrl);
    downloadUrl = URL.createObjectURL(new Blob([description], { type: 'text/plain;charset=utf-8' }));
    $('#download-file').href = downloadUrl; $('#confirmed-selection').textContent = `${name} · ${material} · ${finish}`;
    $('#form-success').hidden = false; completed = true;
  } catch {
    $('#form-error').textContent = 'Dosya hazırlanamadı. Seçimin ve notun korundu; tekrar deneyebilirsin.';
    $('#form-error').hidden = false;
  } finally {
    button.disabled = false; button.innerHTML = 'Çalışma dosyasını hazırla <span>↗</span>';
    $('#request-form').setAttribute('aria-busy', 'false');
    document.querySelectorAll('.config-controls fieldset').forEach(fieldset => fieldset.disabled = false);
    document.removeEventListener('focusin', trackFocus);
    if (!focusMoved) (completed ? $('#form-success') : button).focus();
  }
});
const frames = [], states = [], preference = matchMedia('(prefers-reduced-motion: reduce)');
const motion = new EventTarget();
let userStatic = params.get('motion') === 'low' || params.get('performance') === 'high', manualProgress = null;
motion.matches = preference.matches || userStatic;
const sample = createTimeline([{ time: 0, x: 0 }, { time: 2, x: 12 }, { time: 4, x: 0 }]);
const film = $('#film');
if (!motion.matches) film.src = film.dataset.src;
const controller = createScrollVideo({ video: film, fallback: $('#poster'), endTime: 4, motionQuery: motion,
  getProgress() {
    if (manualProgress !== null) return manualProgress;
    const bounds = $('.film-wrap').getBoundingClientRect();
    return Math.max(0, Math.min(1, (innerHeight * .7 - bounds.top) / (innerHeight * .7 + bounds.height)));
  },
  onFrame(frame) {
    frames.push(frame); if (frames.length > 200) frames.shift();
    $('#scene-label').style.transform = `translateX(${sample(frame.mediaTime).x}px)`;
    $('#scene-label').textContent = frame.mediaTime < 1.4 ? '01 — Denge' : frame.mediaTime < 2.8 ? '02 — Ritim' : '03 — Bütünlük';
    if (manualProgress === null) $('#film-progress').value = Math.round(frame.progress * 1000);
  },
  onState(state) {
    states.push(state);
    const failure = ['media-error', 'seek-timeout', 'seek-rejected'].includes(state.reason);
    $('#film-mode').textContent = state.mode === 'active' ? 'Görüş açısı hazır.' : failure ? 'Film açılamadı. Statik görünüm ve tüm içerik hazır.' : motion.matches ? 'Hareket kapalı. Statik görünüm hazır.' : 'Film yükleniyor. Statik görünüm hazır.';
    $('#film-retry').hidden = !failure; $('#film-progress').disabled = state.mode !== 'active';
    if (state.mode === 'fallback') { $('#scene-label').style.transform = 'none'; $('#scene-label').textContent = '01 — Denge'; }
  }
});
function syncMotion() {
  motion.matches = preference.matches || userStatic;
  $('#motion-toggle').setAttribute('aria-pressed', String(motion.matches));
  $('#motion-toggle').disabled = preference.matches;
  $('#motion-toggle').textContent = preference.matches ? 'Sistem tercihi: hareket kapalı' : motion.matches ? 'Hareketi aç' : 'Statik görünümü kullan';
  if (!motion.matches && !film.getAttribute('src')) { film.src = film.dataset.src; film.load(); }
  motion.dispatchEvent(new Event('change'));
}
preference.addEventListener('change', syncMotion);
$('#motion-toggle').addEventListener('click', () => { userStatic = !userStatic; syncMotion(); });
$('#film-retry').addEventListener('click', () => { $('#film-retry').hidden = true; film.src = film.dataset.src; film.load(); controller.refreshMedia(); });
$('#film-progress').addEventListener('input', event => { manualProgress = Number(event.target.value) / 1000; controller.setProgress(manualProgress); });
const resumeScroll = () => { manualProgress = null; controller.refresh(); };
addEventListener('scroll', resumeScroll, { passive: true });
syncMotion();
window.__showcase = { controller, frames, states, selections, dispose() { controller.dispose(); preference.removeEventListener('change', syncMotion); removeEventListener('scroll', resumeScroll); if (downloadUrl) URL.revokeObjectURL(downloadUrl); } };
addEventListener('pagehide', () => window.__showcase.dispose(), { once: true });

