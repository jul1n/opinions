// Contrôle le site construit : liens internes, ressources externes, adresses IP et courriels.
const fs = require('fs');
const path = require('path');

const SITE = path.join(__dirname, '_site');
const ORIGIN = 'https://jul1n.github.io';
const BASE = '/opinions/';
const errors = [];

const files = fs.readdirSync(SITE, { recursive: true })
  .map(f => f.replaceAll('\\', '/'))
  .filter(f => fs.statSync(path.join(SITE, f)).isFile());
const read = f => fs.readFileSync(path.join(SITE, f), 'utf-8');
const ids = f => new Set([...read(f).matchAll(/\sid="([^"]+)"/g)].map(m => m[1]));

// Les adresses publiques à ne jamais casser.
for (const f of ['index.html', 'articles/2020-11-01-administration-edf.html', 'articles/2021-11-27-ILO.html', 'feed.xml']) {
  if (!files.includes(f)) errors.push(`adresse disparue : ${f}`);
}

let links = 0;
function checkLink(from, href) {
  const url = new URL(href.replaceAll('&amp;', '&'), ORIGIN + BASE + from);
  if (url.origin !== ORIGIN) return;
  links++;
  if (!url.pathname.startsWith(BASE)) return errors.push(`${from} : lien hors de ${BASE} : ${href}`);
  const target = decodeURIComponent(url.pathname.slice(BASE.length)).replace(/(^|\/)$/, '$1index.html');
  if (!files.includes(target)) return errors.push(`${from} : lien cassé : ${href}`);
  const anchor = decodeURIComponent(url.hash.slice(1));
  if (anchor && !ids(target).has(anchor)) errors.push(`${from} : ancre absente : ${href}`);
}

for (const f of files.filter(f => /\.(html|xml|txt|md|css|js)$/.test(f))) {
  const text = read(f);
  if (f.endsWith('.html')) {
    for (const [, href] of text.matchAll(/\s(?:href|src)="([^"]*)"/g)) checkLink(f, href);
    if (/<(?:script|img|iframe|source|video|audio)\b[^>]*\ssrc="(?:https?:)?\/\//.test(text)) errors.push(`${f} : ressource externe`);
    if (/<link\b[^>]*rel="(?:stylesheet|icon|preload|preconnect)"[^>]*href="(?:https?:)?\/\//.test(text)) errors.push(`${f} : ressource externe`);
  }
  if (f.endsWith('.xml')) for (const [, url] of text.matchAll(/<(?:loc|link|guid[^>]*)>([^<]+)</g)) checkLink(f, url);
  if (f.endsWith('.txt')) for (const [, url] of text.matchAll(/\]\((https?:[^)]+)\)/g)) checkLink(f, url);
  if (f.endsWith('.css') && /@import|url\(\s*['"]?(?:https?:)?\/\//.test(text)) errors.push(`${f} : ressource externe`);
  if (/\b(?:\d{1,3}\.){3}\d{1,3}\b/.test(text)) errors.push(`${f} : adresse IP`);
  if (/[\w.+-]+@[\w-]+\.[a-z]{2,}/i.test(text)) errors.push(`${f} : courriel`);
}

if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
console.log(`${files.length} fichiers, ${links} liens internes : aucun défaut.`);
