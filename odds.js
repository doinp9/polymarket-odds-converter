// Polymarket Odds Converter — shared conversion logic
// Used by both the content script and the popup so formats stay in sync.

const PMOdds = (function () {
  "use strict";

  // Standard UK fractional odds ladder. Used to find the closest "named"
  // fractional representation rather than a raw GCD reduction (which produces
  // ugly fractions like 9/16 or 63/37 that no bookmaker would display).
  const UK_FRACTIONAL = [
    [1,1000],[1,500],[1,250],[1,200],[1,150],[1,100],[1,80],[1,66],[1,50],[1,40],
    [1,33],[1,28],[1,25],[1,22],[1,20],[1,18],[1,16],[1,14],[1,12],[1,11],
    [1,10],[1,9],[1,8],[1,7],[1,6],[2,11],[1,5],[2,9],[1,4],[2,7],
    [3,10],[1,3],[4,11],[2,5],[4,9],[1,2],[8,15],[4,7],[8,13],[4,6],
    [8,11],[4,5],[5,6],[10,11],[1,1],[21,20],[11,10],[23,20],[6,5],[5,4],
    [11,8],[6,4],[13,8],[7,4],[15,8],[2,1],[21,10],[11,5],[9,4],[12,5],
    [5,2],[11,4],[3,1],[10,3],[7,2],[4,1],[9,2],[5,1],[11,2],[6,1],
    [13,2],[7,1],[15,2],[8,1],[17,2],[9,1],[10,1],[11,1],[12,1],[14,1],
    [16,1],[20,1],[22,1],[25,1],[28,1],[33,1],[40,1],[50,1],[66,1],[80,1],
    [100,1],[150,1],[200,1],[250,1],[500,1],[1000,1]
  ];

  function normalizeMode(v) {
    if (v === "off" || v === "decimal" || v === "american" || v === "fractional") return v;
    return "decimal";
  }

  function normalizeDecimals(v) {
    const n = parseInt(v, 10);
    return (n === 2 || n === 3) ? n : 3;
  }

  function toDecimalStr(cents, decimals) {
    const d = normalizeDecimals(decimals);
    return (100 / cents).toFixed(d);
  }

  function toAmericanStr(cents) {
    const p = cents / 100;
    let val;
    if (p >= 0.5) val = -Math.round((100 * p) / (1 - p));
    else val = Math.round((100 * (1 - p)) / p);
    return (val > 0 ? "+" : "") + val;
  }

  function toFractionalStr(cents) {
    const target = 100 / cents;
    let best = UK_FRACTIONAL[0];
    let bestErr = Infinity;
    for (let i = 0; i < UK_FRACTIONAL.length; i++) {
      const f = UK_FRACTIONAL[i];
      const dec = f[0] / f[1] + 1;
      const err = Math.abs(dec - target);
      if (err < bestErr) {
        bestErr = err;
        best = f;
      }
    }
    return best[0] + "/" + best[1];
  }

  function format(mode, cents, decimals) {
    if (mode === "decimal") return toDecimalStr(cents, decimals);
    if (mode === "american") return toAmericanStr(cents);
    if (mode === "fractional") return toFractionalStr(cents);
    return "";
  }

  return {
    normalizeMode: normalizeMode,
    normalizeDecimals: normalizeDecimals,
    toDecimalStr: toDecimalStr,
    toAmericanStr: toAmericanStr,
    toFractionalStr: toFractionalStr,
    format: format
  };
})();

// Make accessible to both content script (where IIFE pattern shadows top-level)
// and popup script. Both load this file in their own execution context.
if (typeof window !== "undefined") {
  window.PMOdds = PMOdds;
}
