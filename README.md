# QuestLife

QuestLife turns personal tasks into RPG-style quests. It is a responsive React + TypeScript app that runs in the browser and stores progress locally.

## Features

- Dashboard with level, XP, coins, and quest progress
- Create, edit, complete, undo completion, and delete quests
- Fixed XP and coin rewards, level progression, and reward history
- Local browser storage with validated JSON import and export
- Responsive desktop and mobile layouts

## Run locally

1. Install Node.js 22 or newer.
2. Run `npm ci` in this folder.
3. Run `npm run dev` and open the local address Vite prints.
4. Run `npm test` for automated checks.
5. Run `npm run build` to create the production site in `dist/`.

## GitHub Pages deployment

The GitHub Actions workflow in `.github/workflows/deploy.yml` runs the tests and production build whenever a commit is pushed to `main`, then deploys `dist/` to GitHub Pages. In the repository settings, set **Pages → Build and deployment → Source** to **GitHub Actions**.

The app stores data in the current browser profile only. It does not sync between devices. Use **设置与备份** to export a JSON backup before moving to another browser or device.
