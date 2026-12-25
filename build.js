// Construit le site dans _site/ à partir de content/articles et de src/.
const fs = require('fs');
const path = require('path');
const matter = require('gray-matter');
const { marked } = require('marked');

const SITE_NAME = 'Opinions';
const SITE_URL = 'https://jul1n.github.io/opinions';
const SITE_DESCRIPTION = "Une opinion n'est pas figée mais évolue en fonction des données d'entrées.";
const AUTHOR = 'Julien';
const IMAGE = `${SITE_URL}/android-chrome-512x512.png`;

const PATHS = {
  articles: path.join(__dirname, 'content', 'articles'),
  gabarits: path.join(__dirname, 'src', 'gabarits'),
  statique: path.join(__dirname, 'src', 'statique'),
  output: path.join(__dirname, '_site')
};

const escapeHtml = value => String(value).replace(/[&<>"']/g, c => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
));

// {{nom}} est échappé, {{{nom}}} est inséré tel quel. Un nom inconnu arrête la construction.
function compileTemplate(template, data) {
  return template.replace(/\{\{\{\s*(\w+)\s*\}\}\}|\{\{\s*(\w+)\s*\}\}/g, (_, raw, escaped) => {
    const key = raw || escaped;
    if (!(key in data)) throw new Error(`Variable de gabarit inconnue : ${key}`);
    return raw ? String(data[key]) : escapeHtml(data[key]);
  });
}

const gabarit = name => fs.readFileSync(path.join(PATHS.gabarits, name), 'utf-8');
const jsonLd = data => `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`;
const cdata = html => `<![CDATA[${html.replace(/]]>/g, ']]]]><![CDATA[>')}]]>`;

const parisDate = (date, locale) => date.toLocaleDateString(locale, {
  timeZone: 'Europe/Paris', day: '2-digit', month: '2-digit', year: 'numeric'
});

const readingTime = html => Math.ceil(
  html.replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length / 200
);

// Le titre de la page est le seul <h1> : un premier titre qui le répète est omis,
// et les titres du texte descendent d'un niveau s'ils commencent au niveau 1.
function renderMarkdown(content, title) {
  const tokens = marked.lexer(content);
  const normalize = text => text.replace(/[\s:]+$/, '').trim();
  const first = tokens.findIndex(t => t.type !== 'space');
  if (tokens[first]?.type === 'heading' && normalize(tokens[first].text) === normalize(title)) {
    tokens.splice(first, 1);
  }
  const headings = tokens.filter(t => t.type === 'heading');
  if (headings.some(t => t.depth === 1)) headings.forEach(t => { t.depth = Math.min(6, t.depth + 1); });
  return marked.parser(tokens);
}

function readArticles() {
  return fs.readdirSync(PATHS.articles)
    .filter(file => /\.(md|html)$/.test(file))
    .map(file => {
      const { data, content } = matter(fs.readFileSync(path.join(PATHS.articles, file), 'utf-8'));
      // YAML ne reconnaît pas « +0200 » : la date peut arriver sous forme de texte.
      const date = new Date(data.date);
      if (!data.title || !data.date || isNaN(date)) {
        throw new Error(`Titre ou date manquant : ${file}`);
      }
      const { name, ext } = path.parse(file);
      const html = ext === '.md' ? renderMarkdown(content, data.title) : content.trim();
      return {
        file,
        title: data.title,
        date,
        dateIso: parisDate(date, 'sv-SE'),
        dateFr: parisDate(date, 'fr-FR'),
        // « description » s'affiche sous le titre ; « resume » ne sert qu'aux listes et aux balises.
        chapo: data.description || '',
        summary: data.description || data.resume || '',
        tags: data.tags || [],
        path: `articles/${name}.html`,
        url: `${SITE_URL}/articles/${name}.html`,
        markdown: ext === '.md' ? `articles/${file}` : null,
        readingTime: readingTime(html),
        html
      };
    })
    .sort((a, b) => b.date - a.date || a.file.localeCompare(b.file));
}

function write(file, content) {
  const target = path.join(PATHS.output, file);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, content);
  console.log(`- ${file}`);
}

function writePage(file, { title, description, url, type, extraHead = '', content }) {
  write(file, compileTemplate(gabarit('page.html'), {
    title,
    description,
    canonical_url: url,
    og_type: type,
    image: IMAGE,
    extra_head: extraHead,
    racine: file.includes('/') ? '../' : './',
    content
  }));
}

function buildArticle(article) {
  const content = compileTemplate(gabarit('article.html'), {
    title: article.title,
    date_iso: article.dateIso,
    date_fr: article.dateFr,
    reading_time: article.readingTime,
    chapo_html: article.chapo ? `<p class="post-description">${escapeHtml(article.chapo)}</p>` : '',
    tags_html: article.tags.length
      ? `<ul class="post-tags">${article.tags.map(t => `<li class="tag-badge">${escapeHtml(t)}</li>`).join('')}</ul>`
      : '',
    post_content: article.html
  });
  writePage(article.path, {
    title: `${article.title} | ${SITE_NAME}`,
    description: article.summary,
    url: article.url,
    type: 'article',
    extraHead: `<meta property="article:published_time" content="${article.date.toISOString()}">\n  ` + jsonLd({
      '@context': 'https://schema.org',
      '@type': 'BlogPosting',
      headline: article.title,
      datePublished: article.dateIso,
      author: { '@type': 'Person', name: AUTHOR },
      description: article.summary,
      license: 'https://creativecommons.org/licenses/by-nc-sa/4.0/',
      url: article.url
    }),
    content
  });
  if (article.markdown) {
    fs.copyFileSync(path.join(PATHS.articles, article.file), path.join(PATHS.output, article.markdown));
  }
}

function buildIndex(articles) {
  const list = articles.map(a => `
    <article class="post-card">
      <p class="post-card-meta"><time datetime="${a.dateIso}">${a.dateFr}</time> &middot; ${a.readingTime} min</p>
      <h2 class="post-card-title"><a href="${a.path}">${escapeHtml(a.title)}</a></h2>
      <p class="post-card-excerpt">${escapeHtml(a.summary)}</p>
    </article>`).join('\n');
  writePage('index.html', {
    title: SITE_NAME,
    description: SITE_DESCRIPTION,
    url: `${SITE_URL}/`,
    type: 'website',
    extraHead: jsonLd({
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: SITE_NAME,
      url: `${SITE_URL}/`,
      author: { '@type': 'Person', name: AUTHOR }
    }),
    content: compileTemplate(gabarit('index.html'), { description: SITE_DESCRIPTION, posts_list: list })
  });
}

function buildFeed(articles) {
  const items = articles.map(a => `    <item>
      <title>${escapeHtml(a.title)}</title>
      <link>${a.url}</link>
      <guid isPermaLink="true">${a.url}</guid>
      <pubDate>${a.date.toUTCString()}</pubDate>
      <description>${escapeHtml(a.summary)}</description>
      <content:encoded>${cdata(a.html)}</content:encoded>
    </item>`).join('\n');
  write('feed.xml', `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:content="http://purl.org/rss/1.0/modules/content/">
  <channel>
    <title>${SITE_NAME}</title>
    <link>${SITE_URL}/</link>
    <description>${escapeHtml(SITE_DESCRIPTION)}</description>
    <language>fr</language>
    <lastBuildDate>${articles[0].date.toUTCString()}</lastBuildDate>
    <atom:link href="${SITE_URL}/feed.xml" rel="self" type="application/rss+xml"/>
${items}
  </channel>
</rss>
`);
}

function buildSitemap(articles) {
  const urls = [
    { loc: `${SITE_URL}/` },
    { loc: `${SITE_URL}/about.html` },
    ...articles.map(a => ({ loc: a.url, lastmod: a.dateIso }))
  ];
  write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(u => `  <url><loc>${u.loc}</loc>${u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : ''}</url>`).join('\n')}
</urlset>
`);
}

function buildLlms(articles) {
  write('llms.txt', `# ${SITE_NAME}

> ${SITE_DESCRIPTION}

- Auteur : ${AUTHOR}
- Licence des textes : CC BY-NC-SA 4.0
- Flux RSS : ${SITE_URL}/feed.xml

## Articles

${articles.map(a => `- [${a.title}](${SITE_URL}/${a.markdown || a.path}) (${a.dateIso}) : ${a.summary}`).join('\n')}
`);
}

function build() {
  fs.rmSync(PATHS.output, { recursive: true, force: true });
  fs.cpSync(PATHS.statique, PATHS.output, { recursive: true });

  const articles = readArticles();
  console.log(`Construction de ${articles.length} articles dans _site/`);
  articles.forEach(buildArticle);
  buildIndex(articles);
  writePage('about.html', {
    title: `À propos | ${SITE_NAME}`,
    description: `À propos du blog ${SITE_NAME}`,
    url: `${SITE_URL}/about.html`,
    type: 'website',
    content: gabarit('about.html')
  });
  buildFeed(articles);
  buildSitemap(articles);
  buildLlms(articles);
}

build();
