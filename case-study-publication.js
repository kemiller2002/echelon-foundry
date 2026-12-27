// A case study is built only when its status is "published", and publishing
// requires a named source: a record that documents the engagement.
const isPublished = (study) => study.status === "published";
const namesSource = (study) => typeof study.source === "string" && study.source.trim() !== "";

function publishedStudies(studies) {
  const published = studies.filter(isPublished);
  const unsourced = published.filter((study) => !namesSource(study)).map((study) => study.slug);
  if (unsourced.length > 0) {
    throw new Error(`Published case studies must name a source in src/data/case-studies.json: ${unsourced.join(", ")}`);
  }
  return published.slice().sort((a, b) => a.weight - b.weight);
}

module.exports = { publishedStudies };
