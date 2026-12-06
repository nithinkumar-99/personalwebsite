# Nithin Kumar

Personal website for [Nithin Kumar](https://nithinkumar.com/): background, experience, and software projects.

![Homepage screenshot](docs/screenshot.png)

Live site: [nithinkumar.com](https://nithinkumar.com/)

## Stack

- [React](https://react.dev/) 19 and [Vite](https://vite.dev/)
- [React Router](https://reactrouter.com/)
- [Bootstrap](https://getbootstrap.com/) / [React Bootstrap](https://react-bootstrap.github.io/)
- [MUI](https://mui.com/) (icons and experience tabs)
- [react-type-animation](https://react-type-animation-demo.vercel.app/) for the intro typewriter
- [p5.js](https://p5js.org/) for the art sketches, loaded only when one nears the screen

Content lives in `src/data/site.js`. The software section also pulls public GitHub repositories for [`nithinkumar-99`](https://github.com/nithinkumar-99) at runtime.

## Run locally

```sh
npm install
npm run dev
```

Then open the URL Vite prints (usually `http://localhost:5173/`).

Other scripts:

```sh
npm run build   # production build into dist/
npm run preview # serve the production build
npm run lint    # ESLint
```

## Deploy

The site is set up for [Vercel](https://vercel.com/). `vercel.json` rewrites the app's routes (`/art`, `/voices`, `/roads`) to `index.html` so client-side routing works. Any other path gets `404.html`, a copy of `index.html` made by `npm run build`, so it is served with a 404 status and shows the not-found page. **When you add a route, add it to `vercel.json` and `public/sitemap.xml` too.**

The site is served from `https://www.nithinkumar.com/` (the bare domain redirects there), so that is the canonical URL in `index.html` and `siteUrl` in `src/data/site.js`. The link preview image is `public/og-image.jpg`.

## Layout

```
public/           static assets (portrait, project images, manifest, sitemap)
src/
  components/     page sections and UI
  data/site.js    links, experience, spotlight projects, art
  sketches/       the p5.js art pieces
  styles/         section CSS
  App.jsx         routes and shell
docs/screenshot.png
vercel.json
```
