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

  /* ---------- CPRS medication list layout ----------
   * Follows what VistA's TIU medication objects print (routines TIULMED,
   * TIULMED1, TIULMED3): a status column at the right edge, sigs wrapped onto
   * indented lines, optional "1)" numbering, section headers, and dated
   * columns (Issu/Last/Expr/Strt/Stop) in the detailed versions.
   */
  var MED_STATUS =
    "ACTIVE \\(S\\)|ACTIVE\\/SUSP|ACTIVE|REFILL|PROVIDER HOLD|HOLD|ON CALL|" +
    "NON-VERIFIED|DRUG INTERACTIONS|INCOMPLETE|PENDING|" +
    "DISCONTINUED \\(EDIT\\)|DISCONTINUED BY PROVIDER|DISCONTINUED|EXPIRED|DELETED|SUSPENDED";
  var STATUS_COLUMN = new RegExp("\\s{2,}(" + MED_STATUS + ")\\s*$", "i");
  var STATUS_WRAPPED = /\s{2,}(PROVIDER|DRUG|DISCONTINUED|ACTIVE)\s*$/i;
  var STATUS_REMAINDER = /(?:^|\s{2,})(HOLD|INTERACTIONS|\(EDIT\)|BY PROVIDER|\(S\))\s*$/i;
  var STARTS_LIKE_DRUG =
    /^(?:NON-VA\s+)?[A-Z][A-Z0-9 ,.()\/'-]*?\s\d[\d.,]*(?:\/[\d.]+)?\s*(?:MG|MCG|GM|G|MEQ|UNITS?|UNT|ML|%)(?![A-Z])/i;

  function normalizeMedStatus(raw) {
    var s = String(raw || "").toUpperCase().trim();
    if (!s) return "";
    if (/^(?:ACTIVE|REFILL|ON CALL|SUSPENDED)/.test(s)) return "ACTIVE";
    if (/HOLD/.test(s)) return "HOLD";
    if (/^DISCONTINUED|^DELETED/.test(s)) return "DISCONTINUED";
    if (/^EXPIRED/.test(s)) return "EXPIRED";
    return "PENDING";
  }

  function isMedListFurniture(line) {
    return (
      /^[=\-_*\s]+$/.test(line) ||
      /^=+ *Drug Class/i.test(line) ||
      /^\d+ Total Medications$/i.test(line) ||
      /^No Medications Found$/i.test(line) ||
      /^\((?:in|ex)cluding Supplies\):?$/i.test(line) ||
      /^\* *\* *WARNING/i.test(line) ||
      /^Medications belonging to multiple drug classes/i.test(line) ||
      /^under a single drug class\./i.test(line) ||
      /^determine the drug class of some/i.test(line) ||
      /^(?:Issue|Start|Stop) Date$/i.test(line) ||
      /^Status\s+Last Fill$/i.test(line)
    );
  }

  function isMedListHeader(line) {
    if (/\d\s*(?:MG|MCG|GM|MEQ|ML|UNITS?|%)(?![A-Z])/i.test(line)) return false;
    return /^(?:(?:CURRENT|PRIOR|HOME|DISCHARGE|ACTIVE|PENDING|INACTIVE|RECENTLY EXPIRED|INPATIENT|OUTPATIENT|NON-VA|AND|ALL)\s+)*(?:MEDICATIONS?|MEDS)\b(?:\s*\(.*\))?\s*:?(?:\s+(?:Status|Refills)(?:\s+(?:Stop Date|Expiration))?)?$/i.test(
      line
    );
  }

  /**
   * Split a pasted medication list into one entry per drug.
   * @returns {{text:string,status:string,nonVa:boolean}[]}
   */
  function splitMedEntries(rawText) {
    var lines = String(rawText || "")
      .replace(/\r\n?/g, "\n")
      .replace(/\t/g, "    ")
      .split("\n");
    var entries = [];
    var cur = null;
    var section = "";

    function close() {
      if (cur) entries.push(cur);
      cur = null;
    }

    for (var i = 0; i < lines.length; i++) {
      var line = lines[i].replace(/\s+$/, "");
      var body = line.trim();
      if (!body) {
        // Blank lines separate sections, never a drug from its own sig.
        close();
        continue;
      }
      if (isMedListFurniture(body)) {
        close();
        continue;
      }
      if (isMedListHeader(body)) {
        close();
        section = /NON-VA/i.test(body)
          ? "NON-VA"
          : /^PENDING/i.test(body)
            ? "PENDING"
            : "";
        continue;
      }

      var indent = line.length - line.replace(/^\s+/, "").length;
      var numbered = body.match(/^\d{1,3}\)\s*(.*)$/);
      var bulleted = body.match(/^(?:[-*\u2022]|\d{1,3}\.)\s+(.*)$/);
      var isLabel = /^(?:Sig|Directions|Status|Qty|Quantity|Refills|Provider|Give|Indication)\s*:/i.test(body);

      var continues = false;
      if (cur && !numbered && !bulleted) {
        if (isLabel || cur.numbered) continues = true;
        else if (indent >= cur.indent + 2) continues = true;
        else if (cur.hasColumn && !STATUS_COLUMN.test(line) && !STARTS_LIKE_DRUG.test(body)) {
          continues = true; // indentation was lost when the list was copied
        }
      }

      // Dated columns from the "detailed" lists carry no sig information.
      var text = (numbered ? numbered[1] : bulleted ? bulleted[1] : body)
        .replace(/\s*\b(?:Issu|Last|Expr|Strt|Stop):\s*(?:\d{2}-\d{2}-\d{2}|-*)?/g, "")
        .replace(/\s{2,}Refills:\s*\d+/g, "");

      if (continues) {
        var rest = text.match(STATUS_REMAINDER);
        if (rest && cur.statusWrapped) {
          cur.status = normalizeMedStatus(cur.statusWrapped + " " + rest[1]);
          cur.statusWrapped = "";
          text = text.slice(0, rest.index);
        }
        if (text.trim()) cur.text += (isLabel ? "   " : " ") + text.trim();
        continue;
      }

      close();
      cur = {
        text: "",
        status: "",
        nonVa: section === "NON-VA",
        indent: indent,
        numbered: Boolean(numbered),
        hasColumn: false,
        statusWrapped: "",
      };
      var column = text.match(STATUS_COLUMN);
      var wrapped = column ? null : text.match(STATUS_WRAPPED);
      if (column) {
        cur.status = normalizeMedStatus(column[1]);
        cur.hasColumn = true;
        // "DISCONTINUED" and "ACTIVE" can still finish on the next line.
        if (/^(?:DISCONTINUED|ACTIVE)$/i.test(column[1])) cur.statusWrapped = column[1];
        text = text.slice(0, column.index);
      } else if (wrapped) {
        cur.hasColumn = true;
        cur.statusWrapped = wrapped[1];
        cur.status = /^PROVIDER$/i.test(wrapped[1]) ? "HOLD" : "PENDING";
        text = text.slice(0, wrapped.index);
      } else if (section === "PENDING") {
        cur.status = "PENDING";
      }
      cur.text = text.trim();
      if (/^NON-VA\s+/i.test(cur.text)) {
        cur.nonVa = true;
        cur.text = cur.text.replace(/^NON-VA\s+/i, "");
      }
    }
    close();

    return entries
      .filter(function (e) {
        return Boolean(e.text);
      })
      .map(function (e) {
        return { text: e.text, status: e.status, nonVa: e.nonVa };
      });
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
    splitMedEntries: splitMedEntries,
    normalizeMedStatus: normalizeMedStatus,
  };

  if (typeof module === "object" && module.exports) {
    module.exports = Utils;
  } else {
    ns.Utils = Utils;
  }
})(typeof globalThis !== "undefined" ? globalThis : this);
