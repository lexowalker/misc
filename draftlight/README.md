# Draftlight

A minimal, dark writing app for drafting essays daily. It is one self-contained HTML file published as a claude.ai Artifact and installed from the Claude desktop app (Share → Install as app).

- Published: https://claude.ai/artifact/XciWWJrc9e8QS7UtdW4BZ6
- Source: `index.html` (page content only; the Artifact platform wraps it in `<html>/<head>/<body>` at publish time).

## How it works

- **Editor:** a custom contenteditable engine with a block model (`{t: p|h1|h2, ind, r: [{x, b, i, h}]}`). The DOM is normalized after native edits; structural edits, undo/redo, links and moves go through the model.
- **Storage:** the Artifact `db` capability, under the viewer's private path `data/users/<id>/` (one doc per essay plus `prefs`). localStorage is a fast cache and the fallback outside Claude. Deletions are tombstoned in `prefs.deleted`.
- **Exports:** Markdown with `[^n]` footnotes, formatted HTML plus plain text to the clipboard, and a `.docx` built in the page (WordprocessingML with true footnotes in a stored zip). With full computer access in the desktop app on a Mac, a `.pages` file is converted through Pages via `osascript`, and link titles are fetched with `curl`.

## Run locally

Wrap the file in a basic HTML skeleton and open it in a browser. Without `window.claude`, it saves to localStorage only and downloads through an `<a download>` link.

```bash
{ echo '<!doctype html><html><head><meta charset="utf-8"></head><body>'; cat index.html; echo '</body></html>'; } > /tmp/draftlight.html
```

## Update

Edit `index.html` and republish it to the same artifact URL. User data lives in the platform store, never in the HTML, so it survives updates.
