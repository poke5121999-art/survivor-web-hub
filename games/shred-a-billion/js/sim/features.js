// TEMPORARY SWITCHES for two owner-added features. All their code stays in the game; flip a value to true to bring the
// feature back (nothing else to change). Saves made while a feature is on keep its data while it is off (see Ads/Staff load/save).
//   ADS_ENABLED   : the clickable ad bubbles (js/sim/ads.js, js/view/adsview.js)
//   STAFF_ENABLED : the hired staff robot fleet and its "Nhan vien" shop tab (js/sim/staff.js, staffui.js, staffview.js)
// Tests turn them on by hand: node tests set FEATURES.X = true, browser tests load the page with ?features=ads,staff.
export const FEATURES = { ADS_ENABLED: false, STAFF_ENABLED: false };
try { const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('features') : null; if (q) { const l = q.split(','); if (l.includes('ads')) FEATURES.ADS_ENABLED = true; if (l.includes('staff')) FEATURES.STAFF_ENABLED = true; } } catch (e) { /* no location */ }
