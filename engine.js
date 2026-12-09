// EA CE Tracker — deterministic scoring/aggregation engine.
// No DOM, no network. Usable in Node (tests) and in the browser.
'use strict';

(function (root) {
  var DEFAULTS = {
    cycleYears: 3,
    cycleHours: 72,
    annualMinHours: 16,
    annualEthicsMin: 2,
    cycleEndYear: new Date().getFullYear(),
    ethicsCategories: ['ethics']
  };

  var DEFAULT_CATEGORIES = [
    { id: 'ethics', label: 'Ethics / Professional Conduct' },
    { id: 'federal-tax', label: 'Federal Tax / Tax-Related' },
    { id: 'other', label: 'Other' }
  ];

  function round2(n) {
    return Math.round((n + Number.EPSILON) * 100) / 100;
  }

  function normalizeHours(h) {
    var n = Number(h);
    if (!isFinite(n) || n < 0) return 0;
    return round2(n);
  }

  function genId() {
    return 'ce-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
  }

  function cycleWindow(config) {
    var end = Number(config.cycleEndYear) || new Date().getFullYear();
    var years = Number(config.cycleYears) || 1;
    var out = [];
    for (var i = years - 1; i >= 0; i--) out.push(end - i);
    return out;
  }

  function createTracker(cfg) {
    var config = Object.assign({}, DEFAULTS, cfg || {});
    var entries = []; // {id, year, date, provider, title, hours, category}

    function isEthics(category) {
      return (config.ethicsCategories || []).indexOf(category) !== -1;
    }

    function addEntry(e) {
      var entry = {
        id: e && e.id ? e.id : genId(),
        year: Number((e && e.year) || config.cycleEndYear) || config.cycleEndYear,
        date: e && e.date ? String(e.date) : '',
        provider: e && e.provider ? String(e.provider).trim() : '',
        title: e && e.title ? String(e.title).trim() : '',
        hours: normalizeHours(e && e.hours),
        category: (e && e.category) || 'federal-tax'
      };
      entries.push(entry);
      return entry;
    }

    function removeEntry(id) {
      entries = entries.filter(function (x) { return x.id !== id; });
    }

    function setEntries(list) {
      entries = (list || []).map(function (e) {
        return {
          id: e.id || genId(),
          year: Number(e.year) || config.cycleEndYear,
          date: e.date || '',
          provider: e.provider || '',
          title: e.title || '',
          hours: normalizeHours(e.hours),
          category: e.category || 'federal-tax'
        };
      });
    }

    function getEntries() { return entries.slice(); }

    function yearTotals() {
      var map = {};
      entries.forEach(function (e) {
        if (!map[e.year]) map[e.year] = { year: e.year, hours: 0, ethics: 0, count: 0 };
        map[e.year].hours = round2(map[e.year].hours + e.hours);
        if (isEthics(e.category)) map[e.year].ethics = round2(map[e.year].ethics + e.hours);
        map[e.year].count += 1;
      });
      return Object.keys(map).map(function (k) { return map[k]; }).sort(function (a, b) { return a.year - b.year; });
    }

    function cycleTotals() {
      var windowYears = cycleWindow(config);
      var tot = { hours: 0, ethics: 0, count: 0, years: windowYears };
      yearTotals().forEach(function (y) {
        if (windowYears.indexOf(y.year) === -1) return;
        tot.hours = round2(tot.hours + y.hours);
        tot.ethics = round2(tot.ethics + y.ethics);
        tot.count += y.count;
      });
      return tot;
    }

    function summary() {
      var cycle = cycleTotals();
      var win = cycleWindow(config);
      // Per-year for every year in the window plus any entry year outside it.
      var seen = {};
      var perYear = [];
      win.forEach(function (y) { seen[y] = true; });
      yearTotals().forEach(function (y) { seen[y.year] = true; });
      Object.keys(seen).sort(function (a, b) { return Number(a) - Number(b); }).forEach(function (yr) {
        var y = Number(yr);
        var found = null;
        yearTotals().forEach(function (t) { if (t.year === y) found = t; });
        var hours = found ? found.hours : 0;
        var ethics = found ? found.ethics : 0;
        var inWindow = win.indexOf(y) !== -1;
        perYear.push({
          year: y,
          inWindow: inWindow,
          hours: hours,
          ethics: ethics,
          count: found ? found.count : 0,
          annualMet: config.annualMinHours <= 0 ? null : hours >= config.annualMinHours,
          annualRemaining: config.annualMinHours <= 0 ? 0 : Math.max(0, round2(config.annualMinHours - hours)),
          ethicsMet: config.annualEthicsMin <= 0 ? null : ethics >= config.annualEthicsMin,
          ethicsRemaining: config.annualEthicsMin <= 0 ? 0 : Math.max(0, round2(config.annualEthicsMin - ethics))
        });
      });
      return {
        cycleYears: config.cycleYears,
        cycleHours: config.cycleHours,
        annualMinHours: config.annualMinHours,
        annualEthicsMin: config.annualEthicsMin,
        cycleEndYear: config.cycleEndYear,
        cycleWindow: win,
        cycleTotal: cycle.hours,
        cycleEthics: cycle.ethics,
        cycleCount: cycle.count,
        cycleRemaining: config.cycleHours <= 0 ? 0 : Math.max(0, round2(config.cycleHours - cycle.hours)),
        cycleMet: config.cycleHours <= 0 ? null : cycle.hours >= config.cycleHours,
        perYear: perYear
      };
    }

    function serialize() {
      return JSON.stringify({ config: config, entries: entries });
    }

    function deserialize(str) {
      var data = JSON.parse(str);
      if (data && data.config) config = Object.assign({}, DEFAULTS, data.config);
      setEntries((data && data.entries) || []);
      return summary();
    }

    return {
      addEntry: addEntry,
      removeEntry: removeEntry,
      setEntries: setEntries,
      getEntries: getEntries,
      yearTotals: yearTotals,
      cycleTotals: cycleTotals,
      summary: summary,
      serialize: serialize,
      deserialize: deserialize,
      isEthics: isEthics,
      getConfig: function () { return Object.assign({}, config); }
    };
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { createTracker: createTracker, DEFAULTS: DEFAULTS, DEFAULT_CATEGORIES: DEFAULT_CATEGORIES, cycleWindow: cycleWindow };
  } else {
    root.createCETracker = createTracker;
    root.CE_DEFAULT_CATEGORIES = DEFAULT_CATEGORIES;
  }
})(typeof self !== 'undefined' ? self : this);
