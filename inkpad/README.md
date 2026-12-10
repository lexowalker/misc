# Inkpad

A very simple handwritten-notes app for iPad and Apple Pencil. Native SwiftUI + PencilKit, no dependencies, no accounts, everything stays on the iPad.

## What it does

- **Infinite canvas.** One finger drags, two fingers pinch to zoom. Only the Pencil draws, so your palm and fingers never leave marks.
- **Pen** with any color (12 presets plus a full color picker) and thickness slider. Pressure and tilt come from PencilKit.
- **Eraser that grows.** It starts small and gets bigger the longer you scrub in one stroke. It erases only the part of a stroke it touches.
- **Lasso.** Circle ink to move it. Tap the selection for Copy, Cut, Duplicate, Delete.
- **Paper.** Any background color, and blank, grid, dot grid or ruled (college-ruled spacing). Your last choice becomes the default for new notes.
- **Images and text.** Drag them in from another app (Split View or Slide Over), pick a photo, or tap the clipboard button (or Cmd-V) to paste an image, text or copied ink. Long-press an image or text with a finger to select it: drag to move, corner handle to resize, buttons to bring forward or delete.
- **Many notes.** The home screen lists every canvas with a preview. Tap + to add one, rename in the title bar or by long-pressing a card, delete from the long-press menu. Saves automatically.
- Undo and redo in the top-left (Cmd-Z, Shift-Cmd-Z with a keyboard).

## Put it on your iPad

You need a Mac with Xcode 16 or later.

1. Open `Inkpad.xcodeproj`.
2. Select the **Inkpad** target, **Signing & Capabilities**, and choose your Team (a free Apple ID works). If Xcode says the bundle ID is taken, change `com.lexowalker.inkpad` to something unique.
3. Plug in the iPad (or pair it over Wi-Fi), pick it as the run destination, press Run.
4. First time only: on the iPad, Settings > General > VPN & Device Management, trust your developer certificate. If iPadOS asks, turn on Developer Mode in Settings > Privacy & Security.

With a free Apple ID the app stops opening after 7 days; just press Run again from Xcode (your notes are kept). A paid developer account makes it last a year, or lets you use TestFlight.

The simulator treats the mouse as a finger, so it scrolls instead of drawing. Test drawing on a real iPad with a Pencil.

## Where things are

- `Inkpad/InkpadApp.swift`: app entry.
- `Inkpad/NotesListView.swift`: home grid of notes.
- `Inkpad/EditorView.swift`: toolbar, pen and paper panels, tool state.
- `Inkpad/CanvasController.swift`: the canvas: PencilKit view, zoom/pan sync, growing eraser, images and text, paste and drag-and-drop, saving.
- `Inkpad/PaperView.swift`: paper patterns, plus the selection and eraser overlay.
- `Inkpad/NoteStore.swift`: storage. Each note is a folder in the app's Documents/Notes with `meta.json`, `drawing.data` (PencilKit), its images and a thumbnail.
