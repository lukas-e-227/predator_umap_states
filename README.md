# Behaviour windows of the predator: static explorer

This folder holds a static copy of the explorer from `evo_analysis/window_umap.ipynb`.
GitHub Pages serves it from `docs/`. No Python runs on the hosted page.

Each point is one time window of one attack. Attack windows are on the left, and recovery windows are on the right.
A click on a point plays its whole simulation.

## Rebuilding

1. Run `window_umap.ipynb` in `evo_analysis` up to the explorer cell.
2. Set `EXPORT_SITE = True` in the last cell and run it. It rewrites `docs/` here, which takes a few minutes.

To try it locally, run `python -m http.server 8000` inside `docs/` and open http://localhost:8000.
