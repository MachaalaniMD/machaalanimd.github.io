/* CPRS Workbench — Tool 1: Smart Note & Scut-Sheet Parser
 * Normalizes CPRS vitals, tabular & inline labs, echo/imaging impressions,
 * microbiology cultures/sensitivities, and active meds into structured rounding data
 * and clean 78-col CPRS progress note text (with ASCII fishbone BMP/CBC option).
 */
(function (root) {
  "use strict";

  var Utils =
    typeof module === "object" && module.exports
      ? require("./namespace.js")
      : root.CPRS.Utils;

  var LAB_ALIASES = {
    SODIUM: "Na",
    NA: "Na",
    POTASSIUM: "K",
    K: "K",
    CHLORIDE: "Cl",
    CL: "Cl",
    CO2: "CO2",
    BICARBONATE: "CO2",
    HCO3: "CO2",
    "CARBON DIOXIDE": "CO2",
    BUN: "BUN",
    "UREA NITROGEN": "BUN",
    CREATININE: "Cr",
    CREAT: "Cr",
    CR: "Cr",
    GLUCOSE: "Glu",
    GLU: "Glu",
    CALCIUM: "Ca",
    CA: "Ca",
    MAGNESIUM: "Mg",
    MG: "Mg",
    PHOSPHORUS: "Phos",
    PHOSPHATE: "Phos",
    PHOS: "Phos",
    WBC: "WBC",
    "WHITE BLOOD CELL": "WBC",
    "WHITE BLOOD COUNT": "WBC",
    HEMOGLOBIN: "Hgb",
    HGB: "Hgb",
    HB: "Hgb",
    HEMATOCRIT: "Hct",
    HCT: "Hct",
    PLATELETS: "Plt",
    PLATELET: "Plt",
    "PLATELET COUNT": "Plt",
    PLT: "Plt",
    AST: "AST",
    SGOT: "AST",
    ALT: "ALT",
    SGPT: "ALT",
    "ALKALINE PHOSPHATASE": "ALP",
    "ALK PHOS": "ALP",
    ALP: "ALP",
    "TOTAL BILIRUBIN": "TBili",
    "BILIRUBIN, TOTAL": "TBili",
    "BILIRUBIN,TOTAL": "TBili",
    "BILIRUBIN TOTAL": "TBili",
    "TOT. BILIRUBIN": "TBili",
    "TOT BILIRUBIN": "TBili",
    TBILI: "TBili",
    ALBUMIN: "Albumin",
    ALB: "Albumin",
    LACTATE: "Lactate",
    "LACTIC ACID": "Lactate",
    PROCALCITONIN: "Procalcitonin",
    PROCAL: "Procalcitonin",
    BNP: "BNP",
    "NT-PROBNP": "NT-proBNP",
    "NT PROBNP": "NT-proBNP",
    "PRO-BNP": "NT-proBNP",
    "TROPONIN I": "Troponin",
    "TROPONIN T": "Troponin",
    "TROPONIN-I": "Troponin",
    "TROPONIN I, HIGH SENSITIVITY": "hs-Troponin",
    "TROPONIN-I, HIGH SENSITIVITY": "hs-Troponin",
    TROPONIN: "Troponin",
    INR: "INR",
    PT: "PT",
    PTT: "PTT",
    APTT: "aPTT",
    "HEMOGLOBIN A1C": "A1c",
    HBA1C: "A1c",
    A1C: "A1c",
    TSH: "TSH",
    CRP: "CRP",
    "C-REACTIVE PROTEIN": "CRP",
    ESR: "ESR",
    FERRITIN: "Ferritin",
    "D-DIMER": "D-dimer",
    LIPASE: "Lipase",
    AMYLASE: "Amylase",
    EGFR: "eGFR",
  };

  var BMP_KEYS = ["Na", "K", "Cl", "CO2", "BUN", "Cr", "Glu"];
  var CBC_KEYS = ["WBC", "Hgb", "Hct", "Plt"];

  var MONTHS = {
    JAN: 0, FEB: 1, MAR: 2, APR: 3, MAY: 4, JUN: 5,
    JUL: 6, AUG: 7, SEP: 8, OCT: 9, NOV: 10, DEC: 11,
  };

  function parseTimestamp(str) {
    if (!str) return null;
    // VistA's own format: "May 12, 2026@05:30"
    var v = String(str).match(
      /\b(JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|OCT|NOV|DEC)[A-Z]*\s+(\d{1,2}),?\s*(\d{4})(?:\s*@\s*(\d{1,2}):?(\d{2}))?/i
    );
    if (v) {
      return Date.UTC(
        parseInt(v[3], 10),
        MONTHS[v[1].slice(0, 3).toUpperCase()],
        parseInt(v[2], 10),
        v[4] ? parseInt(v[4], 10) : 0,
        v[5] ? parseInt(v[5], 10) : 0
      );
    }
    var m = String(str).match(
      /\b(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})(?:\s+(\d{1,2}):(\d{2}))?/
    );
    if (!m) return null;
    var month = parseInt(m[1], 10);
    var day = parseInt(m[2], 10);
    var year = parseInt(m[3], 10);
    if (year < 100) year += 2000;
    var hour = m[4] ? parseInt(m[4], 10) : 0;
    var min = m[5] ? parseInt(m[5], 10) : 0;
    var ts = Date.UTC(year, month - 1, day, hour, min);
    return isNaN(ts) ? null : ts;
  }

  function canonicalLabName(rawName) {
    var cleaned = String(rawName || "")
      .trim()
      .replace(/[:;,]+$/, "")
      .replace(/\s+/g, " ")
      .toUpperCase();
    if (LAB_ALIASES[cleaned]) return LAB_ALIASES[cleaned];
    // Try stripping trailing qualifiers like (SERUM) or ,SERUM
    var stripped = cleaned
      .replace(/\s*\([^)]*\)\s*/g, "")
      .replace(/,\s*(SERUM|PLASMA|BLOOD|QUANT|QN)$/i, "")
      .trim();
    if (LAB_ALIASES[stripped]) return LAB_ALIASES[stripped];
    return rawName
      .trim()
      .replace(/\s+/g, " ")
      .replace(/[:]+$/, "");
  }

  function normalizeFlag(flagRaw) {
    if (!flagRaw) return "";
    var f = flagRaw.toUpperCase().replace(/[^HL*C]/g, "");
    if (f.indexOf("H") !== -1) return f.indexOf("*") !== -1 ? "H*" : "H";
    if (f.indexOf("L") !== -1) return f.indexOf("*") !== -1 ? "L*" : "L";
    return f;
  }

  function parseVitals(lines) {
    var readings = {
      temp: [],
      hr: [],
      bp: [],
      rr: [],
      spo2: [],
      weight: [],
    };

    for (var i = 0; i < lines.length; i++) {
      var line = lines[i];
      var ts = parseTimestamp(line);
      var order = i;

      // Temp: T: 100.8 F or Temp: 98.6 F or T 37.2 C
      var tMatch = line.match(
        /(?:^|\s)(?:T|TEMP|TEMPERATURE)\s*[:=]?\s*(\d{2,3}(?:\.\d+)?)\s*(?:°?\s*([FC]))?(?:\s*[\(\[]\s*(\d{2}(?:\.\d+)?)\s*°?\s*([FC])\s*[\)\]])?/i
      );
      if (tMatch) {
        var tVal = parseFloat(tMatch[1]);
        var tUnit = (tMatch[2] || (tVal > 50 ? "F" : "C")).toUpperCase();
        var tF = tUnit === "C" ? +(tVal * 1.8 + 32).toFixed(1) : tVal;
        var tC = tUnit === "C" ? tVal : +((tVal - 32) / 1.8).toFixed(1);
        if (tF >= 85 && tF <= 112) {
          readings.temp.push({ valF: tF, valC: tC, ts: ts, order: order });
        }
      }

      // BP: BP: 124/76 or B/P 118/72
      var bpMatch = line.match(
        /(?:^|\s)(?:B\/?P|BLOOD PRESSURE)\s*[:=]?\s*(\d{2,3})\s*\/\s*(\d{2,3})\b/i
      );
      if (bpMatch) {
        var sbp = parseInt(bpMatch[1], 10);
        var dbp = parseInt(bpMatch[2], 10);
        if (sbp >= 40 && sbp <= 280 && dbp >= 20 && dbp <= 180 && sbp > dbp) {
          readings.bp.push({ sbp: sbp, dbp: dbp, ts: ts, order: order });
        }
      }

      // HR / Pulse: P: 104 or HR: 92 or Pulse: 88
      var hrMatch = line.match(
        /(?:^|\s)(?:HR|PULSE|P)\s*[:=]\s*(\d{2,3})\b/i
      );
      if (!hrMatch) {
        hrMatch = line.match(
          /(?:^|\s)(?:HR|PULSE)\s+(\d{2,3})\b/i
        );
      }
      if (hrMatch) {
        var hr = parseInt(hrMatch[1], 10);
        if (hr >= 25 && hr <= 250) {
          readings.hr.push({ val: hr, ts: ts, order: order });
        }
      }

      // RR: R: 20 or Resp: 18 or RR: 22
      var rrMatch = line.match(
        /(?:^|\s)(?:RR|RESP|RESPIRATIONS?)\s*[:=]\s*(\d{1,2})\b/i
      );
      if (!rrMatch) {
        rrMatch = line.match(/(?:^|\s)R\s*[:=]\s*(\d{1,2})\b/);
      }
      if (rrMatch) {
        var rr = parseInt(rrMatch[1], 10);
        if (rr >= 4 && rr <= 60) {
          readings.rr.push({ val: rr, ts: ts, order: order });
        }
      }

      // SpO2: SpO2: 92% on 2L NC or O2 Sat: 96%
      var o2Match = line.match(
        /(?:^|\s)(?:SPO2|O2\s*SAT(?:URATION)?|PULSE\s*OX(?:IMETRY)?|SAO2)\s*[:=]?\s*(\d{2,3})\s*%?(?:\s*(?:on|via)?\s*([0-9.]+\s*L\s*(?:NC|NRB|FM|HFNC)?|RA|room air|BiPAP|CPAP))?/i
      );
      if (o2Match) {
        var spo2 = parseInt(o2Match[1], 10);
        if (spo2 >= 40 && spo2 <= 100) {
          readings.spo2.push({
            val: spo2,
            device: o2Match[2] ? o2Match[2].trim() : "",
            ts: ts,
            order: order,
          });
        }
      }

      // Weight: WT: 188 lb [85.3 kg] or Weight: 84.5 kg
      var wtMatch = line.match(
        /(?:^|\s)(?:WT|WEIGHT)\s*[:=]?\s*(\d{2,3}(?:\.\d+)?)\s*(lb|lbs|kg)(?:\s*[\(\[]\s*(\d{2,3}(?:\.\d+)?)\s*(kg|lb|lbs)\s*[\)\]])?/i
      );
      if (wtMatch) {
        var w1 = parseFloat(wtMatch[1]);
        var u1 = wtMatch[2].toLowerCase();
        var kg = u1.indexOf("kg") === 0 ? w1 : +(w1 * 0.453592).toFixed(1);
        var lb = u1.indexOf("lb") === 0 ? w1 : +(w1 * 2.20462).toFixed(1);
        if (wtMatch[3] && wtMatch[4]) {
          if (wtMatch[4].toLowerCase().indexOf("kg") === 0) {
            kg = parseFloat(wtMatch[3]);
          } else {
            lb = parseFloat(wtMatch[3]);
          }
        }
        if (kg >= 25 && kg <= 350) {
          readings.weight.push({ kg: kg, lb: lb, ts: ts, order: order });
        }
      }
    }

    // Ranges are reported as 24h, so drop anything older than 24h before the
    // newest dated reading of any vital sign.
    var newest = null;
    Object.keys(readings).forEach(function (k) {
      readings[k].forEach(function (r) {
        if (r.ts != null && (newest == null || r.ts > newest)) newest = r.ts;
      });
    });
    if (newest != null) {
      Object.keys(readings).forEach(function (k) {
        var recent = readings[k].filter(function (r) {
          return r.ts == null || newest - r.ts <= 24 * 3600 * 1000;
        });
        if (recent.length) readings[k] = recent;
      });
    }

    function pickLatestAndRange(arr, getter) {
      if (!arr.length) return null;
      var sorted = arr.slice().sort(function (a, b) {
        if (a.ts != null && b.ts != null && a.ts !== b.ts) {
          return b.ts - a.ts; // newest timestamp first
        }
        return a.order - b.order; // top-most entry if no timestamp
      });
      var vals = arr.map(getter);
      return {
        latest: sorted[0],
        min: Math.min.apply(null, vals),
        max: Math.max.apply(null, vals),
        count: arr.length,
      };
    }

    var tempStat = pickLatestAndRange(readings.temp, function (x) {
      return x.valF;
    });
    var hrStat = pickLatestAndRange(readings.hr, function (x) {
      return x.val;
    });
    var rrStat = pickLatestAndRange(readings.rr, function (x) {
      return x.val;
    });
    var spo2Stat = pickLatestAndRange(readings.spo2, function (x) {
      return x.val;
    });

    var bpStat = null;
    if (readings.bp.length) {
      var sortedBp = readings.bp.slice().sort(function (a, b) {
        if (a.ts != null && b.ts != null && a.ts !== b.ts) {
          return b.ts - a.ts;
        }
        return a.order - b.order;
      });
      var sbps = readings.bp.map(function (x) {
        return x.sbp;
      });
      var dbps = readings.bp.map(function (x) {
        return x.dbp;
      });
      bpStat = {
        latest: sortedBp[0],
        minSbp: Math.min.apply(null, sbps),
        maxSbp: Math.max.apply(null, sbps),
        minDbp: Math.min.apply(null, dbps),
        maxDbp: Math.max.apply(null, dbps),
        count: readings.bp.length,
      };
    }

    var wtStat = null;
    if (readings.weight.length) {
      var sortedWt = readings.weight.slice().sort(function (a, b) {
        if (a.ts != null && b.ts != null && a.ts !== b.ts) {
          return b.ts - a.ts;
        }
        return a.order - b.order;
      });
      wtStat = { latest: sortedWt[0], count: readings.weight.length };
    }

    return {
      temp: tempStat,
      hr: hrStat,
      bp: bpStat,
      rr: rrStat,
      spo2: spo2Stat,
      weight: wtStat,
    };
  }

  function isLikelyVitalOrHeader(name) {
    var upper = name.toUpperCase().trim();
    return /^(T|TEMP|TEMPERATURE|P|PULSE|HR|R|RESP|RR|BP|B\/P|SPO2|WT|WEIGHT|PAIN|MAP|HEIGHT|HT|BMI|AGE|BED|ROOM|WARD|PAGE)$/.test(
      upper
    );
  }

  function specimenPrefix(specimen) {
    var s = String(specimen || "").toUpperCase().trim();
    if (!s || /SERUM|PLASMA|BLOOD|<NO SPECIMEN/.test(s)) return "";
    // A urine sodium must never be filed as the serum sodium.
    return s.charAt(0) + s.slice(1).toLowerCase() + " ";
  }

  function makeInterimRow(line, ctx, order) {
    // Name (28 cols), result right-justified in 8, flag, units, range, [site].
    // An 8-character result leaves no gap after a full-width name.
    var m =
      line.match(/^(\S.{27})([<>]?[\d.,]{7,8})(?:\s(H\*|L\*|H|L|\*))?(?=\s|$)(.*)$/) ||
      line.match(
        /^\s{0,2}(\S.*?)\s{2,}([<>]=?\s?\d[\d.,]*|\d[\d.,]*|\.\d+|[A-Za-z][^\s]*(?: [^\s]+){0,3})(?:\s(H\*|L\*|H|L|\*))?(?=\s{2,}|\s*$)(.*)$/
      ) ||
      line.match(
        /^(\S.{27})\s([<>]=?\d[\d.,]*|\d[\d.,]*|\.\d+)(?:\s(H\*|L\*|H|L|\*))?(?=\s|$)(.*)$/
      );
    if (!m) return null;
    var tail = parseInterimTail(m[4]);
    var name = m[1].trim();
    var canonical = canonicalLabName(name);
    var value = m[2].replace(/\s+(?=\d)/g, "").replace(/^\./, "0.");
    return {
      key: specimenPrefix(ctx.specimen) + canonical,
      rawName: name,
      value: value,
      numValue: parseFloat(value.replace(/[<>=,]/g, "")),
      flag: normalizeFlag(m[3]),
      units: tail.units,
      ref: tail.ref,
      ts: ctx.ts,
      order: order,
    };
  }

  function parseInterimTail(text) {
    var tail = String(text || "").replace(/\s*\[\d+\]\s*$/, "");
    var ref = "";
    var refMatch = tail.match(
      /(?:^|\s)((?:Ref:?\s*)?(?:[<>]=?\s*[\d.]+|[\d.]*\d\s*-\s*[\d.]+))\s*$/i
    );
    if (refMatch) {
      ref = refMatch[1].replace(/\s*-\s*/, " - ").trim();
      tail = tail.slice(0, refMatch.index);
    }
    return { units: tail.trim(), ref: ref };
  }

  /**
   * Labs tab "Interim report" text (VistA routine LR7OGMP). Collection date and
   * specimen sit in a header above each table rather than on every row.
   */
  function parseInterimLabs(lines) {
    var out = { candidates: [], comments: [], unread: [], used: {} };
    var ctx = { ts: null, specimen: "", when: "" };
    var inTable = false;
    var inComment = false;

    for (var i = 0; i < lines.length; i++) {
      var line = lines[i].replace(/\t/g, "    ").replace(/\s+$/, "");
      var body = line.trim();

      var spec = body.match(/^Specimen:\s*(.+?)\.?(?:\s{2,}.*)?$/i);
      if (spec) {
        ctx = { ts: null, specimen: spec[1], when: "" };
        inTable = inComment = false;
        out.used[i] = true;
        continue;
      }
      var coll = body.match(/^Specimen Collection Date:\s*(.+)$/i);
      if (coll) {
        ctx.ts = parseTimestamp(coll[1]);
        ctx.when = coll[1].trim();
        out.used[i] = true;
        continue;
      }
      if (/^Test name\s+Result\b/i.test(body)) {
        inTable = true;
        inComment = false;
        out.used[i] = true;
        continue;
      }
      if (/^(?:Report Released Date\/Time|Reporting Lab|Performing Lab Sites|Provider)\b/i.test(body)) {
        inTable = inComment = false;
        out.used[i] = true;
        continue;
      }
      if (/^={10,}$/.test(body)) {
        inTable = inComment = false;
        out.used[i] = true;
        continue;
      }
      if (!inTable) continue;
      if (!body) continue;
      out.used[i] = true;

      var cmt = body.match(/^Comment:\s*(.*)$/i);
      if (cmt) {
        inComment = true;
        out.comments.push({ when: ctx.when, text: cmt[1].trim() });
        continue;
      }
      if (inComment) {
        var last = out.comments[out.comments.length - 1];
        last.text = (last.text + " " + body).trim();
        continue;
      }
      if (/^Eval:/i.test(body)) continue;

      // A long result pushes units and range onto their own line.
      if (/^\s{25,}/.test(line) && out.candidates.length) {
        var prev = out.candidates[out.candidates.length - 1];
        var more = parseInterimTail(body);
        if (more.units && !prev.units) prev.units = more.units;
        if (more.ref && !prev.ref) prev.ref = more.ref;
        continue;
      }

      var row = makeInterimRow(line, ctx, i);
      if (row) out.candidates.push(row);
      else out.unread.push(body);
    }
    return out;
  }

  function parseLabs(lines) {
    var interim = parseInterimLabs(lines);
    var candidates = interim.candidates;

    for (var i = 0; i < lines.length; i++) {
      if (interim.used[i]) continue;
      var rawLine = lines[i];
      var line = rawLine.trim();
      if (!line) continue;

      // Skip obvious non-lab lines (vitals, imaging, micro susceptibility, meds)
      if (
        /^(?:IMPRESSION|FINDINGS|CONCLUSION|TRANSTHORACIC|CXR|CT |MRI |MICROBIOLOGY|ACTIVE .*MED|VITALS|===)/i.test(
          line
        )
      ) {
        continue;
      }
      if (/\[(?:ACTIVE|PENDING|HOLD|EXPIRED|DISCONTINUED)\]/i.test(line)) {
        continue;
      }
      // Micro susceptibility lines like "Penicillin <=0.06 S"
      if (/\s+(?:<=|>=|<|>)?\s*\d+(?:\.\d+)?\s+[SIR]\s*$/i.test(line)) {
        continue;
      }

      var ts = parseTimestamp(line);
      var stripped = line
        .replace(
          /^\s*\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4}(?:\s+\d{1,2}:\d{2})?\s+/,
          ""
        )
        .trim();

      // Rows copied without their table header still end in a site code: "[999]"
      if (/\s\[\d{1,6}\]\s*$/.test(rawLine)) {
        var bare = makeInterimRow(rawLine.replace(/\s+$/, ""), { ts: ts, specimen: "" }, i);
        if (bare) {
          candidates.push(bare);
          continue;
        }
      }

      // Pattern 1: CPRS Tabular Line:
      // NAME   VALUE [H/L/H*/L*]   [UNITS]   [(REF)]
      var tabMatch = stripped.match(
        /^([A-Za-z][A-Za-z0-9\s,\-\/\.]{1,36}?)\s{2,}([<>=]?\s*\d+(?:\.\d+)?)\s*([HL]\*?|\*)?(?:\s+([A-Za-z%\/\^\d]+))?(?:\s*\(([^)]+)\))?\s*$/
      );
      if (tabMatch && !isLikelyVitalOrHeader(tabMatch[1])) {
        var name = canonicalLabName(tabMatch[1]);
        candidates.push({
          key: name,
          rawName: tabMatch[1].trim(),
          value: tabMatch[2].replace(/\s+/g, ""),
          numValue: parseFloat(tabMatch[2].replace(/[<>=]/g, "")),
          flag: normalizeFlag(tabMatch[3]),
          units: (tabMatch[4] || "").trim(),
          ref: (tabMatch[5] || "").trim(),
          ts: ts,
          order: i,
        });
        continue;
      }

      // Pattern 2: Colon-separated or inline comma-separated labs:
      // e.g. "Na 131(L), K 4.9, Cl 98, CO2 21(L), BUN 34(H), Cr 2.1(H), Glu 146(H)"
      // or "WBC: 15.4 H   Hgb: 10.8 L"
      if (
        !/\bBP\b|\bSpO2\b|\bWT\b|\bTemp\b/i.test(stripped) &&
        /(?:Na|Sodium|K|Potassium|Cl|Chloride|CO2|BUN|Cr|Creatinine|Glu|Glucose|WBC|Hgb|Hct|Plt|Ca|Mg|Phos|INR|Lactate|Troponin|BNP|AST|ALT|Albumin)\b/i.test(
          stripped
        )
      ) {
        var inlineRe =
          /\b(Na|Sodium|K|Potassium|Cl|Chloride|CO2|Bicarbonate|BUN|Cr|Creatinine|Glu|Glucose|WBC|Hgb|Hemoglobin|Hct|Hematocrit|Plt|Platelets?|Ca|Calcium|Mg|Magnesium|Phos|INR|PT|PTT|Lactate|Troponin(?:\s+[IT])?|BNP|NT-proBNP|AST|ALT|ALP|TBili|Albumin|A1c)\b\s*[:=]?\s*([<>=]?\s*\d+(?:\.\d+)?)\s*(?:\(([HL]\*?)\)|\s+([HL]\*?))?(?=\s|,|;|$)/gi;
        var m;
        while ((m = inlineRe.exec(stripped)) !== null) {
          var cname = canonicalLabName(m[1]);
          candidates.push({
            key: cname,
            rawName: m[1],
            value: m[2].replace(/\s+/g, ""),
            numValue: parseFloat(m[2].replace(/[<>=]/g, "")),
            flag: normalizeFlag(m[3] || m[4]),
            units: "",
            ref: "",
            ts: ts,
            order: i,
          });
        }
      }
    }

    // Deduplicate by canonical key: newest timestamp wins; if no timestamp, earlier (top-most) entry wins,
    // while tracking duplicates count & prior value for delta awareness.
    var byKey = {};
    var keyOrder = [];
    for (var j = 0; j < candidates.length; j++) {
      var c = candidates[j];
      if (!byKey[c.key]) {
        byKey[c.key] = [c];
        keyOrder.push(c.key);
      } else {
        byKey[c.key].push(c);
      }
    }

    var deduped = [];
    var duplicatesRemoved = 0;
    for (var k = 0; k < keyOrder.length; k++) {
      var key = keyOrder[k];
      var list = byKey[key].slice().sort(function (a, b) {
        if (a.ts != null && b.ts != null && a.ts !== b.ts) {
          return b.ts - a.ts;
        }
        return a.order - b.order;
      });
      var winner = Object.assign({}, list[0]);
      if (list.length > 1) {
        duplicatesRemoved += list.length - 1;
        winner.priorValue = list[1].value;
      }
      deduped.push(winner);
    }

    var labMap = {};
    for (var d = 0; d < deduped.length; d++) {
      labMap[deduped[d].key] = deduped[d];
    }

    return {
      all: deduped,
      map: labMap,
      duplicatesRemoved: duplicatesRemoved,
      comments: interim.comments,
      unread: interim.unread,
    };
  }

  function parseEcho(text) {
    if (!/(?:ECHOCARDIOGRAM|TTE|TEE|LVEF|EJECTION FRACTION|RVSP)/i.test(text)) {
      return null;
    }
    var summary = {};

    var efMatch = text.match(
      /(?:LVEF|left ventricular ejection fraction|ejection fraction|EF)[^.\n]{0,40}?(\d{1,2}(?:\s*[-–to]+\s*\d{1,2})?\s*%)/i
    );
    if (efMatch) {
      summary.lvef = efMatch[1].replace(/\s+/g, "");
    }

    var rvspMatch = text.match(
      /(?:RVSP|PASP|pulmonary artery systolic pressure)[^.\n]{0,30}?(\d{2,3}\s*mmHg)/i
    );
    if (rvspMatch) {
      summary.rvsp = rvspMatch[1].replace(/\s+/g, " ");
    }

    var valveRe =
      /\b(trace|trivial|mild|mild[- ]to[- ]moderate|moderate|moderate[- ]to[- ]severe|severe)\s+(mitral\s+regurgitation|mitral\s+stenosis|tricuspid\s+regurgitation|aortic\s+stenosis|aortic\s+regurgitation|pulmonic\s+regurgitation|MR|MS|TR|AS|AR)\b/gi;
    var valves = [];
    var vm;
    while ((vm = valveRe.exec(text)) !== null) {
      var phrase = vm[1].toLowerCase() + " " + vm[2].toLowerCase();
      if (valves.indexOf(phrase) === -1) valves.push(phrase);
    }
    if (valves.length) summary.valves = valves;

    var wallMatch = text.match(
      /([^.\n]*(?:hypokinesis|akinesis|dyskinesis|wall motion)[^.\n]*)/i
    );
    if (wallMatch) summary.wallMotion = wallMatch[1].trim();

    var effMatch = text.match(
      /([^.\n]*pericardial effusion[^.\n]*)/i
    );
    if (effMatch) summary.pericardial = effMatch[1].trim();

    if (
      !summary.lvef &&
      !summary.rvsp &&
      !summary.valves &&
      !summary.wallMotion &&
      !summary.pericardial
    ) {
      return null;
    }
    return summary;
  }

  function parseImaging(lines) {
    var impressions = [];
    var currentStudy = "";
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i].trim();
      if (!line) continue;

      if (
        /^(?:CXR|CHEST X-RAY|XR |CT |CTA |MRI |MRA |US |ULTRASOUND|DUPLEX|V\/Q)/i.test(
          line
        ) &&
        line.length < 90
      ) {
        currentStudy = line.replace(/[:]+$/, "");
      }

      var impHeader = line.match(/^(?:IMPRESSION|CONCLUSION)\s*:\s*(.*)$/i);
      if (impHeader) {
        var collected = [];
        if (impHeader[1]) collected.push(impHeader[1].trim());
        for (var j = i + 1; j < lines.length; j++) {
          var next = lines[j].trim();
          if (!next) break;
          if (
            /^(?:TRANSTHORACIC|ECHOCARDIOGRAM|MICROBIOLOGY|ACTIVE |VITALS|LABS|===)/i.test(
              next
            )
          ) {
            break;
          }
          collected.push(next);
          i = j;
        }
        if (collected.length) {
          impressions.push({
            study: currentStudy || "Imaging",
            text: collected.join(" "),
          });
          currentStudy = "";
        }
      }
    }
    return impressions;
  }

  function parseMicro(lines) {
    var cultures = [];
    var current = null;

    for (var i = 0; i < lines.length; i++) {
      var line = lines[i].trim();
      if (!line) {
        if (current) {
          cultures.push(current);
          current = null;
        }
        continue;
      }
      if (/^(?:ACTIVE |===)/i.test(line)) {
        if (current) {
          cultures.push(current);
          current = null;
        }
        continue;
      }

      var cultMatch = line.match(
        /^((?:Blood|Urine|Sputum|Wound|BAL|Bronchial|CSF|Pleural|Peritoneal|Stool)\s+Culture[^:]*):\s*(.+)$/i
      );
      if (cultMatch) {
        if (current) cultures.push(current);
        current = {
          header: cultMatch[1].trim(),
          result: cultMatch[2].trim(),
          susceptibilities: [],
        };
        continue;
      }

      if (current) {
        var suscMatch = line.match(
          /^([A-Za-z][A-Za-z0-9\/\-\s]{1,32}?)\s+([<>]=?\s*\d+(?:\.\d+)?|\d+(?:\.\d+)?)\s+([SIR])\b/i
        );
        if (suscMatch) {
          current.susceptibilities.push({
            drug: suscMatch[1].trim(),
            mic: suscMatch[2].replace(/\s+/g, ""),
            interp: suscMatch[3].toUpperCase(),
          });
        } else if (
          !/^(?:MICROBIOLOGY|SENSITIVITIES)/i.test(line) &&
          current.susceptibilities.length === 0
        ) {
          current.result += " " + line;
        }
      }
    }
    if (current) cultures.push(current);
    return cultures;
  }

  function parseMedsFromDump(lines) {
    var kept = [];
    var inMeds = false;
    for (var i = 0; i < lines.length; i++) {
      var body = lines[i].trim();
      var isHeader =
        /^(?:(?:ACTIVE|PENDING|INPATIENT|OUTPATIENT|NON-VA|RECENTLY EXPIRED|AND)\s+)*(?:MEDICATIONS?|MEDS)\b/i.test(body) &&
        !/\d\s*(?:MG|MCG|GM|MEQ)/i.test(body);
      if (isHeader) {
        inMeds = true;
        kept.push(lines[i]);
        continue;
      }
      if (!body) {
        // The VistA lists put one blank line under the title.
        var prev = i > 0 ? lines[i - 1].trim() : "";
        if (!/Supplies\):$/i.test(prev)) inMeds = false;
        kept.push("");
        continue;
      }
      if (inMeds || /\[(?:ACTIVE|PENDING|HOLD|NON-VA)\]/i.test(body)) kept.push(lines[i]);
    }
    return Utils.splitMedEntries(kept.join("\n")).map(function (e) {
      var text = e.text.replace(/\s+\[(?:ACTIVE|PENDING|HOLD)\]/i, "").trim();
      if (e.nonVa) text += " (Non-VA)";
      if (e.status && e.status !== "ACTIVE") text += " [" + e.status + "]";
      return text;
    });
  }

  function parseAll(rawText) {
    var text = String(rawText || "");
    var lines = text.replace(/\r\n?/g, "\n").split("\n");
    var vitals = parseVitals(lines);
    var labs = parseLabs(lines);
    var echo = parseEcho(text);
    var imaging = parseImaging(lines);
    var micro = parseMicro(lines);
    var meds = parseMedsFromDump(lines);

    var abnormalLabs = labs.all.filter(function (l) {
      return Boolean(l.flag);
    });

    return {
      vitals: vitals,
      labs: labs.all,
      labMap: labs.map,
      abnormalLabs: abnormalLabs,
      duplicatesRemoved: labs.duplicatesRemoved,
      labComments: labs.comments,
      unreadLabLines: labs.unread,
      echo: echo,
      imaging: imaging,
      micro: micro,
      meds: meds,
    };
  }

  function formatLabVal(lab) {
    if (!lab) return "--";
    var f = lab.flag ? "(" + lab.flag + ")" : "";
    return lab.value + f;
  }

  function buildBmpFishbone(map) {
    var na = formatLabVal(map.Na);
    var k = formatLabVal(map.K);
    var cl = formatLabVal(map.Cl);
    var co2 = formatLabVal(map.CO2);
    var bun = formatLabVal(map.BUN);
    var cr = formatLabVal(map.Cr);
    var glu = formatLabVal(map.Glu);
    if (
      na === "--" &&
      k === "--" &&
      cl === "--" &&
      co2 === "--" &&
      bun === "--" &&
      cr === "--" &&
      glu === "--"
    ) {
      return "";
    }
    var col1 = Math.max(na.length, k.length, 4);
    var col2 = Math.max(cl.length, co2.length, 4);
    var col3 = Math.max(bun.length, cr.length, 4);
    function pad(s, w) {
      var diff = w - s.length;
      return (diff > 0 ? " ".repeat(diff) : "") + s;
    }
    var top =
      "  " + pad(na, col1) + " | " + pad(cl, col2) + " | " + pad(bun, col3) + " /";
    var mid =
      "  " +
      "-".repeat(col1) +
      "-+-" +
      "-".repeat(col2) +
      "-+-" +
      "-".repeat(col3) +
      "-< " +
      glu;
    var bot =
      "  " + pad(k, col1) + " | " + pad(co2, col2) + " | " + pad(cr, col3) + " \\";
    return [top, mid, bot].join("\n");
  }

  function buildCbcFishbone(map) {
    var wbc = formatLabVal(map.WBC);
    var hgb = formatLabVal(map.Hgb);
    var hct = formatLabVal(map.Hct);
    var plt = formatLabVal(map.Plt);
    if (wbc === "--" && hgb === "--" && hct === "--" && plt === "--") {
      return "";
    }
    var padLeft = " ".repeat(wbc.length + 2);
    return [
      padLeft + " " + hgb,
      "  " + wbc + " >----< " + plt,
      padLeft + " " + hct,
    ].join("\n");
  }

  function formatVitalsBlock(v) {
    var parts = [];
    if (v.temp) {
      var tStr =
        "T " +
        v.temp.latest.valF +
        "F (" +
        v.temp.latest.valC +
        "C)";
      if (v.temp.count > 1 && v.temp.min !== v.temp.max) {
        tStr += " [24h: " + v.temp.min + "-" + v.temp.max + "F]";
      }
      parts.push(tStr);
    }
    if (v.hr) {
      var hStr = "HR " + v.hr.latest.val;
      if (v.hr.count > 1 && v.hr.min !== v.hr.max) {
        hStr += " [" + v.hr.min + "-" + v.hr.max + "]";
      }
      parts.push(hStr);
    }
    if (v.bp) {
      var bStr = "BP " + v.bp.latest.sbp + "/" + v.bp.latest.dbp;
      if (
        v.bp.count > 1 &&
        (v.bp.minSbp !== v.bp.maxSbp || v.bp.minDbp !== v.bp.maxDbp)
      ) {
        bStr +=
          " [SBP " +
          v.bp.minSbp +
          "-" +
          v.bp.maxSbp +
          ", DBP " +
          v.bp.minDbp +
          "-" +
          v.bp.maxDbp +
          "]";
      }
      parts.push(bStr);
    }
    if (v.rr) {
      var rStr = "RR " + v.rr.latest.val;
      if (v.rr.count > 1 && v.rr.min !== v.rr.max) {
        rStr += " [" + v.rr.min + "-" + v.rr.max + "]";
      }
      parts.push(rStr);
    }
    if (v.spo2) {
      var oStr = "SpO2 " + v.spo2.latest.val + "%";
      if (v.spo2.latest.device) oStr += " (" + v.spo2.latest.device + ")";
      if (v.spo2.count > 1 && v.spo2.min !== v.spo2.max) {
        oStr += " [" + v.spo2.min + "-" + v.spo2.max + "%]";
      }
      parts.push(oStr);
    }
    if (v.weight) {
      parts.push("Wt " + v.weight.latest.kg + " kg (" + v.weight.latest.lb + " lb)");
    }
    return parts.join(" | ");
  }

  function formatCprsText(parsed, opts) {
    var options = Object.assign(
      {
        abnormalOnly: false,
        fishbone: true,
        includeMeds: true,
        includeImaging: true,
        includeMicro: true,
      },
      opts || {}
    );

    var out = [];
    var vitalsStr = formatVitalsBlock(parsed.vitals);
    if (vitalsStr) {
      out.push("VITALS (Latest & 24h Range):");
      out.push("  " + vitalsStr);
    }

    var map = parsed.labMap;
    var usedInFishbone = {};
    if (options.fishbone) {
      var bmp = buildBmpFishbone(map);
      var cbc = buildCbcFishbone(map);
      if (bmp || cbc) {
        out.push("");
        out.push("LABS:");
        if (bmp) {
          out.push("  BMP:");
          out.push(bmp);
          BMP_KEYS.forEach(function (k) {
            usedInFishbone[k] = true;
          });
        }
        if (cbc) {
          out.push("  CBC:");
          out.push(cbc);
          CBC_KEYS.forEach(function (k) {
            usedInFishbone[k] = true;
          });
        }
      }
    }

    var remainingLabs = parsed.labs.filter(function (l) {
      if (options.fishbone && usedInFishbone[l.key]) return false;
      if (options.abnormalOnly && !l.flag) return false;
      return true;
    });

    if (remainingLabs.length) {
      if (!options.fishbone || !Object.keys(usedInFishbone).length) {
        out.push("");
        out.push(options.abnormalOnly ? "ABNORMAL LABS:" : "LABS:");
      } else {
        out.push(
          options.abnormalOnly ? "  OTHER ABNORMAL LABS:" : "  OTHER LABS:"
        );
      }
      var labChunks = remainingLabs.map(function (l) {
        var unit = l.units ? " " + l.units : "";
        var delta = l.priorValue ? " [prev " + l.priorValue + "]" : "";
        return l.key + ": " + formatLabVal(l) + unit + delta;
      });
      out.push("  " + labChunks.join(" | "));
    }

    if (parsed.labComments && parsed.labComments.length) {
      out.push("  LAB COMMENTS:");
      parsed.labComments.forEach(function (c) {
        out.push("  " + (c.when ? c.when + ": " : "") + c.text);
      });
    }

    if (options.includeImaging && (parsed.echo || parsed.imaging.length)) {
      out.push("");
      out.push("IMAGING / DIAGNOSTICS:");
      if (parsed.echo) {
        var echoParts = [];
        if (parsed.echo.lvef) echoParts.push("LVEF " + parsed.echo.lvef);
        if (parsed.echo.rvsp) echoParts.push("RVSP " + parsed.echo.rvsp);
        if (parsed.echo.valves && parsed.echo.valves.length) {
          echoParts.push(parsed.echo.valves.join(", "));
        }
        if (parsed.echo.wallMotion) echoParts.push(parsed.echo.wallMotion);
        if (parsed.echo.pericardial) echoParts.push(parsed.echo.pericardial);
        out.push("  TTE: " + echoParts.join("; "));
      }
      parsed.imaging.forEach(function (img) {
        out.push("  " + img.study + ": " + img.text);
      });
    }

    if (options.includeMicro && parsed.micro.length) {
      out.push("");
      out.push("MICROBIOLOGY:");
      parsed.micro.forEach(function (c) {
        var line = "  " + c.header + ": " + c.result;
        if (c.susceptibilities.length) {
          var sens = c.susceptibilities
            .filter(function (s) {
              return s.interp === "S";
            })
            .map(function (s) {
              return s.drug;
            });
          var res = c.susceptibilities
            .filter(function (s) {
              return s.interp !== "S";
            })
            .map(function (s) {
              return s.drug + "(" + s.interp + ")";
            });
          var sParts = [];
          if (sens.length) sParts.push("S: " + sens.join(", "));
          if (res.length) sParts.push("R/I: " + res.join(", "));
          line += " [" + sParts.join("; ") + "]";
        }
        out.push(line);
      });
    }

    if (options.includeMeds && parsed.meds.length) {
      out.push("");
      out.push("ACTIVE MEDS:");
      parsed.meds.forEach(function (m) {
        out.push("  - " + m);
      });
    }

    return out.join("\n").trim();
  }

  var Parser = {
    parseAll: parseAll,
    formatCprsText: formatCprsText,
    buildBmpFishbone: buildBmpFishbone,
    buildCbcFishbone: buildCbcFishbone,
    formatVitalsBlock: formatVitalsBlock,
    BMP_KEYS: BMP_KEYS,
    CBC_KEYS: CBC_KEYS,
  };

  if (typeof module === "object" && module.exports) {
    module.exports = Parser;
  } else {
    root.CPRS = root.CPRS || {};
    root.CPRS.Parser = Parser;
  }
})(typeof globalThis !== "undefined" ? globalThis : this);
