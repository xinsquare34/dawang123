# Phase 7 User Local Build Checklist

Codex must not claim build success unless these commands actually pass in the user's local shell.

## Commands

```bash
cd /Users/XinXin/Desktop/xinxin123
node -v
npm -v
npm install
npm run typecheck
npm run build
npm run dev
npm run test
npm run audit:safety
npm run audit:research
```

## Evidence To Return

- `node -v` and `npm -v`
- full `npm install` output
- full `npm run typecheck` output
- full `npm run build` output
- confirmation that `npm run dev` opened locally
- browser screenshot
- any error stack or terminal output

## If npm Is Missing

Do not continue build verification. Install a standard Node.js LTS distribution that includes npm, or use `nvm` to install Node LTS.

No build, typecheck, or dev server result may be marked as pass until the command has actually run.
