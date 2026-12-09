# create-svelte

Everything you need to build a Svelte project, powered by [`create-svelte`](https://github.com/sveltejs/kit/tree/main/packages/create-svelte).


## Creating a project

If you're seeing this, you've probably already done this step. Congrats!

```bash
# create a new project in the current directory
npm create svelte@latest

# create a new project in my-app
npm create svelte@latest my-app
```

## Developing

Once you've created a project and installed dependencies with `npm install` (or `pnpm install` or `yarn`), start a development server:

```bash
npm run dev

# or start the server and open the app in a new browser tab
npm run dev -- --open
```

## Building

To create a production version of your app:

```bash
npm run build
```

You can preview the production build with `npm run preview`.

> To deploy your app, you may need to install an [adapter](https://kit.svelte.dev/docs/adapters) for your target environment.

## Publishing (GitHub Pages)

GitHub Pages serves the `github.io` branch:

- `build/`: the live site, built from `main`.
  https://murraycox.github.io/friends-of-bushwick-inlet-park-history/build/
- `preview/<branch>/`: preview builds of feature branches, e.g. `chapters-on-map`.
  https://murraycox.github.io/friends-of-bushwick-inlet-park-history/preview/chapters-on-map/

The paths below assume the main checkout is at `~/Code/murraycox/friends-of-bushwick-inlet-park-history`
and the `chapters-on-map` worktree sits next to it at
`~/Code/murraycox/friends-of-bushwick-inlet-park-history-chapters-on-map`.

### 1. Live site (`main` → `github.io`)

In the main checkout, on `main`:

```bash
npm run build            # writes build/ with base /friends-of-bushwick-inlet-park-history/build
git add -A build && git commit -m "build"
git checkout github.io
git merge main
git push origin main github.io
```

### 2. Branch preview (worktree → `github.io`)

Leave the main checkout on `github.io` (step 1 ends there). From the worktree, build straight
into the main checkout's `preview/` folder; there's nothing to copy:

```bash
cd ~/Code/murraycox/friends-of-bushwick-inlet-park-history-chapters-on-map
BUILD_DIR=$HOME/Code/murraycox/friends-of-bushwick-inlet-park-history/preview/chapters-on-map \
BASE_PATH=/friends-of-bushwick-inlet-park-history/preview/chapters-on-map \
npx vite build
```

- Use `npx vite build`, not `npm run build`: the npm script hard-codes the `build` base path.
- `BUILD_DIR` (see `svelte.config.js`) is where the files go. `BASE_PATH` is the URL path they're served from.
- adapter-static empties the output folder first, so old hashed files don't pile up.
- The worktree needs its own `.env` with the Contentful and Mapbox tokens.

Check the build, then commit it on `github.io`:

```bash
cd ~/Code/murraycox/friends-of-bushwick-inlet-park-history
grep -c 'preview/chapters-on-map' preview/chapters-on-map/index.html   # expect a number above 0
git status --short | grep -v ' preview/chapters-on-map/'               # expect nothing else changed
git add -A preview/chapters-on-map
git commit -m "Preview build: chapters-on-map"
git push origin github.io
git checkout main
```

Plain `npm run build` in the worktree only updates the branch's own `build/` folder, which
GitHub Pages doesn't serve.

Known limit: Pages only uses the root `404.html` (the live site's), so a preview URL that wasn't
prerendered falls back to the live site's 404 page.

Testing Mapbox API

curl "https://api.mapbox.com/styles/v1/fbip?access_token=[MAPBOX_TOKEN_WITH_STYLE_AND_TILESET_ACCESS]"

curl "https://api.mapbox.com/tilesets/v1/fbip?access_token=[MAPBOX_TOKEN_WITH_STYLE_AND_TILESET_ACCESS]"

curl "https://api.mapbox.com/tilesets/v1/fbip?access_token=[MAPBOX_TOKEN_WITH_STYLE_AND_TILESET_ACCESS]"

curl "https://api.mapbox.com/tilesets/v1/sources/fbip/era_3_polys?access_token=[MAPBOX_TOKEN_WITH_STYLE_AND_TILESET_ACCESS]"

