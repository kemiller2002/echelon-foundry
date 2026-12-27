const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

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

test("the build produced pages and aliases", () => {
  assert.ok(pages.length >= 10);
  assert.ok(aliases.length >= 8);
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
}

for (const file of aliases) {
  test(`${file}: alias redirects within its own origin`, () => {
    assert.match(read(file), /http-equiv="refresh" content="0; url=\/[^/]/);
  });
}
