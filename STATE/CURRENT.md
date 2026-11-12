# Current State — pixel-portfolio

*Last updated: 2026-11-12 by Aria*

## Where we are

Plan v2 written (`PLANS/pixel-portfolio.md`), with the cross-model red-team folded in (`REVIEWS/REVIEW-001-plan-redteam.md`). Waiting on the owner's approval to build. Step 1 is mostly built: pixel framebuffer lib, scroll→story hook, content, switcher, app shell, global CSS. The Space scene renderer is written. Nothing has been run or type-checked yet.

## Active plan

[PLANS/pixel-portfolio.md](../PLANS/pixel-portfolio.md)

## Recent decisions

- 2026-11-12: code-drawn art, Vercel, placeholder projects, no deadline, switcher prototype-only, same journey on mobile, email + socials, private repo at first deploy.

## Flagged (went with the default; review in a batch)

- (none yet)

## Known broken / incomplete

- `SpaceTheme.tsx`, `space.css` and the whole Quest theme not written yet; app won't compile until they exist.

## Next session: pick up here

Once the owner approves, start Step 1's remaining list (red-team hardening fixes, storyPos, tokens.css, probes, Vitest, `bun run check`, git init).
