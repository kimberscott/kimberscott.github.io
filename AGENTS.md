# Agent guide

Kim Scott's personal site: a small static Astro site on GitHub Pages, used as a home for personal projects.

## Setup and commands

Use the Node version in `.nvmrc` (`nvm use`); the machine default may be much older.

- `npm ci`: install
- `npm run dev`: preview at http://localhost:4321
- `npm run check`: type-check
- `npm run build`: build to `dist/`

Before calling a change done, run `check` and `build`.

## Where things live

- `src/pages/`: pages (`.astro` or Markdown)
- `src/content/projects/`: one Markdown file per project, listed on `/projects/`
- `src/content/teaching/`, `src/data/students.json`: the teaching page
- `src/styles/global.css`: colors and shared styles, light and dark
- `public/`: served as is, including standalone projects such as `public/files/set/`
- `tools/sound-out/`: recording tools for `public/files/sound-out/`; not part of the site
- `astro.config.mjs`: redirects from old URLs

## Conventions

- Keep it simple: plain HTML and CSS first, and client-side JavaScript only where a project needs it.
- Avoid adding dependencies. Keep `npm audit` clean.
- Write comments that make sense given the code as it is now. Don't describe what changed or how it used to work, unless a reader would otherwise be tempted into a harmful "obvious" simplification.
- Don't break existing `/files/...` URLs.
- Don't rewrite Kim's bio or other personal text unless asked.

## Looking at pages

Use the Playwright MCP server (`playwright` in `.mcp.json`) to see and try pages, rather than judging from the code:

1. Start `npm run dev` if nothing is listening on port 4321.
2. Open the page at http://localhost:4321. Check a desktop width and a phone width (375px), in light and dark mode.
3. For interactive projects, use them: click through the main flow and check the console for errors.

Screenshots go in `.playwright-mcp/`, which is gitignored.

## Pull requests

Write the description from `.github/pull_request_template.md`, including when using `gh pr create`, which doesn't fill it in if you pass a body. Fill in the "AI use" section with the model and a usage estimate, and delete sections that don't apply.
