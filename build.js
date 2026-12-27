const fs = require("node:fs");
const path = require("node:path");
const { publishedStudies } = require("./case-study-publication.js");

const rootDir = __dirname;
const srcDir = path.join(rootDir, "src");
const distDir = path.join(rootDir, "dist");

const caseStudies = publishedStudies(readJson(path.join(srcDir, "data", "case-studies.json")).caseStudies);

const headerTemplate = readText(path.join(srcDir, "templates", "header.html"));
const footerTemplate = readText(path.join(srcDir, "templates", "footer.html"));
const layoutTemplate = readText(path.join(srcDir, "templates", "layout.html"));

const site = Object.freeze({
  origin: "https://echelonfoundry.com",
  name: "Echelon Foundry",
  logo: "/assets/images/echelonfoundrylogo.jpeg",
  defaultDescription: "Echelon Foundry diagnoses complex engineering systems and builds the frameworks that make change work.",
});

const pages = [
  {
    title: "Home",
    titleTag: "Echelon Foundry | Engineering diagnostics and governed AI software delivery",
    description: "Echelon Foundry diagnoses complex engineering systems and builds verification, governance and evidence tools for AI-assisted software delivery.",
    source: "index.html",
    output: "index.html",
  },
  {
    title: "About",
    description: "Kevin Miller founded Echelon Foundry in Indianapolis to diagnose complex engineering systems and build the frameworks that make change work.",
    source: "about.html",
    output: path.join("about", "index.html"),
    aliases: ["about.html"],
  },
  {
    title: "HelixNote",
    description: "HelixNote is a structured communication framework, built on the Clarity reasoning model, for conveying complex decisions with evidence and uncertainty intact.",
    source: "helixnote.html",
    output: path.join("helixnote", "index.html"),
    aliases: ["helixnote.html"],
  },
  {
    title: "Research",
    description: "Echelon Foundry research across AI, communication, framework, software and visual engineering, and how findings become working systems.",
    source: "research.html",
    output: path.join("research", "index.html"),
    aliases: ["research.html"],
  },
  {
    title: "Contact",
    description: "Contact Echelon Foundry to discuss a diagnostic, a due-diligence review or an engineering system that needs evidence-backed clarity.",
    source: "contact.html",
    output: path.join("contact", "index.html"),
    aliases: ["contact.html"],
  },
];

buildSite();

function buildSite() {
  resetDirectory(distDir);
  copyStatic("assets");
  copyStatic("contact.js");
  copyStatic("CNAME");
  const pageRoutes = buildPages();
  const studyRoutes = buildCaseStudies();
  const routes = [...pageRoutes, ...studyRoutes];
  writeText("sitemap.xml", renderSitemap(routes));
  writeText("robots.txt", renderRobots());
  writeText("404.html", renderDocument({ title: "Page not found", description: "This page does not exist.", noindex: true }, notFoundContent(), "404.html"));
}

function buildPages() {
  for (const page of pages) {
    const contentPath = path.join(srcDir, "pages", page.source);
    let content = readText(contentPath);

    if (page.source === "index.html") {
      content = content.replace("{{casework}}", () => renderCasework(caseStudies));
    }

    const document = renderDocument(page, content, page.output);
    writePage(page.output, document);

    for (const alias of page.aliases || []) {
      writePage(alias, renderAliasStub(routeOf(page.output)));
    }
  }
  return pages.map((page) => routeOf(page.output));
}

function buildCaseStudies() {
  for (const study of caseStudies) {
    const body = readText(path.join(srcDir, "case-studies", `${study.slug}.html`));
    const content = `
<section class="case-study">
  <div class="case-meta">
    <span class="chip">${escapeHtml(study.category)}</span>
    ${study.focusAreas.map((item) => `<span class="tag">${escapeHtml(item)}</span>`).join("\n    ")}
    ${study.tags.map((tag) => `<span class="tag">${escapeHtml(tag)}</span>`).join("\n    ")}
  </div>
  <div class="case-body">
    ${body}
  </div>
</section>`.trim();

    const output = path.join("case-studies", study.slug, "index.html");
    const alias = path.join("case-studies", `${study.slug}.html`);
    const document = renderDocument({ title: study.title, description: study.summary, jsonLd: [breadcrumbJsonLd(study.title, routeOf(output))] }, content, output);
    writePage(output, document);
    writePage(alias, renderAliasStub(routeOf(output)));
  }
  return caseStudies.map((study) => `/case-studies/${study.slug}/`);
}

function renderDocument(page, content, output) {
  const footer = footerTemplate.replaceAll("{{year}}", String(new Date().getFullYear()));
  const route = routeOf(output);
  const titleTag = page.titleTag || `${page.title} | ${site.name}`;
  const description = page.description || site.defaultDescription;
  const jsonLd = [...(route === "/" ? [organizationJsonLd(), webSiteJsonLd()] : []), ...(page.jsonLd || [])];
  return layoutTemplate
    .replace("{{title}}", escapeHtml(titleTag))
    .replace("{{head}}", renderHead({ titleTag, description, route, noindex: Boolean(page.noindex), jsonLd }))
    .replace("{{header}}", markCurrentNavigation(headerTemplate, routeOf(output)))
    .replace("{{footer}}", footer)
    .replace("{{content}}", content);
}

// Per-page head: canonical, description, Open Graph, optional noindex and JSON-LD.
// JSON-LD describes only what is visible on the page (Google structured data policies).
function renderHead({ titleTag, description, route, noindex, jsonLd }) {
  const url = `${site.origin}${route}`;
  return [
    `<meta name="description" content="${escapeHtml(description)}" />`,
    noindex ? `<meta name="robots" content="noindex" />` : `<link rel="canonical" href="${url}" />`,
    `<link rel="icon" href="/assets/images/echelonfoundrylogo.jpeg" type="image/jpeg" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="${escapeHtml(site.name)}" />`,
    `<meta property="og:title" content="${escapeHtml(titleTag)}" />`,
    `<meta property="og:description" content="${escapeHtml(description)}" />`,
    ...(noindex ? [] : [`<meta property="og:url" content="${url}" />`]),
    `<meta property="og:image" content="${site.origin}${site.logo}" />`,
    ...jsonLd.map((item) => `<script type="application/ld+json">${JSON.stringify(item).replaceAll("<", "\\u003c")}</script>`),
  ].join("\n  ");
}

function organizationJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: site.name,
    url: `${site.origin}/`,
    logo: `${site.origin}${site.logo}`,
    email: "kevin@echelonfoundry.com",
    address: { "@type": "PostalAddress", addressLocality: "Indianapolis", addressRegion: "IN", addressCountry: "US" },
    founder: { "@type": "Person", name: "Kevin Miller" },
  };
}

function webSiteJsonLd() {
  return { "@context": "https://schema.org", "@type": "WebSite", name: site.name, url: `${site.origin}/` };
}

function breadcrumbJsonLd(title, route) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: `${site.origin}/` },
      { "@type": "ListItem", position: 2, name: title, item: `${site.origin}${route}` },
    ],
  };
}

// Legacy *.html aliases stay reachable but point search engines and people at the one canonical URL.
// The refresh is root-relative so previews and tests stay on their own origin.
function renderAliasStub(route) {
  const url = `${site.origin}${route}`;
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Redirecting | ${escapeHtml(site.name)}</title>
  <link rel="canonical" href="${url}" />
  <meta http-equiv="refresh" content="0; url=${route}" />
</head>
<body><p>This page moved to <a href="${route}">${url}</a>.</p></body>
</html>`;
}

function renderSitemap(routes) {
  const entries = routes.map((route) => `  <url><loc>${site.origin}${route}</loc></url>`).join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries}\n</urlset>`;
}

function renderRobots() {
  return `User-agent: *\nAllow: /\n\nSitemap: ${site.origin}/sitemap.xml`;
}

function notFoundContent() {
  return `
<section>
  <h1>Page not found</h1>
  <p class="lead">That address does not exist on echelonfoundry.com.</p>
  <div class="actions">
    <a href="/" class="button primary">Go to the home page</a>
    <a href="/contact/" class="button ghost">Contact us</a>
  </div>
</section>`.trim();
}

// "about/index.html" -> "/about/"; "index.html" -> "/".
function routeOf(output) {
  if (output === "404.html") return "/404.html";
  const directory = path.dirname(output).split(path.sep).join("/");
  return directory === "." ? "/" : `/${directory}/`;
}

// Mark the primary navigation link for the current page so location is
// announced (aria-current) and shown (styled in style.css).
function markCurrentNavigation(header, route) {
  return header.replace(/<nav>[\s\S]*?<\/nav>/, (nav) =>
    nav.replace(new RegExp(`<a href="${route}"`), `<a href="${route}" aria-current="page"`));
}

// The home page shows the casework section only when there is something to show.
function renderCasework(studies) {
  if (studies.length === 0) return "";
  return `
<section id="casework">
  <div class="section-heading">
    <div>
      <span class="eyebrow">Casework</span>
      <h2>The current portfolio</h2>
      <p class="mute">Write-ups that show how the diagnostic approach is applied to a specific problem.</p>
    </div>
  </div>

  <div class="grid">
    ${renderCaseStudyCards(studies)}
  </div>
</section>`.trim();
}

function renderCaseStudyCards(studies) {
  return studies
    .map((study) => {
      const focusAreas = study.focusAreas
        .map((area) => `<li>${escapeHtml(area)}</li>`)
        .join("");

      return `
    <a href="/case-studies/${study.slug}/" class="card card-link">
      <p class="card-kicker">${escapeHtml(study.category)}</p>
      <h3>${escapeHtml(study.title)}</h3>
      <p>${escapeHtml(study.summary)}</p>
      <ul class="list-inline">
        ${focusAreas}
      </ul>
      <p class="outcome-line">${escapeHtml(study.outcome)}</p>
    </a>`.trim();
    })
    .join("\n");
}

function copyStatic(relativePath) {
  const srcPath = path.join(rootDir, relativePath);
  const destPath = path.join(distDir, relativePath);
  fs.mkdirSync(path.dirname(destPath), { recursive: true });
  fs.cpSync(srcPath, destPath, { recursive: true });
}

function writeText(relativePath, contents) {
  writePage(relativePath, contents);
}

function writePage(relativePath, contents) {
  const outputPath = path.join(distDir, relativePath);
  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(outputPath, `${contents}\n`);
}

function resetDirectory(dirPath) {
  fs.rmSync(dirPath, { recursive: true, force: true });
  fs.mkdirSync(dirPath, { recursive: true });
}

function readText(filePath) {
  return fs.readFileSync(filePath, "utf8");
}

function readJson(filePath) {
  return JSON.parse(readText(filePath));
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
