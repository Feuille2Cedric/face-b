const $ = s => document.querySelector(s);
const config = window.FACEB_CONFIG || {};
const shared = Boolean(config.supabaseUrl && config.supabaseKey);
let profile = localStorage.getItem('faceb-profile') || '', albums = [], filter = 'all', results = [];
let loadVersion = 0;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const toast = message => { $('#toast').textContent = message; $('#toast').hidden = false; clearTimeout(toast.timer); toast.timer = setTimeout(() => $('#toast').hidden = true, 3500); };
async function api(method, query = '', body) {
  const headers = { apikey: config.supabaseKey, 'Content-Type': 'application/json', Prefer: 'return=representation' };
  if (config.supabaseKey.startsWith('eyJ')) headers.Authorization = 'Bearer ' + config.supabaseKey;
  const response = await fetch(config.supabaseUrl.replace(/\/+$/, '').replace(/\/rest\/v1$/, '') + '/rest/v1/faceb_albums' + query, { method, headers, body: body && JSON.stringify(body) });
  const data = await response.json().catch(() => []);
  if (!response.ok) throw new Error(data.code === '23505' ? 'Cet album est déjà dans la liste.' : data.message || 'Impossible de joindre la base.');
  return data;
}
async function load() {
  const selected = profile, version = ++loadVersion;
  if (!selected) { albums = []; render(); return; }
  let rows;
  if (shared) rows = await api('GET', '?select=*&added_by=eq.' + encodeURIComponent(selected) + '&order=created_at.desc');
  else { try { rows = JSON.parse(localStorage.getItem('faceb-albums') || '[]'); if (!Array.isArray(rows)) rows = []; } catch { rows = []; } rows = rows.filter(a => a.added_by === selected); }
  if (version !== loadVersion) return;
  albums = rows;
  render();
}
async function change(method, album, updates) {
  if (shared) await api(method, method === 'POST' ? '' : '?id=eq.' + encodeURIComponent(album.id) + '&added_by=eq.' + encodeURIComponent(profile), method === 'POST' ? album : updates);
  else {
    let rows = JSON.parse(localStorage.getItem('faceb-albums') || '[]');
    if (method === 'POST') { if (rows.some(a => a.source_id === album.source_id && a.added_by === profile)) throw new Error('Cet album est déjà dans la liste.'); rows.unshift({ ...album, id: crypto.randomUUID(), created_at: new Date().toISOString() }); }
    if (method === 'PATCH') { const row = rows.find(a => a.id === album.id && a.added_by === profile); if (row) Object.assign(row, updates); }
    if (method === 'DELETE') rows = rows.filter(a => a.id !== album.id || a.added_by !== profile);
    localStorage.setItem('faceb-albums', JSON.stringify(rows));
  }
  await load();
}
function render() {
  $('#welcome').hidden = !(!profile); $('#app').hidden = !profile; $('#profileButton').hidden = !profile;
  $('#profileButton').innerHTML = profile ? `<span>${esc(profile[0])}</span>${esc(profile)} &nbsp;⌄` : '';
  $('#status').textContent = shared ? '' : 'Mode local : les albums sont enregistrés sur cet appareil. La synchronisation Supabase reste à configurer.';
  const visible = albums.filter(a => filter === 'listened' ? a.listened : !a.listened && (filter === 'all' || a.added_by === filter));
  $('#count').textContent = albums.filter(a => !a.listened).length;
  $('#empty').hidden = visible.length > 0;
  $('#empty h3').textContent = filter === 'all' && !albums.length ? 'La liste est encore silencieuse.' : 'Rien à afficher ici pour le moment.';
  $('#empty p').textContent = filter === 'all' && !albums.length ? 'Ajoutez un premier album à découvrir.' : 'Explorez les autres filtres ou ajoutez un album.';
  $('#albums').innerHTML = visible.map(a => `<article class="album${a.listened ? ' listened' : ''}"><div class="cover">${a.cover_url ? `<img src="${esc(a.cover_url)}" alt="Pochette de ${esc(a.title)}" loading="lazy">` : '<div class="fallback">♫</div>'}</div><h3>${esc(a.title)}</h3><p>${esc(a.artist)}</p><div class="meta"><span>Ajouté par ${esc(a.added_by)}</span>${a.listened ? '<span>✓ Écouté</span>' : '<span>À écouter</span>'}</div><div class="album-actions"><button data-toggle="${esc(a.id)}">${a.listened ? 'Remettre à écouter' : '✓ Écouté'}</button><button data-delete="${esc(a.id)}" aria-label="Retirer ${esc(a.title)}">Retirer</button></div></article>`).join('');
  document.querySelectorAll('[data-filter]').forEach(b => b.classList.toggle('active', b.dataset.filter === filter));
}
document.addEventListener('click', async e => {
  const p = e.target.closest('[data-profile]'); if (p) { profile = p.dataset.profile; localStorage.setItem('faceb-profile', profile); filter = 'all'; albums = []; render(); load().catch(error => { $('#status').textContent = 'Connexion à Supabase impossible : ' + error.message; }); }
  const f = e.target.closest('[data-filter]'); if (f) { filter = f.dataset.filter; render(); }
  const close = e.target.closest('[data-close]'); if (close) $('#' + close.dataset.close).close();
  const add = e.target.closest('[data-add]'); if (add) { const a = results[Number(add.dataset.add)]; add.disabled = true; try { await change('POST', {source_id:String(a.id), title:a.title, artist:a.artist.name, cover_url:a.cover_xl || a.cover_big || '', link:a.link || '', added_by:profile, listened:false}); add.textContent = 'Ajouté ✓'; toast('Album ajouté à la liste !'); } catch (error) { toast(error.message); add.disabled = false; } }
  const toggle = e.target.closest('[data-toggle]'); if (toggle) { const a = albums.find(x => String(x.id) === toggle.dataset.toggle); if (a) try { await change('PATCH', a, {listened:!a.listened}); } catch (error) { toast(error.message); } }
  const del = e.target.closest('[data-delete]'); if (del) { const a = albums.find(x => String(x.id) === del.dataset.delete); if (a && confirm(`Retirer « ${a.title} » de la liste ?`)) try { await change('DELETE', a); toast('Album retiré.'); } catch (error) { toast(error.message); } }
});
$('#profileButton').onclick = () => { profile = ''; localStorage.removeItem('faceb-profile'); load(); };
function openSearch() { $('#searchDialog').showModal(); $('#query').focus(); }
$('#openSearch').onclick = $('#emptyAdd').onclick = openSearch;
let searchTimer = 0, searchSeq = 0, lastQuery = '';
function runSearch(q) {
  if (q === lastQuery) return; lastQuery = q;
  const seq = ++searchSeq;
  if (q.length < 2) { $('#results').classList.remove('loading'); $('#results').innerHTML = '<p class="hint">Vos résultats apparaîtront ici.</p>'; return; }
  $('#results').classList.add('loading'); if (!$('#results .result')) $('#results').innerHTML = '<p class="hint">Recherche en cours…</p>';
  const callback = 'facebSearch' + seq + '_' + Date.now(), script = document.createElement('script');
  const cleanup = () => { clearTimeout(timer); script.remove(); window[callback] = () => {}; setTimeout(() => delete window[callback], 30000); };
  const stale = () => seq !== searchSeq;
  const fail = () => { cleanup(); if (stale()) return; lastQuery = ''; $('#results').classList.remove('loading'); $('#results').innerHTML = '<p class="hint">Recherche indisponible. Réessaie dans un instant.</p>'; };
  const timer = setTimeout(fail, 12000);
  window[callback] = data => { cleanup(); if (stale()) return; $('#results').classList.remove('loading'); if (data.error) { lastQuery = ''; $('#results').textContent = 'Deezer est momentanément indisponible.'; return; } results = (data.data || []).filter(a => a.id && a.title && a.artist?.name); $('#results').innerHTML = results.length ? results.map((a,i) => `<div class="result"><img src="${esc(a.cover_medium || '')}" alt=""><div class="result-info"><strong>${esc(a.title)}</strong><small>${esc(a.artist.name)}</small></div><button data-add="${i}" ${albums.some(x => x.source_id === String(a.id)) ? 'disabled' : ''}>${albums.some(x => x.source_id === String(a.id)) ? 'Ajouté' : '＋ Ajouter'}</button></div>`).join('') : '<p class="hint">Aucun album trouvé. Essaie une autre recherche.</p>'; };
  script.onerror = fail; script.src = 'https://api.deezer.com/search/album?' + new URLSearchParams({q,limit:'20',output:'jsonp',callback}); document.head.append(script);
}
$('#query').addEventListener('input', () => { clearTimeout(searchTimer); searchTimer = setTimeout(() => runSearch($('#query').value.trim()), 300); });
$('#searchForm').onsubmit = e => { e.preventDefault(); clearTimeout(searchTimer); runSearch($('#query').value.trim()); };
function draw() { const candidates = albums.filter(a => !a.listened); if (!candidates.length) { toast('Ajoute des albums à écouter avant le tirage.'); return; } const a = candidates[Math.floor(Math.random() * candidates.length)]; $('#drawResult').innerHTML = `<div class="draw-disc">${a.cover_url ? `<img src="${esc(a.cover_url)}" alt="Pochette de ${esc(a.title)}">` : '<span class="label"></span>'}</div><h3>${esc(a.title)}</h3><p>${esc(a.artist)}</p>`; if (!$('#drawDialog').open) $('#drawDialog').showModal(); }
$('#draw').onclick = $('#redraw').onclick = draw;
load().catch(error => { render(); $('#status').textContent = 'Connexion à Supabase impossible : ' + error.message; });
