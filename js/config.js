// MRB Cleaning & Services — app settings.
// Leave API_URL empty to run the app in DEMO MODE (sample data saved only in this browser).
window.MRB_CONFIG = {
  // Your Apps Script Web app URL (Deploy > Manage deployments). It ends in /exec.
  API_URL: 'https://script.google.com/macros/s/AKfycbwJqsA9bJEUuTdQLpjeD49NWufMWncAIrZkQxD7gX0tJtS3qsK_Xx5nMZJbjyxBaD3l/exec',
  // Your Google OAuth Client ID (Google Cloud Console > Credentials). Ends in .apps.googleusercontent.com
  GOOGLE_CLIENT_ID: '1076884967475-0ik9thkqflien716rnek5pmr9hfc8j93.apps.googleusercontent.com',

  BUSINESS: {
    name: 'MRB Cleaning & Services',
    phone: '+61 424 844 133',
    email: 'mrbcleaning.au@gmail.com',
    website: 'https://www.mrbcleaningservices.com.au',
    address: '109 Joseph St, Lidcombe NSW 2141, Australia',
  },
  // Sites the team leaders work at (from the Daily Site Inspection and Stock Count forms).
  SITES: ['Preston', 'Lidcombe'],
  CURRENCY: 'AUD',
  LOCALE: 'en-AU',
  SERVICES: ['Regular clean', 'Deep clean', 'End of lease', 'Office clean', 'Carpet clean', 'Window clean', 'Airbnb turnover'],
};
