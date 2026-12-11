'use strict';

// Deterministic engine tests. Run with: node tests/engine.test.js
var assert = require('node:assert');
var engine = require('../engine.js');

var START = '2024-01-01';
var END = '2026-12-31';

var tests = [];
function test(name, fn) { tests.push({ name: name, fn: fn }); }
function course(date, hours, category, title) {
  return {
    date: date,
    hours: hours,
    category: category,
    title: title || ('CE course ' + date)
  };
}
function gapText(summary) {
  return summary.gaps.map(function (g) { return g.message; }).join(' | ');
}
function yearRow(summary, year) {
  return summary.yearly.filter(function (row) { return row.year === year; })[0];
}

test('validateCourse normalizes valid input and rejects invalid input', function () {
  var normalized = engine.validateCourse({
    date: '2025-03-04',
    title: '  Ethics for EAs  ',
    provider: '  IRS  ',
    hours: '2',
    category: 'Ethics'
  });
  assert.strictEqual(normalized.date, '2025-03-04');
  assert.strictEqual(normalized.title, 'Ethics for EAs');
  assert.strictEqual(normalized.provider, 'IRS');
  assert.strictEqual(normalized.hours, 2);
  assert.strictEqual(normalized.category, 'ethics');
  assert.ok(normalized.id, 'a course id is generated');

  assert.strictEqual(engine.validateCourse({
    date: '2025-03-04', title: 'Qualifying', hours: 1.5, category: 'Qualifying CE'
  }).category, 'qualifying');

  assert.throws(function () { engine.validateCourse(null); }, /object/);
  assert.throws(function () {
    engine.validateCourse({ date: '2025-02-30', title: 'x', hours: 1, category: 'ethics' });
  }, /date/);
  assert.throws(function () {
    engine.validateCourse({ date: '2025-03-04', title: '   ', hours: 1, category: 'ethics' });
  }, /title/);
  assert.throws(function () {
    engine.validateCourse({ date: '2025-03-04', title: 'x', hours: 0, category: 'ethics' });
  }, /hours/i);
  assert.throws(function () {
    engine.validateCourse({ date: '2025-03-04', title: 'x', hours: 1.25, category: 'ethics' });
  }, /0\.5/);
  assert.throws(function () {
    engine.validateCourse({ date: '2025-03-04', title: 'x', hours: 1, category: 'other' });
  }, /category/);
});

test('empty state reports zero hours, full remaining amounts, and every cycle year', function () {
  var summary = engine.cycleSummary([], START, END);

  assert.strictEqual(summary.totalHours, 0);
  assert.strictEqual(summary.qualifyingHours, 0);
  assert.strictEqual(summary.ethicsHours, 0);
  assert.strictEqual(summary.courseCount, 0);
  assert.strictEqual(summary.excludedCount, 0);
  assert.deepStrictEqual(summary.remaining, { total: 72, qualifying: 66, ethics: 6 });
  assert.deepStrictEqual(summary.yearly.map(function (y) { return y.year; }), [2024, 2025, 2026]);
  assert.strictEqual(summary.yearly.every(function (y) { return y.hours === 0 && y.ethics === 0; }), true);
  assert.strictEqual(summary.passed, false);
  assert.ok(summary.gaps.length > 0, 'empty state lists gaps');
  assert.match(gapText(summary), /72/);
  assert.match(gapText(summary), /66/);
  assert.match(gapText(summary), /Ethics/);
});

test('72 total / 66 qualifying / 6 ethics produces a passing cycle', function () {
  var summary = engine.cycleSummary([
    course('2024-03-01', 16, 'qualifying'),
    course('2024-03-02', 2, 'ethics'),
    course('2025-03-01', 24, 'qualifying'),
    course('2025-03-02', 2, 'ethics'),
    course('2026-03-01', 26, 'qualifying'),
    course('2026-03-02', 2, 'ethics')
  ], START, END);

  assert.strictEqual(summary.totalHours, 72);
  assert.strictEqual(summary.qualifyingHours, 66);
  assert.strictEqual(summary.ethicsHours, 6);
  assert.strictEqual(summary.courseCount, 6);
  assert.deepStrictEqual(summary.remaining, { total: 0, qualifying: 0, ethics: 0 });
  assert.strictEqual(summary.cycleMet, true);
  assert.strictEqual(summary.passed, true);
  assert.deepStrictEqual(summary.gaps, []);
});

test('excess ethics hours do not count toward the 66 qualifying hours', function () {
  var summary = engine.cycleSummary([
    course('2024-04-01', 20, 'qualifying'),
    course('2024-04-02', 2, 'ethics'),
    course('2025-04-01', 20, 'qualifying'),
    course('2025-04-02', 2, 'ethics'),
    course('2026-04-01', 22, 'qualifying'),
    course('2026-04-02', 6, 'ethics')
  ], START, END);

  assert.strictEqual(summary.totalHours, 72);
  assert.strictEqual(summary.ethicsHours, 10);
  assert.strictEqual(summary.qualifyingHours, 62, 'ethics excess stays out of qualifying');
  assert.deepStrictEqual(summary.remaining, { total: 0, qualifying: 4, ethics: 0 });
  assert.strictEqual(summary.cycleMet, false);
  assert.strictEqual(summary.passed, false);
  assert.match(gapText(summary), /Qualifying CE: 4 more hours/);
  assert.doesNotMatch(gapText(summary), /Ethics: .* more hours/);
});

test('yearly 16-hour and 2-ethics minimums are evaluated independently', function () {
  var summary = engine.cycleSummary([
    course('2024-05-01', 14, 'qualifying'),
    course('2024-05-02', 2, 'ethics'),
    course('2025-05-01', 16, 'qualifying'),
    course('2025-05-02', 1, 'ethics'),
    course('2026-05-01', 10, 'qualifying')
  ], START, END);

  var y2024 = yearRow(summary, 2024);
  assert.strictEqual(y2024.hours, 16);
  assert.strictEqual(y2024.ethics, 2);
  assert.strictEqual(y2024.hoursMet, true);
  assert.strictEqual(y2024.ethicsMet, true);

  var y2025 = yearRow(summary, 2025);
  assert.strictEqual(y2025.hours, 17);
  assert.strictEqual(y2025.hoursMet, true);
  assert.strictEqual(y2025.ethics, 1);
  assert.strictEqual(y2025.ethicsMet, false);
  assert.strictEqual(y2025.ethicsRemaining, 1);

  var y2026 = yearRow(summary, 2026);
  assert.strictEqual(y2026.hoursMet, false);
  assert.strictEqual(y2026.hoursRemaining, 6);
  assert.strictEqual(y2026.ethicsMet, false);
  assert.strictEqual(y2026.ethicsRemaining, 2);

  assert.strictEqual(summary.passed, false);
  assert.match(gapText(summary), /2025: 1 more ethics hour/);
  assert.match(gapText(summary), /2026: 6 more hours/);
});

test('courses outside the cycle dates are excluded, including date boundaries', function () {
  var summary = engine.cycleSummary([
    course('2024-12-31', 5, 'qualifying'),
    course('2025-01-01', 10, 'qualifying'),
    course('2025-12-31', 6, 'qualifying'),
    course('2026-01-01', 5, 'qualifying')
  ], '2025-01-01', '2025-12-31');

  assert.strictEqual(summary.totalHours, 16, 'boundary dates are included');
  assert.strictEqual(summary.courseCount, 2);
  assert.strictEqual(summary.excludedCount, 2);
  assert.deepStrictEqual(summary.yearly.map(function (y) { return y.year; }), [2025]);
});

test('cycle date validation rejects missing, impossible, or reversed dates', function () {
  assert.deepStrictEqual(
    engine.validateCycle('2024-01-01', '2026-12-31'),
    { start: '2024-01-01', end: '2026-12-31' }
  );
  assert.throws(function () { engine.validateCycle('2024-02-30', '2026-12-31'); }, /start date/);
  assert.throws(function () { engine.validateCycle('2026-12-31', '2024-01-01'); }, /on or after/);
  assert.throws(function () { engine.cycleSummary([], '2024-01-01', '2024-01-00'); }, /end date/);
  assert.throws(function () { engine.cycleSummary('not-an-array', START, END); }, /array/);
  assert.throws(function () {
    engine.cycleSummary([{ date: 'bad', title: 'x', hours: 1, category: 'ethics' }], START, END);
  }, /Course 1/);
});

test('cycle totals can pass while an annual minimum still fails', function () {
  var summary = engine.cycleSummary([
    course('2024-06-01', 8, 'qualifying'),
    course('2024-06-02', 2, 'ethics'),
    course('2025-06-01', 30, 'qualifying'),
    course('2025-06-02', 2, 'ethics'),
    course('2026-06-01', 30, 'qualifying'),
    course('2026-06-02', 2, 'ethics')
  ], START, END);

  assert.strictEqual(summary.totalHours, 74);
  assert.strictEqual(summary.qualifyingHours, 68);
  assert.strictEqual(summary.ethicsHours, 6);
  assert.strictEqual(summary.cycleMet, true);
  assert.strictEqual(summary.passed, false, 'annual minimum blocks a pass');
  assert.strictEqual(yearRow(summary, 2024).hoursMet, false);
  assert.match(gapText(summary), /2024: 6 more hours/);
});

test('remaining amounts never go negative and .5-hour steps are exact', function () {
  var summary = engine.cycleSummary([
    course('2024-07-01', 0.5, 'qualifying'),
    course('2024-07-02', 15.5, 'qualifying'),
    course('2024-07-03', 100, 'qualifying'),
    course('2024-07-04', 12, 'ethics')
  ], START, END);

  assert.deepStrictEqual(summary.remaining, { total: 0, qualifying: 0, ethics: 0 });
  assert.strictEqual(yearRow(summary, 2024).hours, 128);
  assert.strictEqual(yearRow(summary, 2024).hoursMet, true);

  var half = engine.cycleSummary([
    course('2024-08-01', 0.5, 'qualifying'),
    course('2024-08-02', 15.5, 'qualifying'),
    course('2024-08-03', 2, 'ethics')
  ], START, END);
  assert.strictEqual(half.yearly[0].hours, 18);
  assert.strictEqual(half.yearly[0].hoursMet, true);
});

test('yearly breakdown includes years with no courses', function () {
  var summary = engine.cycleSummary([
    course('2025-09-01', 16, 'qualifying'),
    course('2025-09-02', 2, 'ethics')
  ], START, END);

  var years = summary.yearly.map(function (y) { return y.year; });
  assert.deepStrictEqual(years, [2024, 2025, 2026]);
  assert.strictEqual(yearRow(summary, 2024).courseCount, 0);
  assert.strictEqual(yearRow(summary, 2025).courseCount, 2);
  assert.strictEqual(yearRow(summary, 2024).hoursRemaining, 16);
});

test('exportData and importData round-trip a complete backup', function () {
  var state = {
    cycle: { start: START, end: END },
    courses: [
      course('2024-10-01', 16, 'qualifying', 'Federal tax update'),
      course('2024-10-02', 2, 'ethics', 'Ethics update')
    ]
  };

  var json = engine.exportData(state);
  var parsed = JSON.parse(json);
  assert.strictEqual(parsed.app, 'ea-ce-tracker');
  assert.strictEqual(parsed.version, 1);
  assert.deepStrictEqual(parsed.cycle, state.cycle);
  assert.strictEqual(parsed.courses.length, 2);

  var restored = engine.importData(json);
  assert.deepStrictEqual(restored.cycle, state.cycle);
  assert.strictEqual(restored.courses[0].title, 'Federal tax update');
  assert.strictEqual(restored.courses[0].category, 'qualifying');
  assert.strictEqual(restored.courses[1].category, 'ethics');

  var direct = engine.importData({ cycle: state.cycle, courses: state.courses });
  assert.strictEqual(direct.courses.length, 2);
});

test('importData rejects malformed backups with useful errors', function () {
  assert.throws(function () { engine.importData('{not json'); }, /JSON/i);
  assert.throws(function () {
    engine.importData({ version: 2, cycle: { start: START, end: END }, courses: [] });
  }, /version/);
  assert.throws(function () {
    engine.importData({ cycle: { start: START, end: END } });
  }, /courses/);
  assert.throws(function () {
    engine.importData({ cycle: {}, courses: [] });
  }, /start date/);
  assert.throws(function () {
    engine.importData({
      cycle: { start: START, end: END },
      courses: [
        course('2024-01-01', 1, 'qualifying'),
        { date: 'nope', title: 'x', hours: 1, category: 'ethics' }
      ]
    });
  }, /Course 2/);
  assert.throws(function () { engine.exportData(null); }, /Nothing/);
  var empty = engine.importData(engine.exportData({ cycle: { start: START, end: END } }));
  assert.strictEqual(empty.courses.length, 0, 'export without courses is a valid empty backup');
});

test('all-requirements-met summary has a clear pass result and no gaps', function () {
  var summary = engine.cycleSummary([
    course('2024-11-01', 16, 'qualifying'),
    course('2024-11-02', 2, 'ethics'),
    course('2025-11-01', 24, 'qualifying'),
    course('2025-11-02', 2, 'ethics'),
    course('2026-11-01', 26, 'qualifying'),
    course('2026-11-02', 2, 'ethics')
  ], START, END);

  assert.strictEqual(summary.passed, true);
  assert.strictEqual(summary.gaps.length, 0);
  assert.strictEqual(summary.yearly.every(function (y) {
    return y.hoursMet && y.ethicsMet;
  }), true);
});

test('cycleDatesForEndYear fills a 3-year Jan 1 - Dec 31 window', function () {
  var cycle = engine.cycleDatesForEndYear(2026);
  assert.strictEqual(cycle.start, '2024-01-01');
  assert.strictEqual(cycle.end, '2026-12-31');
  assert.strictEqual(engine.validateCycle(cycle.start, cycle.end).end, '2026-12-31');

  var next = engine.cycleDatesForEndYear('2028');
  assert.strictEqual(next.start, '2026-01-01');
  assert.strictEqual(next.end, '2028-12-31');
});

test('cycleDatesForEndYear rejects impossible years and cycle lengths', function () {
  assert.throws(function () { engine.cycleDatesForEndYear(2026.5); }, /four-digit calendar year/);
  assert.throws(function () { engine.cycleDatesForEndYear('next year'); }, /four-digit calendar year/);
  assert.throws(function () { engine.cycleDatesForEndYear(1850); }, /four-digit calendar year/);
  assert.throws(function () { engine.cycleDatesForEndYear(2026, 0); }, /whole number of years/);
  assert.throws(function () { engine.cycleDatesForEndYear(2026, 2.5); }, /whole number of years/);
});

test('recordStatus lists the missing 10.6(h)(1) items and ignores the optional instructor', function () {
  var empty = engine.recordStatus(course('2025-03-04', 2, 'ethics'));
  assert.strictEqual(empty.complete, false);
  assert.deepStrictEqual(empty.missing, [
    'Sponsoring organization',
    'Qualified program number',
    'Location',
    'Certificate of completion'
  ]);
  assert.match(empty.citation, /10\.6\(h\)\(1\)/);

  var partial = engine.recordStatus({
    date: '2025-03-04',
    title: 'Ethics for EAs',
    hours: 2,
    category: 'ethics',
    provider: 'IRS',
    programNumber: 'ABCDE-T-00001-24',
    location: 'online',
    certificate: 'yes'
  });
  assert.strictEqual(partial.complete, true);
  assert.deepStrictEqual(partial.missing, []);

  var noCertificate = engine.recordStatus({
    date: '2025-03-04',
    title: 'Ethics for EAs',
    hours: 2,
    category: 'ethics',
    provider: 'IRS',
    programNumber: 'ABCDE-T-00001-24',
    location: 'online',
    certificate: false
  });
  assert.deepStrictEqual(noCertificate.missing, ['Certificate of completion']);
});

test('validateCourse keeps optional audit-record fields and trims them', function () {
  var c = engine.validateCourse({
    date: '2025-03-04',
    title: 'Federal tax update',
    hours: 2,
    category: 'qualifying',
    programNumber: '  ABCDE-U-00042-25  ',
    location: '  Online   webinar ',
    instructor: '  Pat Doe ',
    certificate: true
  });
  assert.strictEqual(c.programNumber, 'ABCDE-U-00042-25');
  assert.strictEqual(c.location, 'Online webinar');
  assert.strictEqual(c.instructor, 'Pat Doe');
  assert.strictEqual(c.certificate, true);

  var plain = engine.validateCourse(course('2025-03-04', 2, 'ethics'));
  assert.strictEqual(plain.programNumber, '');
  assert.strictEqual(plain.location, '');
  assert.strictEqual(plain.instructor, '');
  assert.strictEqual(plain.certificate, null, 'an unrecorded certificate is unknown, not false');
});

test('cycleSummary reports incomplete records without changing hour compliance', function () {
  var documented = {
    date: '2025-11-01',
    title: 'Documented course',
    hours: 16,
    category: 'qualifying',
    provider: 'IRS',
    programNumber: 'ABCDE-U-00001-25',
    location: 'Online',
    certificate: true
  };
  var undocumented = {
    date: '2025-11-02',
    title: 'Undocumented course',
    hours: 2,
    category: 'ethics'
  };
  var summary = engine.cycleSummary([documented, undocumented], START, END);

  assert.strictEqual(summary.totalHours, 18);
  assert.strictEqual(summary.passed, false, 'records never satisfy the hour minimums');
  assert.strictEqual(summary.records.total, 2);
  assert.strictEqual(summary.records.complete, 1);
  assert.strictEqual(summary.records.incomplete.length, 1);
  assert.strictEqual(summary.records.incomplete[0].title, 'Undocumented course');
  assert.deepStrictEqual(summary.records.incomplete[0].missing, [
    'Sponsoring organization',
    'Qualified program number',
    'Location',
    'Certificate of completion'
  ]);
  assert.strictEqual(summary.records.retentionYears, 4);
});

test('audit-record fields survive export and import, and old backups still load', function () {
  var state = {
    cycle: { start: START, end: END },
    courses: [{
      date: '2025-05-05',
      title: 'Ethics',
      hours: 2,
      category: 'ethics',
      provider: 'IRS',
      programNumber: 'ABCDE-E-00007-25',
      location: 'Chicago, IL',
      instructor: 'Pat Doe',
      certificate: true
    }]
  };
  var restored = engine.importData(engine.exportData(state));
  assert.strictEqual(restored.courses[0].programNumber, 'ABCDE-E-00007-25');
  assert.strictEqual(restored.courses[0].location, 'Chicago, IL');
  assert.strictEqual(restored.courses[0].instructor, 'Pat Doe');
  assert.strictEqual(restored.courses[0].certificate, true);

  var legacy = engine.importData(JSON.stringify({
    app: 'ea-ce-tracker',
    version: 1,
    cycle: { start: START, end: END },
    courses: [{ date: '2025-05-05', title: 'Old backup row', hours: 2, category: 'ethics' }]
  }));
  assert.strictEqual(legacy.courses[0].title, 'Old backup row');
  assert.strictEqual(legacy.courses[0].programNumber, '');
});

test('createCETracker carries audit-record fields into entries and the summary', function () {
  var tracker = engine.createCETracker({ cycleEndYear: 2026 });
  tracker.setEntries([
    { date: '2025-06-01', title: 'Documented', hours: 16, category: 'qualifying',
      provider: 'IRS', programNumber: 'ABCDE-U-00002-25', location: 'Online', certificate: true },
    { date: '2025-06-02', title: 'Bare', hours: 2, category: 'ethics' }
  ]);
  var entries = tracker.getEntries();
  assert.strictEqual(entries[0].programNumber, 'ABCDE-U-00002-25');
  assert.strictEqual(entries[0].certificate, true);
  var summary = tracker.summary();
  assert.strictEqual(summary.records.total, 2);
  assert.strictEqual(summary.records.complete, 1);
  assert.strictEqual(summary.records.incomplete[0].title, 'Bare');
});

var failures = 0;
tests.forEach(function (entry) {
  try {
    entry.fn();
    console.log('ok - ' + entry.name);
  } catch (err) {
    failures += 1;
    console.error('FAIL - ' + entry.name);
    console.error('       ' + (err && err.message));
  }
});

if (failures > 0) {
  console.error('\n' + failures + ' of ' + tests.length + ' tests failed.');
  process.exitCode = 1;
} else {
  console.log('\nAll ' + tests.length + ' engine tests passed.');
}

