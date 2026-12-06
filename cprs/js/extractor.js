/* CPRS Workbench — Tool 5: Clinical Data & Cohort Extractor (QI / Research)
 * Runs user-defined regex/keyword rules across multiple local de-identified .txt files
 * entirely in-browser, captures ±60 char context snippets, flags potential PHI patterns,
 * and exports verified results to CSV.
 */
(function (root) {
  "use strict";

  var PRESET_RULES = [
    {
      id: "lvef",
      label: "LVEF %",
      pattern: "(?:LVEF|ejection fraction|EF)\\s*(?:of|is|estimated at|:|=)?\\s*(\\d{1,2}(?:\\s*[-–]\\s*\\d{1,2})?\\s*%)",
      flags: "gi",
      captureGroup: 1,
    },
    {
      id: "tnm",
      label: "TNM / Cancer Stage",
      pattern: "\\b([cp]?T[0-4x][a-c]?N[0-3x][a-c]?M[01x][a-c]?|Stage\\s+(?:I{1,3}|IV)[A-C]?)\\b",
      flags: "gi",
      captureGroup: 1,
    },
    {
      id: "smoking",
      label: "Smoking / Pack-Years",
      pattern: "((?:current|former|never)\\s+smoker[^.;\\n]{0,40}|\\d+\\s*pack[- ]years?)",
      flags: "gi",
      captureGroup: 1,
    },
    {
      id: "disposition",
      label: "Discharge Disposition",
      pattern: "discharged\\s+(?:to\\s+)?(home(?:\\s+with\\s+home\\s+health)?|acute\\s+rehab(?:\\s+facility)?|SNF|skilled\\s+nursing|LTACH|hospice)",
      flags: "gi",
      captureGroup: 1,
    },
    {
      id: "medStart",
      label: "Started Medication",
      pattern: "started\\s+([A-Za-z][A-Za-z0-9\\/\\-\\s]{2,35}?)(?:\\s+on\\s+|\\.|\\n|$)",
      flags: "gi",
      captureGroup: 1,
    },
  ];

  function detectPotentialPhi(files) {
    var warnings = [];
    var ssnRe = /\b\d{3}-\d{2}-\d{4}\b/;
    var dobLabelRe = /\b(?:DOB|Date of Birth)\s*[:=]\s*\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4}/i;
    var mrnRe = /\b(?:MRN|Medical Record)\s*[:=#]?\s*\d{5,}/i;

    files.forEach(function (f) {
      var hits = [];
      if (ssnRe.test(f.text)) hits.push("SSN-like pattern (###-##-####)");
      if (dobLabelRe.test(f.text)) hits.push("Labeled DOB");
      if (mrnRe.test(f.text)) hits.push("Labeled MRN");
      if (hits.length) {
        warnings.push({ file: f.name, reasons: hits });
      }
    });
    return warnings;
  }

  function compileRule(rule) {
    if (!rule || !rule.pattern) {
      return { ok: false, error: "Pattern cannot be empty." };
    }
    var flags = String(rule.flags || "gi");
    if (flags.indexOf("g") === -1) flags += "g";
    try {
      var re = new RegExp(rule.pattern, flags);
      return { ok: true, regex: re };
    } catch (err) {
      return { ok: false, error: err.message || "Invalid regex" };
    }
  }

  function buildSnippet(text, index, matchLen, radius) {
    var r = radius || 60;
    var start = Math.max(0, index - r);
    var end = Math.min(text.length, index + matchLen + r);
    var prefix = start > 0 ? "..." : "";
    var suffix = end < text.length ? "..." : "";
    return (
      prefix +
      text.slice(start, end).replace(/\s+/g, " ").trim() +
      suffix
    );
  }

  function runExtraction(files, rules) {
    var results = [];
    var errors = [];
    var rowCounter = 1;

    rules.forEach(function (rule) {
      var compiled = compileRule(rule);
      if (!compiled.ok) {
        errors.push({
          ruleLabel: rule.label || rule.pattern,
          error: compiled.error,
        });
        return;
      }

      files.forEach(function (file) {
        var re = new RegExp(compiled.regex.source, compiled.regex.flags);
        var match;
        var guard = 0;
        while ((match = re.exec(file.text)) !== null) {
          guard++;
          if (guard > 500) break; // prevent infinite loop on zero-width regex
          if (match[0].length === 0) {
            re.lastIndex++;
            continue;
          }
          var groupIdx = Number(rule.captureGroup || 0);
          var extracted =
            groupIdx > 0 && match[groupIdx] != null
              ? match[groupIdx]
              : match[0];
          results.push({
            id: "row-" + rowCounter++,
            file: file.name,
            ruleId: rule.id || rule.label,
            ruleLabel: rule.label || rule.pattern,
            value: String(extracted).trim(),
            snippet: buildSnippet(file.text, match.index, match[0].length, 60),
            index: match.index,
            status: "unreviewed", // "unreviewed" | "verified" | "excluded"
          });
        }
      });
    });

    return {
      rows: results,
      errors: errors,
      phiWarnings: detectPotentialPhi(files),
    };
  }

  function toCsv(rows, includeExcluded) {
    var header = ["File", "Rule", "Extracted_Value", "Audit_Status", "Context_Snippet"];
    var lines = [header.join(",")];

    function esc(v) {
      var s = String(v == null ? "" : v);
      if (/[",\n\r]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
      return s;
    }

    rows.forEach(function (r) {
      if (!includeExcluded && r.status === "excluded") return;
      lines.push(
        [
          esc(r.file),
          esc(r.ruleLabel),
          esc(r.value),
          esc(r.status),
          esc(r.snippet),
        ].join(",")
      );
    });
    return lines.join("\n");
  }

  var Extractor = {
    PRESET_RULES: PRESET_RULES,
    detectPotentialPhi: detectPotentialPhi,
    compileRule: compileRule,
    runExtraction: runExtraction,
    toCsv: toCsv,
  };

  if (typeof module === "object" && module.exports) {
    module.exports = Extractor;
  } else {
    root.CPRS = root.CPRS || {};
    root.CPRS.Extractor = Extractor;
  }
})(typeof globalThis !== "undefined" ? globalThis : this);
