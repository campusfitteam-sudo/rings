// Tournament templates: the current NFL playoff picture and the latest
// projected March Madness fields. Update them on the Results desk.
var RINGS_TEMPLATES = (function () {
  // Order of seeds down one 16-team region, so neighbours play each other.
  var ORDER = [1, 16, 8, 9, 5, 12, 4, 13, 6, 11, 3, 14, 7, 10, 2, 15];

  function ncaa(id, name, short, sport, note, regions) {
    var teams = [];
    regions.forEach(function (reg) {
      ORDER.forEach(function (s) { teams.push({ n: reg[1][s - 1], s: s, g: reg[0] }); });
    });
    var sections = regions.map(function (reg, i) {
      return { label: reg[0], rounds: [0, 1, 2, 3], from: i * 16, to: i * 16 + 16 };
    });
    sections.push({ label: 'Final Four', rounds: [4, 5], from: 0, to: 64 });
    return {
      id: id, name: name, short: short, sport: sport, type: 'bin', teams: teams, sections: sections,
      rounds: ['Round of 64', 'Round of 32', 'Sweet 16', 'Elite 8', 'Final Four', 'Championship'],
      pts: [10, 20, 40, 80, 160, 320], locked: false, results: {},
      note: note
    };
  }

  function conf(label, names, recs) {
    return names.map(function (n, i) { return { n: n, s: i + 1, g: label, r: recs[i] }; });
  }

  // Projected 76-team fields. Play-in slots read "Team A/Team B" until the
  // opening round is played; rename the slot to the winner on the Results desk.
  var men = ncaa('ncaam', "2027 Men's March Madness", "Men's", 'Men\u2019s college hoops',
    'Projected field from ESPN\u2019s Joe Lunardi (updated Dec. 15, 2026). The real bracket is announced on Selection Sunday, March 14, 2027.', [
    ['Midwest', ["Illinois", "Kansas", "LSU", "St. John's", "Texas Tech", "Miami", "Tennessee", "Pitt", "Kentucky", "Grand Canyon", "Wichita St", "Virginia Tech/Michigan", "VCU", "C Arkansas", "Portland St/N Illinois", "Boston U/Howard"]],
    ['East', ["Vanderbilt", "Duke", "Indiana", "Utah State", "UConn", "Texas A&M", "TCU", "Cincinnati", "High Point", "Seton Hall", "NC State/Memphis", "South Carolina/SMU", "Western KY", "Siena", "Penn/Tennessee St", "Queens/Oral Roberts"]],
    ['South', ["Houston", "Florida", "Michigan St", "Virginia", "Nebraska", "BYU", "Iowa State", "Alabama", "Gonzaga", "Arkansas/Minnesota", "Notre Dame/Auburn", "Providence", "UNC Wilmington", "McNeese", "UIC", "FDU/UMass Lowell"]],
    ['West', ["Texas", "Arizona", "UCLA", "USC", "West Virginia", "Louisville", "Ole Miss", "Creighton", "Oklahoma St", "Baylor", "Xavier/San Diego St", "Saint Mary's", "Tennessee Tech", "UC Irvine", "Kent State", "B-CU/Georgia St"]]
  ]);

  var women = ncaa('ncaaw', "2027 Women's March Madness", "Women's", 'Women\u2019s college hoops',
    'Projected field from Her Hoop Stats (updated Dec. 11, 2026). The real bracket is announced on Selection Sunday in March.', [
    ['Philadelphia 1', ["South Carolina", "UConn", "UCLA", "Ohio St.", "Oklahoma", "Vanderbilt", "NC State", "Oklahoma St.", "Clemson", "Alabama", "California/Utah", "Colorado/Illinois St.", "Abilene Christian", "Santa Clara", "Monmouth", "Howard/Furman"]],
    ['Philadelphia 2', ["Michigan", "LSU", "Iowa", "Maryland", "North Carolina", "Miami (FL)", "West Virginia", "Tennessee", "Arizona St.", "Rutgers/Columbia", "Villanova/Iowa St.", "Green Bay", "Richmond", "UNLV", "Gonzaga/UC San Diego", "Vermont/FDU"]],
    ['Las Vegas 4', ["USC", "Kentucky", "Louisville", "TCU", "Minnesota", "Washington", "Nebraska", "Syracuse", "Mississippi St.", "Princeton", "BYU/Georgia", "South Dakota St.", "Montana St.", "James Madison", "Army West Point", "FGCU/Southern Ind."]],
    ['Las Vegas 3', ["Texas", "Notre Dame", "Virginia Tech", "Duke", "Illinois", "Michigan St.", "Ole Miss", "Oregon", "Baylor", "Indiana/Kansas", "Fairfield", "Rice", "Miami (OH)", "Murray St.", "Missouri St./High Point", "Southern U./McNeese"]]
  ]);

  // Current playoff seeds after Week 16 of the 2026 season (Dec. 21, 2026).
  // Update on the Results desk each week until the field is set.
  var nfl = {
    id: 'nfl', name: 'NFL Playoffs', short: 'NFL', sport: 'NFL · 2026 season', type: 'nfl',
    note: 'Seeds as of Week 16 (Dec. 21, 2026). They can still change until the regular season ends in early January.',
    teams: conf('AFC', ['Bills', 'Broncos', 'Jaguars', 'Bengals', 'Chiefs', 'Steelers', 'Browns'], ['12-2', '11-3', '10-4', '9-5', '9-4', '8-5-1', '8-6'])
      .concat(conf('NFC', ['49ers', 'Bears', 'Giants', 'Panthers', 'Lions', 'Vikings', 'Seahawks'], ['13-1', '11-3', '8-5-1', '8-6', '11-3', '10-4', '9-5'])),
    sections: [{ label: 'AFC', rounds: [0, 1, 2] }, { label: 'NFC', rounds: [0, 1, 2] }, { label: 'Super Bowl', rounds: [3] }],
    rounds: ['Wild Card', 'Divisional', 'Conference', 'Super Bowl'],
    pts: [10, 20, 40, 80], locked: false, results: {}
  };

  return [nfl, men, women];
})();
