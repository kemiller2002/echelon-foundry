# Case studies: not published

None of these four pages is built or linked. No record in this repository
documents the engagements they describe, so they are withheld. That is not a
finding that they are untrue.

To publish one, in `src/data/case-studies.json`:

1. Set `source` to the name of the record that documents the engagement.
2. Check every statement in the page, its title, summary and outcome against that record.
3. Set `status` to `published`.

The build stops if a published case study names no source. When one is
published, its page, home-page card and sitemap entry come back.
