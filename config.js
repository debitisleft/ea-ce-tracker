// EA CE Tracker — white-label and requirement configuration.
// All values are editable in-app and persisted to localStorage.
window.EA_CE_CONFIG = {
  // Branding
  firmName: 'Debit Is Left',
  productName: 'EA CE Tracker',
  tagline: 'Track Enrolled Agent continuing-education hours against annual and cycle minimums.',
  accent: '#1f5f8b',

  // Default credential preset (used when the visitor has no saved settings).
  defaultPreset: 'ea',

  presets: {
    ea: {
      label: 'Enrolled Agent (IRS)',
      cycleYears: 3,
      cycleHours: 72,
      annualMinHours: 16,
      annualEthicsMin: 2,
      cycleEndYear: 2026,
      ethicsCategories: ['ethics'],
      source: 'IRS Circular 230 §10.6(e): 72 hours per 3-year enrollment cycle, minimum 16 hours per year including 2 hours of ethics or professional conduct. Verify current requirements at irs.gov.'
    },
    generic: {
      label: 'Custom credential',
      cycleYears: 1,
      cycleHours: 0,
      annualMinHours: 0,
      annualEthicsMin: 0,
      cycleEndYear: 2026,
      ethicsCategories: ['ethics'],
      source: 'Set your own requirements in Settings.'
    }
  },

  categories: [
    { id: 'ethics', label: 'Ethics / Professional Conduct' },
    { id: 'federal-tax', label: 'Federal Tax / Tax-Related' },
    { id: 'other', label: 'Other' }
  ]
};
