// Demo store: keeps everything in this browser (localStorage).
// Used until app/config.js has Supabase keys; then store-live.js takes over
// with the same functions, so the screens don't change.
var Store = (function () {
  var KEY = 'rings-demo-v3';
  var BOTS = ['Marcus', 'Dani', 'Theo', 'Priya', 'Jake'];
  var st = load() || seed();

  function load() {
    try { var s = localStorage.getItem(KEY); return s ? JSON.parse(s) : null; } catch (e) { return null; }
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) { /* storage blocked: keep in memory */ }
  }
  function copy(x) { return JSON.parse(JSON.stringify(x)); }

  function seed() {
    var ts = {}, people = {};
    RINGS_TEMPLATES.forEach(function (t) { ts[t.id] = copy(t); });
    BOTS.forEach(function (n, i) {
      var picks = {}, rng = Bracket.rng(i * 101 + 17);
      RINGS_TEMPLATES.forEach(function (t) { picks[t.id] = Bracket.fill(t, {}, 'sim', 'all', rng); });
      people['bot' + i] = { id: 'bot' + i, name: n, picks: picks };
    });
    people.me = { id: 'me', name: 'You', picks: {} };
    return {
      ts: ts, people: people,
      leagues: [{ id: 'L1', name: 'The Group Chat', code: 'GRPCHT', owner: 'me', members: ['me', 'bot0', 'bot1', 'bot2', 'bot3', 'bot4'] }]
    };
  }

  function code() {
    var c = '', A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    for (var i = 0; i < 6; i++) c += A[Math.floor(Math.random() * A.length)];
    return c;
  }

  var done = function (x) { return Promise.resolve(x || {}); };
  return {
    demo: true,
    init: function () { return done(); },
    onChange: function () {},
    onError: function () {},
    signedIn: function () { return true; },
    signIn: function () { return done(); },
    signOut: function () { return done(); },
    isAdmin: function () { return true; },
    needsName: function () { return false; },
    me: function () { return st.people.me; },
    setName: function (n) { st.people.me.name = n.trim().slice(0, 24) || 'You'; save(); return done(); },
    tournaments: function () { return RINGS_TEMPLATES.map(function (t) { return st.ts[t.id]; }); },
    tournament: function (id) { return st.ts[id]; },
    picks: function (uid, tid) { var p = st.people[uid]; return (p && p.picks[tid]) || {}; },
    savePicks: function (tid, picks) { st.people.me.picks[tid] = picks; save(); },
    setResults: function (tid, res) { st.ts[tid].results = res; save(); },
    setLocked: function (tid, v) { st.ts[tid].locked = !!v; save(); },
    setTeams: function (tid, names) {
      st.ts[tid].teams.forEach(function (tm, i) { if (names[i] && names[i].trim()) tm.n = names[i].trim().slice(0, 30); });
      save();
    },
    person: function (id) { return st.people[id]; },
    leagues: function () { return st.leagues.filter(function (l) { return l.members.indexOf('me') >= 0; }); },
    league: function (id) { return st.leagues.find(function (l) { return l.id === id; }); },
    createLeague: function (name) {
      var l = { id: 'L' + Date.now(), name: name.trim().slice(0, 40), code: code(), owner: 'me', members: ['me'] };
      st.leagues.push(l); save(); return done({ league: l });
    },
    addSamplePlayers: function (lid) {
      var l = this.league(lid);
      BOTS.forEach(function (n, i) { if (l.members.indexOf('bot' + i) < 0) l.members.push('bot' + i); });
      save();
    },
    joinLeague: function (c) {
      var l = st.leagues.find(function (x) { return x.code === c.trim().toUpperCase(); });
      if (!l) return done({ error: 'No league with that code on this device. In demo mode, leagues only live in your browser. The live version connects everyone.' });
      if (l.members.indexOf('me') < 0) { l.members.push('me'); save(); }
      return done({ league: l });
    },
    leaveLeague: function (lid) {
      var l = this.league(lid);
      l.members = l.members.filter(function (m) { return m !== 'me'; });
      save();
      return done();
    },
    reset: function () { st = seed(); save(); }
  };
})();
