# CPRS Workbench

A 100% client-side, zero-backend set of tools that make VA CPRS easier to live with: templates and settings that improve CPRS itself, and browser tools for labs, medications, consults, and discharge paperwork.

## Privacy, Security & Audit Guarantees

- **Zero network requests:** Enforced via `Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self'; font-src 'self'; connect-src 'none'; form-action 'none'; base-uri 'none'; object-src 'none'`.
- **Zero external CDNs or build obfuscation:** Pure unminified HTML, CSS, and vanilla JS modules. Every line executed by the browser is directly readable in this directory.
- **No PHI persistence:** Pasted notes, vitals, labs, medication lists, and loaded `.txt` files live strictly in browser memory (RAM) and are cleared on tab close or immediately via **Wipe All Session Data**. Only non-PHI settings use `localStorage`: UI theme (`theme`), customized formulary JSON (`cprs_custom_formulary_v1`), ticked setup items (`cprs_setup_done_v1`), and templates and data object names you choose to save (`cprs_template_prefs_v1`).
- **Works offline (`file://`):** Uses classic `defer` scripts without bundler or ES-module CORS requirements, so you can download this folder and open `index.html` directly offline.

> **VA Compliance Note:** Never paste real patient identifiers (PHI) onto non-VA workstations or unapproved web origins. Obtain local VA ISO / Privacy Officer approval before using any browser tool with clinical text.

## Modules Included

**Fix CPRS itself** (no patient data needed)

1. **Set up CPRS** — A one-time checklist of settings (tab behavior, patient list, alerts, cosigner, note titles, lab groups, quick orders) and a searchable, printable list of shortcuts and menu paths from VA's CPRS User Guide.
2. **Note Templates** — Builds a `.txml` file that CPRS imports through Template Editor > Tools > Import Template. Includes notes, click-to-check dialogs, and problem outlines, and lets you write your own.
3. **Paste Cleaner** — Rewrites characters CPRS turns into `?` as plain text and wraps to the note width.

**Daily rounding, research, and discharge**

4. **Smart Note & Scut-Sheet Parser** — Reads the Labs tab text report and other pasted labs (most recent value plus prior), 24h vitals ranges, Echo/CXR/CT/Micro findings, and medication lists. Lists any lab row it could not read. Renders rounding tables and ASCII BMP/CBC fishbones.
5. **Medication Reconciliation & Sig-Diff Comparator** — Compares prior vs. current meds by the dose taken (half and multiple tablets included), flags therapeutic duplications, and checks renal dosing thresholds (CKD-EPI 2021 eGFR + Apixaban ABC criteria).
6. **Structured Consult & I-PASS Generator** — Specialty prerequisite checklists with missing-prerequisite alerts and 1-click import from the Note Parser.
7. **VA Formulary & CPRS Order-Set Quick Lookup** — Search over a locally editable JSON reference of VANF tiers, CFU/PADR justification templates, baseline labs, and CPRS order menu paths.
8. **Clinical Data & Cohort Extractor** — Runs regex/keyword rules across local de-identified `.txt` files with `±60` character audit snippets, PHI pattern warnings, triage, and CSV export.
9. **Discharge Summary & Patient Instructions Translator** — Generates a provider handoff skeleton and a plain-language patient sheet.

Each module has its own link, for example `/cprs/#templates`.

## Where the CPRS formats come from

The parsers and the template writer follow the public VistA and CPRS source, not guesses:

| Format | Source |
| --- | --- |
| Template file (`.txml`), name and line limits, dialog flags | `uTemplates.pas`, `XMLUtils.pas`, `fTemplateEditor.pas` |
| Labs tab text report | `LR7OGMP` |
| Medication lists | `TIULMED`, `TIULMED1`, `TIULMED3` |
| National patient data objects | TIU file 8925.1 |

Two rules worth keeping if you edit the templates:

- `|ACTIVE MEDICATIONS|` lists *inpatient* meds once a patient is admitted. Home and discharge medication sections use a separate slot that stays blank until you name your site's outpatient object.
- `@@@` is the marker VistA checks for before it lets a note be signed. Use it for every blank.

The template file has been checked against that source code, but not yet imported into a live CPRS.

## Deploying to `machaalanimd.github.io/cprs/`

Copy this `cprs/` directory directly into the root of `machaalanimd.github.io` and push. No build step required.

## Running Tests

```bash
node --test tests/*.test.mjs
```
