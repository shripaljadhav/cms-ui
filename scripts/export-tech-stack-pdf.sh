#!/usr/bin/env bash
# Generate docs/TECH_STACK_AND_ARCHITECTURE.pdf from docs/TECH_STACK_AND_ARCHITECTURE.md
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
node scripts/export-tech-stack-pdf.mjs
