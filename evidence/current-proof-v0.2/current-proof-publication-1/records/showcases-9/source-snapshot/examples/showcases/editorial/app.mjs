const $ = selector => document.querySelector(selector), params = new URLSearchParams(location.search);
if (params.get('variant') === 'before') document.body.classList.add('calibration-bad');
for (const dial of ['density', 'experimentation']) document.body.dataset[dial] = params.get(dial) || 'medium';
let articles = [], category = 'all', saved = new Set(), readingId = null;
const feedback = new Map();
const feature = { id: 'feature', title: 'Bir yerin hikâyesi, birlikte yazılır.' };
const articleById = id => articles.find(article => article.id === id) || (id === 'feature' ? feature : null);
function artwork(index) {
  const colors = ['#e14b37', '#e8ae58', '#3b6b69', '#db784e', '#809bb7', '#d2c5a7'], color = colors[index];
  return `<svg viewBox="0 0 500 360" aria-hidden="true"><rect width="500" height="360" fill="#ded9ca"/><circle cx="${330-index*24}" cy="110" r="70" fill="${color}"/><path d="M0 280 250 130 500 275V360H0Z" fill="#244987"/><path d="M105 360V250L250 165 405 254V360" fill="#eee9dc"/><path d="M250 165V360H405V254Z" fill="${color}"/><path d="M170 360V285L250 238 335 287V360" fill="#173b77"/></svg>`;
}
function read(id) {
  if (id === 'feature') { $('#feature-title').tabIndex = -1; $('#feature-title').focus(); location.hash = 'article-feature'; return; }
  const article = articleById(id); if (!article) return;
  readingId = id;
  $('#reader').hidden = false; $('#reader-title').textContent = article.title;
  $('#reader-meta').textContent = `${article.category.toLocaleUpperCase('tr-TR')} / ÖZGÜN ÖRNEK YAZI`;
  $('#reader-intro').textContent = article.excerpt; $('#reader-body').replaceChildren();
  for (const text of article.body) { const p = document.createElement('p'); p.textContent = text; $('#reader-body').append(p); }
  syncSaveButtons(); location.hash = 'reader'; $('#reader-title').focus();
}
function syncSaveButtons() {
  document.querySelectorAll('[data-save]').forEach(button => {
    const isSaved = saved.has(button.dataset.save);
    button.setAttribute('aria-pressed', String(isSaved));
    button.setAttribute('aria-label', isSaved ? 'Okuma listesinden çıkar' : 'Okuma listesine kaydet');
    button.textContent = isSaved ? 'Listeden çıkar ✓' : 'Kaydet ＋';
    const message = button.closest('.article-card').querySelector('.card-save-feedback');
    message.hidden = !feedback.has(button.dataset.save);
    message.querySelector('span').textContent = feedback.get(button.dataset.save) || '';
  });
  for (const [selector, id] of [['#save-feature', 'feature'], ['#save-reader', readingId]]) {
    $(selector).setAttribute('aria-pressed', String(saved.has(id)));
    $(selector).textContent = saved.has(id) ? 'Listeden çıkar ✓' : 'Kaydet ＋';
    $(selector).setAttribute('aria-label', saved.has(id) ? 'Okuma listesinden çıkar' : 'Okuma listesine kaydet');
    const message = selector === '#save-reader' ? $('#reader-feedback') : $('#feature-feedback');
    message.hidden = !feedback.has(id); message.textContent = feedback.get(id) || '';
  }
}
function save(id, origin) {
  const oldIndex = [...saved].indexOf(id);
  if (saved.has(id)) saved.delete(id); else saved.add(id);
  feedback.set(id, saved.has(id) ? `Okuma listene eklendi. Listende ${saved.size} yazı var.` : `Okuma listesinden çıkarıldı. Arşivdeki yazı yerinde duruyor. Listende ${saved.size} yazı var.`);
  renderSaved(); syncSaveButtons();
  $('#save-status').hidden = false;
  $('#save-status').textContent = `“${articleById(id)?.title || 'Yazı'}” — ${feedback.get(id)}`;
  if (origin === 'list') {
    const buttons = $('#reading-list').querySelectorAll('button');
    (buttons[Math.min(oldIndex, buttons.length - 1)] || $('#reading h2')).focus();
  }
}
function renderSaved() {
  $('#saved-count').textContent = saved.size; $('#reading-empty').hidden = saved.size > 0; $('#reading-list').replaceChildren();
  for (const id of saved) {
    const article = articleById(id); if (!article) continue;
    const li = document.createElement('li'), link = document.createElement('a'), button = document.createElement('button');
    link.href = id === 'feature' ? '#article-feature' : '#reader'; link.textContent = article.title;
    link.addEventListener('click', event => { event.preventDefault(); read(id); });
    button.type = 'button'; button.textContent = 'Listeden çıkar'; button.setAttribute('aria-label', `${article.title}: okuma listesinden çıkar`);
    button.addEventListener('click', () => save(id, 'list')); li.append(link, button); $('#reading-list').append(li);
  }
  syncSaveButtons();
}
function render() {
  const search = $('#search').value.toLocaleLowerCase('tr-TR').trim();
  const filtered = articles.filter(article => (category === 'all' || article.category === category) && `${article.title} ${article.excerpt}`.toLocaleLowerCase('tr-TR').includes(search));
  $('#articles').replaceChildren(); $('#articles').dataset.count = filtered.length; $('#empty').hidden = filtered.length !== 0;
  $('#result-count').textContent = `${filtered.length} yazı${category === 'all' ? '' : ` · ${category}`}`;
  for (const article of filtered) {
    const card = document.createElement('article'); card.className = 'article-card'; card.dataset.article = article.id;
    card.innerHTML = `<div class="article-art">${artwork(article.art)}</div><div class="article-info"><span>${article.category.toLocaleUpperCase('tr-TR')}</span><span>${article.minutes} DAKİKA</span></div><h3><a href="#reader"></a></h3><p></p><div class="article-actions"><a href="#reader">Yazıyı oku ↗</a><button type="button" data-save="${article.id}" aria-label="Okuma listesine kaydet" aria-pressed="false">Kaydet ＋</button></div><p class="card-save-feedback" hidden><span></span> <a href="#reading">Listeyi gör ↗</a></p>`;
    card.querySelector('h3 a').textContent = article.title; card.querySelector('p').textContent = article.excerpt;
    card.querySelectorAll('h3 a,.article-actions>a').forEach(link => { link.href = article.id === 'feature' ? '#article-feature' : '#reader'; link.addEventListener('click', event => { event.preventDefault(); read(article.id); }); });
    card.querySelector('button').addEventListener('click', () => save(article.id)); $('#articles').append(card);
  }
  syncSaveButtons();
}
async function load() {
  const focusWasRetry = document.activeElement === $('#retry');
  $('#load-error').hidden = true; $('#articles').setAttribute('aria-busy', 'true'); $('#reload').disabled = true;
  $('#reload').textContent = 'Yükleniyor…'; $('#result-count').textContent = 'Arşiv yükleniyor…';
  try {
    const response = await fetch('articles.json', { cache: 'no-store' });
    if (!response.ok) throw Error('archive unavailable');
    const data = await response.json();
    if (!Array.isArray(data) || data.some(article => !article.id || !article.title || !Array.isArray(article.body))) throw Error('invalid archive');
    articles = data; render(); renderSaved(); if (focusWasRetry) $('#search').focus();
  } catch {
    $('#articles').replaceChildren(); $('#empty').hidden = true; $('#load-error').hidden = false;
    $('#result-count').textContent = 'Arşiv yüklenemedi.'; if (focusWasRetry) $('#retry').focus();
  } finally {
    $('#articles').setAttribute('aria-busy', 'false'); $('#reload').disabled = false; $('#reload').textContent = 'Arşivi yenile ↻';
  }
}
$('#filters').addEventListener('submit', event => event.preventDefault()); $('#search').addEventListener('input', render);
document.querySelectorAll('[data-category]').forEach(button => button.addEventListener('click', () => {
  category = button.dataset.category;
  document.querySelectorAll('[data-category]').forEach(control => control.setAttribute('aria-pressed', String(control === button))); render();
}));
$('#clear-filters').addEventListener('click', () => {
  category = 'all'; $('#search').value = '';
  document.querySelectorAll('[data-category]').forEach(control => control.setAttribute('aria-pressed', String(control.dataset.category === 'all')));
  render(); $('#search').focus();
});
$('#reload').addEventListener('click', load); $('#retry').addEventListener('click', load);
$('#save-feature').addEventListener('click', () => save('feature')); $('#save-reader').addEventListener('click', () => save(readingId));
$('#reading h2').tabIndex = -1; window.__showcase = { load, read, getArticles: () => articles, getSaved: () => [...saved] }; load();

