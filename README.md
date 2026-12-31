# kimberscott.github.io

Kim Scott's personal site, built with [Astro](https://astro.build) and hosted on GitHub Pages.

## Run locally

Needs the Node version in `.nvmrc` (`nvm install`).

```
npm install
npm run dev      # preview at http://localhost:4321
npm run check    # type-check
npm test         # test the games
npm run build    # build to dist/
```

## Where things live

- `src/pages/`: pages. Markdown files here become pages directly.
- `src/content/projects/`: one Markdown file per project, listed on the projects page.
- `src/content/teaching/` and `src/data/students.json`: the teaching page.
- `public/`: files served unchanged, such as PDFs and standalone HTML projects. `public/files/set/` is served at `/files/set/`.
- `astro.config.mjs`: redirects from old URLs.

Pushing to `main` builds and deploys the site through `.github/workflows/deploy.yml`. The repository's Pages source must be set to "GitHub Actions".
