const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { publishedStudies } = require("../case-study-publication.js");

// Reads the built site (npm run build). Alias stubs have no <main> and are checked separately.
const dist = path.join(__dirname, "..", "dist");
const files = fs.readdirSync(dist, { recursive: true }).filter((file) => file.endsWith(".html"));
const read = (file) => fs.readFileSync(path.join(dist, file), "utf8");
const pages = files.filter((file) => read(file).includes("<main"));
const aliases = files.filter((file) => !read(file).includes("<main"));

const levels = (html) => [...html.matchAll(/<h([1-6])\b/g)].map((match) => Number(match[1]));
const skips = (outline) => outline.filter((level, index) => level > (outline[index - 1] ?? 0) + 1);

// Outcome wording that has no source in the repositories. Restore a figure only
// next to a statement of where and when it was measured, and narrow this list with it.
const unsourced = [/\d+\s?%/, /\$\d/, /hours to minutes/i, /doubled/i, /million developers/i, /top 20/i];

// Benefits promised to the reader with no evidence behind them.
const promises = [/better conclusions/i, /better decisions/i, /decision quality/i, /less (delay|misunderstanding)/i, /reduce misunderstanding/i];

const { caseStudies } = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "src", "data", "case-studies.json"), "utf8"));
const published = caseStudies.filter((study) => study.status === "published");
const withheld = caseStudies.filter((study) => study.status !== "published");

test("the build produced exactly the expected pages and aliases", () => {
  assert.equal(pages.length, 6 + published.length);
  assert.equal(aliases.length, 4 + published.length);
});

test("every published case study names its source", () => {
  assert.deepEqual(published.filter((study) => !study.source?.trim()).map((study) => study.slug), []);
});

test("the build rejects a published case study without a named source", () => {
  const study = { slug: "example", status: "published", weight: 1 };
  for (const source of [undefined, null, "", "  ", 7]) {
    assert.throws(() => publishedStudies([{ ...study, source }]), /example/);
  }
});

test("only case studies marked published are built, in weight order", () => {
  const studies = [
    { slug: "second", status: "published", source: "Signed report", weight: 2 },
    { slug: "held", status: "not-published", source: null, weight: 0 },
    { slug: "unmarked", source: "Signed report", weight: 0 },
    { slug: "first", status: "published", source: "Signed report", weight: 1 },
  ];
  assert.deepEqual(publishedStudies(studies).map((study) => study.slug), ["first", "second"]);
});

for (const study of withheld) {
  test(`${study.slug}: withheld case study is absent from every built text file`, () => {
    const built = fs.readdirSync(dist, { recursive: true }).filter((file) => /\.(html|xml|txt|js|css)$/.test(file));
    assert.deepEqual(built.filter((file) => file.includes(study.slug) || read(file).includes(study.slug) || read(file).includes(study.title)), []);
    assert.ok(fs.existsSync(path.join(__dirname, "..", "src", "case-studies", `${study.slug}.html`)));
  });
}

const ids = (html) => new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((match) => match[1]));
const internalTargets = (html) => [...html.matchAll(/\s(?:href|src)="([^"]+)"/g)]
  .map((match) => match[1])
  .filter((target) => /^(\/(?!\/)|#)/.test(target));
const resolves = (file) => (target) => {
  const [pathname, fragment] = target.split("#");
  const destination = pathname === "" ? file : path.join(pathname.slice(1), pathname.endsWith("/") ? "index.html" : "");
  const exists = fs.statSync(path.join(dist, destination), { throwIfNoEntry: false })?.isFile() ?? false;
  return exists && (!fragment || ids(read(destination)).has(fragment));
};

for (const file of files) {
  test(`${file}: every internal link resolves`, () => {
    assert.deepEqual(internalTargets(read(file)).filter((target) => !resolves(file)(target)), []);
  });
}

test("every sitemap address is a built page", () => {
  const routes = [...read("sitemap.xml").matchAll(/<loc>https:\/\/echelonfoundry\.com([^<]+)<\/loc>/g)].map((match) => match[1]);
  assert.equal(routes.length, 5 + published.length);
  assert.deepEqual(routes.filter((route) => !resolves("index.html")(route)), []);
});

for (const file of pages) {
  test(`${file}: headings start at h1 and never skip a level`, () => {
    const outline = levels(read(file));
    assert.equal(outline.filter((level) => level === 1).length, 1);
    assert.deepEqual(skips(outline), [], outline.join(" "));
  });
  test(`${file}: no unsourced outcome figure`, () => {
    const text = read(file).replace(/<script[\s\S]*?<\/script>|<[^>]+>/g, " ");
    assert.deepEqual(unsourced.filter((pattern) => pattern.test(text)).map(String), []);
  });
  test(`${file}: no promised outcome`, () => {
    const text = read(file).replace(/<script[\s\S]*?<\/script>|<[^>]+>/g, " ");
    assert.deepEqual(promises.filter((pattern) => pattern.test(text)).map(String), []);
  });
}

for (const file of aliases) {
  test(`${file}: alias redirects within its own origin`, () => {
    assert.match(read(file), /http-equiv="refresh" content="0; url=\/[^/]/);
  });
}
