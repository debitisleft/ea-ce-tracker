'use strict';
var assert = require('assert');
var engine = require('../engine.js');

function run(name, fn) {
  try {
    fn();
    console.log('ok - ' + name);
  } catch (e) {
    console.log('FAIL - ' + name);
    throw e;
  }
}

var eaCfg = {
  cycleYears: 3,
  cycleHours: 72,
  annualMinHours: 16,
  annualEthicsMin: 2,
  cycleEndYear: 2026,
  ethicsCategories: ['ethics']
};

run('add entry normalizes hours and defaults category', function () {
  var t = engine.createTracker(eaCfg);
  var e = t.addEntry({ year: 2026, hours: 1.555, title: 'Ethics webinar' });
  assert.strictEqual(e.hours, 1.56);
  assert.strictEqual(e.category, 'federal-tax');
  assert.strictEqual(e.year, 2026);
});

run('yearTotals aggregates hours and ethics separately', function () {
  var t = engine.createTracker(eaCfg);
  t.addEntry({ year: 2026, hours: 4, category: 'ethics' });
  t.addEntry({ year: 2026, hours: 10, category: 'federal-tax' });
  t.addEntry({ year: 2026, hours: 2.5, category: 'other' });
  var y = t.yearTotals();
  assert.strictEqual(y.length, 1);
  assert.strictEqual(y[0].hours, 16.5);
  assert.strictEqual(y[0].ethics, 4);
  assert.strictEqual(y[0].count, 3);
});

run('summary computes annual and ethics minimums', function () {
  var t = engine.createTracker(eaCfg);
  t.addEntry({ year: 2026, hours: 2, category: 'ethics' });
  t.addEntry({ year: 2026, hours: 20, category: 'federal-tax' });
  var s = t.summary();
  var y = s.perYear.filter(function (x) { return x.year === 2026; })[0];
  assert.strictEqual(y.annualMet, true);
  assert.strictEqual(y.ethicsMet, true);
  assert.strictEqual(y.annualRemaining, 0);
  assert.strictEqual(y.ethicsRemaining, 0);
});

run('summary flags unmet minimums', function () {
  var t = engine.createTracker(eaCfg);
  t.addEntry({ year: 2026, hours: 1, category: 'ethics' });
  t.addEntry({ year: 2026, hours: 5, category: 'federal-tax' });
  var s = t.summary();
  var y = s.perYear.filter(function (x) { return x.year === 2026; })[0];
  assert.strictEqual(y.annualMet, false);
  assert.strictEqual(y.annualRemaining, 10);
  assert.strictEqual(y.ethicsMet, false);
  assert.strictEqual(y.ethicsRemaining, 1);
});

run('cycle totals only count years inside the window', function () {
  var t = engine.createTracker(eaCfg);
  t.addEntry({ year: 2024, hours: 24 });
  t.addEntry({ year: 2025, hours: 24 });
  t.addEntry({ year: 2026, hours: 24 });
  t.addEntry({ year: 2023, hours: 99 }); // outside 2024-2026 window
  var s = t.summary();
  assert.strictEqual(s.cycleTotal, 72);
  assert.strictEqual(s.cycleMet, true);
  assert.strictEqual(s.cycleRemaining, 0);
});

run('cycle remaining is clamped at zero', function () {
  var t = engine.createTracker(eaCfg);
  t.addEntry({ year: 2024, hours: 100 });
  var s = t.summary();
  assert.strictEqual(s.cycleRemaining, 0);
});

run('removeEntry deletes by id', function () {
  var t = engine.createTracker(eaCfg);
  var a = t.addEntry({ year: 2026, hours: 8 });
  t.addEntry({ year: 2026, hours: 8 });
  t.removeEntry(a.id);
  assert.strictEqual(t.getEntries().length, 1);
});

run('serialize/deserialize round-trips', function () {
  var t = engine.createTracker(eaCfg);
  t.addEntry({ year: 2026, hours: 12, category: 'ethics', title: 'Ethics 1' });
  var json = t.serialize();
  var t2 = engine.createTracker({});
  t2.deserialize(json);
  var s = t2.summary();
  assert.strictEqual(s.cycleTotal, 12);
  assert.strictEqual(t2.getEntries()[0].title, 'Ethics 1');
  assert.strictEqual(s.annualMinHours, 16);
});

run('custom zero targets produce null met and zero remaining', function () {
  var t = engine.createTracker({ cycleYears: 1, cycleHours: 0, annualMinHours: 0, annualEthicsMin: 0, cycleEndYear: 2026 });
  t.addEntry({ year: 2026, hours: 5 });
  var s = t.summary();
  var y = s.perYear[0];
  assert.strictEqual(y.annualMet, null);
  assert.strictEqual(y.ethicsMet, null);
  assert.strictEqual(s.cycleMet, null);
});

run('cycleWindow returns correct ascending years', function () {
  var win = engine.cycleWindow({ cycleEndYear: 2026, cycleYears: 3 });
  assert.deepStrictEqual(win, [2024, 2025, 2026]);
});

console.log('\nAll engine tests passed.');
