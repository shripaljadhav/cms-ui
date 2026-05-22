
const puppeteer = require('puppeteer');
(async () => {
  const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox'] });
  const page = await browser.newPage();
  await page.goto('file:///Users/shripaljadhav/Downloads/ott-cms-ui-design-project/docs/.pdf-build-module-ref/OTT_CMS_MODULE_REFERENCE.html', { waitUntil: 'networkidle0' });
  await page.pdf({
    path: '/Users/shripaljadhav/Downloads/ott-cms-ui-design-project/docs/OTT_CMS_MODULE_REFERENCE.pdf',
    format: 'A4',
    printBackground: true,
    margin: { top: '16mm', right: '11mm', bottom: '16mm', left: '11mm' },
    displayHeaderFooter: true,
    headerTemplate: '<div style="font-size:7px;color:#64748b;width:100%;text-align:center;">OTT CMS — Module Reference</div>',
    footerTemplate: '<div style="font-size:7px;color:#64748b;width:100%;text-align:center;"><span class="pageNumber"></span> / <span class="totalPages"></span></div>',
  });
  await browser.close();
})();
