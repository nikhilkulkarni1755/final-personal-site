// Runs after `vite build`. Writes ready-made HTML for every page in
// src/data/pages.json and links.json, so text, titles and link previews don't wait for a script.
// Also writes 404.html (which makes Cloudflare Pages answer unknown addresses
// with a real 404), sitemap.xml and llms.txt. Fails if a route is missing something.
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { render } from '../node_modules/.ssr/entry-server.js';

const SITE = 'https://nikhilkulkarni1755.com';
const read = (file) => readFileSync(file, 'utf8');
const json = (file) => JSON.parse(read(file));
const topics = json('src/data/links.json');
const pages = [...json('src/data/pages.json'), ...topics];
const posts = json('src/data/blogs.json');
const shell = read('dist/index.html');

const migrations = 'supabase/migrations/';
const sql = [...readdirSync(migrations).map((file) => migrations + file), 'supabase/seed.sql'].map(read).join();
const problems = [
  ...[...read('src/App.tsx').matchAll(/<Route\s+path="([^":*]+)"/g)]
    .map((match) => match[1])
    .filter((path) => !pages.some((page) => page.path === path))
    .map((path) => `${path} has no title in src/data/pages.json`),
  ...[...pages.map((page) => page.path), ...topics.flatMap((topic) => topic.links.map((link) => `${topic.path}#${link.id}`))]
    .filter((slug) => !sql.includes(`('${slug}',`))
    .map((slug) => `${slug} has no database row, so its visits and likes won't be counted. Add one in ${migrations}`),
];
if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}

const escape = (text) => text.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

const person = {
  '@type': 'Person',
  '@id': `${SITE}/#person`,
  name: 'Nikhil Kulkarni',
  url: SITE,
  jobTitle: 'Software Engineer',
  alumniOf: 'Rutgers University',
  sameAs: json('src/data/social.json').map((link) => link.url).filter((url) => url.startsWith('http')),
};

const structuredData = (path) => {
  if (path === '/') return person;
  const post = posts.find((post) => path === `/blog/${post.slug}`);
  return post && {
    '@type': 'BlogPosting',
    headline: post.title,
    description: post.subtitle,
    datePublished: post.publishDate,
    author: person,
  };
};

const write = async ({ path, title, description, scene }, file) => {
  const data = structuredData(path);
  const url = SITE + path;
  const head = `<title>${escape(title)}</title>
    <meta name="description" content="${escape(description)}" />
    <meta property="og:title" content="${escape(title)}" />
    <meta property="og:description" content="${escape(description)}" />
    <meta property="og:url" content="${url}" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="Nikhil Kulkarni" />
    <meta property="og:image" content="${SITE}${scene ? `/previews/${scene}.png` : '/videos/iridium-feature-demo.jpg'}" />
    <meta name="twitter:card" content="summary_large_image" />
    <link rel="canonical" href="${url}" />${
      data ? `\n    <script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', ...data })}</script>` : ''
    }`;
  const body = await render(path);
  mkdirSync(dirname(file), { recursive: true });
  // Functions, because "$" in replacement text has a meaning of its own
  writeFileSync(
    file,
    shell
      .replace(/<title>.*<\/title>/, () => head)
      .replace('<div id="root">', () => `<div id="root" data-path="${path}">${body}`)
  );
};

for (const page of pages) await write(page, page.path === '/' ? 'dist/index.html' : `dist${page.path}.html`);
await write({ path: '/404', title: 'Page not found | Nikhil Kulkarni', description: 'There is nothing at this address.' }, 'dist/404.html');

writeFileSync(
  'dist/sitemap.xml',
  `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${pages.map((page) => `  <url><loc>${SITE}${page.path}</loc></url>`).join('\n')}
</urlset>
`
);

// A plain-text guide to the site for AI tools: https://llmstxt.org
writeFileSync(
  'dist/llms.txt',
  `# Nikhil Kulkarni

> ${topics[0].description}

${topics.map((topic) => `## ${topic.name}\n\n${topic.links.map((link) => `- [${link.title}](${new URL(link.url, SITE)}): ${link.text}`).join('\n')}`).join('\n\n')}

## Pages

${pages.map((page) => `- [${page.title}](${SITE}${page.path}): ${page.description}`).join('\n')}
`
);
console.log(`${pages.length} pages, 404.html, sitemap.xml and llms.txt written`);
