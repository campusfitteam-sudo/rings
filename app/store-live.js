// Live store: real accounts and shared leagues, backed by Supabase.
// It's switched on when app/config.js has your Supabase URL and anon key.
// It keeps the same functions as the demo store, so the screens don't change.
(function () {
  var C = window.RINGS_CONFIG || {};
  if (!C.supabaseUrl || !C.supabaseAnonKey) return; // stay in demo mode

  var CDN = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/dist/umd/supabase.min.js';
  var sb = null, user = null, profile = null;
  var ts = {}, order = [], picks = {}, people = {}, leagues = [];
  var pending = {};      // tid -> picks waiting to be saved
  var saving = {};       // tid -> true while a save is running
  var timers = {};
  var changeFns = [], errorFns = [];

  function emit() { changeFns.forEach(function (f) { f(); }); }
  function fail(msg) { errorFns.forEach(function (f) { f(msg); }); }
  function must(r, what) {
    if (r.error) throw new Error((what ? what + ': ' : '') + r.error.message);
    return r.data;
  }
  function loadScript(src) {
    return new Promise(function (res, rej) {
      var s = document.createElement('script');
      s.src = src; s.onload = res;
      s.onerror = function () { rej(new Error('Could not load the sign-in library. Check your connection and reload.')); };
      document.head.appendChild(s);
    });
  }

  async function refresh() {
    var rows = must(await sb.from('tournaments').select('id, sort, data, results, locked').order('sort'), 'Loading tournaments');
    ts = {}; order = [];
    rows.forEach(function (r) {
      ts[r.id] = Object.assign({}, r.data, { id: r.id, results: r.results || {}, locked: !!r.locked });
      order.push(r.id);
    });
    if (!user) { profile = null; leagues = []; people = {}; picks = {}; return; }

    profile = must(await sb.from('profiles').select('id, name, is_admin').eq('id', user.id).maybeSingle(), 'Loading profile') ||
      { id: user.id, name: '', is_admin: false };

    var mine = must(await sb.from('league_members').select('league_id, leagues (id, name, code, owner)').eq('user_id', user.id), 'Loading leagues');
    var ids = mine.map(function (m) { return m.league_id; });
    var members = ids.length ? must(await sb.from('league_members').select('league_id, user_id').in('league_id', ids), 'Loading league members') : [];
    leagues = mine.filter(function (m) { return m.leagues; }).map(function (m) {
      return {
        id: m.leagues.id, name: m.leagues.name, code: m.leagues.code, owner: m.leagues.owner,
        members: members.filter(function (x) { return x.league_id === m.league_id; }).map(function (x) { return x.user_id; })
      };
    });

    var uids = [user.id];
    members.forEach(function (x) { if (uids.indexOf(x.user_id) < 0) uids.push(x.user_id); });
    var profs = must(await sb.from('profiles').select('id, name').in('id', uids), 'Loading players');
    people = {};
    profs.forEach(function (p) { people[p.id] = { id: p.id, name: p.name || 'Player' }; });

    var brs = must(await sb.from('brackets').select('user_id, tournament_id, picks').in('user_id', uids), 'Loading brackets');
    picks = {};
    brs.forEach(function (b) { (picks[b.user_id] = picks[b.user_id] || {})[b.tournament_id] = b.picks || {}; });
    // Keep picks that haven't finished saving yet.
    Object.keys(pending).forEach(function (tid) { (picks[user.id] = picks[user.id] || {})[tid] = pending[tid]; });
  }

  function quietRefresh() {
    refresh().then(emit).catch(function (e) { fail(e.message); });
  }

  async function flush(tid) {
    if (saving[tid] || !(tid in pending)) return;
    saving[tid] = true;
    var body = pending[tid];
    var r = await sb.from('brackets').upsert({ user_id: user.id, tournament_id: tid, picks: body, updated_at: new Date().toISOString() });
    saving[tid] = false;
    if (pending[tid] === body) delete pending[tid];
    if (r.error) {
      fail(ts[tid] && ts[tid].locked ? 'Picks are locked for this tournament, so that change wasn\u2019t saved.' : 'Couldn\u2019t save your picks: ' + r.error.message);
      quietRefresh();
      return;
    }
    if (tid in pending) flush(tid);
  }

  async function adminUpdate(tid, fields) {
    var r = await sb.from('tournaments').update(Object.assign({ updated_at: new Date().toISOString() }, fields)).eq('id', tid).select('id');
    if (r.error || !r.data || !r.data.length) {
      fail('Couldn\u2019t save: ' + (r.error ? r.error.message : 'only the Grizzly Sports admin can change tournaments.'));
      quietRefresh();
    }
  }

  window.Store = {
    demo: false,
    init: async function () {
      await loadScript(CDN);
      sb = window.supabase.createClient(C.supabaseUrl, C.supabaseAnonKey);
      var s = await sb.auth.getSession();
      user = s.data.session ? s.data.session.user : null;
      sb.auth.onAuthStateChange(function (ev, session) {
        var next = session ? session.user : null;
        if ((next && next.id) !== (user && user.id)) { user = next; quietRefresh(); }
      });
      await refresh();
      setInterval(function () { if (document.visibilityState === 'visible') quietRefresh(); }, 30000);
      document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') quietRefresh(); });
    },
    onChange: function (f) { changeFns.push(f); },
    onError: function (f) { errorFns.push(f); },
    signedIn: function () { return !!user; },
    signIn: async function (email) {
      var r = await sb.auth.signInWithOtp({ email: email, options: { emailRedirectTo: location.origin + location.pathname } });
      if (r.error) return { error: r.error.message };
      return {};
    },
    signOut: async function () { await sb.auth.signOut(); user = null; await refresh(); },
    isAdmin: function () { return !!(profile && profile.is_admin); },
    me: function () { return { id: user ? user.id : '', name: (profile && profile.name) || 'Player' }; },
    needsName: function () { return !!user && !(profile && profile.name); },
    setName: async function (n) {
      var name = n.trim().slice(0, 24);
      if (!name) return { error: 'Enter a name first.' };
      var r = await sb.from('profiles').update({ name: name }).eq('id', user.id);
      if (r.error) return { error: r.error.message };
      profile.name = name;
      if (people[user.id]) people[user.id].name = name;
      return {};
    },
    tournaments: function () { return order.map(function (id) { return ts[id]; }); },
    tournament: function (id) { return ts[id]; },
    picks: function (uid, tid) { return (picks[uid] && picks[uid][tid]) || {}; },
    savePicks: function (tid, p) {
      (picks[user.id] = picks[user.id] || {})[tid] = p;
      pending[tid] = p;
      clearTimeout(timers[tid]);
      timers[tid] = setTimeout(function () { flush(tid); }, 600);
    },
    setResults: function (tid, res) { ts[tid].results = res; adminUpdate(tid, { results: res }); },
    setLocked: function (tid, v) { ts[tid].locked = !!v; adminUpdate(tid, { locked: !!v }); },
    setTeams: function (tid, names) {
      var t = ts[tid];
      t.teams.forEach(function (tm, i) { if (names[i] && names[i].trim()) tm.n = names[i].trim().slice(0, 30); });
      var data = Object.assign({}, t);
      delete data.id; delete data.results; delete data.locked;
      adminUpdate(tid, { data: data });
    },
    person: function (id) { return people[id]; },
    leagues: function () { return leagues; },
    league: function (id) { return leagues.find(function (l) { return l.id === id; }); },
    createLeague: async function (name) {
      var r = await sb.rpc('create_league', { p_name: name });
      if (r.error) return { error: r.error.message };
      await refresh();
      return { league: this.league(r.data.id) };
    },
    joinLeague: async function (code) {
      var r = await sb.rpc('join_league', { p_code: code });
      if (r.error) return { error: r.error.message };
      await refresh();
      return { league: this.league(r.data) };
    },
    leaveLeague: async function (lid) {
      var r = await sb.from('league_members').delete().eq('league_id', lid).eq('user_id', user.id);
      if (r.error) return { error: r.error.message };
      await refresh();
      return {};
    }
  };
})();
