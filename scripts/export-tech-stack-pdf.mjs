#!/usr/bin/env node
/**
 * Export docs/TECH_STACK_AND_ARCHITECTURE.md → client-ready PDF with embedded diagrams.
 */
import { execSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')
const SRC = path.join(ROOT, 'docs/TECH_STACK_AND_ARCHITECTURE.md')
const BUILD = path.join(ROOT, 'docs/.pdf-build')
const OUT_PDF = path.join(ROOT, 'docs/TECH_STACK_AND_ARCHITECTURE.pdf')
const OUT_HTML = path.join(BUILD, 'TECH_STACK_AND_ARCHITECTURE.html')

function run(cmd, opts = {}) {
  execSync(cmd, { stdio: 'inherit', cwd: ROOT, ...opts })
}

/** Content safe to share with clients (no internal runbooks, passwords, or dev tooling notes). */
function prepareClientMarkdown(raw) {
  let md = raw

  // Remove internal notes for developers (not for client PDF).
  md = md.replace(/\n\*\*PDF export:\*\*[^\n]*\n\n---\n/, '\n\n---\n')
  md = md.replace(/\n> \*\*For developers:\*\*[^\n]*\n\n---\n/, '\n\n---\n')

  // Remove internal cross-links / document control can stay - actually document control is good for client
  md = md.replace(/\n---\n\n## Related docs[\s\S]*?(?=\n---\n\n## Document control|\n*$)/m, '\n')

  // Remove seeded dev credentials (not for client handouts).
  md = md.replace(/\n\*\*Default local sign-in:\*\*[^\n]*\n/, '\n')

  // Remove optional dev-only tooling row from tech stack table.
  md = md.replace(/\n\| \*\*Dev tooling\*\* \|[^\n]*\n/, '\n')

  // Deduplicate duplicate ClickHouse docker row in local table.
  md = md.replace(
    /\n\| \*\*ClickHouse \(container\)\*\* \| Docker \(`--profile full`\) \| `8123` \| Alternative to cloud URL for OLAP \|\n/,
    '\n',
  )

  // Soften internal path references for client readers.
  md = md.replace(/in `backend\/\.env`/g, 'in environment configuration')
  md = md.replace(/\(see `\.github\/workflows\/`\)/g, '')

  return md.trim() + '\n'
}

function extractMermaidBlocks(markdown) {
  const re = /```mermaid\n([\s\S]*?)```/g
  const blocks = []
  let i = 0
  const replaced = markdown.replace(re, (_, code) => {
    const id = `diagram-${++i}`
    const caption = i === 1 ? 'Figure 1 — Control plane architecture' : 'Figure 2 — Local vs production deployment'
    blocks.push({ id, code: code.trim(), caption })
    return `\n\n<!-- ${id} -->\n\n`
  })
  return { markdown: replaced, blocks }
}

/** Strip markdown links but keep ![alt](image.png) intact. */
function stripDocLinksForPdf(markdown) {
  return markdown
    .replace(/(?<!\!)\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
}

function pngToDataUri(pngPath) {
  const b64 = fs.readFileSync(pngPath).toString('base64')
  return `data:image/png;base64,${b64}`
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
    if (out.includes(marker)) {
      out = out.replace(marker, figure)
    } else {
      out = out.replace('</body>', `${figure}\n</body>`)
    }
  }
  return out
}

fs.mkdirSync(BUILD, { recursive: true })

const clientMd = prepareClientMarkdown(fs.readFileSync(SRC, 'utf8'))
const { markdown: withPlaceholders, blocks } = extractMermaidBlocks(clientMd)

for (const { id, code } of blocks) {
  const mmd = path.join(BUILD, `${id}.mmd`)
  const png = path.join(BUILD, `${id}.png`)
  fs.writeFileSync(mmd, code, 'utf8')
  run(
    `npx -y @mermaid-js/mermaid-cli@11.4.0 -i "${mmd}" -o "${png}" -b white -w 1600 -H 1000 --scale 2`,
  )
}

const pdfMd = stripDocLinksForPdf(withPlaceholders)
const buildMd = `---
title: "OTT CMS — Tech Stack & Architecture"
subtitle: "Platform overview for stakeholders"
date: "${new Date().toISOString().slice(0, 10)}"
lang: en-US
---

${pdfMd}
`
const buildMdPath = path.join(BUILD, 'TECH_STACK_AND_ARCHITECTURE.md')
fs.writeFileSync(buildMdPath, buildMd, 'utf8')

const css = `
body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif; font-size: 11pt; line-height: 1.45; color: #1e293b; max-width: 100%; margin: 0 auto; padding: 0.45in 0.55in; }
h1 { color: #4c1d95; font-size: 22pt; border-bottom: 2px solid #7c3aed; padding-bottom: 0.2em; page-break-after: avoid; }
h2 { color: #5b21b6; font-size: 15pt; margin-top: 1.35em; page-break-after: avoid; }
h3 { color: #334155; font-size: 12pt; page-break-after: avoid; }
p { margin: 0.55em 0; }
table { border-collapse: collapse; width: 100%; margin: 0.85em 0; font-size: 9.5pt; page-break-inside: avoid; }
th, td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: left; vertical-align: top; }
th { background: #f1f5f9; font-weight: 600; }
tr:nth-child(even) td { background: #f8fafc; }
figure.architecture-figure { margin: 1.2em 0 1.6em; page-break-inside: avoid; text-align: center; }
figure.architecture-figure img { max-width: 100%; width: 100%; height: auto; border: 1px solid #e2e8f0; border-radius: 8px; background: #fff; }
figure.architecture-figure figcaption { margin-top: 0.6em; font-size: 10pt; color: #64748b; font-weight: 600; }
pre { background: #f8fafc; color: #334155; border: 1px solid #e2e8f0; padding: 10px 12px; border-radius: 8px; font-size: 8.5pt; page-break-inside: avoid; white-space: pre-wrap; }
hr { border: none; border-top: 1px solid #e2e8f0; margin: 1.25em 0; }
ul, ol { margin: 0.45em 0; padding-left: 1.35em; }
li { margin: 0.2em 0; }
@page { size: A4; margin: 14mm 12mm 16mm 12mm; }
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
    margin: { top: '18mm', right: '12mm', bottom: '18mm', left: '12mm' },
    displayHeaderFooter: true,
    headerTemplate: '<div style="font-size:8px;color:#64748b;width:100%;text-align:center;margin-top:3mm;">OTT CMS — Tech Stack & Architecture</div>',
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

// Verify diagrams landed in HTML
const finalHtml = fs.readFileSync(OUT_HTML, 'utf8')
const diagramCount = (finalHtml.match(/architecture-figure/g) || []).length
if (diagramCount < blocks.length) {
  console.error(`Warning: expected ${blocks.length} diagram(s), found ${diagramCount} in HTML`)
  process.exit(1)
}

console.log(`\nClient-ready PDF: ${OUT_PDF}`)
