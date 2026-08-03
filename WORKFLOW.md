# Jobbtrackr — Code Workflow

## Git Flow
- All work happens on feature branches: `git checkout -b feature/<short-name>`
- Commit regularly with clear messages in English or Swedish
- Push to origin and create a Pull Request to `main`
- The lead reviews and merges all PRs

## Code Review
- All PRs require lead review before merging
- The lead uses `gh pr merge --squash` to merge
- Address review feedback promptly — push new commits to the same branch

## Environment
- Vite dev server on port 3000
- Landing page: `/` serves the marketing site
- `/app` serves the actual Jobbtrackr application

## Standards
- Accessibility: semantic HTML, proper alt texts, focus management
- Performance: lazy load images, minimal dependencies
- Mobile-first responsive design
- Swedish language content throughout