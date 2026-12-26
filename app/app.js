{
const $ = function (id) { return document.getElementById(id); };
const app = $('app');
const esc = function (s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
};

// Championship ring drawing, reused for the logo and earned rings.
let uid = 0;
const ring = function (gem, label) {
  const i = uid++;
  return '<svg viewBox="0 0 120 120" role="img" aria-label="' + esc(label || 'Ring') + '">' +
    '<defs><linearGradient id="rg' + i + '" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e9fcff"/><stop offset=".3" stop-color="#62d9ff"/><stop offset=".6" stop-color="#0a74da"/><stop offset="1" stop-color="#022a5e"/></linearGradient>' +
    '<radialGradient id="rm' + i + '" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fff" stop-opacity=".85"/><stop offset=".25" stop-color="#3fd6ff"/><stop offset="1" stop-color="#000" stop-opacity=".55"/></radialGradient></defs>' +
    '<circle cx="60" cy="74" r="32" fill="none" stroke="url(#rg' + i + ')" stroke-width="13"/>' +
    '<path d="M30 30 Q60 14 90 30 L94 52 Q60 66 26 52 Z" fill="url(#rg' + i + ')" stroke="#021f45" stroke-width="1.5"/>' +
    '<circle cx="60" cy="39" r="13" fill="url(#rm' + i + ')" stroke="#b5f6ff" stroke-width="2.5"/></svg>';
};
const GEM = { nfl: '#2a5bd7', ncaam: '#0d8a7a', ncaaw: '#c2185b' };
document.querySelectorAll('.lr').forEach(function (e) { e.innerHTML = '<img src="icons/logo.svg" alt="Grizzly Sports logo">'; });
if (!Store.demo) $('demo-pill').hidden = true;
else $('tab-admin').textContent = 'Simulator';

// ---------- UI state ----------
const hot = window.claude && window.claude.hot;
const ui = Object.assign({ view: 'home', tid: 'nfl', sec: {}, mode: 'picks', who: '', lid: null }, (hot && hot.data) || {});
try { Object.assign(ui, JSON.parse(localStorage.getItem('rings-ui') || '{}')); } catch (e) { /* ignore */ }
const keep = function () {
  try { localStorage.setItem('rings-ui', JSON.stringify(ui)); } catch (e) { /* ignore */ }
  if (hot && hot.snapshot) hot.snapshot(function () { return ui; });
};
let armReset = false;

// ---------- helpers ----------
const statusOf = function (t) {
  if (Bracket.finalResult(t)) return '<span class="pill final">Final</span>';
  if (t.locked) return '<span class="pill lock">Picks locked</span>';
  return '<span class="pill">Open for picks</span>';
};
const teamName = function (t, x) { return x == null ? '' : t.teams[x].n; };
const MYID = function () { return Store.me().id; };

// Rows for a league table: each member's score per tournament and total.
const standings = function (l) {
  const ts = Store.tournaments();
  const rows = l.members.map(function (id) {
    const p = Store.person(id);
    const per = ts.map(function (t) { return Bracket.score(t, Store.picks(id, t.id), t.results).score; });
    return { id: id, name: p ? p.name : 'Player', per: per, total: per.reduce(function (a, b) { return a + b; }, 0), rings: [] };
  });
  ts.forEach(function (t, i) {
    if (!Bracket.finalResult(t)) return;
    const best = Math.max.apply(null, rows.map(function (r) { return r.per[i]; }));
    if (best > 0) rows.forEach(function (r) { if (r.per[i] === best) r.rings.push(t); });
  });
  rows.sort(function (a, b) { return b.total - a.total || b.rings.length - a.rings.length; });
  return rows;
};

// ---------- views ----------
function home() {
  const ts = Store.tournaments();
  const ask = Store.needsName()
    ? '<div class="panel" style="margin-bottom:20px"><h3>Pick a display name</h3><label for="dn">This is what your leaguemates see on the standings.</label><div class="inrow"><input type="text" id="dn" maxlength="24" placeholder="Bracket Boss" autocomplete="nickname"><button class="btn" type="button" data-act="name">Save</button></div><p class="msg" id="dn-msg"></p></div>' : '';
  return ask + '<div class="intro"><div><h1>Your brackets</h1><p>Pick every game, earn points each round, and win a ring if you top your league when the tournament ends. Later rounds are worth more.</p></div></div>' +
    '<div class="tcards">' + ts.map(function (t) {
      const p = Store.picks(MYID(), t.id), n = Bracket.count(t, p), tot = Bracket.total(t);
      const sc = Bracket.score(t, p, t.results), ch = Bracket.champion(t, p);
      const label = t.locked ? 'View bracket' : (n ? 'Keep picking' : 'Make your picks');
      return '<article class="tc">' +
        '<div class="row" style="justify-content:space-between"><span class="sport">' + esc(t.sport) + '</span>' + statusOf(t) + '</div>' +
        '<h2>' + esc(t.name) + '</h2>' + (t.note ? '<p class="note" style="margin:0">' + esc(t.note) + '</p>' : '') +
        '<div><div class="prog"><i style="width:' + (n / tot * 100) + '%"></i></div><p class="note" style="margin-top:6px">' + n + ' of ' + tot + ' picks made</p></div>' +
        '<div class="kv"><div><b>' + sc.score + '</b><span>Points</span></div><div><b>' + sc.max + '</b><span>Max possible</span></div><div><b>' + sc.correct + '</b><span>Correct</span></div></div>' +
        '<div class="champ">' + ring(GEM[t.id] || '#1747c9', 'Champion pick') + '<span>' + (ch != null ? 'Your champion: ' + esc(teamName(t, ch)) : 'No champion picked yet') + '</span></div>' +
        '<button class="btn ' + (t.locked ? 'line' : '') + '" type="button" data-act="open" data-t="' + t.id + '">' + label + '</button>' +
        '</article>';
    }).join('') + '</div>' +
    '<p class="note">NFL seeds are the current playoff picture, and March Madness uses the latest projected fields. Teams update as the fields are set.</p>' +
    (Store.demo ? '<p class="note">Preview: your picks and leagues are saved in this browser.</p>' : '');
}

function bracketView() {
  const t = Store.tournament(ui.tid);
  if (!t) { ui.view = 'home'; return home(); }
  const mode = ui.mode, who = ui.who;
  const isMe = !who || who === MYID();
  const w = mode === 'results' ? t.results : Store.picks(who, t.id);
  const editable = mode === 'results' || (isMe && !t.locked);
  const A = Bracket.byRound(t, t.results);
  const all = Bracket.games(t, w);
  const sc = Bracket.score(t, w, t.results);
  const ch = Bracket.champion(t, w);
  const n = Bracket.count(t, w), tot = Bracket.total(t);
  const secLabel = ui.sec[t.id] || t.sections[0].label;
  const sec = t.sections.find(function (s) { return s.label === secLabel; }) || t.sections[0];
  const person = Store.person(who);

  let head = '<button class="link" type="button" data-act="back">← Back</button>' +
    '<div class="bh"><div><h1>' + esc(t.name) + '</h1>' +
    '<p class="note" style="font-size:15px">' + (mode === 'results' ? 'Official results' : (isMe ? 'Your bracket' : esc(person ? person.name : 'Player') + '\u2019s bracket')) + ' · ' + statusOf(t) + '</p></div>';
  if (mode === 'results') {
    head += '<div class="row"><button class="btn gold" type="button" data-act="sim">Simulate next round</button><button class="btn line" type="button" data-act="done">Done</button></div>';
  } else if (editable) {
    head += '<div class="row"><button class="btn line" type="button" data-act="fav">Fill with favorites</button><button class="btn line" type="button" data-act="clear">Clear picks</button></div>';
  }
  head += '</div>';

  let banner = '';
  if (mode === 'results') banner = '<div class="banner">You\u2019re entering official results. Tap the team that won each game, and every bracket rescores instantly.</div>';
  else if (isMe && t.locked) banner = '<div class="banner info">Picks are locked for this tournament. Points update as results come in.</div>';
  else if (!isMe) banner = '<div class="banner info">Viewing ' + esc(person ? person.name : 'a player') + '\u2019s picks.</div>';
  if (t.note && mode !== 'results') banner = '<div class="banner info">' + esc(t.note) + '</div>' + banner;
  if (isMe && !t.locked && mode !== 'results' && n === 0) banner += '<div class="banner info">Tap a team to pick it. Winners move on to the next round. Change an early pick and any later picks that depended on it are cleared.</div>';

  const stats = mode === 'results'
    ? '<div class="stats"><div><b>' + n + '/' + tot + '</b><span>Games final</span></div><div class="big"><b>' + (ch != null ? esc(teamName(t, ch)) : '—') + '</b><span>Champion</span></div></div>'
    : '<div class="stats"><div><b>' + n + '/' + tot + '</b><span>Picks</span></div><div class="big"><b>' + sc.score + '</b><span>Points</span></div><div><b>' + sc.max + '</b><span>Max possible</span></div><div><b>' + (ch != null ? esc(teamName(t, ch)) : '—') + '</b><span>Champion pick</span></div></div>';

  const chips = '<div class="chips" role="tablist">' + t.sections.map(function (s) {
    const gs = all.filter(function (g) { return g.sec === s.label; });
    const done = gs.filter(function (g) { return Bracket.winner(g, w) != null; }).length;
    return '<button type="button" role="tab" aria-selected="' + (s === sec) + '" class="' + (s === sec ? 'on' : '') + '" data-act="sec" data-s="' + esc(s.label) + '">' + esc(s.label) + '<small>' + done + '/' + gs.length + '</small></button>';
  }).join('') + '</div>';

  let bye = '';
  if (t.type === 'nfl' && sec.label !== 'Super Bowl') {
    const top = t.teams.find(function (x) { return x.g === sec.label && x.s === 1; });
    bye = '<p class="bye">' + esc(top.n) + ' (1 seed) have a first-round bye and host the lowest remaining seed in the Divisional round.</p>';
  }

  const first = all.filter(function (g) { return g.sec === sec.label && g.r === sec.rounds[0]; }).length;
  const cols = '<div class="cols" id="cols">' + sec.rounds.map(function (r) {
    const gs = all.filter(function (g) { return g.sec === sec.label && g.r === r; });
    return '<section class="col"><h4>' + esc(t.rounds[r]) + '<span>' + t.pts[r] + ' pts each</span></h4>' +
      '<div class="gs" style="min-height:' + (first * 100) + 'px">' + gs.map(function (g) {
        return '<div class="g">' + [g.a, g.b].map(function (x) { return teamRow(t, g, x, w, mode, editable, A); }).join('') + '</div>';
      }).join('') + '</div></section>';
  }).join('') + '</div>';

  const legend = mode === 'results' ? '' :
    '<div class="legend"><span><i style="background:var(--blue)"></i>Your pick</span><span><i style="background:var(--gold)"></i>Correct, points earned</span><span><i style="background:var(--bad)"></i>Wrong or eliminated</span></div>';

  return head + banner + stats + chips + bye + cols + legend;
}

function teamRow(t, g, x, w, mode, editable, A) {
  if (x == null) return '<div class="tm tbd"><span class="sd"></span><span class="nm">' + (g.r === 0 ? '' : 'Winner of earlier game') + '</span><span></span></div>';
  const tm = t.teams[x], picked = Bracket.winner(g, w) === x;
  let cls = picked ? 'pk' : '', tail = '';
  if (mode === 'results') {
    if (picked) tail = '<span class="ch">Won</span>';
  } else if (picked) {
    const s = Bracket.status(t, x, g.r, t.results, A);
    if (s === 'ok') { cls += ' ok'; tail = '<span class="ch">+' + t.pts[g.r] + '</span>'; }
    if (s === 'bad') cls += ' bad';
  } else if (A.elim[x] && !A.sets[g.r][x]) {
    cls += ' bad';
  }
  const inner = '<span class="sd">' + tm.s + '</span><span class="nm">' + esc(tm.n) + (tm.r ? ' <small>' + esc(tm.r) + '</small>' : '') + '</span>' + (tail || '<span></span>');
  if (!editable) return '<div class="tm ' + cls + '">' + inner + '</div>';
  return '<button type="button" class="tm ' + cls + '" data-act="pick" data-g="' + g.id + '" data-x="' + x + '" aria-pressed="' + picked + '" aria-label="' + esc(tm.n + ', seed ' + tm.s) + '">' + inner + '</button>';
}

function leaguesView() {
  const ls = Store.leagues(), me = Store.me();
  const cards = ls.length ? ls.map(function (l) {
    const rows = standings(l), rk = rows.findIndex(function (r) { return r.id === MYID(); }) + 1;
    return '<button type="button" class="lc" data-act="league" data-l="' + esc(l.id) + '"><b>' + esc(l.name) + '</b><span class="rk">' + (rk ? '#' + rk : '') + '</span><span>' + l.members.length + ' players · code ' + esc(l.code) + '</span></button>';
  }).join('') : '<div class="panel"><h3>No leagues yet</h3><p class="note">Create one and send the code to your friends.</p></div>';
  return '<div class="intro"><div><h1>Leagues</h1><p>One league covers every tournament. Points from the NFL playoffs and both March Madness brackets add up to one season total, and the top scorer in each tournament takes home its ring.</p></div></div>' +
    '<div class="grid2"><div class="lcards">' + cards + '</div><div>' +
    '<div class="panel"><h3>Your name</h3><label for="dn">Shown to other players in your leagues</label><div class="inrow"><input type="text" id="dn" maxlength="24" value="' + esc(me.name) + '"><button class="btn" type="button" data-act="name">Save</button></div><p class="msg" id="dn-msg"></p>' +
    (Store.demo ? '' : '<button class="link" type="button" data-act="signout">Sign out</button>') + '</div>' +
    '<div class="panel"><h3>Create a league</h3><label for="lg-name">League name</label><div class="inrow"><input type="text" id="lg-name" maxlength="40" placeholder="Dorm 4 Bracket Kings"><button class="btn" type="button" data-act="create">Create</button></div><p class="msg" id="lg-msg"></p></div>' +
    '<div class="panel"><h3>Join a league</h3><label for="lg-code">League code</label><div class="inrow"><input type="text" id="lg-code" maxlength="6" placeholder="GRPCHT" autocapitalize="characters"><button class="btn" type="button" data-act="join">Join</button></div><p class="msg" id="join-msg"></p></div>' +
    '</div></div>';
}

function leagueView() {
  const l = Store.league(ui.lid);
  if (!l) { ui.view = 'leagues'; return leaguesView(); }
  const ts = Store.tournaments(), rows = standings(l);
  const table = '<div class="scroll"><table><thead><tr><th>#</th><th>Player</th>' +
    ts.map(function (t) { return '<th class="num">' + esc(t.short) + '</th>'; }).join('') +
    '<th class="num">Total</th><th>Rings</th></tr></thead><tbody>' +
    rows.map(function (r, i) {
      return '<tr class="' + (r.id === MYID() ? 'me' : '') + '"><td class="rank">' + (i + 1) + '</td><td><b>' + esc(r.name) + '</b></td>' +
        ts.map(function (t, j) {
          const can = r.id === MYID() || t.locked;
          return '<td class="num"><button type="button" class="sc" data-act="peek" data-u="' + esc(r.id) + '" data-t="' + t.id + '" ' + (can ? '' : 'disabled title="Hidden until picks lock"') + '>' + r.per[j] + '</button></td>';
        }).join('') +
        '<td class="num tot">' + r.total + '</td><td><span class="rings">' + r.rings.map(function (t) { return ring(GEM[t.id] || '#1747c9', t.short + ' ring'); }).join('') + '</span></td></tr>';
    }).join('') + '</tbody></table></div>';
  const lonely = l.members.length < 2 && Store.demo
    ? '<div class="banner info" style="margin-top:14px">It\u2019s just you so far. Share the code, or <button class="link" type="button" data-act="bots">add sample players</button> to see how standings work.</div>' : '';
  return '<button class="link" type="button" data-act="go" data-v="leagues">← All leagues</button>' +
    '<div class="intro"><div><h1>' + esc(l.name) + '</h1><p>' + l.members.length + ' players. Tap a score to see that bracket. Other players\u2019 picks stay hidden until each tournament locks.</p></div>' +
    '<div class="row"><span class="code" aria-label="League code">' + esc(l.code) + '</span><button class="btn line" type="button" data-act="copy" data-c="' + esc(l.code) + '">Copy invite</button></div></div>' +
    '<p class="msg" id="copy-msg"></p>' + table + lonely +
    '<div class="row" style="margin-top:20px"><button class="btn line" type="button" data-act="leave" data-l="' + esc(l.id) + '">Leave league</button></div>';
}

function adminView() {
  const ts = Store.tournaments();
  return '<div class="intro"><div><h1>' + (Store.demo ? 'Simulator' : 'Results desk') + '</h1><p>' + (Store.demo
    ? 'See how scoring works before the real games. Lock picks, then simulate a round or tap winners yourself, and watch your brackets and league rescore. This only changes your own preview.'
    : 'Lock picks when a tournament starts, then enter the winner of each game as it finishes. Every bracket and league rescores right away.') + '</p></div></div>' +
    '<div class="adm">' + ts.map(function (t) {
      const n = Bracket.count(t, t.results), tot = Bracket.total(t), ch = Bracket.champion(t, t.results);
      return '<article class="ac"><div class="head"><div><h2>' + esc(t.name) + '</h2><p class="note">' + n + ' of ' + tot + ' games final' + (ch != null ? ' · Champion: ' + esc(teamName(t, ch)) : '') + '</p></div>' + statusOf(t) + '</div>' +
        '<div class="row">' +
        '<button class="btn ' + (t.locked ? 'line' : 'gold') + '" type="button" data-act="lock" data-t="' + t.id + '">' + (t.locked ? 'Unlock picks' : 'Lock picks') + '</button>' +
        '<button class="btn" type="button" data-act="results" data-t="' + t.id + '">Enter results</button>' +
        '<button class="btn line" type="button" data-act="sim1" data-t="' + t.id + '" ' + (n === tot ? 'disabled' : '') + '>Simulate next round</button>' +
        '<button class="btn line" type="button" data-act="unres" data-t="' + t.id + '" ' + (n ? '' : 'disabled') + '>Clear results</button>' +
        '</div>' +
        '<details><summary>Edit teams and names</summary><div class="teams">' + t.teams.map(function (tm, i) {
          return '<div><label for="tn-' + t.id + '-' + i + '">' + esc(tm.g) + ' · ' + tm.s + ' seed</label><input type="text" id="tn-' + t.id + '-' + i + '" maxlength="30" value="' + esc(tm.n) + '"></div>';
        }).join('') + '</div><div class="row" style="margin-top:12px"><button class="btn" type="button" data-act="teams" data-t="' + t.id + '">Save team names</button><span class="msg" id="tm-msg-' + t.id + '"></span></div></details>' +
        '</article>';
    }).join('') + '</div>' +
    (Store.demo ? '<div class="panel" style="margin-top:20px"><h3>Start over</h3><p class="note">Clears your picks, leagues and results in this browser and restores the sample data.</p><div class="row" style="margin-top:12px"><button class="btn ' + (armReset ? 'warn' : 'line') + '" type="button" data-act="reset">' + (armReset ? 'Tap again to erase everything' : 'Reset demo') + '</button></div></div>' : '') +
    (Store.demo ? '' : '<p class="note">Only Grizzly Sports admins see this tab.</p>');
}

function signInView() {
  return '<section class="signin"><div class="ringart"><img src="icons/logo.svg" alt="Grizzly Sports logo" style="width:140px;height:140px"></div>' +
    '<h1>Sign in to play</h1><p>Pick brackets for the NFL playoffs and March Madness, then compete with friends in your league. Free, with no password: we email you a sign-in link.</p>' +
    '<form id="signin-form" class="signform"><label for="si-email">Email address</label><div class="inrow"><input type="email" id="si-email" required autocomplete="email" placeholder="you@example.com"><button class="btn" type="submit" id="si-btn">Email me a link</button></div><p class="msg" id="si-msg"></p></form>' +
    '<p class="note">By signing in you agree to the <a href="../legal/terms.html">Terms</a> and <a href="../legal/privacy.html">Privacy Policy</a>.</p></section>';
}

let dirty = false;
function render() {
  dirty = false;
  const v = ui.view;
  $('tab-admin').hidden = !Store.isAdmin();
  document.querySelector('.tabs').hidden = !Store.signedIn();
  if (!Store.signedIn()) { app.innerHTML = signInView(); return; }
  if (v === 'admin' && !Store.isAdmin()) ui.view = 'home';
  app.innerHTML = ui.view === 'bracket' ? bracketView() : ui.view === 'leagues' ? leaguesView() : ui.view === 'league' ? leagueView() : ui.view === 'admin' ? adminView() : home();
  const vv = ui.view;
  const tab = vv === 'bracket' ? (ui.mode === 'results' ? 'admin' : (ui.from || 'home')) : vv === 'league' ? 'leagues' : vv;
  ['home', 'leagues', 'admin'].forEach(function (k) { $('tab-' + k).classList.toggle('on', k === tab); });
  keep();
}

// ---------- actions ----------
function go(v) { ui.view = v; armReset = false; render(); window.scrollTo(0, 0); }
function openBracket(tid, who, mode, from) {
  ui.tid = tid; ui.who = who || MYID(); ui.mode = mode || 'picks'; ui.from = from || 'home';
  go('bracket');
}

function pick(gid, x) {
  const t = Store.tournament(ui.tid);
  if (ui.mode === 'results') {
    const r = Object.assign({}, t.results);
    if (r[gid] === x) delete r[gid]; else r[gid] = x;
    Store.setResults(t.id, Bracket.clean(t, r));
  } else {
    if (t.locked || ui.who !== MYID()) return;
    const p = Object.assign({}, Store.picks(MYID(), t.id));
    if (p[gid] === x) delete p[gid]; else p[gid] = x;
    Store.savePicks(t.id, Bracket.clean(t, p));
  }
  const sx = $('cols') ? $('cols').scrollLeft : 0, sy = window.scrollY;
  render();
  if ($('cols')) $('cols').scrollLeft = sx;
  window.scrollTo(0, sy);
}

const say = function (id, text, err) { const m = $(id); if (m) { m.textContent = text; m.classList.toggle('err', !!err); } };

app.addEventListener('keydown', function (e) {
  if (e.key === 'Enter' && e.target.tagName === 'INPUT') {
    const b = e.target.parentNode.querySelector('button');
    if (b) b.click();
  }
});

document.addEventListener('click', function (e) {
  const b = e.target.closest('[data-act]');
  if (!b) return;
  const a = b.dataset.act, t = b.dataset.t;
  if (b.tagName === 'A') e.preventDefault();
  if (a !== 'reset') armReset = false;
  switch (a) {
    case 'go': if (b.dataset.v === 'admin' || b.dataset.v === 'home') ui.mode = 'picks'; go(b.dataset.v); break;
    case 'open': openBracket(t, MYID(), 'picks', 'home'); break;
    case 'back': go(ui.mode === 'results' ? 'admin' : (ui.from === 'league' ? 'league' : 'home')); break;
    case 'done': ui.mode = 'picks'; go('admin'); break;
    case 'sec': ui.sec[ui.tid] = b.dataset.s; render(); if ($('cols')) $('cols').scrollLeft = 0; break;
    case 'pick': pick(b.dataset.g, +b.dataset.x); break;
    case 'fav': {
      const tt = Store.tournament(ui.tid);
      Store.savePicks(tt.id, Bracket.fill(tt, Store.picks(MYID(), tt.id), 'fav', 'all'));
      render(); break;
    }
    case 'clear': Store.savePicks(ui.tid, {}); render(); break;
    case 'sim': case 'sim1': {
      const tt = Store.tournament(t || ui.tid);
      Store.setResults(tt.id, Bracket.fill(tt, tt.results, 'sim', 'round'));
      if (!tt.locked) Store.setLocked(tt.id, true);
      render(); break;
    }
    case 'unres': Store.setResults(t, {}); render(); break;
    case 'lock': { const tt = Store.tournament(t); Store.setLocked(t, !tt.locked); render(); break; }
    case 'results': openBracket(t, MYID(), 'results', 'admin'); break;
    case 'teams': {
      const tt = Store.tournament(t);
      Store.setTeams(t, tt.teams.map(function (_, i) { const el = $('tn-' + t + '-' + i); return el ? el.value : ''; }));
      say('tm-msg-' + t, 'Saved.'); break;
    }
    case 'reset':
      if (!armReset) { armReset = true; render(); break; }
      armReset = false; Store.reset(); ui.sec = {}; go('home'); break;
    case 'name':
      Store.setName($('dn').value).then(function (r) {
        if (r && r.error) say('dn-msg', r.error, true); else { say('dn-msg', 'Saved.'); if (ui.view === 'home') render(); }
      });
      break;
    case 'signout': Store.signOut().then(function () { ui.view = 'home'; render(); }); break;
    case 'create': {
      const nm = $('lg-name').value.trim();
      if (!nm) { say('lg-msg', 'Give your league a name first.', true); break; }
      b.disabled = true;
      Store.createLeague(nm).then(function (r) {
        b.disabled = false;
        if (r.error) { say('lg-msg', r.error, true); return; }
        ui.lid = r.league.id; go('league');
      });
      break;
    }
    case 'join': {
      const c = $('lg-code').value.trim();
      if (!c) { say('join-msg', 'Enter the 6-character code your friend sent you.', true); break; }
      b.disabled = true;
      Store.joinLeague(c).then(function (r) {
        b.disabled = false;
        if (r.error) { say('join-msg', r.error, true); return; }
        ui.lid = r.league.id; go('league');
      });
      break;
    }
    case 'league': ui.lid = b.dataset.l; go('league'); break;
    case 'bots': Store.addSamplePlayers(ui.lid); render(); break;
    case 'leave': Store.leaveLeague(b.dataset.l).then(function () { go('leagues'); }); break;
    case 'peek': openBracket(t, b.dataset.u, 'picks', 'league'); break;
    case 'copy': {
      const text = Store.demo ? 'Join my Grizzly Sports league! Code: ' + b.dataset.c
        : 'Join my Grizzly Sports bracket league! ' + location.origin + location.pathname + '?join=' + encodeURIComponent(b.dataset.c);
      Promise.resolve().then(function () { return navigator.clipboard.writeText(text); })
        .then(function () { say('copy-msg', 'Invite copied. Paste it in your group chat.'); })
        .catch(function () { say('copy-msg', 'Copy didn\u2019t work here. Send this code: ' + b.dataset.c); });
      break;
    }
  }
});

// Sign-in form
app.addEventListener('submit', function (e) {
  if (e.target.id !== 'signin-form') return;
  e.preventDefault();
  const email = $('si-email').value.trim();
  $('si-btn').disabled = true;
  say('si-msg', 'Sending…');
  Store.signIn(email).then(function (r) {
    $('si-btn').disabled = false;
    if (r && r.error) say('si-msg', r.error, true);
    else say('si-msg', 'Check your inbox for a sign-in link from Grizzly Sports. Open it on this device.');
  });
});

// Short message at the bottom of the screen for save problems.
const toast = function (msg) {
  let el = $('toast');
  if (!el) { el = document.createElement('div'); el.id = 'toast'; el.setAttribute('role', 'alert'); document.body.appendChild(el); }
  el.textContent = msg; el.hidden = false;
  clearTimeout(el._t); el._t = setTimeout(function () { el.hidden = true; }, 6000);
};
Store.onError(toast);

// Re-draw when data changes, but never while someone is typing.
Store.onChange(function () {
  const f = document.activeElement;
  if (f && app.contains(f) && /INPUT|SELECT|TEXTAREA/.test(f.tagName)) { dirty = true; return; }
  render();
});
app.addEventListener('focusout', function () { setTimeout(function () { if (dirty) render(); }, 0); });

// Invite links look like .../app/?join=CODE
let joinCode = null;
try {
  const q = new URLSearchParams(location.search).get('join');
  if (q) { localStorage.setItem('rings-join', q); history.replaceState(null, '', location.pathname); }
  joinCode = localStorage.getItem('rings-join');
} catch (e) { /* ignore */ }

const tryJoin = function () {
  if (!joinCode || !Store.signedIn() || Store.demo) return;
  const c = joinCode; joinCode = null;
  try { localStorage.removeItem('rings-join'); } catch (e) { /* ignore */ }
  Store.joinLeague(c).then(function (r) {
    if (r.error) { toast('Couldn’t join that league: ' + r.error); return; }
    ui.lid = r.league.id; go('league');
  });
};
Store.onChange(tryJoin);

const start = function (d) {
  if (d && d.view) Object.assign(ui, d);
  Store.init().then(function () {
    if (!ui.who) ui.who = MYID();
    render(); tryJoin();
  }).catch(function (e) {
    app.innerHTML = '<div class="panel"><h3>Grizzly Sports couldn’t load</h3><p class="msg err"></p><p class="note">Reload the page to try again.</p></div>';
    app.querySelector('.msg').textContent = e.message;
  });
};
if (hot && hot.ready) hot.ready(start); else start({});
}
