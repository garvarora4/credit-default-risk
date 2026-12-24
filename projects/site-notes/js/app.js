'use strict';
const KEY = 'site-notes-v1';
const $ = (q, r = document) => r.querySelector(q);
const main = $('#main');
const wide = matchMedia('(min-width: 960px)');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const cap = (t) => t[0].toUpperCase() + t.slice(1);
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

const fresh = () => ({ view: 'visit', notes: {}, pending: false, offline: false, drafted: false, decisions: {}, undo: [], audit: [], attest: false, sent: null });
let S = load();
/* Things that do not need to survive a reload */
let ui = { sel: null, mode: null, err: '', rec: null, redo: null, msg: '', drafting: false, blocked: false, clip: 0 };

function load() {
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.notes && s.audit) return Object.assign(fresh(), s); } catch (e) { /* storage may be blocked */ }
  return fresh();
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* carry on without it */ } }
function say(t) { const el = $('#say'); el.textContent = ''; setTimeout(() => { el.textContent = t; }, 60); }
const clock = () => new Date().toLocaleTimeString('en-CA', { hour: '2-digit', minute: '2-digit', hour12: false });
function log(who, what, from, to) { S.audit.push({ at: clock(), who, what, from, to }); }

/* ---------- derived ---------- */
const lines = () => draftLines(S);
const needs = (l) => l.crit || l.flag;
const open = (l) => needs(l) && !S.decisions[l.id];
const blocking = () => lines().filter((l) => l.crit && open(l));
const heldBack = () => lines().filter((l) => !l.crit && open(l));
const note = (id) => NOTES.find((n) => n.id === id);
const num = (id) => NOTES.findIndex((n) => n.id === id) + 1;
const nextNote = () => ui.redo ? note(ui.redo) : NOTES.find((n) => !S.notes[n.id]);
const finalText = (l) => { const d = S.decisions[l.id]; return d && d.text ? d.text : l.text; };
const inReport = (l) => { const d = S.decisions[l.id]; if (d) return !['removed', 'nothing'].includes(d.type); return !needs(l); };
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

function sentences(n) {
  const st = S.notes[n.id] || {};
  return (st.redo && n.redo ? n.redo : n.say).map(([t, x]) => [t, x]);
}
function voice(n, x) {
  const st = S.notes[n.id] || {};
  return esc(x)
    .replace('{depth}', st.answer ? `<span class="fixed">${st.answer}</span>` : '<span class="fuzzy">fifteen or fifty</span>')
    .replace('{width}', st.redo ? '<span class="fixed">0.3</span>' : '<span class="fuzzy">(fan noise)</span>');
}

/* ---------- shell ---------- */
function shell() {
  const steps = [['visit', 'Visit'], ['review', 'Check'], ['sign', 'Sign']];
  const cur = S.view === 'sent' ? 'sign' : S.view;
  $('#steps').innerHTML = steps.map(([v, t], i) => {
    const off = (v !== 'visit' && !S.drafted) || (S.sent && v !== 'sign');
    return `<li><button type="button" data-act="go" data-v="${v}" data-k="go-${v}" ${cur === v ? 'aria-current="step"' : ''} ${off ? 'disabled' : ''}><span aria-hidden="true">${i + 1}</span> ${t}</button></li>`;
  }).join('');
  const b = $('#signal');
  b.classList.toggle('off', S.offline);
  b.setAttribute('aria-pressed', S.offline);
  b.innerHTML = S.offline ? '<i></i>Offline <u>Reconnect</u>' : '<i></i>Online <u>Try offline</u>';
  b.setAttribute('aria-label', S.offline ? 'Offline. Reconnect (simulated)' : 'Online. Try offline (simulated)');
}
function render(focus) {
  const key = focus || (document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.k : null);
  save(); shell();
  main.className = 'v-' + S.view;
  main.innerHTML = { visit: vVisit, review: vReview, sign: vSign, sent: vSent }[S.view]();
  if (key) { const el = document.querySelector(`[data-k="${key}"]`); if (el) el.focus({ preventScroll: !focus }); }
}
function go(v) {
  stopRec(true); S.view = v; ui.sel = null; ui.mode = null; ui.err = ''; ui.blocked = false; ui.msg = '';
  render('title'); scrollTo(0, 0);
}

/* ---------- 1. visit ---------- */
function vVisit() {
  const got = NOTES.filter((n) => S.notes[n.id]);
  const nx = nextNote();
  const r = ui.rec;
  const stop = nx ? `<p class="stop">${ui.redo ? 'Recording again' : `Stop ${num(nx.id)} of ${NOTES.length}`}</p><h2 class="place">${esc(nx.place)}</h2>`
    : `<h2 class="place">Every stop is recorded</h2><p>There are no more sample notes. Draft the report when you are ready.</p>`;
  const recorder = `
  <section class="rec ${r ? 'live' : ''}" aria-label="Recorder">
    ${stop}
    ${nx ? `
    <div class="meter"><span class="time" id="time">${r ? mmss(r.t) : '0:00'}</span><div class="bars" id="bars" aria-hidden="true">${'<i></i>'.repeat(26)}</div></div>
    <p class="level" id="level">${r ? 'Sound level is good.' : 'Not recording.'}</p>
    <div class="heard" id="heard">${r ? '' : `<p class="empty">Press record and talk. Your words show up here.</p>`}</div>
    <div class="controls">
      <button type="button" class="recbtn" data-act="rec" data-k="rec">${r ? '<b class="sq"></b>Stop' : '<b class="dot"></b>Record'}</button>
      ${ui.redo ? (r ? '' : '<button type="button" class="btn" data-act="redo-cancel" data-k="photo">Cancel</button>')
      : `<button type="button" class="btn" data-act="photo" data-k="photo" aria-pressed="${S.pending}">${S.pending ? 'Photo added' : 'Take photo'}</button>`}
    </div>
    ${S.pending && !ui.redo ? `<div class="shot">${PHOTO[nx.photo]}<span>Goes with this note. Drawn stand-in for a photo.</span></div>` : ''}` : ''}
    ${ui.msg ? `<p class="msg" id="msg">${ui.msg}</p>` : ''}
    ${ui.last && !r && !ui.redo && S.notes[ui.last] ? askFor(note(ui.last)) : ''}
  </section>`;
  const why = !got.length ? 'Record at least one note first.' : S.offline ? 'Drafting needs a connection. Your notes are safe on this phone until then.' : r ? 'Stop recording first.' : '';
  return `
  <div class="cols">
    <div class="lead"><h1 tabindex="-1" data-k="title">${esc(VISIT.title)}</h1>
      <p>${VISIT.site}. For ${VISIT.client}</p></div>
    ${recorder}
    <section class="notes" aria-labelledby="nh">
      <div class="row"><h2 id="nh">Notes${got.length ? ` (${got.length})` : ''}</h2>
      ${got.length ? '<button type="button" class="link" data-act="reset" data-k="reset">Start over</button>' : ''}</div>
      ${got.length ? `<ol class="list">${got.map(noteItem).reverse().join('')}</ol>` : `
      <div class="blank"><p>No notes yet. Walk the site and record one note at each stop.</p>
      <button type="button" class="btn" data-act="sample" data-k="sample">Load the finished sample visit</button></div>`}
      ${got.length && got.length < NOTES.length && !r ? '<button type="button" class="link" data-act="sample" data-k="sample">Fill in the other sample notes</button>' : ''}
      <div class="draft">
        <button type="button" class="btn big" data-act="draft" data-k="draft" aria-disabled="${!!why}" ${why ? 'aria-describedby="dwhy"' : ''}>${ui.drafting ? 'Drafting...' : S.drafted ? 'Back to the draft' : 'Draft the report'}</button>
        ${why ? `<p id="dwhy" class="hint">${why}</p>` : ''}
      </div>
    </section>
  </div>`;
}
function askFor(n) {
  const st = S.notes[n.id];
  let ask = '';
  if (n.id === 'n2' && !st.answer && !st.later) ask = askBox('Two numbers fit here. Which did you say?', [['answer', '15', '15 mm'], ['answer', '50', '50 mm'], ['later', 'n2', 'Ask me later']]);
  if (n.noisy && !st.redo && !st.later) ask = askBox('A fan covered the crack width. Record it again while you are here?', [['redo', 'n3', 'Record again'], ['later', 'n3', 'Leave it']]);
  if (n.silent && !st.redo && !st.later) ask = askBox('No speech in this note. The microphone may have been covered.', [['redo', 'n6', 'Record again'], ['later', 'n6', 'Leave it']]);
  return ask;
}
function noteItem(n) {
  const st = S.notes[n.id], ask = ui.last === n.id ? '' : askFor(n); /* the newest question sits under the recorder */
  const txt = sentences(n).map(([, x]) => voice(n, x)).join(' ');
  return `<li class="note"><div class="meta"><b>${num(n.id)}. ${esc(n.place)}</b><span>${n.at}, ${mmss(n.len)}</span></div>
    <div class="body">${st.photo ? `<div class="thumb" role="img" aria-label="Photo: ${n.alt}">${PHOTO[n.photo]}</div>` : ''}
    <p>${txt || '<span class="fuzzy">No speech found.</span>'}</p></div>${ui.rec ? '' : ask}
    <p class="sync ${st.synced ? '' : 'wait'}">${st.synced ? 'Uploaded' : 'Saved on this phone. Uploads when you are back online.'}</p></li>`;
}
const askBox = (q, bs) => `<div class="ask"><p>${q}</p><div class="btns">${bs.map(([a, v, t]) => `<button type="button" class="btn small" data-act="${a}" data-v="${v}" data-k="${a}-${v}">${t}</button>`).join('')}</div></div>`;

function startRec() {
  const n = nextNote(); if (!n) return;
  const src = ui.redo && n.redo ? n.redo : n.say;
  const words = src.flatMap(([, x]) => x.split(/ (?![^{]*})/));
  ui.msg = ''; ui.rec = { n, words, i: 0, t: 0, timer: 0 };
  render('rec');
  say('Recording. ' + n.place);
  ui.rec.timer = setInterval(tick, 150);
}
function tick() {
  const r = ui.rec; if (!r) return;
  r.t += 0.15;
  const quiet = r.n.silent && !ui.redo, noisy = r.n.noisy && !ui.redo;
  if (r.t > 0.4 && r.i < r.words.length) r.i++;
  $('#time').textContent = mmss(r.t);
  const talking = r.i > 0 && r.i < r.words.length;
  if (!calm.matches) $('#bars').querySelectorAll('i').forEach((b, k) => {
    const h = quiet ? 0.06 : talking ? 0.15 + Math.abs(Math.sin(r.t * 7 + k * 1.7)) * 0.75 : noisy ? 0.5 + (k % 3) * 0.12 : 0.1;
    b.style.transform = `scaleY(${h.toFixed(2)})`;
  });
  const lv = $('#level');
  const t = quiet && r.t > 1.4 ? 'No sound is coming in. Is the microphone covered?' : noisy && r.i > 12 ? 'Loud background noise. Move away from the fan if you can.' : r.i >= r.words.length && !quiet ? 'Listening. Press stop when you are done.' : 'Sound level is good.';
  if (lv.textContent !== t) { lv.textContent = t; const bad = /No sound|Loud/.test(t); lv.classList.toggle('bad', bad); if (bad) say(t); }
  if (r.i) $('#heard').innerHTML = '<p>' + r.words.slice(0, r.i).map((w) => w === '{width}' && ui.redo ? '0.3' : w.replace('{depth}', '<span class="fuzzy">fifteen or fifty</span>').replace('{width}', '<span class="fuzzy">(fan noise)</span>')).join(' ') + '</p>';
}
function stopRec(silent) {
  const r = ui.rec; if (!r) return;
  clearInterval(r.timer); ui.rec = null;
  if (silent) return;
  const n = r.n, quiet = n.silent && !ui.redo;
  if ((!quiet && r.i < 3) || (quiet && r.t < 1.2)) {
    ui.msg = 'That was too short, so nothing was saved. Press record, talk, then press stop.';
    render('rec'); say(ui.msg); return;
  }
  const cut = r.i < r.words.length;
  if (ui.redo) {
    Object.assign(S.notes[n.id], { redo: true, synced: !S.offline });
    clearFor(n.id); log(VISIT.engineer, `Recorded note ${num(n.id)} again on site`);
  } else {
    S.notes[n.id] = { photo: S.pending, synced: !S.offline }; S.pending = false;
  }
  ui.redo = null; ui.last = n.id;
  ui.msg = `Note ${num(n.id)} saved${S.offline ? ' on this phone' : ''}.${cut ? ' You stopped early, so the prototype filled in the rest of the sample.' : ''}`;
  render(nextNote() ? 'rec' : 'draft');
  const q = $('.rec .ask p'); say(ui.msg + (q ? ' ' + q.textContent : ''));
}
/* A changed note makes earlier decisions about it out of date */
function clearFor(id) {
  const map = { n2: 'depth', n3: 'width', n6: 'door' };
  delete S.decisions[map[id]]; S.undo = S.undo.filter((u) => u.id !== map[id]); S.attest = false;
}

/* ---------- 2. review ---------- */
function tape() {
  const c = lines().filter((l) => l.crit), done = c.filter((l) => !open(l)).length, soft = heldBack().length;
  const pct = c.length ? done / c.length * 100 : 0;
  return `<div class="tapebox"><div class="tape" role="img" aria-label="${done} of ${c.length} must-check lines done">
    <div class="pull" style="width:${pct}%"></div>
    <div class="marks" aria-hidden="true">${c.map((_, i) => `<span class="${i < done ? 'in' : ''}">${i + 1}</span>`).join('')}</div></div>
    <p><b>${done} of ${c.length}</b> must-check lines done.${soft ? ` ${plural(soft, 'unsure line')} left.` : ''}</p></div>`;
}
const TAGS = { accepted: 'Accepted', edited: 'Edited', removed: 'Removed', chosen: 'Confirmed', kept: 'Kept by you', nothing: 'Nothing to add', wrote: 'Written by you' };
function vReview() {
  const L = lines(); let sec = '', html = '';
  L.forEach((l) => {
    if (l.sec !== sec) { html += `${sec ? '</ul>' : ''}<h2>${l.sec}</h2><ul>`; sec = l.sec; }
    const d = S.decisions[l.id], on = ui.sel === l.id;
    const tag = d ? `<span class="tag done">${TAGS[d.type]}</span>` : `${l.crit ? '<span class="tag must">Must check</span>' : ''}${l.flag ? '<span class="tag unsure">Unsure</span>' : ''}`;
    const gone = d && ['removed', 'nothing'].includes(d.type);
    html += `<li class="${on ? 'on' : ''}"><button type="button" class="line" data-act="pick" data-v="${l.id}" data-k="line-${l.id}" aria-expanded="${on}">
      <span class="tags">${tag}</span><span class="txt ${gone ? 'gone' : ''} ${l.missing && !d ? 'none' : ''}"><span class="${l.flag && !d ? 'hi' : ''}">${gap(esc(finalText(l)))}</span></span></button>
      ${on && !wide.matches ? panel(l) : ''}</li>`;
  });
  const cur = L.find((l) => l.id === ui.sel), left = L.filter(open);
  return `
  <div class="rtop"><div><h1 tabindex="-1" data-k="title">Check the draft</h1>
    <p>Select any line to see the words it came from.</p></div>
    ${tape()}
    <div class="btns"><button type="button" class="btn small" data-act="undo" data-k="undo" ${S.undo.length ? '' : 'disabled'}>Undo last change</button>
    ${left.length ? `<button type="button" class="btn small dark" data-act="next" data-k="next">Next to check</button>` : `<button type="button" class="btn small dark" data-act="go" data-v="sign" data-k="next">Go to sign-off</button>`}</div>
  </div>
  <div class="desk">
    <article class="paper" aria-label="Draft report">
      <header><p class="rt">${VISIT.title}</p><p>${VISIT.site}<br>Prepared for ${VISIT.client}, visit on ${VISIT.date}</p></header>
      ${html}</ul></article>
    ${wide.matches ? `<aside aria-label="Source and decision">${cur ? panel(cur) : `
      <div class="panel idle"><h2>Nothing selected</h2><p>Pick a line in the report. Its source shows up here, with the recording time and the photo.</p>
      <dl><dt><span class="tag must">Must check</span></dt><dd>Safety depends on it. You check it even when the draft looks sure.</dd>
      <dt><span class="tag unsure">Unsure</span></dt><dd>The draft may not match what you said.</dd></dl></div>`}</aside>` : ''}
  </div>`;
}
const gap = (t) => t.replace('[not heard]', '<span class="gapx">[not heard]</span>');

function panel(l) {
  const d = S.decisions[l.id];
  const ref = l.src || l.near, n = ref && note(ref[0]), st = n && S.notes[n.id];
  let source;
  const quote = () => {
    const ss = sentences(n), first = ref[1].length ? ss[ref[1][0]][0] : 0;
    return `<p class="when">Note ${num(n.id)}, ${n.place}. ${VISIT.date}, ${n.at}${ref[1].length ? `, ${mmss(first)}&nbsp;into&nbsp;the&nbsp;note` : ''}</p>
    ${ss.length ? `<blockquote id="quote">${ss.map(([, x], i) => `<span class="${ref[1].includes(i) ? 'hit' : ''}">${voice(n, x)}</span>`).join(' ')}</blockquote>
    <button type="button" class="link" data-act="play" data-k="play">Play this part</button> <span class="hint" id="playmsg"></span>` : `<blockquote class="mute">${mmss(n.len)} with no speech</blockquote>`}`;
  };
  if (l.src) source = quote();
  else source = `<p class="nosrc">No source found</p>${l.near ? `<p class="hint">The closest thing you said:</p>${quote()}` : '<p class="hint">Nothing in your notes matches this line.</p>'}`;
  const photo = st && st.photo ? `<figure><div role="img" aria-label="Photo: ${n.alt}">${PHOTO[n.photo]}</div></figure>` : n ? '<p class="hint">No photo with this note.</p>' : '';
  const why = l.flag && !d ? `<div class="why"><h3>${FLAG_NAMES[l.flag]}</h3><p>${l.why}</p></div>`
    : l.crit && !d ? `<div class="why plain"><h3>Must check</h3><p>${l.ok ? l.ok + ' ' : 'The draft matches your note. '}Someone could get hurt if this line is wrong, so it still needs your eyes.</p></div>` : '';
  return `<div class="panel" id="panel"><h2 tabindex="-1" data-k="panel">Where this came from</h2>
    ${source}${photo}${why}<div class="act">${d ? decided(l, d) : controls(l)}</div></div>`;
}
function decided(l, d) {
  const left = lines().some(open);
  return `<div class="decided"><h3>${TAGS[d.type]}</h3>${d.text && d.text !== l.text ? `<p>${l.missing ? 'You wrote: ' : 'Draft said: '}<q>${esc(l.missing ? d.text : l.text)}</q></p>` : ''}${d.reason ? `<p>Your reason: ${esc(d.reason)}</p>` : ''}
    <div class="btns">${left ? '<button type="button" class="btn dark" data-act="next" data-k="pnext">Next to check</button>' : '<button type="button" class="btn dark" data-act="go" data-v="sign" data-k="pnext">Go to sign-off</button>'}
    <button type="button" class="btn" data-act="undo-one" data-v="${l.id}" data-k="undo-one">Undo</button></div></div>`;
}
function controls(l) {
  const err = ui.err ? `<p class="err" id="err" role="alert">${ui.err}</p>` : '';
  const ds = ui.err ? 'aria-describedby="err" aria-invalid="true"' : '';
  if (ui.mode === 'edit') return `<form class="edit" data-form="edit"><label for="ed">${l.missing ? 'What should the report say?' : 'Edit the line'}</label>
    <textarea id="ed" rows="4" data-k="ed" ${ds}>${esc(ui.draft !== undefined ? ui.draft : l.missing ? '' : l.text)}</textarea>${err}
    <div class="btns"><button class="btn dark" data-k="save">Save line</button><button type="button" class="btn" data-act="cancel" data-k="cancel">Cancel</button></div></form>`;
  if (ui.mode === 'reason') return `<form class="edit" data-form="reason"><label for="rs">Why should this safety line come out?</label>
    <p class="hint">You did say this on site. Your reason goes in the audit trail.</p>
    <input id="rs" data-k="rs" autocomplete="off" ${ds} value="${esc(ui.draft || '')}">${err}
    <div class="btns"><button class="btn dark" data-k="save">Remove line</button><button type="button" class="btn" data-act="cancel" data-k="cancel">Cancel</button></div></form>`;
  const b = (a, t, c = '', v = '') => `<button type="button" class="btn ${c}" data-act="${a}" data-v="${v}" data-k="${a}${v}">${t}</button>`;
  if (l.missing) return `<div class="btns">${b('edit', 'Write a line', 'dark')}${b('nothing', 'Nothing to add')}</div>`;
  if (l.choices) return `<p class="q" id="q">Which is right?</p><div class="btns" role="group" aria-labelledby="q">${l.choices.map((c) => b('choose', c + ' mm', 'pickn', c)).join('')}${b('edit', 'Edit')}${b('remove', 'Remove')}</div>`;
  if (l.blank) return `<div class="btns">${b('edit', 'Fill in the gap', 'dark')}${b('remove', 'Remove')}</div>`;
  if (l.flag === 'unsupported') return `<div class="btns">${b('remove', 'Remove', 'dark')}${b('edit', 'Edit')}${b('keep', 'Keep it, on my word')}</div>`;
  if (!needs(l)) return `<p class="hint">This line matches your note. You can still change it.</p><div class="btns">${b('edit', 'Edit')}${b('remove', 'Remove')}</div>`;
  return `<div class="btns">${b('accept', 'Accept', 'dark')}${b('edit', 'Edit')}${b('remove', 'Remove')}</div>`;
}
function decide(l, type, text, reason) {
  S.undo.push({ id: l.id, prev: S.decisions[l.id] || null });
  S.decisions[l.id] = { type, text, reason };
  S.attest = false; ui.mode = null; ui.err = ''; ui.draft = undefined; ui.blocked = false;
  const verb = { accepted: 'Accepted', edited: 'Edited', removed: 'Removed', chosen: 'Confirmed', kept: 'Kept without a source', nothing: 'Marked nothing to add', wrote: 'Wrote a line' }[type];
  log(VISIT.engineer, verb + (reason ? `. Reason: ${reason}` : ''), l.missing ? `Note ${num(l.src[0])}, no speech` : l.text, text && text !== l.text ? text : '');
  const left = blocking().length;
  render('pnext'); reveal();
  say(`${verb}. ${left ? plural(left, 'must-check line') + ' left.' : 'Every must-check line is done.'}`);
}
function undo(id) {
  let i = S.undo.length - 1;
  if (id) while (i >= 0 && S.undo[i].id !== id) i--;
  if (i < 0) return;
  const [u] = S.undo.splice(i, 1);
  if (u.prev) S.decisions[u.id] = u.prev; else delete S.decisions[u.id];
  S.attest = false;
  const l = lines().find((x) => x.id === u.id);
  log(VISIT.engineer, 'Undid the last change to this line', l ? l.text : '');
  ui.sel = u.id; ui.mode = null; ui.err = ''; ui.draft = undefined;
  render('panel'); reveal(); say('Change undone. The line needs a check again.');
}
function pick(id, focus = 'panel') {
  ui.sel = id; ui.mode = null; ui.err = ''; ui.draft = undefined; clearTimeout(ui.clip);
  render(id ? focus : 'title'); reveal();
}
/* Keep the chosen line and its panel on screen */
function reveal() {
  if (!ui.sel) return;
  const li = $('.paper li.on'); if (!li) return;
  const top = wide.matches ? 150 : $('.rtop').getBoundingClientRect().height - 36, r = li.getBoundingClientRect();
  if (r.top < top || r.top > innerHeight * (wide.matches ? 0.8 : 0.45)) scrollTo({ top: scrollY + r.top - top, behavior: calm.matches ? 'auto' : 'smooth' });
}
function nextOpen() {
  const L = lines(), at = L.findIndex((l) => l.id === ui.sel);
  const l = L.slice(at + 1).concat(L.slice(0, at + 1)).find(open);
  if (l) pick(l.id);
}
function play() {
  clearTimeout(ui.clip);
  const q = $('#quote'), msg = $('#playmsg'); if (!q) return;
  q.classList.remove('playing'); void q.offsetWidth; q.classList.add('playing');
  msg.textContent = 'Playing. The prototype has no sound.';
  ui.clip = setTimeout(() => { q.classList.remove('playing'); if (msg.isConnected) msg.textContent = 'Finished. The prototype has no sound.'; }, 2600);
}

/* ---------- 3. sign-off ---------- */
function reportHtml(L) {
  let sec = '', h = '';
  L.filter(inReport).forEach((l) => { if (l.sec !== sec) { h += `${sec ? '</ul>' : ''}<h3>${l.sec}</h3><ul>`; sec = l.sec; } h += `<li>${gap(esc(finalText(l)))}</li>`; });
  return h ? h + '</ul>' : '<p>The report has no lines in it.</p>';
}
function vSign() {
  const L = lines(), crit = L.filter((l) => l.crit), bl = blocking(), held = heldBack(), emptyRep = !L.some(inReport);
  return `
  <div class="signwrap">
  <div><h1 tabindex="-1" data-k="title">${bl.length ? `${plural(bl.length, 'line')} to check before you sign` : 'Ready for your signature'}</h1>
  ${ui.blocked && bl.length ? `<div class="stopbox" role="alert" tabindex="-1" data-k="stopbox"><b>Not sent.</b> ${plural(bl.length, 'must-check line')} ${bl.length === 1 ? 'is' : 'are'} still open. Open each one below, then come back.</div>` : ''}
  ${tape()}
  <h2>Must check</h2>
  <ul class="checks">${crit.map((l) => { const d = S.decisions[l.id]; return `<li class="${d ? 'ok' : ''}"><span class="tag ${d ? 'done' : 'must'}">${d ? TAGS[d.type] : 'Open'}</span><span class="${d && ['removed', 'nothing'].includes(d.type) ? 'gone' : ''}">${gap(esc(finalText(l)))}</span><button type="button" class="link" data-act="open" data-v="${l.id}" data-k="open-${l.id}" aria-label="${d ? 'See' : 'Check'}: ${esc(finalText(l))}">${d ? 'See' : 'Check'}</button></li>`; }).join('')}</ul>
  <h2>Unsure lines you have not checked</h2>
  ${held.length ? `<p>These stay out of the report unless you check them. The audit trail lists them.</p><ul class="checks">${held.map((l) => `<li><span class="tag unsure">Left out</span><span>${esc(l.text)}</span><button type="button" class="link" data-act="open" data-v="${l.id}" data-k="open-${l.id}" aria-label="Check: ${esc(l.text)}">Check</button></li>`).join('')}</ul>` : '<p>None. You have been through all of them.</p>'}
  </div>
  <section class="signbox" aria-labelledby="sh"><h2 id="sh">Sign and send</h2>
    <p>To ${VISIT.contact}, ${VISIT.client}</p>
    ${bl.length ? '' : `<details><summary data-k="sum">Read the report as it will be sent</summary><div class="final">${reportHtml(L)}</div></details>`}
    <label class="tick"><input type="checkbox" id="attest" data-k="attest" ${S.attest ? 'checked' : ''} ${bl.length ? 'disabled' : ''}><span>I have read this report and I take responsibility for it.</span></label>
    <button type="button" class="btn big" data-act="send" data-k="send" aria-disabled="${!!(bl.length || !S.attest || emptyRep)}" aria-describedby="swhy">Sign and send</button>
    <p class="hint" id="swhy">${bl.length ? `Opens when all ${crit.length} must-check lines are done.` : emptyRep ? 'The report is empty. Keep or write at least one line.' : !S.attest ? 'Tick the box first.' : S.offline ? 'You are offline. It will be signed now and sent when you reconnect.' : `Signing as ${VISIT.engineer}`}</p>
  </section></div>`;
}
function send() {
  const bl = blocking();
  if (bl.length) { ui.blocked = true; render('stopbox'); scrollTo({ top: 0 }); return; }
  if (!lines().some(inReport)) { say('The report is empty.'); return; }
  if (!S.attest) { $('#attest').focus(); say('Tick the box first.'); return; }
  heldBack().forEach((l) => log('Site Notes', 'Left out, not checked', l.text));
  log(VISIT.engineer, 'Signed the report');
  S.sent = { at: clock(), queued: S.offline };
  log('Site Notes', S.offline ? 'Waiting for a connection to send' : `Sent to ${VISIT.contact}`);
  go('sent'); say(S.offline ? 'Signed. Waiting to send.' : 'Signed and sent.');
}
function vSent() {
  const L = lines(), out = L.filter((l) => !inReport(l));
  return `<div class="sentwrap">
  <div class="stamp ${S.sent.queued ? 'wait' : ''}"><h1 tabindex="-1" data-k="title">${S.sent.queued ? 'Signed, waiting to send' : 'Signed and sent'}</h1>
  <p>${S.sent.queued ? `Saved on this phone. It goes to ${VISIT.contact} when you reconnect.` : `Sent to ${VISIT.contact} at ${VISIT.client}, ${S.sent.at} today.`} Signed by ${VISIT.engineer}</p></div>
  <div class="sentcols"><section><h2>Audit trail</h2>
  <ol class="audit">${S.audit.map((a) => `<li><span class="at">${a.at}</span><div><b>${esc(a.what)}</b> <span class="who">${esc(a.who)}</span>${a.from ? `<p>${a.to ? 'Before: ' : ''}${esc(a.from)}</p>` : ''}${a.to ? `<p>After: ${esc(a.to)}</p>` : ''}</div></li>`).join('')}</ol></section>
  <section class="paper final"><h2>The report as ${S.sent.queued ? 'signed' : 'sent'}</h2>${reportHtml(L)}
  ${out.length ? `<p class="hint">${plural(out.length, 'draft line')} did not go in. The audit trail says why.</p>` : ''}</section></div>
  <button type="button" class="btn" data-act="reset" data-k="reset">Start a new visit</button>
  <p class="hint">Nothing was really sent. This is a prototype.</p></div>`;
}

/* ---------- actions ---------- */
const cur = () => lines().find((l) => l.id === ui.sel);
const ACT = {
  go: (v) => go(S.sent ? 'sent' : v),
  signal() {
    S.offline = !S.offline; let m = 'You are offline. Notes are saved on this phone.';
    if (!S.offline) {
      const w = Object.values(S.notes).filter((n) => !n.synced); w.forEach((n) => { n.synced = true; });
      m = w.length ? `Back online. ${plural(w.length, 'note')} uploaded.` : 'Back online.';
      if (S.sent && S.sent.queued) { S.sent = { at: clock(), queued: false }; log('Site Notes', `Back online. Sent to ${VISIT.contact}`); m = 'Back online. The report was sent.'; }
    }
    if (ui.rec) { save(); shell(); } else { if (S.view === 'visit') ui.msg = m; render(); }
    say(m);
  },
  rec: () => ui.rec ? stopRec() : startRec(),
  photo() {
    S.pending = !S.pending; save();
    if (ui.rec) { const b = $('[data-act=photo]'); b.textContent = S.pending ? 'Photo added' : 'Take photo'; b.setAttribute('aria-pressed', S.pending); } else render('photo');
    say(S.pending ? 'Photo added to this note.' : 'Photo removed.');
  },
  sample() {
    stopRec(true); ui.redo = null; ui.last = null; NOTES.forEach((n) => { if (!S.notes[n.id]) S.notes[n.id] = { photo: true, synced: !S.offline }; });
    S.pending = false; ui.msg = 'Sample visit loaded.'; render('draft'); say('Sample visit loaded. 6 notes.');
  },
  answer(v) { S.notes.n2.answer = v; clearFor('n2'); log(VISIT.engineer, `Confirmed ${v} mm on site`, 'Note 2, heard as fifteen or fifty'); render(nextNote() ? 'rec' : 'draft'); say(`${v} millimetres confirmed.`); },
  later(v) { S.notes[v].later = true; render(nextNote() ? 'rec' : 'draft'); say('Left for the check step.'); },
  redo(v) { ui.redo = v; ui.msg = ''; render('rec'); scrollTo(0, 0); },
  'redo-cancel'() { ui.redo = null; render(nextNote() ? 'rec' : 'draft'); },
  draft() {
    const no = !Object.keys(S.notes).length ? 'Record at least one note first.' : S.offline ? 'Drafting needs a connection.' : ui.rec ? 'Stop recording first.' : '';
    if (no) { say(no); return; }
    if (ui.drafting) return;
    if (S.drafted) { go('review'); return; }
    ui.drafting = true; render('draft'); say('Drafting the report.');
    setTimeout(() => {
      ui.drafting = false; S.drafted = true;
      log('Site Notes', `Draft written from ${plural(Object.keys(S.notes).length, 'note')}. Drafting model: sample 0.1`);
      go('review'); say('Draft ready to check.');
    }, 900);
  },
  reset() { if (Object.keys(S.notes).length && !S.sent && !confirm('Start over? This clears every note and decision in the prototype.')) return; stopRec(true); S = fresh(); ui = { sel: null, mode: null, err: '', rec: null, redo: null, msg: '' }; render('title'); scrollTo(0, 0); },
  pick: (v) => ui.sel === v && !wide.matches ? (ui.sel = null, render('line-' + v)) : pick(v),
  next: nextOpen, undo: () => undo(), 'undo-one': (v) => undo(v), play,
  open(v) { S.view = 'review'; ui.blocked = false; pick(v); },
  accept: () => decide(cur(), 'accepted'),
  keep: () => decide(cur(), 'kept'),
  nothing: () => decide(cur(), 'nothing'),
  choose: (v) => decide(cur(), 'chosen', cur().write(v)),
  remove() { const l = cur(); if (l.crit && l.src && !l.blank) { ui.mode = 'reason'; ui.err = ''; render('rs'); } else decide(l, 'removed'); },
  edit() {
    ui.mode = 'edit'; ui.err = ''; render('ed'); const t = $('#ed'), i = t.value.indexOf('[not heard]');
    if (i >= 0) t.setSelectionRange(i, i + 11); else t.setSelectionRange(t.value.length, t.value.length);
  },
  cancel() { ui.mode = null; ui.err = ''; ui.draft = undefined; render('panel'); },
  send
};
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-act]'); if (b && !b.disabled) ACT[b.dataset.act](b.dataset.v);
});
document.addEventListener('change', (e) => { if (e.target.id === 'attest') { S.attest = e.target.checked; render('attest'); } });
document.addEventListener('submit', (e) => {
  e.preventDefault(); const l = cur(), f = e.target.dataset.form;
  const v = $(f === 'edit' ? '#ed' : '#rs').value.trim();
  const fail = (m) => { ui.err = m; ui.draft = v; render(f === 'edit' ? 'ed' : 'rs'); };
  if (f === 'reason') return v ? decide(l, 'removed', undefined, v) : fail('Write a short reason, or press Cancel.');
  if (!v) return fail(l.missing ? 'Write a line, or cancel and choose Nothing to add.' : 'The line is empty. Cancel and choose Remove to take it out.');
  if (/\[|\]/.test(v)) return fail('There is still a gap in this line. Replace [not heard] with the width.');
  if (v === l.text) return fail(needs(l) ? 'Nothing changed yet. Edit the text, or cancel and pick another option.' : 'Nothing changed yet.');
  decide(l, l.missing ? 'wrote' : 'edited', v);
});
document.addEventListener('keydown', (e) => {
  const typing = /TEXTAREA|INPUT/.test(e.target.tagName) && e.target.type !== 'checkbox';
  if ((e.ctrlKey || e.metaKey) && e.key === 'z' && !e.shiftKey && !typing && S.view === 'review') { e.preventDefault(); undo(); }
  if (e.key === 'Escape' && S.view === 'review' && ui.sel) { if (ui.mode) ACT.cancel(); else { const id = ui.sel; if (!wide.matches) ui.sel = null; render('line-' + id); } }
});
wide.addEventListener('change', () => { if (!ui.rec) { const t = $('#ed') || $('#rs'); if (t) ui.draft = t.value; render(); } });
if (S.view === 'sent' && !S.sent) S.view = 'visit';
render();
