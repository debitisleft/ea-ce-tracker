// EA CE Tracker — brand and rule configuration.
// Edit these values to white-label the tool; index.html reads them at load time.
'use strict';

var EA_CE_CONFIG = {
  firmName: 'Debit Is Left',
  brandName: 'Debit Is Left',
  productName: 'EA CE Tracker',
  seoTitle: 'EA CE Tracker: 72-Hour Cycle, 16-Hour Yearly Minimum',
  tagline: 'Track your Enrolled Agent continuing-education hours against the 72-hour cycle, the 16-hour yearly minimum and the 2-hour ethics rule.',
  accent: '#1f5f8b',
  disclaimer: 'This tracker is a planning aid, not tax or legal advice. Requirements and recordkeeping items are based on IRS Circular 230 section 10.6(e) and 10.6(h) and may change. Verify your continuing-education obligation with the IRS or your credentialing body before relying on this summary.',
  categories: [
    { id: 'ethics', label: 'Ethics' },
    { id: 'federal-tax', label: 'Federal tax law' },
    { id: 'federal-tax-update', label: 'Federal tax law update' },
    { id: 'other', label: 'Other qualifying CE' }
  ],
  presets: {
    ea: {
      cycleYears: 3,
      cycleHours: 72,
      cycleEthicsHours: 6,
      cycleEndYear: new Date().getFullYear(),
      annualMinHours: 16,
      annualEthicsMin: 2,
      ethicsCategories: ['ethics'],
      source: 'IRS: 72 hours per 3-year cycle (66 qualifying + 6 ethics). At least 16 hours per year, including 2 ethics. Verify your exact renewal cycle.'
    }
  },
  defaultPreset: 'ea'
};

if (typeof module !== 'undefined' && module.exports) {
  module.exports = EA_CE_CONFIG;
}
if (typeof window !== 'undefined') {
  window.EA_CE_CONFIG = EA_CE_CONFIG;
  window.CE_DEFAULT_CATEGORIES = EA_CE_CONFIG.categories;
}
