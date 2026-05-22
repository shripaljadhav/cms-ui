#!/usr/bin/env bash
# Regenerate docs/SRS_OTT_CMS.docx from modular sources under docs/srs/.
# Requires: pandoc (https://pandoc.org), Node.js
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

REF="$ROOT/docs/srs-reference-styles.docx"
if [[ ! -f "$REF" ]]; then
  pandoc --print-default-data-file reference.docx > "$REF"
fi

node <<'NODE'
const fs = require("fs");
const path = require("path");
const srsDir = path.join("docs", "srs");
const readme = fs.readFileSync(path.join(srsDir, "README.md"), "utf8");
const readmeLines = readme.split("\n");
const cut = readmeLines.findIndex((l) => l.startsWith("## Modular SRS layout"));
let preamble = (cut >= 0 ? readmeLines.slice(0, cut) : readmeLines).join("\n");
preamble = preamble.replace(
  /^# Enterprise OTT CMS Platform[^\n]*$/m,
  "## Enterprise OTT CMS Platform (VOD + Live/FAST + UGC/Creator)"
);
const files = fs
  .readdirSync(srsDir)
  .filter((f) => /^\d{2}-.+\.md$/.test(f))
  .sort();
const chunks = files.map((f) => {
  let t = fs.readFileSync(path.join(srsDir, f), "utf8");
  t = t.replace(/^\[← SRS index\]\([^)]+\)\s*\n+/m, "");
  return t.trimEnd();
});
const yaml = `---
title: "Software Requirements Specification (SRS)"
subtitle: "Enterprise OTT CMS Platform (VOD + Live/FAST + UGC/Creator)"
date: "Draft v1.4 — April 2026"
lang: en-US
---

`;
const merged = yaml + preamble.trim() + "\n\n" + chunks.join("\n\n") + "\n";
const tmp = path.join("docs", ".srs_merge_for_pandoc.md");
fs.writeFileSync(tmp, merged, "utf8");
console.log("Wrote", tmp);
NODE

TMP="$ROOT/docs/.srs_merge_for_pandoc.md"
OUT="$ROOT/docs/SRS_OTT_CMS.docx"
pandoc "$TMP" -o "$OUT" \
  --from=markdown+yaml_metadata_block \
  --standalone \
  --reference-doc="$REF" \
  --toc \
  --toc-depth=4 \
  --number-sections \
  --resource-path="$ROOT/docs"

rm -f "$TMP"
echo "Wrote $OUT"
