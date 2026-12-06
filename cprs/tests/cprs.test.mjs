import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");

const Utils = require(path.join(rootDir, "js/namespace.js"));
const Samples = require(path.join(rootDir, "js/samples.js"));
const Parser = require(path.join(rootDir, "js/parser.js"));
const MedRec = require(path.join(rootDir, "js/medrec.js"));
const Consult = require(path.join(rootDir, "js/consult.js"));
const Formulary = require(path.join(rootDir, "js/formulary.js"));
const Extractor = require(path.join(rootDir, "js/extractor.js"));
const Discharge = require(path.join(rootDir, "js/discharge.js"));

describe("Utils & Renal Calculators", () => {
  it("computes race-free 2021 CKD-EPI eGFR accurately", () => {
    const egfr = Utils.calcEgfrCkdEpi2021(1.9, 82, "M");
    assert.ok(egfr >= 32 && egfr <= 38, `Expected ~35, got ${egfr}`);
    assert.equal(Utils.calcEgfrCkdEpi2021(0, 50, "M"), null);
    assert.equal(Utils.calcEgfrCkdEpi2021(1.0, 10, "F"), null);
  });

  it("escapes HTML and CSV safely", () => {
    assert.equal(Utils.escapeHtml('<script>"x"</script>'), "&lt;script&gt;&quot;x&quot;&lt;/script&gt;");
    assert.equal(Utils.csvEscape('a, "b"'), '"a, ""b"""');
  });
});

describe("Tool 1: Smart Note & Scut-Sheet Parser", () => {
  it("aggregates 24h vitals ranges and latest readings", () => {
    const parsed = Parser.parseAll(Samples.parserInpatient);
    assert.equal(parsed.vitals.temp.latest.valF, 100.8);
    assert.equal(parsed.vitals.temp.min, 98.7);
    assert.equal(parsed.vitals.temp.max, 101.4);
    assert.equal(parsed.vitals.bp.latest.sbp, 108);
    assert.equal(parsed.vitals.bp.minSbp, 102);
    assert.equal(parsed.vitals.bp.maxSbp, 126);
    assert.equal(parsed.vitals.weight.latest.kg, 85.3);
  });

  it("deduplicates repeated labs keeping most recent timestamp", () => {
    const parsed = Parser.parseAll(Samples.parserInpatient);
    assert.equal(parsed.labMap.Cr.value, "1.9");
    assert.equal(parsed.labMap.Cr.flag, "H*");
    assert.equal(parsed.labMap.Cr.priorValue, "1.5");
    assert.equal(parsed.labMap.Na.value, "131");
    assert.equal(parsed.labMap.Na.flag, "L");
    assert.equal(parsed.duplicatesRemoved, 3);
  });

  it("extracts echo, imaging impressions, micro susceptibilities, and active meds", () => {
    const parsed = Parser.parseAll(Samples.parserInpatient);
    assert.equal(parsed.echo.lvef, "35-40%");
    assert.equal(parsed.echo.rvsp, "46 mmHg");
    assert.ok(parsed.echo.valves.includes("moderate mitral regurgitation"));
    assert.equal(parsed.imaging.length, 1);
    assert.match(parsed.imaging[0].text, /Right lower lobe infiltrate/i);
    assert.equal(parsed.micro.length, 2);
    assert.equal(parsed.micro[1].susceptibilities.length, 4);
    assert.equal(parsed.meds.length, 4);
  });

  it("formats plain-text CPRS output with abnormal-only and fishbone toggles", () => {
    const parsed = Parser.parseAll(Samples.parserInpatient);
    const full = Parser.formatCprsText(parsed, { fishbone: true, abnormalOnly: false });
    assert.match(full, /BMP:/);
    assert.match(full, /CBC:/);
    assert.match(full, /131\(L\)/);

    const abnOnly = Parser.formatCprsText(parsed, { fishbone: false, abnormalOnly: true, includeMeds: false });
    assert.match(abnOnly, /ABNORMAL LABS:/);
    assert.doesNotMatch(abnOnly, /PLATELETS|Plt:\s*242/);
    assert.doesNotMatch(abnOnly, /ACTIVE MEDS:/);
  });
});

describe("Tool 2: Medication Reconciliation & Sig-Diff", () => {
  it("normalizes brands and keeps metoprolol salts distinct", () => {
    const meds = MedRec.parseMedList(
      "Eliquis 5MG TAB TAKE 1 TAB PO BID [ACTIVE]\nToprol XL 50MG DAILY\nLopressor 25MG BID"
    );
    assert.equal(meds[0].key, "apixaban");
    assert.equal(meds[0].freq, "BID");
    assert.equal(meds[1].key, "metoprolol succinate");
    assert.equal(meds[2].key, "metoprolol tartrate");
  });

  it("computes added, modified, status, and unchanged diffs plus clinical safety alerts", () => {
    const res = MedRec.reconcile(Samples.medRecPrior, Samples.medRecCurrent, {
      scr: 1.9,
      age: 82,
      weightKg: 58,
      egfr: 28,
    });
    assert.equal(res.counts.ADDED, 4); // losartan, carvedilol, enoxaparin, gabapentin
    const byKey = Object.fromEntries(res.rows.map((r) => [r.key, r]));
    assert.equal(byKey.losartan.change, "ADDED");
    assert.equal(byKey.furosemide.change, "MODIFIED");
    assert.equal(byKey.lisinopril.change, "STATUS");
    assert.equal(byKey.omeprazole.change, "REMOVED");
    assert.equal(byKey.atorvastatin.change, "UNCHANGED");

    const titles = res.alerts.map((a) => a.title).join(" | ");
    assert.match(titles, /Duplicate Anticoagulants/i);
    assert.match(titles, /Duplicate Beta-Blockers/i);
    assert.match(titles, /Metformin with eGFR 28/i);
    assert.match(titles, /Enoxaparin with eGFR 28/i);
    assert.match(titles, /Apixaban Dose Reduction Criteria Met/i);
    assert.match(titles, /Gabapentin/i);
  });
});

describe("Tool 3: Consult & I-PASS Generator", () => {
  it("flags missing critical prerequisites and generates clean CPRS consult & IPASS blocks", () => {
    const v1 = Consult.validatePrerequisites("ir", { coagsIr: true });
    assert.equal(v1.allCriticalMet, false);
    assert.equal(v1.missingCritical.length, 3);

    const text = Consult.formatConsultOutput({
      specialtyId: "ir",
      question: "Right thoracentesis",
      checked: { coagsIr: true },
      fieldValues: { procedure: "US-guided right thoracentesis" },
    });
    assert.match(text, /INTERVENTIONAL RADIOLOGY/);
    assert.match(text, /PENDING PREREQUISITES/);

    const ipass = Consult.formatConsultOutput({
      specialtyId: "ipass",
      fieldValues: { severity: "Watcher", summary: "68M HFrEF", actions: "[ ] Check BMP", contingency: "If hypoxic -> O2" },
    });
    assert.match(ipass, /I-PASS NIGHT SIGN-OUT/);
    assert.match(ipass, /Watcher/);
  });
});

describe("Tool 4: VA Formulary & CPRS Order-Set Lookup", () => {
  it("filters entries across terms, category, and tier and validates JSON edits", () => {
    const defaults = Formulary.cloneDefaults();
    assert.ok(defaults.length >= 20);
    const hits = Formulary.searchEntries(defaults, "entresto", "ALL", "ALL");
    assert.equal(hits.length, 1);
    assert.equal(hits[0].id, "sacubitril-valsartan");

    assert.throws(() => Formulary.validateEntries([{ brand: "MissingGeneric" }]));
  });
});

describe("Tool 5: Cohort Data Extractor", () => {
  it("extracts regex values with ±60 char snippets, detects PHI, and exports CSV", () => {
    const res = Extractor.runExtraction(Samples.extractorNotes, [
      Extractor.PRESET_RULES[0], // LVEF
      Extractor.PRESET_RULES[1], // TNM
    ]);
    assert.ok(res.rows.length >= 4);
    const lvefs = res.rows.filter((r) => r.ruleId === "lvef").map((r) => r.value);
    assert.ok(lvefs.includes("30-35%"));
    assert.ok(lvefs.includes("60%"));
    assert.ok(lvefs.includes("45%"));

    res.rows[0].status = "verified";
    res.rows[1].status = "excluded";
    const csv = Extractor.toCsv(res.rows, false);
    assert.match(csv, /^File,Rule,Extracted_Value,Audit_Status,Context_Snippet/);
    assert.doesNotMatch(csv, /,excluded,/);

    const phi = Extractor.detectPotentialPhi([{ name: "bad.txt", text: "SSN: 123-45-6789" }]);
    assert.equal(phi.length, 1);
  });
});

describe("Tool 6: Discharge Translator", () => {
  it("generates both provider skeleton and simplified patient sheet", () => {
    const out = Discharge.generateDischargeOutputs({
      primaryDx: "Acute decompensated HFrEF, CAP, resolved AKI",
      hospitalCourse: Samples.dischargeCourse,
      flagKeys: ["chf", "aki"],
    });
    assert.match(out.providerText, /DISCHARGE SUMMARY/);
    assert.match(out.patientText, /YOUR HOSPITAL DISCHARGE GUIDE/);
    assert.match(out.patientText, /by mouth/);
    assert.match(out.patientText, /once a day/);
    assert.match(out.patientText, /Sudden weight gain/);
  });
});

describe("Static Security & HTML Wiring Integrity", () => {
  it("enforces strict CSP with zero inline scripts/styles and matching DOM IDs", () => {
    const html = fs.readFileSync(path.join(rootDir, "index.html"), "utf8");
    const appJs = fs.readFileSync(path.join(rootDir, "js/app.js"), "utf8");

    assert.match(html, /connect-src 'none'/);
    assert.doesNotMatch(html, /<script(?![^>]*\bsrc=)/i, "No inline scripts allowed");
    assert.doesNotMatch(html, /\son\w+=/i, "No inline event handlers allowed");
    assert.doesNotMatch(html, /\sstyle=/i, "No inline style attributes allowed");

    // Every $("id") lookup in app.js must exist in index.html
    const idRefs = [...appJs.matchAll(/\$\("([^"]+)"\)/g)].map((m) => m[1]);
    for (const id of new Set(idRefs)) {
      assert.ok(
        html.includes(`id="${id}"`),
        `Missing DOM element id="${id}" referenced in app.js`
      );
    }
  });
});
