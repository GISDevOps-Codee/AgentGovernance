# QA for gallery, file matching and SvelteKit changes

Run in disposable copies on Node 24 with package install scripts disabled.

| Acceptance criterion | Procedure and expected result | Local result |
| --- | --- | --- |
| AC1. Gallery styles build correctly | In ui-ux-pro-max/gallery run `npm ci --ignore-scripts`, `npm ls postcss browserslist`, `npm test` and `npm run build`. Next and Tailwind should resolve PostCSS 8.5.35. Autoprefixer should use Browserslist 4.30.0. | Versions verified, 27 tests passed and static build succeeded |
| AC2. File matching preserves both major versions | In understand-anything run `pnpm install --frozen-lockfile --ignore-scripts` with pnpm 10.6.2, then `pnpm exec vitest run tests/mcp`. Confirm picomatch 2.3.2 and 4.0.7 both match src/a/b.ts and exclude src/a.js for the glob src/**/*.ts. | Install, 19 tests and both match checks passed |
| AC3. Vite 8 renders the updated fixture | In impeccable/tests/framework-fixtures/vite8-sveltekit/files run `npm install --ignore-scripts`, `npm run build` and `npm run preview -- --host 127.0.0.1`. Check the root page for the hero title and stop the server. Verify fixture.json lists only existing sources. | Build and local preview passed |

## Pending checks

- Open the gallery and verify style cards, badges and theme switching on mobile and desktop.
- Run the Impeccable live wrapper case on the hero title and verify the route source and Svelte component preview.
- After merge check the affected paths in Dependabot. Record remaining alerts separately from CI results.
- For a regression, revert the affected manifest and lockfile together or restore the whole SvelteKit fixture as a unit.
