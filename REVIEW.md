# Review guide

What to look for when reviewing changes to this site.

## Flag

- Broken pages, links or redirects, and existing `/files/...` URLs that stop working
- Anything private or secret in a published file: everything in `public/` is public
- Interactive projects that throw errors or can't be used with a keyboard or on a phone
- Text that is hard to read in light or dark mode, or images without suitable alt text
- New dependencies that aren't clearly needed, or new `npm audit` findings
- Scripts loaded over `http://` or from third parties
- Factual changes to the bio, CV, publications or student list that weren't asked for

## Skip

- Formatting and style preferences
- Old code in `public/files/`, unless the change touches it
- Missing tests for simple content changes
