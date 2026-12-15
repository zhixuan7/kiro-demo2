# Design system

Clean white and purple, inspired by Kiro.

- Colors (CSS variables in `web/src/styles.css`): white `#FFFFFF`, surface `#F6F3FF`, purple `#790ECB`, purple hover `#6309A8`, text `#1B1230`, muted `#5E5575`, border `#E4DBF5`.
- System font stack, 16px rounded cards, generous spacing, no heavy shadows.
- Mobile first. Tap targets at least 48px. Presenter screen scales for projectors.
- Animate bars with CSS transitions. Respect `prefers-reduced-motion`.
- Keep text contrast at WCAG AA or better.
