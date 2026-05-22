#!/usr/bin/env node
/**
 * Export docs/OTT_CMS_MODULE_REFERENCE.md → PDF (client / stakeholder handout).
 */
import { execSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')
const SRC = path.join(ROOT, 'docs/OTT_CMS_MODULE_REFERENCE.md')
const BUILD = path.join(ROOT, 'docs/.pdf-build-module-ref')
const OUT_PDF = path.join(ROOT, 'docs/OTT_CMS_MODULE_REFERENCE.pdf')
const OUT_HTML = path.join(BUILD, 'OTT_CMS_MODULE_REFERENCE.html')

function run(cmd, opts = {}) {
  execSync(cmd, { stdio: 'inherit', cwd: ROOT, ...opts })
}

function extractMermaidBlocks(markdown) {
  const re = /```mermaid\n([\s\S]*?)```/g
  const blocks = []
  let i = 0
  const captions = [
    'Figure 1 — End-to-end content lifecycle',
    'Figure 2 — Playback authorization evaluation',
    'Figure 3 — Tenant and platform control plane',
    'Figure 4 — Module dependency map (demo path)',
  ]
  const replaced = markdown.replace(re, (_, code) => {
    const id = `diagram-${++i}`
    blocks.push({ id, code: code.trim(), caption: captions[i - 1] || `Figure ${i}` })
    return `\n\n<!-- ${id} -->\n\n`
  })
  return { markdown: replaced, blocks }
}

function stripDocLinksForPdf(markdown) {
  return markdown
    .replace(/(?<!\!)\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
}

function pngToDataUri(pngPath) {
  return `data:image/png;base64,${fs.readFileSync(pngPath).toString('base64')}`
}

function injectDiagramsIntoHtml(html, blocks) {
  let out = html
  for (const { id, caption } of blocks) {
    const png = path.join(BUILD, `${id}.png`)
    const uri = pngToDataUri(png)
    const figure = `
<figure class="architecture-figure">
  <img src="${uri}" alt="${caption}" />
  <figcaption>${caption}</figcaption>
</figure>`
    const marker = `<!-- ${id} -->`
    out = out.includes(marker) ? out.replace(marker, figure) : out.replace('</body>', `${figure}\n</body>`)
  }
  return out
}

if (!fs.existsSync(SRC)) {
  console.error('Missing', SRC)
  process.exit(1)
}

fs.mkdirSync(BUILD, { recursive: true })

const raw = fs.readFileSync(SRC, 'utf8')
const { markdown: withPlaceholders, blocks } = extractMermaidBlocks(raw)

for (const { id, code } of blocks) {
  const mmd = path.join(BUILD, `${id}.mmd`)
  const png = path.join(BUILD, `${id}.png`)
  fs.writeFileSync(mmd, code, 'utf8')
  run(
    `npx -y @mermaid-js/mermaid-cli@11.4.0 -i "${mmd}" -o "${png}" -b white -w 1600 -H 900 --scale 2`,
  )
}

const pdfMd = stripDocLinksForPdf(withPlaceholders)
const buildMdPath = path.join(BUILD, 'OTT_CMS_MODULE_REFERENCE.md')
fs.writeFileSync(
  buildMdPath,
  `---
title: "OTT CMS — Module Reference"
subtitle: "Field definitions and system interconnections"
date: "${new Date().toISOString().slice(0, 10)}"
lang: en-US
---

${pdfMd}
`,
  'utf8',
)

const css = `
body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif; font-size: 10.5pt; line-height: 1.42; color: #1e293b; margin: 0 auto; padding: 0.4in 0.5in; }
h1 { color: #1e3a5f; font-size: 21pt; border-bottom: 2px solid #2563eb; padding-bottom: 0.2em; page-break-after: avoid; }
h2 { color: #1e40af; font-size: 14pt; margin-top: 1.2em; page-break-after: avoid; }
h3 { color: #334155; font-size: 11.5pt; margin-top: 0.9em; page-break-after: avoid; }
h4 { color: #475569; font-size: 10.5pt; page-break-after: avoid; }
p { margin: 0.5em 0; }
table { border-collapse: collapse; width: 100%; margin: 0.7em 0; font-size: 9pt; page-break-inside: avoid; }
th, td { border: 1px solid #cbd5e1; padding: 5px 7px; text-align: left; vertical-align: top; }
th { background: #f1f5f9; font-weight: 600; }
tr:nth-child(even) td { background: #f8fafc; }
figure.architecture-figure { margin: 1em 0 1.3em; page-break-inside: avoid; text-align: center; }
figure.architecture-figure img { max-width: 100%; height: auto; border: 1px solid #e2e8f0; border-radius: 6px; }
figure.architecture-figure figcaption { margin-top: 0.5em; font-size: 9pt; color: #64748b; font-weight: 600; }
hr { border: none; border-top: 1px solid #e2e8f0; margin: 1em 0; }
ul, ol { margin: 0.4em 0; padding-left: 1.3em; }
li { margin: 0.15em 0; }
@page { size: A4; margin: 14mm 11mm 16mm 11mm; }
`
fs.writeFileSync(path.join(BUILD, 'pdf.css'), css, 'utf8')

run(
  `pandoc "${buildMdPath}" -o "${OUT_HTML}" --from=markdown+yaml_metadata_block --standalone --css="${path.join(BUILD, 'pdf.css')}" --toc --toc-depth=3`,
)

let html = injectDiagramsIntoHtml(fs.readFileSync(OUT_HTML, 'utf8'), blocks)
fs.writeFileSync(OUT_HTML, html, 'utf8')

const printScript = path.join(BUILD, 'print-pdf.cjs')
fs.writeFileSync(
  printScript,
  `
const puppeteer = require('puppeteer');
(async () => {
  const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox'] });
  const page = await browser.newPage();
  await page.goto('file://${OUT_HTML}', { waitUntil: 'networkidle0' });
  await page.pdf({
    path: '${OUT_PDF}',
    format: 'A4',
    printBackground: true,
    margin: { top: '16mm', right: '11mm', bottom: '16mm', left: '11mm' },
    displayHeaderFooter: true,
    headerTemplate: '<div style="font-size:7px;color:#64748b;width:100%;text-align:center;">OTT CMS — Module Reference</div>',
    footerTemplate: '<div style="font-size:7px;color:#64748b;width:100%;text-align:center;"><span class="pageNumber"></span> / <span class="totalPages"></span></div>',
  });
  await browser.close();
})();
`,
  'utf8',
)
run(`npm install --prefix "${BUILD}" puppeteer@24.15.0 --no-save 2>/dev/null || true`)
run(`node "${printScript}"`)

console.log(`\nPDF written: ${OUT_PDF}`)
