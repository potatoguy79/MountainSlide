# MountainSlide

A 3D snow-tubing game with 50 courses.
Side project. Not planning to advertise.

MountainSlide is a browser-based downhill game with hand-tuned world themes, collectible trail stars, and obstacles to dodge.

## Play

Run `npm ci` and `npm run dev` to play locally. `npm run build` creates a self-contained static site in `docs/`, ready for GitHub Pages. Asset URLs are relative, so it works at the repository's `/MountainSlide/` Pages path. Three.js is bundled with the game; it does not depend on a runtime CDN.

- Drag or touch anywhere on the playfield to steer.
- Use **← / →** or **A / D** on a keyboard.
- Dodge trees, snowmen, rocks, and slalom gates; collect golden trail stars.
- Finish each course to unlock the next. Level unlocks and personal best are saved in your browser.

## Publish on GitHub Pages

1. Push this project to a GitHub repository named `MountainSlide` (keep `docs/` in the commit; `node_modules/` is ignored).
2. In the repository, open **Settings → Pages**.
3. Under **Build and deployment**, choose **Deploy from a branch**, select `main` and the `/docs` folder, then save.
4. Wait for the Pages build to finish. The site URL will be `https://potatoguy79.github.io/MountainSlide/`.

To prepare the publishable files locally, run:

```sh
npm ci
npm run build
```

No backend or GitHub Actions workflow is needed.
