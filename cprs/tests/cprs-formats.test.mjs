// Checks against the layouts CPRS and VistA really produce. The helpers below
// lay text out the way the VistA routines do (LR7OGMP for labs, TIULMED1 for
// medication lists) and read .txml the way the CPRS importer does. All patient
// data is invented.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const js = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../js");
const Parser = require(path.join(js, "parser.js"));
const MedRec = require(path.join(js, "medrec.js"));
const Cleaner = require(path.join(js, "cleaner.js"));
const Templates = require(path.join(js, "templates.js"));
const Guide = require(path.join(js, "guide.js"));

// ---- LR7OGMP: name in 28 columns, result right-justified in 8, then flag;
// units at 39, range at 52, site at 68; an over-long line breaks in two.
const at = (line, col, text) => line.padEnd(col - 1).slice(0, col - 1) + text;
function labRow(name, value, flag = "", units = "", range = "", site = "999") {
  const out = [];
  let line = name.slice(0, 28).padEnd(28) + String(value).padStart(8) + " " + flag;
  if (line.length > 38) { out.push(line); line = ""; }
  if (units) line = at(line, 39, "  " + units);
  if (range) line = at(line, 52, range);
  if (line.length > 67) { out.push(line); line = ""; }
  out.push(at(line, 68, ` [${site}]`));
  return out.join("\n");
}
function labReport(specimen, collected, rows, comment = []) {
  return [
    "",
    "Report Released Date/Time: May 12, 2026@06:41",
    "Provider: DOCTOR,TEST A",
    `  Specimen: ${specimen}.`.padEnd(29) + " CH 0512 123",
    `    Specimen Collection Date: ${collected}`,
    "      Test name                Result    units      Ref.   range   Site Code",
    ...rows,
    ...comment,
    "=".repeat(79),
  ].join("\n");
}

describe("Labs tab text report", () => {
  const report = [
    labReport("SERUM", "May 12, 2026@05:30", [
      labRow("GLUCOSE", 154, "H", "mg/dL", "70 - 99"),
      labRow("UREA NITROGEN", 36, "H", "mg/dL", "7 - 20"),
      labRow("CREATININE", "1.9", "H*", "mg/dL", ".7 - 1.3"),
      labRow("SODIUM", 131, "L", "mmol/L", "136 - 145"),
      labRow("PHOSPHORUS", ".9", "L*", "mg/dL", "2.5 - 4.5"),
      labRow("TROPONIN I, HIGH SENSITIVITY", "<6", "", "ng/L", "0 - 20"),
      labRow("HEPATITIS B SURFACE ANTIGEN", "NEG"),
    ], ["Comment: Specimen slightly hemolyzed.", "        Potassium may be affected."]),
    labReport("URINE", "May 12, 2026@08:30", [labRow("SODIUM", 12, "", "mmol/L")]),
    labReport("SERUM", "May 11, 2026@05:30", [
      labRow("CREATININE", "1.5", "H", "mg/dL", ".7 - 1.3"),
      labRow("SODIUM", 134, "L", "mmol/L", "136 - 145"),
    ]),
  ].join("\n");
  const parsed = Parser.parseAll(report);

  it("reads every row, with units, range, and the prior value", () => {
    assert.equal(parsed.labMap.BUN.value, "36");
    assert.equal(parsed.labMap.BUN.units, "mg/dL");
    assert.equal(parsed.labMap.BUN.ref, "7 - 20");
    assert.equal(parsed.labMap.Na.value, "131");
    assert.equal(parsed.labMap.Na.priorValue, "134");
    assert.equal(parsed.labMap["hs-Troponin"].value, "<6");
    assert.equal(parsed.labMap["HEPATITIS B SURFACE ANTIGEN"].value, "NEG");
    assert.deepEqual(parsed.unreadLabLines, []);
  });

  it("joins critical results, whose units print on a second line", () => {
    assert.equal(parsed.labMap.Cr.flag, "H*");
    assert.equal(parsed.labMap.Cr.units, "mg/dL");
    assert.equal(parsed.labMap.Phos.value, "0.9");
    assert.equal(parsed.labMap.Phos.ref, "2.5 - 4.5");
  });

  it("never files a urine result as a serum result", () => {
    assert.equal(parsed.labMap["Urine Na"].value, "12");
    assert.match(Parser.buildBmpFishbone(parsed.labMap), /131\(L\)/);
  });

  it("keeps lab comments and reports rows it cannot read", () => {
    assert.match(parsed.labComments[0].text, /hemolyzed\. Potassium may be affected/);
    assert.match(Parser.formatCprsText(parsed), /LAB COMMENTS/);
    const odd = Parser.parseAll(labReport("SERUM", "May 12, 2026@05:30", ["SODIUM"]));
    assert.deepEqual(odd.unreadLabLines, ["SODIUM"]);
  });

  it("reads rows copied without their header", () => {
    const p = Parser.parseAll(labRow("UREA NITROGEN", 36, "H", "mg/dL", "7 - 20"));
    assert.equal(p.labMap.BUN.value, "36");
  });

  it("keeps vitals older than 24 hours out of the 24h range", () => {
    const v = Parser.parseAll(
      "Pulse: 72 (05/12/2026 06:15)\nPulse: 88 (05/11/2026 20:00)\nPulse: 140 (05/09/2026 20:00)"
    ).vitals.hr;
    assert.deepEqual([v.latest.val, v.min, v.max], [72, 72, 88]);
  });
});

const numberedList = `Active Outpatient Medications (including Supplies):

     Active Outpatient Medications                          Status
=========================================================================
1)   ALBUTEROL 90MCG (CFC-F) 200D ORAL INHL INHALE 2        ACTIVE
       PUFFS BY MOUTH FOUR TIMES A DAY AS NEEDED FOR
       SHORTNESS OF BREATH
2)   APIXABAN 5MG TAB TAKE ONE TABLET BY MOUTH TWICE A      ACTIVE (S)
       DAY TO PREVENT BLOOD CLOTS
3)   LISINOPRIL 40MG TAB TAKE ONE-HALF TABLET BY MOUTH      ACTIVE
       DAILY FOR BLOOD PRESSURE
4)   METOPROLOL TARTRATE 25MG TAB TAKE ONE TABLET BY        PROVIDER
       MOUTH EVERY 12 HOURS                                 HOLD
5)   POTASSIUM CHLORIDE 20MEQ SA TAB TAKE ONE TABLET BY     DISCONTINUED
       MOUTH DAILY

     Pending Outpatient Medications                         Status
=========================================================================
1)   CLOPIDOGREL BISULFATE 75MG TAB TAKE ONE TABLET BY      PENDING
       MOUTH DAILY

     Active Non-VA Medications                              Status
=========================================================================
1)   Non-VA ASPIRIN 81MG EC TAB 81MG MOUTH DAILY            ACTIVE

7 Total Medications`;

describe("CPRS medication lists", () => {
  const brief = (m) => [m.key, m.sigSummary, m.status];

  it("reads one entry per drug from a numbered, wrapped list", () => {
    assert.deepEqual(MedRec.parseMedList(numberedList).map(brief), [
      ["albuterol", "90mcg INH QID PRN", "ACTIVE"],
      ["apixaban", "5mg PO BID", "ACTIVE"],
      ["lisinopril", "20mg (0.5 x 40mg) PO DAILY", "ACTIVE"],
      ["metoprolol tartrate", "25mg PO BID", "HOLD"],
      ["potassium chloride", "20meq PO DAILY", "DISCONTINUED"],
      ["clopidogrel", "75mg PO DAILY", "PENDING"],
      ["aspirin", "81mg PO DAILY (Non-VA)", "ACTIVE"],
    ]);
  });

  it("reads the unnumbered list and the detailed list", () => {
    const combined = MedRec.parseMedList(
      `ATORVASTATIN CALCIUM 80MG TAB TAKE ONE TABLET BY MOUTH AT   ACTIVE
  BEDTIME FOR CHOLESTEROL
WARFARIN NA 5MG TAB TAKE ONE TABLET BY MOUTH DAILY          ACTIVE`
    );
    assert.deepEqual(combined.map(brief), [
      ["atorvastatin", "80mg PO QHS", "ACTIVE"],
      ["warfarin", "5mg PO DAILY", "ACTIVE"],
    ]);

    const detailed = MedRec.parseMedList(
      `                                                            Issue Date
                                               Status       Last Fill
     Active Outpatient Medications             Refills      Expiration
=========================================================================
1)   FUROSEMIDE 40MG TAB  Qty: 180 for 90      ACTIVE       Issu:05-01-26
       days  Sig: TAKE ONE TABLET BY MOUTH     Refills: 3   Last:05-02-26
       TWICE A DAY FOR FLUID                                Expr:05-02-27`
    );
    assert.deepEqual(detailed.map(brief), [["furosemide", "40mg PO BID", "ACTIVE"]]);
  });

  it("does not call tartrate succinate because a sig says EVERY", () => {
    const [m] = MedRec.parseMedList("METOPROLOL TARTRATE 25MG TAB TAKE ONE TABLET BY MOUTH EVERY 12 HOURS");
    assert.equal(m.key, "metoprolol tartrate");
  });

  it("compares the dose taken, not the tablet size", () => {
    const change = (a, b) => MedRec.reconcile(a, b, {}).rows[0].change;
    const half40 = "LISINOPRIL 40MG TAB TAKE ONE-HALF TABLET BY MOUTH DAILY";
    assert.equal(change(half40, "LISINOPRIL 20MG TAB TAKE ONE TABLET BY MOUTH DAILY"), "UNCHANGED");
    assert.equal(change(half40, "LISINOPRIL 40MG TAB TAKE ONE TABLET BY MOUTH DAILY"), "MODIFIED");
  });

  it("does not guess when one sig holds two different doses", () => {
    const [m] = MedRec.parseMedList(
      "PREDNISONE 10MG TAB TAKE TWO TABLETS BY MOUTH DAILY FOR 5 DAYS THEN ONE TABLET DAILY"
    );
    assert.equal(m.dose, null);
    assert.match(m.sigSummary, /dose varies/);
  });

  it("spots duplicates under VA drug-file names", () => {
    const titles = (list) => MedRec.reconcile("", list, {}).alerts.map((a) => a.title).join("\n");
    assert.match(titles("HEPARIN SODIUM,PORCINE 5000 UNITS/ML INJ\nAPIXABAN 5MG TAB"), /Duplicate Anticoagulants/);
    assert.match(titles("SACUBITRIL 24MG/VALSARTAN 26MG TAB\nLISINOPRIL 5MG TAB"), /RAAS/);
    assert.match(titles("HYDROCHLOROTHIAZIDE 12.5MG/LISINOPRIL 20MG TAB\nLOSARTAN 50MG TAB"), /RAAS/);
  });

  it("carries the same list through the note parser", () => {
    const meds = Parser.parseAll(numberedList).meds;
    assert.equal(meds.length, 7);
    assert.match(meds[1], /APIXABAN 5MG TAB .* TWICE A DAY TO PREVENT BLOOD CLOTS$/);
    assert.match(meds[3], /\[HOLD\]$/);
  });
});

describe("Paste cleaner", () => {
  const ascii = (s) => Cleaner.toAscii(s).text;

  it("never changes a number while removing symbols", () => {
    assert.equal(ascii("150×10⁹/L"), "150x10^9/L");
    assert.equal(ascii("take 1½ tablets, then ½"), "take 1 1/2 tablets, then 1/2");
    assert.equal(ascii("50 µg and 50 μg, 5 µL"), "50 mcg and 50 mcg, 5 uL");
    assert.equal(ascii("CrCl ≥30, K ≤5.0, −2.5 L, 5–10 days"), "CrCl >=30, K <=5.0, -2.5 L, 5-10 days");
    assert.equal(ascii("38.2 °C, 45° angle, 31 kg/m²"), "38.2 C, 45 deg angle, 31 kg/m2");
  });

  it("handles quotes, bullets, dashes, and accents, and reports the rest", () => {
    assert.equal(ascii("“can’t”—naïve…"), '"can\'t" - naive...');
    assert.equal(ascii("• one\n\t• two"), "- one\n\t- two");
    const r = Cleaner.toAscii("pain 😀");
    assert.equal(r.text, "pain ?");
    assert.deepEqual(r.unknown, { "😀": 1 });
  });

  it("wraps to width, keeps doses whole, and leaves columns alone", () => {
    const long = "- " + "word ".repeat(14) + "give 40 mg of furosemide now and recheck";
    const out = Cleaner.wrap(long, 80).split("\n");
    assert.ok(out.every((l) => l.length <= 80));
    assert.ok(out.some((l) => l.includes("40 mg")));
    assert.match(out[1], /^ {2}\S/);
    const table = "SODIUM          131      L      mmol/L      (136 - 145)      collected 05/12/2026 at 05:30";
    assert.equal(Cleaner.wrap(table, 80), table);
  });

  it("turns a pasted table into aligned columns", () => {
    assert.equal(
      Cleaner.clean("Drug\tDose\nMetoprolol\t25 mg").text,
      "Drug        Dose\nMetoprolol  25 mg"
    );
  });
});

// ---- the parts of uTemplates.pas / XMLUtils.pas that read a .txml file
function parseXml(xml) {
  const decode = (s) =>
    s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");
  const re = /<(\/?)([A-Za-z_]+)((?:\s+[A-Z]+="[^"<]*")*)\s*>|([^<]+)/g;
  const root = { tag: "#root", children: [], text: "" };
  const stack = [root];
  let pos = 0;
  for (let m; (m = re.exec(xml)); ) {
    assert.equal(m.index, pos, "stray markup at " + xml.slice(pos, pos + 40));
    pos = re.lastIndex;
    const top = stack[stack.length - 1];
    if (m[4] != null) top.text += decode(m[4]);
    else if (m[1]) assert.equal(stack.pop().tag, m[2]);
    else {
      const name = (m[3].match(/NAME="([^"]*)"/) || [])[1];
      const node = { tag: m[2], name: name && decode(name), children: [], text: "" };
      top.children.push(node);
      stack.push(node);
    }
  }
  assert.equal(pos, xml.length);
  assert.equal(stack.length, 1);
  return root.children[0];
}
const child = (n, tag) => n.children.find((c) => c.tag === tag);
function importTemplate(n) {
  const boil = child(n, "BOILERPLATE_TEXT");
  const items = child(n, "ITEMS");
  return {
    name: n.name,
    type: child(n, "TYPE").text,
    dialog: child(n, "DIALOG")?.text === "1",
    one: child(n, "ONE_ITEM_ONLY")?.text === "1",
    lines: boil ? boil.children.map((p) => p.text) : [],
    items: items ? items.children.map(importTemplate) : [],
  };
}
function walk(t, fn) {
  fn(t);
  t.items.forEach((c) => walk(c, fn));
}

describe("CPRS template file (.txml)", () => {
  const xml = Templates.buildTxml(Templates.LIBRARY, { folder: "Workbench templates" });
  const doc = parseXml(xml);
  const pack = importTemplate(child(doc, "TEMPLATE"));

  it("has the root element and the single template tree CPRS looks for", () => {
    assert.equal(doc.tag, "CPRS_TEMPLATE");
    assert.equal(doc.children.length, 1);
    assert.equal(pack.type, "C");
    assert.match(xml, /^[\x20-\x7e\r\n]+$/);
    assert.doesNotMatch(xml, /TEMPLATE_FIELDS|\{FLD:/, "new fields need a permission most users lack");
  });

  it("meets the Template Editor's limits on names and lines", () => {
    walk(pack, (t) => {
      assert.match(t.name, /^[A-Za-z0-9].{2,59}$/);
      assert.notEqual(t.name, "New Template");
      assert.ok(["C", "T", "G"].includes(t.type));
      if (t.items.length) assert.notEqual(t.type, "T");
      t.lines.forEach((l) => {
        assert.ok(l.length <= 79, l);
        assert.ok(!l.includes("^"));
        assert.equal((l.match(/\|/g) || []).length % 2, 0, l);
      });
    });
  });

  it("uses only nationally released patient data objects by default", () => {
    const national = new Set([
      "ACTIVE MEDICATIONS", "ALLERGIES/ADR", "BLOOD PRESSURE", "PAIN", "PATIENT AGE",
      "PATIENT SEX", "PATIENT WEIGHT", "PULSE", "RESPIRATION", "TEMPERATURE",
    ]);
    walk(pack, (t) => {
      for (const m of t.lines.join("\n").matchAll(/\|([^|\n]+)\|/g)) assert.ok(national.has(m[1]), m[1]);
    });
  });

  it("does not label inpatient meds as home or discharge meds", () => {
    // |ACTIVE MEDICATIONS| lists inpatient meds once the patient is admitted.
    for (const id of ["hp", "dcsumm"]) {
      const t = Templates.LIBRARY.find((x) => x.id === id);
      assert.doesNotMatch(Templates.previewText(t), /ACTIVE MEDICATIONS/);
      assert.match(Templates.previewText(t, { OUTMEDS: "op rx" }), /MEDICATIONS[^\n]*:\n\|OP RX\|/);
    }
  });

  it("builds dialogs with headings, single choices, and no prefilled abnormal text", () => {
    const own = Templates.customToTemplate({
      id: "x", name: "Mine", kind: "dialog",
      source: "Risk (pick one):\n  Low\n  High\nWorkup:\n  Echo & ECG\nDiscussed with patient",
    });
    const t = importTemplate(child(parseXml(Templates.buildTxml([own], { folder: "Mine" })), "TEMPLATE")).items[0];
    assert.ok(t.dialog && t.type === "G");
    assert.deepEqual(t.items.map((i) => [i.lines[0], i.one, i.items.length]), [
      ["Risk:", true, 2],
      ["Workup:", false, 1],
      ["Discussed with patient", false, 0],
    ]);
    assert.equal(t.items[1].items[0].lines[0], "  Echo & ECG");
  });

  it("catches a stray bar and rejects damaged saved settings", () => {
    assert.equal(Templates.checkTemplate({ body: "K |4.0" }).length, 1);
    const store = { getItem: () => '{"objects":5,"custom":[null,{"name":1}]}' };
    assert.deepEqual(Templates.loadPrefs(store), { objects: Templates.defaultObjects(), custom: [] });
  });
});

describe("Setup guide", () => {
  it("has unique ids and finds shortcuts and places by plain words", () => {
    assert.equal(new Set(Guide.SETUP.map((s) => s.id)).size, Guide.SETUP.length);
    assert.equal(Guide.search("sign note").keys.some((k) => k[1] === "Shift+Ctrl+G"), true);
    assert.equal(Guide.search("ecg").where.length, 1);
    assert.equal(Guide.search("").keys.length, Guide.KEYS.length);
  });
});
