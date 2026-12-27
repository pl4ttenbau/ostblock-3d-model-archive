const escape = (value) => String(value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const json = (value) => JSON.stringify(value).replace(/</g, '\\u003c');
const licenses = {
  'CC0-1.0': 'https://creativecommons.org/publicdomain/zero/1.0/',
  'CC-BY-4.0': 'https://creativecommons.org/licenses/by/4.0/'
};

export function siteAddress(value) {
  const url = new URL(value);
  if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash) throw new Error('siteUrl must be an HTTPS address without credentials, query or fragment');
  return url.href.replace(/\/?$/, '/');
}

export const absoluteUrl = (site, relative = '') => new URL(relative, siteAddress(site.siteUrl)).href;

export function modelSchema(site, model) {
  const url = absoluteUrl(site, `models/${model.slug}/`);
  const result = {
    '@context': 'https://schema.org', '@type': '3DModel', '@id': url + '#model',
    name: model.title, description: model.summary, url, inLanguage: 'en',
    image: absoluteUrl(site, model.preview.poster), keywords: model.tags || [],
    creator: model.credits.map((credit) => ({ '@type': 'Person', name: credit.name })),
    encoding: [
      { '@type': 'MediaObject', contentUrl: absoluteUrl(site, model.preview.src), encodingFormat: model.preview.src.endsWith('.gltf') ? 'model/gltf+json' : 'model/gltf-binary' },
      ...model.downloads.map((download) => ({ '@type': 'MediaObject', name: download.label, contentUrl: absoluteUrl(site, download.url), ...(download.url.endsWith('.zip') ? { encodingFormat: 'application/zip' } : {}) }))
    ]
  };
  // Mixed-licence packages must not advertise a blanket CC0 licence.
  if (!model.licenseExceptions?.length && licenses[model.license]) result.license = licenses[model.license];
  return result;
}

export function seoHead(site, { title, description, pagePath = '', image = site.socialImage, imageAlt = site.socialImageAlt, structuredData }) {
  if (site.seoDisabled) return '<meta name="robots" content="noindex, nofollow">';
  const url = absoluteUrl(site, pagePath);
  const fullTitle = title ? `${title} | ${site.title}` : site.title;
  const schema = structuredData || { '@context': 'https://schema.org', '@type': 'WebSite', name: site.title, url: absoluteUrl(site), description: site.description, inLanguage: 'en' };
  return `<link rel="canonical" href="${escape(url)}">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="${escape(site.title)}">
  <meta property="og:title" content="${escape(fullTitle)}">
  <meta property="og:description" content="${escape(description)}">
  <meta property="og:url" content="${escape(url)}">
  <meta property="og:image" content="${escape(absoluteUrl(site, image))}">
  <meta property="og:image:alt" content="${escape(imageAlt || site.title)}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${escape(fullTitle)}">
  <meta name="twitter:description" content="${escape(description)}">
  <meta name="twitter:image" content="${escape(absoluteUrl(site, image))}">
  <meta name="twitter:image:alt" content="${escape(imageAlt || site.title)}">
  <script type="application/ld+json">${json(schema)}</script>`;
}

export function sitemap(site, models) {
  const paths = ['', 'about/', 'reuse/', ...models.filter((model) => model.status === 'ready').map((model) => `models/${model.slug}/`)];
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${paths.map((value) => `  <url><loc>${escape(absoluteUrl(site, value))}</loc></url>`).join('\n')}\n</urlset>\n`;
}
