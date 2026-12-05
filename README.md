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

The site is set up for [Vercel](https://vercel.com/). `vercel.json` rewrites all routes to `index.html` so client-side routing works. The canonical URL in `index.html` is `https://nithinkumar.com/`.

## Layout

```
public/           static assets (portrait, project images, fonts, manifest)
src/
  components/     page sections and UI
  data/site.js    links, experience, spotlight projects, art
  sketches/       the p5.js art pieces
  styles/         section CSS
  App.jsx         routes and shell
docs/screenshot.png
vercel.json
```
