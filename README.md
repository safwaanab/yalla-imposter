# Yalla Imposter!

An Islamic social deduction party game for one shared phone. Everyone sees a secret word except the imposter, who listens, bluffs and tries to blend in. It is the sister game to [Yalla Guess!](https://safwaanab.github.io/yalla-guess/) and is a separate project.

It is a static website. There is no server, account, analytics or advertising.

## Run it

You need Node 22 or newer.

```
npm install
npm run dev        # while editing
npm run build      # makes the finished site in dist/
npm run preview    # serves dist/ at http://localhost:4174
```

To try it on a phone on the same Wi-Fi, run `npm run dev -- --host` and open the Network address it prints. Installing the app and offline play need the published https address (or localhost).

## Test it

```
npm test                          # game rules and word bank
npx playwright install chromium   # once
npm run build && npm run e2e      # plays the built game in a browser
npm run e2e -- offline            # only the tests with that word in the name
```

`CHROME=/path/to/chrome` uses a browser you already have. `SHOTS=folder` saves screenshots of every screen.

## Where things are

- `src/content/words/*.json` holds the words, hints, difficulty and discussion prompts, one file for each category. `src/content/pairs.json` holds the Undercover pairs.
- `src/engine/` holds the rules: choosing imposters and words, turns, votes and scoring. It has no screens in it.
- `src/ui/` holds the screens and drawings. `src/style.css` holds the styling.
- `src/brand.ts` holds the name, credit line and contact details.
- `tests/` holds the tests.

## Content rules

`tests/content.test.ts` enforces the parts of these that a computer can check.

- Names of Allah and Qur'anic verses are never guessing words.
- Allah, Prophets, angels and Companions are never drawn.
- An imposter is only ever called the imposter, never a religious label.
- Hints never contain the word. Undercover pairs are chosen by hand.
- Check any new religious claim against a source before adding it.

## Before you publish

Fill in `owner` and `contactEmail` in `src/brand.ts`. A Contact page then appears in Settings, and the privacy policy points to it. Rebuild afterwards.

## Publish on GitHub Pages

1. On GitHub, create an empty public repository called `yalla-imposter`.
2. In this folder, run these commands with your own username:

   ```
   git remote add origin https://github.com/YOUR-USERNAME/yalla-imposter.git
   git push -u origin main
   npm run build
   npx gh-pages -d dist
   ```

3. On GitHub, open Settings, then Pages. Choose "Deploy from a branch", the `gh-pages` branch and the root folder, then Save.
4. After a minute or two the game is at `https://YOUR-USERNAME.github.io/yalla-imposter/`.

To update it, change the files, commit, then run `npm run build` and `npx gh-pages -d dist` again. Phones that have the game pick up the new version the next time they open it online.

GitHub Pages on a free account needs a public repository, so the source will be visible too.

## Licences

Lettering is Baloo Bhaijaan 2 under the SIL Open Font Licence (`public/licences/`). All drawings and sounds were made for this project.
