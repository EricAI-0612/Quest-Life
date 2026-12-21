# QuestLife — Product Requirements Document

**Status:** Draft for review  
**Version:** 1.0 MVP proposal  
**Product:** A personal productivity app that presents tasks as RPG-style quests

## 1. Product summary

QuestLife helps one person keep track of tasks and feel progress by completing quests, earning experience points (XP) and coins, and gaining levels. Version 1 runs entirely in the user's browser. It does not need an account, server, or network connection for normal use. The user can save a JSON backup and restore it later.

## 2. Goals and boundaries

### Goals for version 1

- Make it quick to see current level, XP, coins, and quest progress.
- Let the user create, edit, categorize, complete, and delete quests.
- Award a quest's XP and coins once, when it is first completed.
- Keep progress after closing or refreshing the browser.
- Provide a clear way to export and validate/import a backup.
- Work well on desktop and mobile browser sizes, with a polished RPG-inspired visual style.

### Explicitly out of scope

- Accounts, sign-in, cloud sync, backend services, APIs, subscriptions, or payments.
- Multiple players, shared quests, social features, leaderboards, or messaging.
- Recurring quests, reminders/notifications, calendar integration, or time tracking.
- Custom reward economies, skill trees, inventory, equipment, or combat systems.
- Installable/offline app support (PWA) in the first release.

Keeping these out makes the first version easier to build and reduces data and security complexity.

## 3. Intended user and main flow

The initial user is a single person using one browser profile. They open the dashboard, add a quest with a title and optional details, category, difficulty, and due date, then mark it complete. The dashboard reflects the reward and progress. They can export a backup before changing devices or clearing browser data.

## 4. Feature list and requirements

### 4.1 Dashboard

- Show player level, current-level XP progress, total XP, and coin balance.
- Show counts of active and completed quests and a useful quest list.
- Clearly distinguish overdue, due soon, completed, and active quests where applicable.
- Explain how close the player is to the next level; do not imply a level cap.
- Provide obvious actions to add a quest, open quest management, and back up data.

### 4.2 Quest management

- Create a quest with a required, trimmed title (1–80 characters).
- Allow optional description (up to 500 characters) and optional due date.
- Select one category: `Work`, `Personal`, `Health`, `Learning`, or `Other`.
- Select one difficulty: `Easy`, `Medium`, or `Hard`.
- Edit the title, description, category, difficulty, and due date for an active quest.
- Delete a quest after a clear confirmation. Deleting a completed quest removes its history entry but does not subtract already earned rewards.
- Show validation messages next to invalid input and preserve entered form values after validation errors.

### 4.3 Completion and rewards

- An active quest can be marked complete once. Completing it records a completion timestamp and grants the reward calculated from its difficulty.
- Reward table: Easy = 10 XP and 5 coins; Medium = 25 XP and 12 coins; Hard = 50 XP and 25 coins.
- A completed quest cannot grant rewards again. The UI should not offer a repeat-completion action.
- Editing a completed quest's descriptive fields does not change its reward. Completed quests cannot be reopened in the MVP.
- Completion and reward changes must be saved together so a refresh cannot award the same completion twice.

### 4.4 Level progression

- Total XP is the sum of rewards earned from completed quests.
- Level 1 starts at 0 XP. The XP threshold to advance from level `L` is `100 × L` XP: level 1 to 2 costs 100 XP, level 2 to 3 costs 200 XP, and so on.
- For a total XP amount `T`, the current level is the largest `L` where `50 × L × (L - 1) ≤ T`. XP into the current level is `T - 50 × L × (L - 1)`; progress needed is `100 × L`.
- Display both progress within the current level and total XP, so the formula is understandable. Coins do not affect level.

### 4.5 Persistence and recovery

- Store the app's versioned game data in `localStorage` in the current browser profile.
- Save after each successful create, edit, delete, or completion action.
- On load, validate stored data before using it. If it is missing, start with an empty level 1 profile. If it is malformed or from an unsupported format, show a recovery message and offer export/import actions where possible; do not silently overwrite it.
- Explain in the interface that browser storage is local to this browser and that users should export backups. Clearing site data or using another browser/device can remove or omit local data.

### 4.6 JSON backup

- Export a readable JSON file containing a format identifier, schema version, export timestamp, quests, XP, and coins.
- Import a user-selected JSON file only after parsing and validating the whole document. Reject malformed JSON, unsupported schema versions, invalid field types/values, duplicate quest IDs, impossible numeric values, and inconsistent derived data.
- Validate imported data without changing current data. Show an error with a useful reason if invalid.
- For valid data, show a replacement confirmation explaining that current app data will be replaced. Apply the import only after confirmation, then persist and refresh the visible state.
- Recompute XP and coins from completed quest reward snapshots (or validate them against those snapshots) to prevent a backup from granting arbitrary rewards. Keep reward amounts on completed quests so future balancing changes do not rewrite past awards.

### 4.7 Responsive interface and accessibility

- Use a responsive layout: dashboard cards and quest list fit a narrow phone viewport without horizontal scrolling; larger screens use available space efficiently.
- Use semantic headings, labels, buttons, and form controls; support keyboard operation and visible focus.
- Do not use color alone to communicate difficulty, completion, or overdue state.
- Keep text contrast readable and support reduced-motion preferences if animations are added.
- Use RPG-inspired typography, color, icons, and subtle feedback without making core controls hard to find.

## 5. Technical decisions in plain language

- **React + TypeScript + Vite:** React builds the screen from reusable pieces; TypeScript catches many shape and value mistakes while writing code; Vite provides a small, fast development setup and build command.
- **Browser-only state:** `localStorage` is built into browsers and is enough for a small single-player MVP. It is not a shared or guaranteed backup, so JSON export is important.
- **One versioned data document:** Keep quests and player totals together under a schema version. This makes reading, saving, and importing easier to reason about.
- **Derived level:** Store total XP and coins, but calculate level and progress from XP. This avoids saved level values getting out of sync.
- **Stable IDs and immutable completion:** Give each quest a generated ID. Store completion time and the exact reward granted on completion. This makes the “once only” rule auditable and stable if reward values later change.
- **Small UI scope:** Use one dashboard, a quest form, and simple dialogs or panels rather than a large navigation system.

## 6. Proposed data model

Illustrative TypeScript shape (not implementation code):

```ts
type Category = "Work" | "Personal" | "Health" | "Learning" | "Other";
type Difficulty = "Easy" | "Medium" | "Hard";

type Quest = {
  id: string;                 // generated once, stable across edits
  title: string;
  description: string;
  category: Category;
  difficulty: Difficulty;
  dueDate: string | null;     // YYYY-MM-DD, or null
  createdAt: string;          // ISO date/time
  status: "active" | "completed";
  completedAt: string | null; // ISO date/time
  reward: { xp: number; coins: number } | null; // set once on completion
};

type QuestLifeData = {
  format: "questlife-save";
  schemaVersion: 1;
  totalXp: number;
  coins: number;
  quests: Quest[];
};
```

Rules: active quests have `completedAt` and `reward` set to `null`; completed quests have both populated. `totalXp` and `coins` equal the sums of the reward snapshots for completed quests. Level is calculated from `totalXp`, not stored. Dates use ISO strings so they can be checked and moved between browsers. A future schema change should use an explicit migration or a clear unsupported-version error.

## 7. Proposed folder structure

```text
questlife/
├─ public/
├─ src/
│  ├─ components/       # reusable cards, buttons, quest row, progress bar
│  ├─ features/
│  │  ├─ dashboard/     # dashboard layout and summary
│  │  ├─ quests/        # quest form, list, and actions
│  │  └─ backup/        # JSON export and import UI
│  ├─ domain/           # types, reward rules, level calculation, validation
│  ├─ storage/          # localStorage read/write and save-file helpers
│  ├─ App.tsx
│  ├─ main.tsx
│  └─ styles/           # global styles, tokens, responsive rules
├─ index.html
├─ package.json
├─ tsconfig.json
└─ vite.config.ts
```

This groups files by purpose while keeping the app small. Avoid adding a state-management library until the built-in React state becomes difficult to follow.

## 8. Beginner-friendly development roadmap

1. **Create the app shell:** Initialize React, TypeScript, and Vite; run the starter app; identify the main files and scripts.
2. **Define the data rules:** Add types, category/difficulty options, validation, reward table, and level calculation. Verify the formula with a few hand-worked examples.
3. **Build the static responsive screen:** Add the page structure, dashboard summary cards, quest list, empty state, and mobile styling using sample data.
4. **Add quest actions:** Build create/edit forms, validation feedback, delete confirmation, and active/completed display.
5. **Connect game rules:** Complete quests once, record rewards and timestamp, and show updated XP, coins, level, and progress.
6. **Persist locally:** Load and validate data at startup; save successful changes; handle unavailable or malformed browser storage visibly.
7. **Add backup tools:** Export the versioned save file; validate imports fully; confirm before replacing current data.
8. **Polish and verify:** Check the acceptance criteria and manual test plan below on desktop and narrow mobile layouts. Fix confusing flows and accessibility issues before calling the MVP ready.

## 9. Acceptance criteria

The MVP is acceptable when all of these are true:

1. A new user sees a clear empty state and level 1 with 0 XP and 0 coins.
2. The dashboard accurately shows level, XP progress, coins, and active/completed quest counts.
3. A user can create a valid quest with every supported field; invalid titles and overlong text are rejected with clear messages.
4. A user can edit an active quest and delete a quest after confirmation.
5. Completing each difficulty grants the documented reward once, updates totals and level progress, and remains completed after refresh.
6. Repeated clicks or refreshes cannot grant the same quest rewards again.
7. XP thresholds and level progress follow the stated formula, including at exact threshold boundaries.
8. Data survives a normal page refresh in the same browser profile.
9. Export creates valid JSON that can be imported to restore the same quest and player state.
10. Invalid JSON, invalid fields, duplicate IDs, and unsupported versions are rejected without changing current data.
11. A valid import replaces existing data only after explicit confirmation.
12. At common desktop and phone viewport widths, controls remain usable without horizontal page scrolling; keyboard focus and labels are usable.

## 10. Test plan

This is a manual verification plan for the MVP. No automated test setup is required to approve this product plan; automated tests can be considered during implementation if they help protect the reward and import rules.

### Game rules

- Check level calculations at total XP 0, 99, 100, 299, and 300. Expected level/progress: 1/0, 1/99, 2/0, 2/199, 3/0.
- Complete one Easy, Medium, and Hard quest and check rewards of 10/5, 25/12, and 50/25 respectively.
- Click complete repeatedly and refresh; confirm the reward is still present only once.
- Edit a completed quest and confirm the stored reward and player totals do not change.

### Quest forms and actions

- Try blank/whitespace title, 81-character title, and 501-character description; check useful validation.
- Create quests with and without a due date; edit active quest details; delete active and completed quests.
- Check due-today, overdue, completed, and no-quest states.

### Persistence and backups

- Create and complete quests, refresh, and compare all data.
- Export and inspect JSON, then import it into a fresh state and compare results.
- Try malformed JSON, missing fields, wrong types, invalid category/difficulty, duplicate IDs, invalid dates, negative totals, and a future schema version. Confirm each is rejected and existing data remains unchanged.
- Cancel a valid replacement confirmation and verify current data remains unchanged; confirm it and verify the imported state replaces current state.
- Simulate unavailable or corrupted localStorage and verify a clear recovery message rather than a crash or silent reset.

### Layout and accessibility

- Check a wide desktop viewport and narrow phone viewport for clipped content and horizontal scrolling.
- Navigate all actions with keyboard only; check visible focus and form labels.
- Check state indicators remain understandable without relying on color alone.

## 11. Risks and mitigations

| Risk | Why it matters | MVP mitigation |
|---|---|---|
| Browser data is cleared or unavailable | Local data can be lost and does not sync | Explain local-only storage; make export easy; handle storage errors |
| Duplicate rewards from repeated completion | Undermines progression | One-way active-to-completed state; persist status and reward together; disallow re-completion |
| Malicious or malformed imported JSON | Could break the app or corrupt saved data | Validate every field and cross-field invariant before replacing current state |
| XP/level formula is confusing | Progression may feel arbitrary | Show totals and current-level progress; state the formula in product help or a tooltip |
| MVP grows into a full RPG | Delays the useful productivity loop | Keep the out-of-scope list and ship the quest/reward/backup loop first |
| Small screens make quest management awkward | Core actions become hard to use | Design and manually check a narrow mobile layout from the static-screen stage |
| Dates differ across time zones | A due date may appear off by one day | Store due dates as date-only `YYYY-MM-DD`, not a midnight timestamp |

## 12. Open product choices for review

These are defaults proposed for the MVP and can be changed before implementation:

- Difficulty rewards are fixed at Easy 10 XP/5 coins, Medium 25 XP/12 coins, Hard 50 XP/25 coins.
- Categories are fixed to Work, Personal, Health, Learning, and Other.
- Completed quests cannot be reopened; deleting one does not revoke earned rewards.
- Import replaces the entire current save after confirmation.
