# Shared-file owners

One writer per shared file. Others ask the owner with `uak msg ID --kind request`. Patterns are relative, with no spaces; directories end in `/`.
An owner is not a prerequisite for everyone: consumers work on published contracts and mocks. To transfer ownership, open a PR to main.

| Pattern | Owner task |
|---|---|
| web/package.json | TCX-001 |
| web/package-lock.json | TCX-001 |
| web/vite.config.ts | TCX-001 |
| web/tsconfig.json | TCX-001 |
| web/index.html | TCX-001 |
| web/src/main.ts | TCX-001 |
| web/src/contracts/ | TCX-001 |
| web/src/core/events.ts | TCX-001 |
| web/src/data/landmarks.ts | TCX-001 |
| .github/workflows/ | TCX-001 |
| web/DESIGN.md | TCX-002 |
| web/src/index.css | TCX-002 |
| web/src/lib/ui/ | TCX-002 |
| web/src/theme/palette.ts | TCX-002 |
| web/public/data/ | TCX-003 |
