import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const distDir = path.join(rootDir, 'dist');
const distHtmlPath = path.join(distDir, 'index.html');
const outHtmlPath = path.join(rootDir, 'wxy_rose_kingdom_3d.html');

let html = fs.readFileSync(distHtmlPath, 'utf8');

const cssLinkMatch = html.match(/<link\s+rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/i);
if (!cssLinkMatch) {
  throw new Error('Could not find stylesheet <link> tag in dist/index.html');
}
const cssRelPath = cssLinkMatch[1].replace(/^\.?\//, '');
const cssContent = fs.readFileSync(path.join(distDir, cssRelPath), 'utf8');
const safeCss = cssContent.replace(/<\/style/gi, '<\\/style');
html = html.replace(cssLinkMatch[0], () => `<style>\n${safeCss}\n</style>`);

const jsScriptMatch = html.match(/<script\s+type="module"[^>]*src="([^"]+)"[^>]*><\/script>/i);
if (!jsScriptMatch) {
  throw new Error('Could not find module <script src="..."> tag in dist/index.html');
}
const jsRelPath = jsScriptMatch[1].replace(/^\.?\//, '');
const jsContent = fs.readFileSync(path.join(distDir, jsRelPath), 'utf8');
const safeJs = jsContent.replace(/<\/script/gi, '<\\/script');
html = html.replace(jsScriptMatch[0], () => '');

if (!/<\/body>/i.test(html)) {
  throw new Error('Could not find </body> closing tag in dist/index.html');
}
html = html.replace(/<\/body>/i, () => `<script type="module">\n${safeJs}\n</script>\n</body>`);

fs.writeFileSync(outHtmlPath, html, 'utf8');
const sizeKb = (fs.statSync(outHtmlPath).size / 1024).toFixed(1);
console.log(`Built standalone single-file webpage: ${outHtmlPath} (${sizeKb} KB)`);
