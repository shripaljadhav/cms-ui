
const puppeteer = require('puppeteer');
const htmlPath = "/Users/shripaljadhav/Downloads/ott-cms-ui-design-project/docs/.pdf-build/TECH_STACK_AND_ARCHITECTURE.html";
const pdfPath = "/Users/shripaljadhav/Downloads/ott-cms-ui-design-project/docs/TECH_STACK_AND_ARCHITECTURE.pdf";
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
