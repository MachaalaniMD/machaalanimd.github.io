# CPRS Workbench

A 100% client-side, zero-backend clinical workflow utility suite designed to make VA CPRS daily rounding, medication reconciliation, consult preparation, VA formulary lookups, de-identified chart extraction, and discharge instructions faster and less error-prone.

## Privacy, Security & Audit Guarantees

- **Zero network requests:** Enforced via `Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self'; font-src 'self'; connect-src 'none'; form-action 'none'; base-uri 'none'; object-src 'none'`.
- **Zero external CDNs or build obfuscation:** Pure unminified HTML, CSS, and vanilla JS modules. Every line executed by the browser is directly readable in this directory.
- **No PHI persistence:** Pasted notes, vitals, labs, medication lists, and loaded `.txt` files live strictly in browser memory (RAM) and are cleared on tab close or immediately via **Wipe All Session Data**. Only non-PHI UI theme (`theme`) and optional customized formulary JSON (`cprs_custom_formulary_v1`) use `localStorage`.
- **Works offline (`file://`):** Uses classic `defer` scripts without bundler or ES-module CORS requirements, so you can download this folder and open `index.html` directly offline.

> **VA Compliance Note:** Never paste real patient identifiers (PHI) onto non-VA workstations or unapproved web origins. Obtain local VA ISO / Privacy Officer approval before using any browser tool with clinical text.

## Modules Included

1. **Smart Note & Scut-Sheet Parser** — Normalizes CPRS tabular/inline labs (deduplicating repeats to most recent), aggregates 24h vitals ranges, extracts Echo/CXR/CT/Micro findings, and renders both color-coded rounding tables (`H`/`L`) and ASCII BMP/CBC fishbones.
2. **Medication Reconciliation & Sig-Diff Comparator** — Compares prior vs. current meds, normalizes brand/generic names & sig frequencies, flags therapeutic duplications (anticoagulants, beta-blockers, dual RAAS, etc.), and checks renal dosing thresholds (CKD-EPI 2021 eGFR + Apixaban ABC criteria).
3. **Structured Consult & I-PASS Generator** — Specialty prerequisite checklists (Cardiology, GI, IR, Nephrology, ID, General Surgery, I-PASS) with live missing-prerequisite alerts and 1-click import from the Note Parser.
4. **VA Formulary & CPRS Order-Set Quick Lookup** — Instant search over a locally editable JSON reference of VANF tiers, CFU/PADR justification templates, baseline labs, and customizable CPRS order menu paths.
5. **Clinical Data & Cohort Extractor** — Batch-runs regex/keyword rules across local de-identified `.txt` files with `±60` character audit snippets, potential PHI pattern warnings, manual Verify/Exclude triage, and RFC-4180 CSV export.
6. **Discharge Summary & Patient Instructions Translator** — Generates both a provider-to-provider handoff skeleton and a plain-language (~6th-grade reading level) patient instruction sheet with condition-specific red flags.

## Deploying to `machaalanimd.github.io/cprs/`

Copy this `cprs/` directory directly into the root of `machaalanimd.github.io` and push. No build step required.

## Running Tests

```bash
node --test tests/cprs.test.mjs
```
