# pdf-to-mindmap Project Rules

- **Architecture**: Full-stack app with a Python FastAPI backend (`backend/`), web frontend (`frontend/`), Supabase persistence (`supabase/`), and Vercel deployment (`vercel.json`).
- **Testing**: Run backend tests (`pytest`) and frontend build/typecheck before opening or updating PRs.
- **VCS Hygiene**: Keep `graphify-out/` untracked and never commit generated PDFs or large binary test fixtures.
