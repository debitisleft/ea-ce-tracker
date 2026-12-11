// EA CE Tracker engine — pure logic for IRS Enrolled Agent continuing education.
// No DOM, no network, no storage. Works in the browser (window.EAEngine) and in
// Node (module.exports) so the same rules power the app and the tests.
'use strict';

(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.EAEngine = api;
}(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  var REQUIREMENTS = Object.freeze({
    cycleHours: 72,        // total hours per 3-year cycle
    qualifyingHours: 66,   // of which qualifying CE (ethics excluded)
    ethicsHours: 6,        // of which ethics
    annualHours: 16,       // minimum per calendar year, including...
    annualEthics: 2        // ...at least 2 ethics hours
  });

  var CATEGORIES = Object.freeze({
    qualifying: 'Qualifying CE',
    ethics: 'Ethics'
  });

  // Circular 230 §10.6(h)(1): for four years after renewal, an enrolled agent has to
  // keep the course records behind every hour claimed. Four of those items map cleanly
  // to a tracker entry; the rest (outline/materials, dates, hours) are the entry itself.
  var RECORDS = Object.freeze({
    citation: '31 CFR 10.6(h)(1)',
    retentionYears: 4,
    items: Object.freeze([
      Object.freeze({ key: 'provider', label: 'Sponsoring organization' }),
      Object.freeze({ key: 'programNumber', label: 'Qualified program number' }),
      Object.freeze({ key: 'location', label: 'Location' }),
      Object.freeze({ key: 'certificate', label: 'Certificate of completion' })
    ]),
    // §10.6(h)(1)(vii) asks for the instructor "if appropriate", so a blank instructor
    // is reported but never counted as an incomplete record.
    optional: Object.freeze([
      Object.freeze({ key: 'instructor', label: 'Instructor' })
    ])
  });

  var DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
  var idSeq = 0;

  function round2(n) {
    return Math.round((n + Number.EPSILON) * 100) / 100;
  }

  function cleanText(value, max) {
    var text = String(value == null ? '' : value).replace(/\s+/g, ' ').trim();
    return max && text.length > max ? text.slice(0, max).trim() : text;
  }

  function parseDate(value) {
    if (value instanceof Date) {
      if (isNaN(value.getTime())) return null;
      return new Date(Date.UTC(
        value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate()
      ));
    }
    var text = String(value == null ? '' : value).trim();
    var m = DATE_RE.exec(text);
    if (!m) return null;
    var y = Number(m[1]);
    var mo = Number(m[2]) - 1;
    var d = Number(m[3]);
    var date = new Date(Date.UTC(y, mo, d));
    if (date.getUTCFullYear() !== y || date.getUTCMonth() !== mo || date.getUTCDate() !== d) {
      return null; // rejects 2024-02-30 and similar
    }
    return date;
  }

  function toISODate(value) {
    var date = parseDate(value);
    return date ? date.toISOString().slice(0, 10) : null;
  }

  function dayValue(isoDate) {
    return parseDate(isoDate).getTime();
  }

  function makeId() {
    idSeq += 1;
    return 'c-' + idSeq.toString(36) + '-' + Date.now().toString(36);
  }

  function normalizeCategory(value) {
    var text = String(value == null ? '' : value).trim().toLowerCase();
    if (text === 'ethics' || text === 'ethics ce' || text === 'ethics / professional conduct') {
      return 'ethics';
    }
    if (text === 'qualifying' || text === 'qualifying ce' || text === 'general') {
      return 'qualifying';
    }
    return null;
  }

  // Returns a normalized course or throws an Error with a user-safe message.
  function validateCourse(course) {
    if (!course || typeof course !== 'object' || Array.isArray(course)) {
      throw new Error('Course must be an object.');
    }

    var date = toISODate(course.date);
    if (!date) {
      throw new Error('Course date must be a valid calendar date (YYYY-MM-DD).');
    }

    var title = String(course.title == null ? '' : course.title).trim();
    if (!title) {
      throw new Error('Course title is required.');
    }

    var provider = course.provider == null ? '' : String(course.provider).trim();

    var hours = Number(course.hours);
    if (!isFinite(hours) || hours <= 0) {
      throw new Error('Course hours must be greater than zero.');
    }
    if (Math.abs(hours * 2 - Math.round(hours * 2)) > 1e-9) {
      throw new Error('Course hours must be in 0.5-hour increments.');
    }
    hours = round2(hours);

    var category = normalizeCategory(course.category);
    if (!category) {
      throw new Error('Course category must be Qualifying CE or Ethics.');
    }

    var certificate = null;
    var flag = course.certificate;
    if (flag === true || flag === 1 || flag === 'true' || flag === 'yes' || flag === 'on') {
      certificate = true;
    } else if (flag === false || flag === 0 || flag === 'false' || flag === 'no') {
      certificate = false;
    }

    return {
      id: course.id ? String(course.id) : makeId(),
      date: date,
      title: title,
      provider: provider,
      hours: hours,
      category: category,
      programNumber: cleanText(course.programNumber, 80),
      location: cleanText(course.location, 120),
      instructor: cleanText(course.instructor, 120),
      certificate: certificate
    };
  }

  // Reports which §10.6(h)(1) items are still missing for one course. Records are kept
  // separate from hour compliance: an incomplete record never changes the hour math.
  function recordStatus(course) {
    var c = validateCourse(course);
    var missing = [];
    RECORDS.items.forEach(function (item) {
      if (item.key === 'certificate') {
        if (c.certificate !== true) missing.push(item.label);
      } else if (!c[item.key]) {
        missing.push(item.label);
      }
    });
    return {
      complete: missing.length === 0,
      missing: missing,
      citation: RECORDS.citation
    };
  }

  // Returns {start, end} as ISO dates or throws.
  function validateCycle(cycleStart, cycleEnd) {
    var start = toISODate(cycleStart);
    if (!start) {
      throw new Error('Cycle start date must be a valid calendar date (YYYY-MM-DD).');
    }
    var end = toISODate(cycleEnd);
    if (!end) {
      throw new Error('Cycle end date must be a valid calendar date (YYYY-MM-DD).');
    }
    if (dayValue(end) < dayValue(start)) {
      throw new Error('Cycle end date must be on or after the cycle start date.');
    }
    return { start: start, end: end };
  }

  // A 3-year enrollment cycle runs January 1 (end year - 2) through December 31 (end year).
  // Which end year applies depends on the credential holder's own cycle, so this helper only
  // converts a chosen end year into dates; it makes no claim about the correct year.
  function cycleDatesForEndYear(endYear, cycleYears) {
    var years = cycleYears == null ? 3 : Number(cycleYears);
    var year = Number(endYear);
    if (!isFinite(year) || Math.floor(year) !== year || year < 1990 || year > 2100) {
      throw new Error('Cycle end year must be a four-digit calendar year.');
    }
    if (!isFinite(years) || Math.floor(years) !== years || years < 1 || years > 10) {
      throw new Error('Cycle length must be a whole number of years between 1 and 10.');
    }
    return {
      start: String(year - years + 1) + '-01-01',
      end: String(year) + '-12-31'
    };
  }

  function plural(n, word) {
    return n === 1 ? word : word + 's';
  }

  function cycleSummary(courses, cycleStart, cycleEnd) {
    if (!Array.isArray(courses)) {
      throw new Error('Courses must be an array.');
    }

    var cycle = validateCycle(cycleStart, cycleEnd);
    var startMs = dayValue(cycle.start);
    var endMs = dayValue(cycle.end);
    var inCycle = [];
    var excludedCount = 0;

    courses.forEach(function (raw, index) {
      var course;
      try {
        course = validateCourse(raw);
      } catch (err) {
        throw new Error('Course ' + (index + 1) + ': ' + err.message);
      }
      var ms = dayValue(course.date);
      if (ms < startMs || ms > endMs) {
        excludedCount += 1;
        return;
      }
      inCycle.push(course);
    });

    var firstYear = Number(cycle.start.slice(0, 4));
    var lastYear = Number(cycle.end.slice(0, 4));
    var byYear = {};
    for (var y = firstYear; y <= lastYear; y += 1) {
      byYear[y] = { year: y, hours: 0, ethics: 0, qualifying: 0, courseCount: 0 };
    }

    var totalHours = 0;
    var ethicsHours = 0;
    var qualifyingHours = 0;

    inCycle.forEach(function (course) {
      var bucket = byYear[Number(course.date.slice(0, 4))];
      bucket.hours = round2(bucket.hours + course.hours);
      bucket.courseCount += 1;
      totalHours = round2(totalHours + course.hours);
      if (course.category === 'ethics') {
        bucket.ethics = round2(bucket.ethics + course.hours);
        ethicsHours = round2(ethicsHours + course.hours);
      } else {
        bucket.qualifying = round2(bucket.qualifying + course.hours);
        qualifyingHours = round2(qualifyingHours + course.hours);
      }
    });

    var yearly = [];
    var gaps = [];

    Object.keys(byYear).map(Number).sort(function (a, b) { return a - b; }).forEach(function (year) {
      var row = byYear[year];
      row.hoursMet = row.hours >= REQUIREMENTS.annualHours;
      row.ethicsMet = row.ethics >= REQUIREMENTS.annualEthics;
      row.hoursRemaining = Math.max(0, round2(REQUIREMENTS.annualHours - row.hours));
      row.ethicsRemaining = Math.max(0, round2(REQUIREMENTS.annualEthics - row.ethics));
      yearly.push(row);

      if (!row.hoursMet || !row.ethicsMet) {
        var parts = [];
        if (!row.hoursMet) {
          parts.push(row.hoursRemaining + ' more ' +
            plural(row.hoursRemaining, 'hour') + ' for the 16-hour minimum (' +
            row.hours + '/16)');
        }
        if (!row.ethicsMet) {
          parts.push(row.ethicsRemaining + ' more ethics ' +
            plural(row.ethicsRemaining, 'hour') + ' (' + row.ethics + '/2)');
        }
        gaps.push({
          scope: 'year',
          year: year,
          kinds: [].concat(!row.hoursMet ? ['hours'] : [], !row.ethicsMet ? ['ethics'] : []),
          message: year + ': ' + parts.join(' and ') + '.'
        });
      }
    });

    var remaining = {
      total: Math.max(0, round2(REQUIREMENTS.cycleHours - totalHours)),
      qualifying: Math.max(0, round2(REQUIREMENTS.qualifyingHours - qualifyingHours)),
      ethics: Math.max(0, round2(REQUIREMENTS.ethicsHours - ethicsHours))
    };

    if (remaining.total > 0) {
      gaps.unshift({
        scope: 'cycle',
        year: null,
        kinds: ['hours'],
        message: 'Cycle total: ' + remaining.total + ' more ' +
          plural(remaining.total, 'hour') + ' needed to reach 72 (' +
          totalHours + '/72).'
      });
    }
    if (remaining.qualifying > 0) {
      gaps.splice(remaining.total > 0 ? 1 : 0, 0, {
        scope: 'cycle',
        year: null,
        kinds: ['qualifying'],
        message: 'Qualifying CE: ' + remaining.qualifying + ' more ' +
          plural(remaining.qualifying, 'hour') + ' needed to reach 66 (' +
          qualifyingHours + '/66). Ethics hours do not count here.'
      });
    }
    if (remaining.ethics > 0) {
      gaps.splice((remaining.total > 0 ? 1 : 0) + (remaining.qualifying > 0 ? 1 : 0), 0, {
        scope: 'cycle',
        year: null,
        kinds: ['ethics'],
        message: 'Ethics: ' + remaining.ethics + ' more ' +
          plural(remaining.ethics, 'hour') + ' needed to reach 6 (' +
          ethicsHours + '/6).'
      });
    }

    var cycleMet =
      totalHours >= REQUIREMENTS.cycleHours &&
      qualifyingHours >= REQUIREMENTS.qualifyingHours &&
      ethicsHours >= REQUIREMENTS.ethicsHours;

    var passed = cycleMet && yearly.every(function (row) {
      return row.hoursMet && row.ethicsMet;
    });

    var recordRows = inCycle.map(function (course) {
      return {
        id: course.id,
        title: course.title,
        date: course.date,
        missing: recordStatus(course).missing
      };
    });
    var recordsIncomplete = recordRows.filter(function (row) { return row.missing.length > 0; });

    return {
      cycleStart: cycle.start,
      cycleEnd: cycle.end,
      totalHours: totalHours,
      qualifyingHours: qualifyingHours,
      ethicsHours: ethicsHours,
      courseCount: inCycle.length,
      excludedCount: excludedCount,
      remaining: remaining,
      yearly: yearly,
      gaps: gaps,
      cycleMet: cycleMet,
      passed: passed,
      records: {
        citation: RECORDS.citation,
        retentionYears: RECORDS.retentionYears,
        total: inCycle.length,
        complete: inCycle.length - recordsIncomplete.length,
        incomplete: recordsIncomplete
      }
    };
  }

  // Serializes a {cycle: {start, end}, courses: []} state to a backup string.
  function exportData(state) {
    if (!state || typeof state !== 'object') {
      throw new Error('Nothing to export.');
    }
    var cycle = validateCycle(
      state.cycle && state.cycle.start,
      state.cycle && state.cycle.end
    );
    if (state.courses != null && !Array.isArray(state.courses)) {
      throw new Error('Courses must be an array.');
    }
    var courses = (state.courses || []).map(function (course, index) {
      try {
        return validateCourse(course);
      } catch (err) {
        throw new Error('Course ' + (index + 1) + ': ' + err.message);
      }
    });

    return JSON.stringify({
      app: 'ea-ce-tracker',
      version: 1,
      exportedAt: new Date().toISOString(),
      cycle: cycle,
      courses: courses
    }, null, 2);
  }

  // Parses a backup (string or object) and returns {cycle, courses}. Throws on
  // anything invalid so the app never replaces good data with a bad import.
  function importData(json) {
    var data = json;
    if (typeof json === 'string') {
      data = JSON.parse(json);
    }
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      throw new Error('Backup must be a JSON object.');
    }
    if (data.version != null && Number(data.version) !== 1) {
      throw new Error('Unsupported backup version: ' + data.version + '.');
    }

    var rawCycle = data.cycle || {};
    var cycle = validateCycle(
      rawCycle.start != null ? rawCycle.start : data.cycleStart,
      rawCycle.end != null ? rawCycle.end : data.cycleEnd
    );

    if (!Array.isArray(data.courses)) {
      throw new Error('Backup must include a courses array.');
    }
    var courses = data.courses.map(function (course, index) {
      try {
        return validateCourse(course);
      } catch (err) {
        throw new Error('Course ' + (index + 1) + ': ' + err.message);
      }
    });

    return { cycle: cycle, courses: courses };
  }

  function sortCourses(courses) {
    return courses.slice().sort(function (a, b) {
      if (a.date !== b.date) return a.date < b.date ? -1 : 1;
      return String(a.title).localeCompare(String(b.title));
    });
  }

  function formatHours(n) {
    return String(round2(Number(n) || 0));
  }

  // ---------------------------------------------------------------------
  // UI adapter: a small stateful tracker used by index.html. It converts the
  // app's year/config model to the date-based engine and back.
  // ---------------------------------------------------------------------
  function createCETracker(config) {
    var cfg = normalizeConfig(config);
    var entries = [];

    function normalizeConfig(c) {
      c = c || {};
      var end = Number(c.cycleEndYear);
      if (!isFinite(end)) end = new Date().getUTCFullYear();
      var years = Number(c.cycleYears);
      if (!isFinite(years) || years < 1) years = 3;
      var total = Number(c.cycleHours);
      if (!isFinite(total) || total < 0) total = 72;
      var ethics = Number(c.cycleEthicsHours);
      if (!isFinite(ethics) || ethics < 0) ethics = 6;
      var annual = Number(c.annualMinHours);
      if (!isFinite(annual) || annual < 0) annual = 16;
      var annualEthics = Number(c.annualEthicsMin);
      if (!isFinite(annualEthics) || annualEthics < 0) annualEthics = 2;
      var cats = Array.isArray(c.ethicsCategories) ? c.ethicsCategories.slice() : ['ethics'];
      return {
        cycleYears: Math.max(1, Math.round(years)),
        cycleEndYear: Math.round(end),
        cycleHours: round2(total),
        cycleEthicsHours: round2(ethics),
        cycleQualifyingHours: Math.max(0, round2(total - ethics)),
        annualMinHours: round2(annual),
        annualEthicsMin: round2(annualEthics),
        ethicsCategories: cats,
        source: c.source || ''
      };
    }

    function isEthics(category) {
      return cfg.ethicsCategories.indexOf(String(category)) !== -1;
    }

    function cycleRange() {
      var startYear = cfg.cycleEndYear - cfg.cycleYears + 1;
      return { start: startYear + '-01-01', end: cfg.cycleEndYear + '-12-31' };
    }

    function normalizeEntry(raw) {
      if (!raw || typeof raw !== 'object') throw new Error('Entry must be an object.');
      var date = raw.date ? toISODate(raw.date) : null;
      var year = Number(raw.year);
      if (!date) {
        if (!isFinite(year)) year = new Date().getUTCFullYear();
        date = year + '-01-01';
      }
      if (!isFinite(year)) year = Number(date.slice(0, 4));
      var course = validateCourse({
        id: raw.id,
        date: date,
        title: raw.title,
        provider: raw.provider,
        hours: raw.hours,
        category: isEthics(raw.category) ? 'ethics' : 'qualifying',
        programNumber: raw.programNumber,
        location: raw.location,
        instructor: raw.instructor,
        certificate: raw.certificate
      });
      return {
        id: course.id,
        year: Number(date.slice(0, 4)),
        date: date,
        provider: course.provider,
        title: course.title,
        hours: course.hours,
        category: raw.category == null ? course.category : String(raw.category),
        programNumber: course.programNumber,
        location: course.location,
        instructor: course.instructor,
        certificate: course.certificate
      };
    }

    function summary() {
      var range = cycleRange();
      var courses = entries.map(function (e) {
        return {
          id: e.id, date: e.date, title: e.title, provider: e.provider,
          hours: e.hours, category: isEthics(e.category) ? 'ethics' : 'qualifying',
          programNumber: e.programNumber, location: e.location,
          instructor: e.instructor, certificate: e.certificate
        };
      });
      var s = cycleSummary(courses, range.start, range.end);
      var perYear = s.yearly.map(function (row) {
        return {
          year: row.year,
          hours: row.hours,
          ethics: row.ethics,
          qualifying: row.qualifying,
          annualMet: cfg.annualMinHours > 0 ? row.hours >= cfg.annualMinHours : null,
          ethicsMet: cfg.annualEthicsMin > 0 ? row.ethics >= cfg.annualEthicsMin : null,
          inWindow: true
        };
      });
      return {
        cycleTotal: s.totalHours,
        cycleHours: cfg.cycleHours,
        cycleRemaining: Math.max(0, round2(cfg.cycleHours - s.totalHours)),
        cycleWindow: perYear.map(function (y) { return y.year; }),
        qualifyingTotal: s.qualifyingHours,
        qualifyingHours: cfg.cycleQualifyingHours,
        ethicsTotal: s.ethicsHours,
        ethicsHours: cfg.cycleEthicsHours,
        perYear: perYear,
        gaps: s.gaps,
        passed: s.passed,
        records: s.records,
        annualMinHours: cfg.annualMinHours,
        annualEthicsMin: cfg.annualEthicsMin
      };
    }

    return {
      addEntry: function (raw) {
        var entry = normalizeEntry(raw);
        entries.push(entry);
        return Object.assign({}, entry);
      },
      removeEntry: function (id) {
        entries = entries.filter(function (e) { return e.id !== id; });
      },
      setEntries: function (list) {
        if (!Array.isArray(list)) throw new Error('Entries must be an array.');
        entries = list.map(normalizeEntry);
      },
      getEntries: function () {
        return entries.map(function (e) { return Object.assign({}, e); });
      },
      getConfig: function () { return Object.assign({}, cfg); },
      summary: summary,
      isEthics: isEthics,
      serialize: function () {
        return JSON.stringify({ app: 'ea-ce-tracker', version: 1, config: cfg, entries: entries }, null, 2);
      }
    };
  }

  return {
    REQUIREMENTS: REQUIREMENTS,
    CATEGORIES: CATEGORIES,
    RECORDS: RECORDS,
    validateCourse: validateCourse,
    validateCycle: validateCycle,
    cycleDatesForEndYear: cycleDatesForEndYear,
    cycleSummary: cycleSummary,
    recordStatus: recordStatus,
    exportData: exportData,
    importData: importData,
    createCETracker: createCETracker,
    sortCourses: sortCourses,
    formatHours: formatHours,
    toISODate: toISODate
  };
}));

// Browser convenience alias used by index.html.
if (typeof window !== 'undefined' && window.EAEngine && window.EAEngine.createCETracker) {
  window.createCETracker = window.EAEngine.createCETracker;
}
