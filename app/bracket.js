// Bracket engine: works out matchups, cleans picks, scores brackets.
// A "winners map" is { gameId: teamIndex } and is used both for a
// player's picks and for the official results.
var Bracket = (function () {

  // Every game in the tournament, with the two teams that meet in it
  // given the winners chosen so far (null = not decided yet).
  function games(t, w) {
    var out = [];
    function win(g) {
      var x = w[g.id];
      return (x != null && g.a != null && g.b != null && (x === g.a || x === g.b)) ? x : null;
    }
    if (t.type === 'bin') {
      var N = t.teams.length, R = Math.round(Math.log2(N)), prev = [];
      for (var r = 0; r < R; r++) {
        var n = N >> (r + 1), cur = [];
        for (var k = 0; k < n; k++) {
          var span = Math.pow(2, r + 1), st = k * span;
          var sec = t.sections.find(function (s) { return s.rounds.indexOf(r) >= 0 && s.from <= st && st + span <= s.to; });
          var g = {
            id: 'r' + r + 'g' + k, r: r, k: k,
            a: r ? win(prev[2 * k]) : 2 * k,
            b: r ? win(prev[2 * k + 1]) : 2 * k + 1,
            sec: sec ? sec.label : ''
          };
          cur.push(g); out.push(g);
        }
        prev = cur;
      }
    } else {
      // NFL: 7 teams per conference, seed 1 has a bye, re-seed after Wild Card.
      var champs = [];
      [0, 1].forEach(function (c) {
        var base = c * 7, label = c ? 'NFC' : 'AFC';
        var wc = [[1, 6], [2, 5], [3, 4]].map(function (p, i) {
          return { id: 'r0c' + c + 'g' + i, r: 0, k: i, a: base + p[0], b: base + p[1], sec: label };
        });
        wc.forEach(function (g) { out.push(g); });
        var wins = wc.map(win), d0, d1;
        if (wins.every(function (x) { return x != null; })) {
          wins.sort(function (p, q) { return t.teams[p].s - t.teams[q].s; });
          d0 = { a: base, b: wins[2] };
          d1 = { a: wins[0], b: wins[1] };
        } else {
          d0 = { a: base, b: null };
          d1 = { a: null, b: null };
        }
        var dv = [d0, d1].map(function (d, i) {
          return { id: 'r1c' + c + 'g' + i, r: 1, k: i, a: d.a, b: d.b, sec: label };
        });
        dv.forEach(function (g) { out.push(g); });
        var cg = { id: 'r2c' + c, r: 2, k: 0, a: win(dv[0]), b: win(dv[1]), sec: label };
        out.push(cg);
        champs.push(win(cg));
      });
      out.push({ id: 'r3', r: 3, k: 0, a: champs[0], b: champs[1], sec: 'Super Bowl' });
    }
    return out;
  }

  function winner(g, w) {
    var x = w[g.id];
    return (x != null && g.a != null && g.b != null && (x === g.a || x === g.b)) ? x : null;
  }

  // Drop picks that are no longer possible after an earlier pick changed.
  function clean(t, p) {
    var q = Object.assign({}, p);
    for (var i = 0; i < 8; i++) {
      var changed = false;
      games(t, q).forEach(function (g) {
        if (q[g.id] != null && winner(g, q) == null) { delete q[g.id]; changed = true; }
      });
      if (!changed) break;
    }
    return q;
  }

  function total(t) { return t.type === 'bin' ? t.teams.length - 1 : 13; }
  function roundCount(t) { return t.rounds.length; }

  function byRound(t, w) {
    var R = roundCount(t), sets = [], tot = [], dec = [], elim = {};
    for (var r = 0; r < R; r++) { sets.push({}); tot.push(0); dec.push(0); }
    games(t, w).forEach(function (g) {
      tot[g.r]++;
      var x = winner(g, w);
      if (x != null) {
        sets[g.r][x] = true; dec[g.r]++;
        elim[x === g.a ? g.b : g.a] = true;
      }
    });
    return { sets: sets, tot: tot, dec: dec, elim: elim };
  }

  function count(t, w) {
    return games(t, w).filter(function (g) { return winner(g, w) != null; }).length;
  }

  function champion(t, w) {
    var gs = games(t, w), last = gs[gs.length - 1];
    return winner(last, w);
  }

  // Score a set of picks against the official results.
  function score(t, picks, results) {
    var P = byRound(t, picks), A = byRound(t, results), s = 0, mx = 0, correct = 0;
    P.sets.forEach(function (set, r) {
      Object.keys(set).forEach(function (k) {
        var x = +k;
        if (A.sets[r][x]) { s += t.pts[r]; correct++; }
        else if (A.dec[r] < A.tot[r] && !A.elim[x]) mx += t.pts[r];
      });
    });
    return { score: s, max: s + mx, correct: correct };
  }

  // 'ok' = picked team won that round, 'bad' = can no longer win it, '' = pending.
  function status(t, x, r, results, A) {
    A = A || byRound(t, results);
    if (A.sets[r][x]) return 'ok';
    if (A.elim[x] || A.dec[r] === A.tot[r]) return 'bad';
    return '';
  }

  function finalResult(t) { return champion(t, t.results) != null; }

  // Chance that team a beats team b, from their seeds.
  function chance(t, a, b) {
    var sa = t.teams[a].s, sb = t.teams[b].s;
    return sb / (sa + sb);
  }

  // Fill undecided games. mode 'all' fills everything, 'round' only the
  // earliest round that has games ready. how: 'fav' = better seed wins,
  // otherwise a seed-weighted coin flip using rng().
  function fill(t, w, how, mode, rng) {
    var q = Object.assign({}, w);
    rng = rng || Math.random;
    var R = roundCount(t);
    for (var r = 0; r < R; r++) {
      var ready = games(t, q).filter(function (g) { return g.r === r && g.a != null && g.b != null && winner(g, q) == null; });
      if (!ready.length) continue;
      ready.forEach(function (g) {
        if (how === 'fav') q[g.id] = t.teams[g.a].s <= t.teams[g.b].s ? g.a : g.b;
        else q[g.id] = rng() < chance(t, g.a, g.b) ? g.a : g.b;
      });
      if (mode === 'round') break;
    }
    return q;
  }

  function rng(seed) {
    return function () {
      seed |= 0; seed = seed + 0x6D2B79F5 | 0;
      var x = Math.imul(seed ^ seed >>> 15, 1 | seed);
      x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x;
      return ((x ^ x >>> 14) >>> 0) / 4294967296;
    };
  }

  return {
    games: games, winner: winner, clean: clean, total: total, count: count, champion: champion,
    byRound: byRound, score: score, status: status, finalResult: finalResult, fill: fill, rng: rng
  };
})();
