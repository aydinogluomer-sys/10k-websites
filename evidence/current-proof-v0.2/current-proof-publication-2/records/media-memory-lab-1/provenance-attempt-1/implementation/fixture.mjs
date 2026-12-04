import { createScrollVideo } from '/runtime.mjs';
const video = document.querySelector('#film');
const fallback = document.querySelector('#fallback');
const control = document.querySelector('#position');
const frames = [], states = [], events = [];
let sourceLabel = 'rotor';
const record = (type, value) => ({ at: performance.now(), type, sourceLabel, ...value });
for (const type of ['loadedmetadata', 'loadeddata', 'seeking', 'seeked', 'emptied', 'error']) {
  video.addEventListener(type, () => events.push(record(type, { readyState: video.readyState, seeking: video.seeking, currentTime: video.currentTime, errorCode: video.error?.code ?? null })));
}
const controller = createScrollVideo({ video, fallback,
  onFrame: frame => frames.push(record('frame', frame)),
  onState: state => states.push(record('state', state)),
});
function setProgress(value) { control.value = String(value * 100); controller.setProgress(value); }
control.addEventListener('input', () => setProgress(Number(control.value) / 100));
document.querySelector('#reset').addEventListener('click', () => setProgress(0));
const snapshot = () => ({ sourceLabel, controller: controller.snapshot(),
  media: { connected: video.isConnected, currentSrc: video.currentSrc, readyState: video.readyState,
    seeking: video.seeking, paused: video.paused, currentTime: video.currentTime,
    duration: Number.isFinite(video.duration) ? video.duration : null, videoWidth: video.videoWidth, videoHeight: video.videoHeight,
    displayedWidth: video.getBoundingClientRect().width, displayedHeight: video.getBoundingClientRect().height, hidden: video.hidden, errorCode: video.error?.code ?? null },
  fallback: { connected: fallback.isConnected, hidden: fallback.hidden, complete: fallback.complete, naturalWidth: fallback.naturalWidth, alt: fallback.alt },
  controls: { connected: control.isConnected, value: control.value, disabled: control.disabled, caption: document.querySelector('#caption').textContent },
  counts: { frames: frames.length, states: states.length, events: events.length }, lastFrame: frames.at(-1) ?? null, lastState: states.at(-1) ?? null });
window.memoryLab = { snapshot, setProgress, frames, states, events,
  swap() { sourceLabel = 'delivery'; video.src = '/delivery.mp4'; video.load(); controller.refreshMedia(); controller.setProgress(0.5); },
  disposeAndRemove() { controller.dispose(); const afterDispose = snapshot(); video.removeAttribute('src'); video.load(); video.remove(); return { afterDispose, afterRemoval: snapshot() }; },
};
