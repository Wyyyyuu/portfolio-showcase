# Portfolio Showcase

[简体中文](README.md) · **English**

A bilingual portfolio built with Next.js, TypeScript, Three.js and GSAP. The portrait follows your pointer, paper peels back as you scroll, and each sticker on the project board opens an image preview.

![Portfolio homepage with a torn-paper portrait and a collage of 3D objects](docs/preview.png)

## Run locally

Use Node.js 24 and npm. Clone or download the repository, then run these commands from the project root. The demo includes the texture packs you need to get started.

```bash
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000/). The language button in the upper-right corner switches between English and Chinese. Your browser remembers your choice. You can also jump to the [project board](http://localhost:3000/#projects) or try [reduced motion](http://localhost:3000/?motion=reduce).

Hover over a sticker or focus it with Tab to preview the image. Click to pin the preview and press Esc to close it. The contact panel and project descriptions use sample data.

## Project structure

| Directory | What it contains |
| --- | --- |
| [app/](app/) | Page entry points, metadata, redirects for older URLs and static route generation |
| [content/](content/) | Public site settings, sample copy, navigation and project image settings |
| [components/site/](components/site/) | Language switcher, contact dialog and shared navigation |
| [components/homepage/](components/homepage/) | Homepage layout, project board, paper transitions and footer |
| [components/hero/](components/hero/) | Hero scene, shaders, texture loading and Canvas 2D fallback |
| [components/subpages/](components/subpages/) | Project detail and privacy page components |
| [motion/](motion/) | Animation calculations, frame sampling and unit tests |
| [assets/paper/](assets/paper/) | Source textures for the paper transitions |
| [public/](public/) | Static files served directly to the browser |
| [scripts/](scripts/) | Asset packing and public demo checks |

## Customize the portfolio

Edit the display name, site description and featured sticker in [site.ts](content/site.ts). Adjust the menu and footer links in [navigation.ts](content/navigation.ts). Replace the sample text in [profile.ts](content/profile.ts), [experience.ts](content/experience.ts) and [contact.ts](content/contact.ts). The contact panel displays placeholders. Its copy buttons write the selected text to the clipboard.

To add a project, follow these steps.

1. Add an entry to `PROJECTS` in [projects.ts](content/projects.ts). Give it a unique key, a display number and a preview image. Set `imageZh` if you have a separate image for the Chinese version.
2. Use the same key as the sticker’s `slug` in [project-board-layout.ts](content/project-board-layout.ts). Set the position and width for both desktop and mobile.
3. Edit `projectPreview` in [projects.ts](content/projects.ts) to change the labels and descriptions in both the preview dialog and the project pages.

### Assets and animation

The [transition component](components/homepage/PaperSectionTransition.tsx) calculates how far the paper has peeled based on the scroll position. The [renderer](components/homepage/SectionPaperRenderer.tsx) draws each frame using precomputed bend, lighting and paper texture data.

- After changing the [hero textures](motion/hero-assets.ts), run `npm run pack:hero`. When replacing the portrait, also update the [gaze patches](public/images/gaze/), facial expressions, menu and footer stickers, `app/icon.png` and `app/favicon.ico`.
- After changing the [source paper textures](assets/paper/), run `npm run pack:paper`. Both transitions share one [binary texture pack](public/textures/section-paper-v1.bin) that loads on demand.
- To regenerate the QR placeholder, install Python and Pillow, then run `python scripts/generate-demo-art.py`.

## Checks and production build

```bash
npm run check:public
npm run typecheck
npm run test:motion
npm run build
npm start
```

`check:public` checks the demo’s placeholder fields, common contact details, local paths, project configuration and hero texture pack. Review text embedded in images, portraits, third-party permissions and commit history separately.

## License and credits

Copyright © 2026 Ewan Wang. The original code is available under the [MIT License](LICENSE). Keep the copyright and license notices when distributing copies or substantial portions of the code. The MIT grant excludes portraits, stickers, branding, screenshots, other artwork and third-party materials. Use assets you have permission to use when building your own site.

The paper transitions draw on [Trevor Noah’s website](https://www.trevornoah.com/) and [OFF+BRAND’s case study](https://www.itsoffbrand.com/our-work/trevor-noah). The [transition shaders](motion/baked-paper-shaders.ts) adapt code from the deployed site. The [source textures](assets/paper/) and [generated texture pack](public/textures/section-paper-v1.bin) use assets from that site. Permission to redistribute these third-party materials remains unverified. Confirm the terms with the rights holders before reuse. Software dependencies retain their respective licenses.
