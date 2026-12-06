/* CPRS Workbench — Shared Namespace & Pure Utilities
 * Strictly client-side, zero network calls, zero PHI persistence.
 */
(function (root) {
  "use strict";

  var ns = (root.CPRS = root.CPRS || {});

  function escapeHtml(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function trimLines(text) {
    return String(text || "")
      .replace(/\r\n?/g, "\n")
      .split("\n");
  }

  /**
   * 2021 CKD-EPI Creatinine Equation (race-free)
   * @param {number} scr mg/dL
   * @param {number} age years
   * @param {"M"|"F"} sex
   * @returns {number|null} eGFR in mL/min/1.73m2 rounded to integer
   */
  function calcEgfrCkdEpi2021(scr, age, sex) {
    if (!isFinite(scr) || scr <= 0 || !isFinite(age) || age < 18) return null;
    var isFemale = sex === "F";
    var kappa = isFemale ? 0.7 : 0.9;
    var alpha = isFemale ? -0.241 : -0.302;
    var ratio = scr / kappa;
    var minTerm = Math.pow(Math.min(ratio, 1), alpha);
    var maxTerm = Math.pow(Math.max(ratio, 1), -1.2);
    var ageTerm = Math.pow(0.9938, age);
    var sexFactor = isFemale ? 1.012 : 1.0;
    return Math.round(142 * minTerm * maxTerm * ageTerm * sexFactor);
  }

  /**
   * Cockcroft-Gault CrCl estimate (mL/min)
   */
  function calcCrCl(scr, age, weightKg, sex) {
    if (
      !isFinite(scr) ||
      scr <= 0 ||
      !isFinite(age) ||
      age < 18 ||
      !isFinite(weightKg) ||
      weightKg <= 0
    ) {
      return null;
    }
    var base = ((140 - age) * weightKg) / (72 * scr);
    return Math.round(sex === "F" ? base * 0.85 : base);
  }

  function csvEscape(val) {
    var s = String(val == null ? "" : val);
    if (/[",\n\r]/.test(s)) {
      return '"' + s.replace(/"/g, '""') + '"';
    }
    return s;
  }

  var Utils = {
    escapeHtml: escapeHtml,
    trimLines: trimLines,
    calcEgfrCkdEpi2021: calcEgfrCkdEpi2021,
    calcCrCl: calcCrCl,
    csvEscape: csvEscape,
  };

  if (typeof module === "object" && module.exports) {
    module.exports = Utils;
  } else {
    ns.Utils = Utils;
  }
})(typeof globalThis !== "undefined" ? globalThis : this);
