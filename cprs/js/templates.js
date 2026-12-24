/* CPRS Workbench — Template Pack Builder
 * Builds a .txml file that CPRS itself imports (Template Editor > Tools >
 * Import Template). Once imported, the templates live in "My Templates" and
 * work without this site.
 *
 * File format follows the CPRS client source (uTemplates.pas, XMLUtils.pas):
 *   <CPRS_TEMPLATE> one <TEMPLATE NAME=""> tree </CPRS_TEMPLATE>
 *   TYPE  C = folder, T = text, G = group; a group with DIALOG=1 opens a
 *   window with one checkbox per child.
 * Named template fields ({FLD:...}) are never written, because importing new
 * ones needs an editor permission most trainees do not have.
 *
 * "@@@" marks a blank. VistA refuses to sign a note that still contains the
 * site's blank marker (normally "@@@"), so an unfinished template cannot be
 * signed by accident.
 */
(function (root) {
  "use strict";

  var Cleaner =
    typeof module === "object" && module.exports
      ? require("./cleaner.js")
      : root.CPRS.Cleaner;

  var LINE_LIMIT = 79; // the editor's limit unless "Allow Long Lines" is on
  var NAME_LIMIT = 60;
  var PREFS_KEY = "cprs_template_prefs_v1";

  // Patient data objects released nationally with VistA (TIU file 8925.1).
  // Sites add their own; slots with no national object start blank.
  // ACTIVE MEDICATIONS switches to the inpatient list once a patient is admitted
  // (TIULMED, ALLMEDS=0). Home and discharge lists therefore need their own
  // slot, which stays blank until the user names their site's object.
  var OBJECT_SLOTS = [
    {
      id: "MEDS",
      label: "Current medications",
      value: "ACTIVE MEDICATIONS",
      hint: "Inpatient meds if admitted, outpatient meds if not.",
    },
    {
      id: "OUTMEDS",
      label: "Outpatient medications",
      value: "",
      hint: "Used for home meds in the H&P and for discharge meds.",
    },
    { id: "ALLERGIES", label: "Allergies", value: "ALLERGIES/ADR", hint: "" },
    { id: "LABS", label: "Recent labs", value: "", hint: "" },
    { id: "PROBLEMS", label: "Problem list", value: "", hint: "" },
  ];

  var AGE_SEX = "|PATIENT AGE| year old |PATIENT SEX|";
  var VITALS = [
    "  Temp:   |TEMPERATURE|",
    "  Pulse:  |PULSE|",
    "  BP:     |BLOOD PRESSURE|",
    "  Resp:   |RESPIRATION|",
    "  Weight: |PATIENT WEIGHT|",
    "  Pain:   |PAIN|",
    "  SpO2:   @@@ on @@@",
  ].join("\n");

  // kind "text": body is inserted as is.
  // kind "dialog": items become checkboxes. An item is a string, or
  // { head, items, one } for a heading that reveals its own choices.
  var LIBRARY = [
    {
      id: "progress",
      group: "Inpatient notes",
      name: "Progress note",
      desc: "Problem-based daily note. Vitals and medications fill in by themselves.",
      body: [
        "HOSPITAL DAY: @@@",
        "",
        "INTERVAL EVENTS / SUBJECTIVE:",
        "@@@",
        "",
        "VITALS (most recent):",
        VITALS,
        "  I/O (24h): @@@",
        "",
        "EXAM:",
        "@@@",
        "",
        "LABS:",
        "{{LABS}}",
        "",
        "IMAGING / MICRO / OTHER DATA:",
        "@@@",
        "",
        "MEDICATIONS:",
        "{{MEDS}}",
        "",
        "ASSESSMENT:",
        AGE_SEX + " with @@@",
        "",
        "PLAN BY PROBLEM:",
        "# @@@",
        "  - @@@",
        "",
        "# @@@",
        "  - @@@",
        "",
        "PROPHYLAXIS / LINES / DISPOSITION:",
        "  Diet: @@@",
        "  VTE prophylaxis: @@@",
        "  Lines / catheters: @@@",
        "  Code status: @@@",
        "  Disposition / barriers: @@@",
      ].join("\n"),
    },
    {
      id: "hp",
      group: "Inpatient notes",
      name: "Admission H&P",
      desc: "Full admission history and physical.",
      body: [
        "CHIEF COMPLAINT: @@@",
        "",
        "HISTORY OF PRESENT ILLNESS:",
        AGE_SEX + " with a history of @@@ who presents with @@@",
        "",
        "ED COURSE: @@@",
        "",
        "PAST MEDICAL / SURGICAL HISTORY:",
        "{{PROBLEMS}}",
        "",
        "ALLERGIES:",
        "{{ALLERGIES}}",
        "",
        "MEDICATIONS PRIOR TO ADMISSION (reconciled with: @@@):",
        "{{OUTMEDS}}",
        "",
        "FAMILY HISTORY: @@@",
        "",
        "SOCIAL HISTORY:",
        "  Lives with / housing: @@@",
        "  Tobacco: @@@   Alcohol: @@@   Other substances: @@@",
        "  Function at baseline: @@@",
        "  Service era / exposures: @@@",
        "",
        "REVIEW OF SYSTEMS: @@@",
        "",
        "VITALS (most recent):",
        VITALS,
        "",
        "EXAM:",
        "@@@",
        "",
        "LABS:",
        "{{LABS}}",
        "",
        "ECG: @@@",
        "IMAGING: @@@",
        "",
        "ASSESSMENT:",
        AGE_SEX + " with @@@",
        "",
        "PLAN BY PROBLEM:",
        "# @@@",
        "  - @@@",
        "",
        "# @@@",
        "  - @@@",
        "",
        "Diet: @@@",
        "VTE prophylaxis: @@@",
        "Code status: @@@ (discussed with: @@@)",
        "Surrogate / contact: @@@",
        "Disposition: @@@",
      ].join("\n"),
    },
    {
      id: "event",
      group: "Inpatient notes",
      name: "Cross-cover event note",
      desc: "Called overnight: what happened, what you did, what is left.",
      body: [
        "CROSS-COVER EVENT NOTE",
        "Called at: @@@ by @@@ for: @@@",
        "",
        "SITUATION / BRIEF COURSE:",
        AGE_SEX + " admitted for @@@",
        "",
        "SEEN AT BEDSIDE AT: @@@",
        "Subjective: @@@",
        "Vitals at time of event: T @@@  HR @@@  BP @@@  RR @@@  SpO2 @@@ on @@@",
        "Focused exam: @@@",
        "Data reviewed: @@@",
        "",
        "ASSESSMENT: @@@",
        "",
        "ACTIONS TAKEN:",
        "  - @@@",
        "",
        "RESPONSE / REASSESSMENT (time @@@): @@@",
        "",
        "TO FOLLOW UP: @@@",
        "Escalate if: @@@",
        "Discussed with: @@@",
        "Primary team informed: @@@",
      ].join("\n"),
    },
    {
      id: "dcsumm",
      group: "Inpatient notes",
      name: "Discharge summary",
      desc: "Leads with what the next clinician has to act on.",
      body: [
        "ADMITTED: @@@     DISCHARGED: @@@",
        "PRINCIPAL DIAGNOSIS: @@@",
        "SECONDARY DIAGNOSES: @@@",
        "",
        "ACTION ITEMS FOR THE NEXT CLINICIAN:",
        "  1. @@@",
        "  2. @@@",
        "RESULTS PENDING AT DISCHARGE (and who will follow them): @@@",
        "INCIDENTAL FINDINGS NEEDING FOLLOW-UP: @@@",
        "",
        "MEDICATION CHANGES:",
        "  Started: @@@",
        "  Changed: @@@",
        "  Stopped: @@@ (reason: @@@)",
        "",
        "HOSPITAL COURSE:",
        AGE_SEX + " with @@@ who presented with @@@",
        "",
        "# @@@",
        "@@@",
        "",
        "PROCEDURES: @@@",
        "CONSULTS: @@@",
        "",
        "CONDITION AT DISCHARGE: @@@",
        "  Discharge weight: @@@",
        "  Key discharge labs: @@@",
        "  Mental status / function: @@@",
        "",
        "DISPOSITION: @@@",
        "CODE STATUS: @@@",
        "",
        "ALLERGIES:",
        "{{ALLERGIES}}",
        "",
        "DISCHARGE MEDICATIONS:",
        "{{OUTMEDS}}",
        "",
        "FOLLOW-UP APPOINTMENTS:",
        "  - @@@",
      ].join("\n"),
    },
    {
      id: "consultnote",
      group: "Inpatient notes",
      name: "Consult note",
      desc: "Puts the answer first, for any consulting service.",
      body: [
        "CONSULT QUESTION: @@@",
        "REQUESTED BY: @@@",
        "",
        "RECOMMENDATIONS:",
        "  1. @@@",
        "  2. @@@",
        "  3. @@@",
        "Recommendations communicated to @@@ at @@@",
        "",
        "ASSESSMENT:",
        AGE_SEX + " with @@@",
        "",
        "HISTORY:",
        "@@@",
        "",
        "ALLERGIES:",
        "{{ALLERGIES}}",
        "",
        "MEDICATIONS:",
        "{{MEDS}}",
        "",
        "VITALS (most recent):",
        VITALS,
        "",
        "EXAM:",
        "@@@",
        "",
        "LABS:",
        "{{LABS}}",
        "",
        "ECG / IMAGING / OTHER STUDIES:",
        "@@@",
      ].join("\n"),
    },
    {
      id: "clinic",
      group: "Clinic",
      name: "Clinic visit",
      desc: "Outpatient return visit.",
      body: [
        "REASON FOR VISIT: @@@",
        "",
        "INTERVAL HISTORY:",
        AGE_SEX + " here for @@@",
        "",
        "Home readings (BP / glucose / weight): @@@",
        "Taking medications as listed: @@@",
        "",
        "ALLERGIES:",
        "{{ALLERGIES}}",
        "",
        "MEDICATIONS:",
        "{{MEDS}}",
        "",
        "VITALS (most recent):",
        VITALS,
        "",
        "EXAM: @@@",
        "",
        "LABS:",
        "{{LABS}}",
        "",
        "ASSESSMENT AND PLAN:",
        "# @@@",
        "  - @@@",
        "",
        "# @@@",
        "  - @@@",
        "",
        "HEALTH MAINTENANCE DUE: @@@",
        "RETURN TO CLINIC: @@@",
      ].join("\n"),
    },
    {
      id: "phone",
      group: "Clinic",
      name: "Phone call or results note",
      desc: "Short note for calls and result notification.",
      body: [
        "Call to / from: @@@ at @@@",
        "Identity confirmed with two identifiers: @@@",
        "Reason: @@@",
        "Discussed: @@@",
        "Plan: @@@",
        "Patient states understanding and agrees: @@@",
        "Return precautions given: @@@",
      ].join("\n"),
    },
    {
      id: "procedure",
      group: "Procedures and difficult conversations",
      name: "Procedure note",
      desc: "Generic bedside procedure.",
      body: [
        "PROCEDURE: @@@",
        "INDICATION: @@@",
        "OPERATOR: @@@     SUPERVISOR: @@@",
        "",
        "CONSENT: @@@",
        "TIME OUT performed at: @@@",
        "ANTICOAGULANTS / PLATELETS / INR reviewed: @@@",
        "ALLERGIES reviewed: @@@",
        "",
        "SITE / SIDE: @@@",
        "PREP AND ANESTHESIA: @@@",
        "ULTRASOUND: @@@",
        "TECHNIQUE: @@@",
        "NUMBER OF ATTEMPTS: @@@",
        "FINDINGS / FLUID REMOVED: @@@",
        "SPECIMENS SENT: @@@",
        "ESTIMATED BLOOD LOSS: @@@",
        "COMPLICATIONS: @@@",
        "POST-PROCEDURE CHECK / IMAGING: @@@",
        "PATIENT CONDITION AFTER: @@@",
      ].join("\n"),
    },
    {
      id: "goc",
      group: "Procedures and difficult conversations",
      name: "Goals of care conversation",
      desc: "Records the conversation. Code status decisions still go in your site's Life-Sustaining Treatment note and orders.",
      body: [
        "GOALS OF CARE CONVERSATION",
        "Present: @@@",
        "Decision-making capacity for this conversation: @@@",
        "Surrogate (if needed) and relationship: @@@",
        "",
        "Understanding of illness: @@@",
        "Information shared (prognosis, what to expect): @@@",
        "What matters most: @@@",
        "Worries: @@@",
        "Outcomes or treatments the patient would find unacceptable: @@@",
        "",
        "Recommendation made: @@@",
        "Decisions reached: @@@",
        "Life-Sustaining Treatment note and orders updated: @@@",
        "Next step / follow-up conversation: @@@",
      ].join("\n"),
    },
    {
      id: "capacity",
      group: "Procedures and difficult conversations",
      name: "Decision-making capacity",
      desc: "The four elements, for one specific decision.",
      body: [
        "DECISION-MAKING CAPACITY ASSESSMENT",
        "Specific decision in question: @@@",
        "Why capacity is being assessed: @@@",
        "Barriers addressed first (hearing, language, delirium, sedation): @@@",
        "",
        "UNDERSTANDING - states the condition, options, risks, benefits:",
        "  @@@",
        "APPRECIATION - applies this to own situation:",
        "  @@@",
        "REASONING - compares options, consistent with own values:",
        "  @@@",
        "EXPRESSES A CHOICE - clear and stable:",
        "  @@@",
        "",
        "CONCLUSION: For this decision at this time, the patient @@@ capacity.",
        "If lacking: surrogate contacted @@@; plan to reassess @@@",
      ].join("\n"),
    },
    {
      id: "ama",
      group: "Procedures and difficult conversations",
      name: "Leaving against medical advice",
      desc: "Capacity, risks discussed, and what was still offered.",
      body: [
        "DISCHARGE AGAINST MEDICAL ADVICE",
        "Reason the patient wishes to leave: @@@",
        "What was offered to address this: @@@",
        "",
        "Capacity for this decision (basis): @@@",
        "Diagnosis and recommended treatment explained: @@@",
        "Specific risks of leaving discussed: @@@",
        "Patient's understanding in own words: @@@",
        "",
        "Still provided: prescriptions @@@; follow-up @@@; return precautions @@@",
        "Told that they may return at any time: @@@",
        "Contacts informed (with permission): @@@",
        "AMA form: @@@",
        "Attending notified: @@@",
      ].join("\n"),
    },
    {
      id: "death",
      group: "Procedures and difficult conversations",
      name: "Death pronouncement",
      desc: "Exam findings are left blank for you to record.",
      body: [
        "DEATH NOTE",
        "Called to bedside at: @@@ by @@@",
        "Response to verbal and tactile stimuli: @@@",
        "Pupils: @@@",
        "Heart sounds and pulse (listened for @@@): @@@",
        "Breath sounds and respiratory effort: @@@",
        "Time of death: @@@",
        "",
        "Code status: @@@",
        "Presumed cause of death: @@@",
        "Family / next of kin notified: @@@ at @@@ by @@@",
        "Attending notified: @@@",
        "Medical examiner / coroner: @@@",
        "Autopsy offered: @@@",
        "Organ procurement organization contacted: @@@",
        "Chaplain / decedent affairs: @@@",
      ].join("\n"),
    },
    {
      id: "exam",
      group: "Click-to-check boxes",
      name: "Physical exam",
      kind: "dialog",
      desc: "Tick only what you examined. Each system offers a normal line or a blank for findings.",
      items: [
        exam("General", "Awake, alert, in no acute distress."),
        exam("HEENT", "Moist mucous membranes, no scleral icterus, oropharynx clear."),
        exam("Neck", "Supple, no JVD at 45 degrees."),
        exam("Cardiovascular", "Regular rate and rhythm, no murmurs, rubs, or gallops."),
        exam("Lungs", "Clear to auscultation bilaterally, no increased work of breathing."),
        exam("Abdomen", "Soft, non-tender, non-distended, bowel sounds present."),
        exam("Extremities", "Warm, no lower extremity edema, no calf tenderness."),
        exam("Skin", "No rashes or open wounds on exposed skin."),
        exam("Neuro", "Oriented x3, cranial nerves grossly intact, moves all extremities."),
        exam("Psych", "Mood and affect appropriate."),
        exam("Lines / tubes", "No central line, no urinary catheter."),
      ],
    },
    {
      id: "ros",
      group: "Click-to-check boxes",
      name: "Review of systems",
      kind: "dialog",
      desc: "One box per system asked, each with a denies line and a positive line.",
      items: [
        ros("Constitutional", "fever, chills, night sweats, weight loss"),
        ros("Cardiac", "chest pain, palpitations, orthopnea, PND, leg swelling"),
        ros("Respiratory", "dyspnea, cough, sputum, hemoptysis"),
        ros("GI", "nausea, vomiting, abdominal pain, diarrhea, melena, hematochezia"),
        ros("GU", "dysuria, frequency, hematuria"),
        ros("Neuro", "headache, focal weakness, numbness, syncope"),
        ros("Psych", "low mood, anxiety"),
      ],
    },
    {
      id: "daily",
      group: "Click-to-check boxes",
      name: "Daily hospital checklist",
      kind: "dialog",
      desc: "VTE prophylaxis, catheters, telemetry, diet, mobility, and discharge barriers.",
      items: [
        {
          head: "VTE prophylaxis:",
          one: true,
          items: [
            "  Pharmacologic: @@@",
            "  Already on therapeutic anticoagulation: @@@",
            "  Mechanical only, because: @@@",
            "  Not indicated (low risk, ambulatory)",
          ],
        },
        {
          head: "Urinary catheter:",
          one: true,
          items: [
            "  None",
            "  Present, still needed for: @@@",
            "  Present, remove today",
          ],
        },
        {
          head: "Central line / PICC:",
          one: true,
          items: [
            "  None",
            "  Present since @@@, still needed for: @@@",
            "  Present, remove today",
          ],
        },
        {
          head: "Telemetry:",
          one: true,
          items: ["  Not on telemetry", "  Continue, indication: @@@", "  Discontinue today"],
        },
        {
          head: "Antibiotics:",
          items: ["  Day @@@ of @@@, stop date @@@", "  Cultures reviewed, can narrow to @@@"],
        },
        {
          head: "Diet / bowel regimen:",
          items: ["  Diet: @@@", "  Last bowel movement: @@@", "  Bowel regimen: @@@"],
        },
        {
          head: "Mobility / delirium:",
          items: ["  Out of bed today", "  PT/OT consulted", "  Delirium screen: @@@"],
        },
        {
          head: "Discharge planning:",
          items: ["  Expected date: @@@", "  Barriers: @@@", "  Needs (home health, DME, transport): @@@"],
        },
      ],
    },
    {
      id: "returnprec",
      group: "Click-to-check boxes",
      name: "Return precautions (plain language)",
      kind: "dialog",
      desc: "Patient-facing wording for discharge instructions.",
      items: [
        "Call 911 for chest pain, severe trouble breathing, fainting, or signs of a\nstroke such as face drooping, arm weakness, or trouble speaking.",
        "Call us or come in if you have a fever of 100.4 F or higher, or shaking\nchills.",
        "Weigh yourself every morning. Call if you gain more than @@@ pounds in one\nday or @@@ pounds in one week, or if your legs swell more.",
        "Call if you cannot keep food, fluids, or medicines down.",
        "Get help right away for black or bloody stools, vomiting blood, or bleeding\nthat will not stop.",
        "Call if you feel lightheaded when you stand, or if you are urinating much\nless than usual.",
        "Bring all of your medicine bottles to your next visit.",
        "If you are having thoughts of suicide, dial 988 and then press 1 to reach\nthe Veterans Crisis Line, or text 838255.",
      ],
    },
    {
      id: "p-hf",
      group: "Problem outlines (prompts only, no advice)",
      name: "Heart failure outline",
      desc: "Data prompts for the assessment and plan.",
      body: [
        "# Heart failure (EF @@@ on @@@)",
        "  Volume status: @@@   Dry weight: @@@   Today: @@@",
        "  Trigger for this episode: @@@",
        "  Diuretic: @@@   Net I/O goal: @@@",
        "  Beta blocker: @@@",
        "  ACEi / ARB / ARNI: @@@",
        "  MRA: @@@",
        "  SGLT2 inhibitor: @@@",
        "  Reason for any not prescribed: @@@",
        "  Device status: @@@",
        "  Monitoring: BMP and Mg @@@",
      ].join("\n"),
    },
    {
      id: "p-aki",
      group: "Problem outlines (prompts only, no advice)",
      name: "AKI outline",
      desc: "Data prompts for the assessment and plan.",
      body: [
        "# Acute kidney injury",
        "  Baseline Cr: @@@ (@@@)   Peak: @@@   Today: @@@",
        "  Urine output: @@@",
        "  Volume status: @@@",
        "  UA / sediment / urine lytes: @@@",
        "  Post-void residual / renal ultrasound: @@@",
        "  Nephrotoxins and contrast reviewed: @@@",
        "  Renally dosed meds adjusted: @@@",
        "  Most likely cause: @@@",
        "  Plan: @@@",
      ].join("\n"),
    },
    {
      id: "p-af",
      group: "Problem outlines (prompts only, no advice)",
      name: "Atrial fibrillation outline",
      desc: "Data prompts for the assessment and plan.",
      body: [
        "# Atrial fibrillation / flutter (type: @@@)",
        "  Onset / trigger: @@@",
        "  Rate or rhythm strategy: @@@   Current HR: @@@",
        "  CHA2DS2-VASc: @@@ (components: @@@)",
        "  Anticoagulant and dose: @@@",
        "  Bleeding risks: @@@",
        "  Echo: @@@   TSH: @@@",
        "  Plan: @@@",
      ].join("\n"),
    },
    {
      id: "p-dm",
      group: "Problem outlines (prompts only, no advice)",
      name: "Diabetes (inpatient) outline",
      desc: "Data prompts for the assessment and plan.",
      body: [
        "# Diabetes mellitus (type @@@), A1c @@@ on @@@",
        "  Home regimen: @@@",
        "  Glucose last 24h: @@@   Hypoglycemia: @@@",
        "  Total insulin last 24h: @@@",
        "  Basal: @@@   Mealtime: @@@   Correction: @@@",
        "  Diet / steroids / tube feeds: @@@",
        "  Plan: @@@",
      ].join("\n"),
    },
    {
      id: "p-cirr",
      group: "Problem outlines (prompts only, no advice)",
      name: "Cirrhosis outline",
      desc: "Data prompts for the assessment and plan.",
      body: [
        "# Cirrhosis due to @@@   MELD: @@@   Child-Pugh: @@@",
        "  Ascites: @@@   Last paracentesis / SBP history: @@@",
        "  Encephalopathy: @@@   Regimen: @@@",
        "  Varices: last EGD @@@   Prophylaxis: @@@",
        "  Kidney function / sodium: @@@",
        "  HCC screening: @@@",
        "  Alcohol use / treatment: @@@",
        "  Transplant status: @@@",
        "  Plan: @@@",
      ].join("\n"),
    },
  ];

  function exam(system, normal) {
    return {
      head: system + ":",
      items: ["  " + normal, "  @@@"],
    };
  }

  function ros(system, symptoms) {
    return {
      head: system + ":",
      items: ["  Denies " + symptoms + ".", "  Positive for: @@@"],
    };
  }

  // ---------------- text preparation ----------------
  function wrapForEditor(text) {
    return Cleaner.wrap(text, LINE_LIMIT);
  }

  /**
   * Put text into a form the Template Editor accepts: plain ASCII, no caret
   * (VistA's field delimiter), balanced object bars, and short lines.
   */
  function prepareBody(text) {
    var ascii = Cleaner.toAscii(text).text.replace(/\t/g, "    ").replace(/\^/g, "*");
    return wrapForEditor(ascii)
      .split("\n")
      .map(function (l) {
        return l.replace(/\s+$/, "");
      })
      .join("\n");
  }

  function prepareName(name) {
    var n = Cleaner.toAscii(name)
      .text.replace(/[\^|\n\t]/g, " ")
      .replace(/\s+/g, " ")
      .replace(/^[^A-Za-z0-9]+/, "")
      .trim()
      .slice(0, NAME_LIMIT)
      .trim();
    // CPRS rejects names under 3 characters and the literal "New Template".
    if (n.length < 3) n = (n + " template").trim();
    if (n === "New Template") n = "My template";
    return n;
  }

  /** Fill the {{SLOT}} markers with the site's object names, or a blank. */
  function applyObjects(text, objects) {
    return String(text).replace(/\{\{([A-Z]+)\}\}/g, function (_m, id) {
      var name = String((objects && objects[id]) || "")
        .replace(/[|^\n]/g, "")
        .trim();
      return name ? "|" + name.toUpperCase() + "|" : "@@@";
    });
  }

  function defaultObjects() {
    var o = {};
    OBJECT_SLOTS.forEach(function (s) {
      o[s.id] = s.value;
    });
    return o;
  }

  function checkTemplate(tpl) {
    var problems = [];
    var texts = tpl.kind === "dialog" ? flattenItems(tpl.items) : [tpl.body];
    var all = texts.join("\n");
    if (!all.replace(/\s/g, "")) problems.push("This template is empty.");
    all.split("\n").forEach(function (l) {
      if ((l.match(/\|/g) || []).length % 2 !== 0) {
        problems.push('Unmatched "|" in: ' + l.trim().slice(0, 50));
      }
    });
    return problems;
  }

  function flattenItems(items) {
    var out = [];
    (items || []).forEach(function (it) {
      if (typeof it === "string") out.push(it);
      else {
        out.push(it.head);
        it.items.forEach(function (c) {
          out.push(c);
        });
      }
    });
    return out;
  }

  // ---------------- .txml writer ----------------
  function xmlEscape(s) {
    // Same five entities, same order, as Text2XML in the CPRS source.
    return String(s)
      .replace(/&/g, "&amp;")
      .replace(/>/g, "&gt;")
      .replace(/</g, "&lt;")
      .replace(/'/g, "&apos;")
      .replace(/"/g, "&quot;");
  }

  function paragraphs(tag, text, pad) {
    if (!text) return [];
    return [pad + "<" + tag + ">"]
      .concat(
        text.split("\n").map(function (l) {
          return pad + "  <p>" + xmlEscape(l) + "</p>";
        })
      )
      .concat([pad + "</" + tag + ">"]);
  }

  function templateNode(node, indent) {
    var pad = " ".repeat(indent);
    var out = [pad + '<TEMPLATE NAME="' + xmlEscape(prepareName(node.name)) + '">'];
    var inner = pad + "  ";
    out.push(inner + "<TYPE>" + node.type + "</TYPE>");
    out.push(inner + "<STATUS>A</STATUS>");
    ["DIALOG", "ONE_ITEM_ONLY", "HIDE_DIALOG_ITEMS", "HIDE_TREE_ITEMS", "INDENT_ITEMS"].forEach(
      function (flag) {
        if (node.flags && node.flags[flag]) {
          out.push(inner + "<" + flag + ">1</" + flag + ">");
        }
      }
    );
    out = out.concat(paragraphs("BOILERPLATE_TEXT", node.body ? prepareBody(node.body) : "", inner));
    out = out.concat(paragraphs("DESCRIPTION", node.desc ? prepareBody(node.desc) : "", inner));
    if (node.children && node.children.length) {
      out.push(inner + "<ITEMS>");
      node.children.forEach(function (c) {
        out = out.concat(templateNode(c, indent + 4));
      });
      out.push(inner + "</ITEMS>");
    }
    out.push(pad + "</TEMPLATE>");
    return out;
  }

  function itemName(text, idx) {
    var first = String(text).split("\n")[0].replace(/@@@/g, "").replace(/:\s*$/, "").trim();
    return prepareName(first.slice(0, 40) || "Item " + (idx + 1));
  }

  function toNode(tpl, objects) {
    if (tpl.kind !== "dialog") {
      return { name: tpl.name, type: "T", desc: tpl.desc, body: applyObjects(tpl.body, objects) };
    }
    return {
      name: tpl.name,
      type: "G",
      desc: tpl.desc,
      flags: { DIALOG: true, HIDE_TREE_ITEMS: true },
      children: tpl.items.map(function (it, i) {
        if (typeof it === "string") {
          return { name: itemName(it, i), type: "T", body: applyObjects(it, objects) };
        }
        return {
          name: itemName(it.head, i),
          type: "G",
          body: it.head,
          flags: { HIDE_DIALOG_ITEMS: true, INDENT_ITEMS: true, ONE_ITEM_ONLY: Boolean(it.one) },
          children: it.items.map(function (c, j) {
            return { name: itemName(c, j), type: "T", body: applyObjects(c, objects) };
          }),
        };
      }),
    };
  }

  /**
   * @param {object[]} templates library or custom templates, in order
   * @param {{folder?:string,objects?:object}} opts
   * @returns {string} contents of a .txml file (CRLF line ends, ASCII only)
   */
  function buildTxml(templates, opts) {
    var o = opts || {};
    var objects = Object.assign(defaultObjects(), o.objects || {});
    // The importer reads one TEMPLATE per file, so everything goes in a folder.
    var groups = [];
    var byName = {};
    templates.forEach(function (t) {
      var g = t.group || "My own";
      if (!byName[g]) {
        byName[g] = { name: g, type: "C", children: [] };
        groups.push(byName[g]);
      }
      byName[g].children.push(toNode(t, objects));
    });
    var rootNode = {
      name: o.folder || "Workbench templates",
      type: "C",
      children: groups.length === 1 ? groups[0].children : groups,
    };
    return ["<CPRS_TEMPLATE>"]
      .concat(templateNode(rootNode, 2))
      .concat(["</CPRS_TEMPLATE>", ""])
      .join("\r\n");
  }

  /** Plain text of a template, as it would land in a note. */
  function previewText(tpl, objects) {
    var obj = Object.assign(defaultObjects(), objects || {});
    if (tpl.kind === "dialog") return prepareBody(flattenItems(tpl.items).join("\n"));
    return prepareBody(applyObjects(tpl.body, obj));
  }

  /**
   * Turn typed lines into dialog items. A line ending in ":" followed by
   * indented lines becomes a heading; "(pick one)" makes its choices exclusive.
   */
  function parseDialogText(text) {
    var items = [];
    var head = null;
    String(text || "")
      .replace(/\r\n?/g, "\n")
      .replace(/\t/g, "  ")
      .split("\n")
      .forEach(function (line) {
        if (!line.trim()) {
          head = null;
          return;
        }
        var indented = /^\s+/.test(line);
        var clean = line.trim().replace(/^(?:[-*\u2022]|\[ ?\])\s+/, "");
        if (indented && head) {
          head.items.push("  " + clean);
          return;
        }
        var h = clean.match(/^(.*?)(\s*\(pick one\))?\s*:\s*(\(pick one\))?$/i);
        if (h && h[1]) {
          head = { head: h[1].trim() + ":", one: Boolean(h[2] || h[3]), items: [] };
          items.push(head);
          return;
        }
        head = null;
        items.push(clean);
      });
    // A heading nobody added choices to is just a line.
    return items.map(function (it) {
      return typeof it !== "string" && !it.items.length ? it.head : it;
    });
  }

  function loadPrefs(storage) {
    try {
      var p = JSON.parse(storage.getItem(PREFS_KEY) || "{}");
      return {
        objects: Object.assign(defaultObjects(), p && typeof p.objects === "object" ? p.objects : {}),
        custom: Array.isArray(p && p.custom)
          ? p.custom.filter(function (t) {
              return t && typeof t.name === "string" && typeof t.source === "string";
            })
          : [],
      };
    } catch (_e) {
      return { objects: defaultObjects(), custom: [] };
    }
  }

  function savePrefs(storage, prefs) {
    try {
      storage.setItem(PREFS_KEY, JSON.stringify(prefs));
      return true;
    } catch (_e) {
      return false;
    }
  }

  function customToTemplate(c) {
    return c.kind === "dialog"
      ? { id: c.id, group: "My own", name: c.name, kind: "dialog", desc: "", items: parseDialogText(c.source) }
      : { id: c.id, group: "My own", name: c.name, desc: "", body: c.source };
  }

  var Templates = {
    PREFS_KEY: PREFS_KEY,
    LINE_LIMIT: LINE_LIMIT,
    OBJECT_SLOTS: OBJECT_SLOTS,
    LIBRARY: LIBRARY,
    defaultObjects: defaultObjects,
    prepareName: prepareName,
    prepareBody: prepareBody,
    previewText: previewText,
    flattenItems: flattenItems,
    parseDialogText: parseDialogText,
    checkTemplate: checkTemplate,
    buildTxml: buildTxml,
    customToTemplate: customToTemplate,
    loadPrefs: loadPrefs,
    savePrefs: savePrefs,
  };

  if (typeof module === "object" && module.exports) {
    module.exports = Templates;
  } else {
    root.CPRS = root.CPRS || {};
    root.CPRS.Templates = Templates;
  }
})(typeof globalThis !== "undefined" ? globalThis : this);
