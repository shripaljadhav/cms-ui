#!/usr/bin/env node
/**
 * Export docs/DEMO_DECK.md → PDF for presentation decks.
 */
import { execSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')
const SRC = path.join(ROOT, 'docs/DEMO_DECK.md')
const BUILD = path.join(ROOT, 'docs/.pdf-build-demo-deck')
const OUT_PDF = path.join(ROOT, 'docs/DEMO_DECK.pdf')
const OUT_HTML = path.join(BUILD, 'DEMO_DECK.html')

function run(cmd, opts = {}) {
  execSync(cmd, { stdio: 'inherit', cwd: ROOT, ...opts })
}

function extractMermaidBlocks(markdown) {
  const re = /```mermaid\n([\s\S]*?)```/g
  const blocks = []
  let i = 0
  const replaced = markdown.replace(re, (_, code) => {
    const id = `diagram-${++i}`
    const caption =
      i === 1 ? 'Control-plane architecture' : `Diagram ${i}`
    blocks.push({ id, code: code.trim(), caption })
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
<figure class="demo-figure">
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
    `npx -y @mermaid-js/mermaid-cli@11.4.0 -i "${mmd}" -o "${png}" -b white -w 1400 -H 400 --scale 2`,
  )
}

const pdfMd = stripDocLinksForPdf(withPlaceholders)
const buildMdPath = path.join(BUILD, 'DEMO_DECK.md')
fs.writeFileSync(
  buildMdPath,
  `---
title: "OTT CMS — Platform Overview"
date: "${new Date().toISOString().slice(0, 10)}"
lang: en-US
---

${pdfMd}
`,
  'utf8',
)

const css = `
body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif; font-size: 10.5pt; line-height: 1.4; color: #0f172a; margin: 0 auto; padding: 0.4in 0.5in; }
h1 { color: #4c1d95; font-size: 20pt; border-bottom: 2px solid #7c3aed; padding-bottom: 0.15em; page-break-after: avoid; }
h2 { color: #5b21b6; font-size: 13pt; margin-top: 1.1em; page-break-after: avoid; }
h3 { color: #334155; font-size: 11pt; page-break-after: avoid; }
p { margin: 0.45em 0; }
table { border-collapse: collapse; width: 100%; margin: 0.65em 0; font-size: 8.5pt; page-break-inside: avoid; }
th, td { border: 1px solid #cbd5e1; padding: 5px 7px; text-align: left; vertical-align: top; }
th { background: #ede9fe; font-weight: 600; color: #4c1d95; }
tr:nth-child(even) td { background: #f8fafc; }
figure.demo-figure { margin: 0.9em 0 1.2em; page-break-inside: avoid; text-align: center; }
figure.demo-figure img { max-width: 100%; height: auto; border: 1px solid #e2e8f0; border-radius: 6px; }
figure.demo-figure figcaption { margin-top: 0.4em; font-size: 9pt; color: #64748b; font-weight: 600; }
hr { border: none; border-top: 1px solid #e2e8f0; margin: 1em 0; }
ul, ol { margin: 0.35em 0; padding-left: 1.25em; }
li { margin: 0.15em 0; }
strong { color: #4c1d95; }
p { word-break: normal; overflow-wrap: break-word; hyphens: none; }
@page { size: A4; margin: 12mm 10mm 14mm 10mm; }
`
fs.writeFileSync(path.join(BUILD, 'pdf.css'), css, 'utf8')

run(
  `pandoc "${buildMdPath}" -o "${OUT_HTML}" --from=markdown+yaml_metadata_block --standalone --css="${path.join(BUILD, 'pdf.css')}" --resource-path="${BUILD}"`,
)

let html = fs.readFileSync(OUT_HTML, 'utf8')
html = injectDiagramsIntoHtml(html, blocks)
fs.writeFileSync(OUT_HTML, html, 'utf8')

const printScript = path.join(BUILD, 'print-pdf.cjs')
fs.writeFileSync(
  printScript,
  `
const puppeteer = require('puppeteer');
const htmlPath = ${JSON.stringify(OUT_HTML)};
const pdfPath = ${JSON.stringify(OUT_PDF)};
(async () => {
  const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox'] });
  const page = await browser.newPage();
  await page.goto('file://' + htmlPath, { waitUntil: 'networkidle0' });
  await page.pdf({
    path: pdfPath,
    format: 'A4',
    printBackground: true,
    margin: { top: '16mm', right: '10mm', bottom: '16mm', left: '10mm' },
    displayHeaderFooter: true,
    headerTemplate: '<div style="font-size:8px;color:#64748b;width:100%;text-align:center;margin-top:2mm;">OTT CMS — Platform Overview</div>',
    footerTemplate: '<div style="font-size:8px;color:#64748b;width:100%;text-align:center;"><span class="pageNumber"></span> / <span class="totalPages"></span></div>',
  });
  await browser.close();
  console.log('Wrote', pdfPath);
})().catch((e) => { console.error(e); process.exit(1); });
`,
  'utf8',
)
run(`npm install --prefix "${BUILD}" puppeteer@24.15.0 --no-save 2>/dev/null || true`)
run(`node "${printScript}"`)

console.log(`\nDemo deck PDF: ${OUT_PDF}`)
