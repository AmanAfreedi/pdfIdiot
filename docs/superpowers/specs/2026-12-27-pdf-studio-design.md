# PDF Studio — Design Document

**Date:** 2026-12-27
**Status:** Draft (pending user approval)
**Workspace:** `C:\Users\amanp\.gemini\antigravity\scratch\pdf-studio`
**Approach:** Option 2 — Hybrid Full-Stack (React + Vite + TypeScript frontend + Python FastAPI + PyMuPDF backend)

---

## 1. Intent & Why

Build a fast, polished web-based PDF editor where a user can open any PDF and edit virtually everything inside it in real time—existing text (preserving the original font, size, color, and placement), images, shapes, highlights, drawings, links, form fields, metadata, and pages—then export a real, valid, selectable-text PDF rather than a flattened screenshot or crude white-box overlay.

## 2. Goals, Non-Goals, and Anti-Goals

### Goals (V1)
- **Open, create, and sample PDFs:** Drag-and-drop PDF upload, "Create Blank PDF", "Try Sample PDF" (backend-generated multi-font PDF with an image, shapes, and a form field for immediate one-click testing), and "Append PDF". Password-protected PDFs show an unlock prompt (`POST /api/sessions/{id}/unlock`); digitally signed or owner-restricted PDFs open with a clear non-blocking warning that exporting removes restrictions / invalidates signatures.
- **Real embedded font extraction & live matching:**
  - Extract embedded font binaries from the PDF and load them live into the browser via the `FontFace` API so inline editing renders in the PDF's actual font.
  - Detect subsetted fonts (e.g. `ABCDEF+Roboto-Regular`) and inspect Unicode glyph coverage (`cmap`).
  - Seamlessly match a full fallback font whenever newly typed characters aren't present in the embedded subset, and show a subtle non-blocking badge in the Inspector explaining which font is active (`Exact` / `Subset` / `Fallback`).
  - Inspector font selector offers all extracted PDF fonts plus the curated full TTF fallback/base-14 set (no full-OS font enumeration required in V1). Toggling **Bold** / **Italic** on a Regular-only embedded font switches to a matching Bold/Italic variant from the same PDF if present, otherwise to the matched fallback TTF (updating the badge to `Fallback`).
- **Edit existing content on the page:**
  - **Editable text unit (our call):** Same-style contiguous lines/blocks are grouped for easy editing, while mixed-style runs stay separate **style spans** so clicking a colored or bold word inside a sentence edits *only* that run without flattening neighboring styles. Users can edit text inline, change font, size, color, weight, italic, underline, alignment, line-height, letter-spacing, opacity, or position (drag / arrow-key nudge / X-Y numeric fields), or delete it.
  - **Overflow & reflow (our call):** Never silently clip or drop text. Single-line runs extend horizontally on their baseline; multi-line boxes wrap at `target_bbox` width and auto-expand vertically as text grows. Export always uses the expanded bbox and warns subtly if text crosses a page margin.
  - Select existing embedded raster images to move, resize, replace with an uploaded image, or delete.
  - **AcroForm fields (our call):** Value-only editing for existing interactive form fields (text, checkbox, radio tracked by widget `xref`, dropdown) in V1; moving/deleting/creating form widgets is deferred to keep widget appearance streams reliable.
  - View and edit clickable links (URI & internal page) and existing PDF annotations (highlights, sticky notes, free-text notes).
  - **Existing PDF vector drawings (our call):** Read-only backdrop in V1 so table borders, charts, and illustrations are never accidentally mangled. Newly added shapes, lines, arrows, and freehand strokes are fully editable.
- **Insert new content:**
  - Add text boxes, images (PNG/JPEG/WebP), vector shapes (rectangle, ellipse, line, arrow), and freehand pen/signature strokes.
  - **Annotations (`Highlight` & `Note`, our call):** TopBar `Highlight` creates translucent PDF Highlight Annotations (visible in external PDF viewers' comment panels), paired with a `Note` sticky-note annotation tool. Existing annotations are rendered separately from the clean page backdrop (`annots=False`) when edited/deleted so they never ghost.
  - **Whiteout vs. True Redact (our call):** One tool with two explicit modes in the Inspector: *Visual Cover-Up* (default, paints an opaque box without altering underlying assets) and *True Redact* (separate redaction pass using `PDF_REDACT_IMAGE_REMOVE` + `PDF_REDACT_LINE_ART_REMOVE` scoped strictly to that rect, permanently removing text, images, and vector art underneath, with an explicit warning note in the Inspector).
- **Manage pages & document metadata:**
  - Thumbnail sidebar with drag-and-drop reorder, rotate (±90°), duplicate, delete, insert blank page, and append another PDF.
  - Edit PDF metadata (title, author, subject, keywords).
- **True PDF export + final-render verification:**
  - Smooth 60fps overlay editing while typing/dragging, undo/redo (`Ctrl+Z` / `Ctrl+Shift+Z` / `Ctrl+Y`), zoom (`50%`–`300%`, Fit Width, Fit Page), snap guides.
  - On export, PyMuPDF performs **true content-stream redaction** (`images=PDF_REDACT_IMAGE_NONE, graphics=PDF_REDACT_LINE_ART_NONE`) so underlying images and vector lines stay intact, inserts replacement/new text as real selectable PDF text, applies image/shape/annotation/form/link/metadata/page changes, and streams back the modified `.pdf`.
  - A **Preview Final** toggle renders the actual PyMuPDF-exported page PNG so users can verify pixel-exact fidelity before downloading.

### Non-Goals (V1)
- Multi-user accounts, authentication, cloud persistence, or real-time collaboration.
- Cryptographic/PKI digital signatures (PAdES).
- Arbitrary Bézier path node editing of complex vector illustrations (adding/moving simple shapes, lines, and arrows is in scope).
- Built-in OCR for scanned image-only PDFs (V1 detects image-only pages and displays a clear notice; architecture leaves a clean hook for adding OCR later).

### Anti-Goals
- **No tofu boxes (`□`) or silently dropped glyphs** when typing a character missing from a subsetted font.
- **No flattening the PDF into raster screenshots** or using `window.print()` as export—output must preserve selectable PDF text and existing page objects.
- **No wiping out photos, table borders, or vector graphics** under edited text when redacting.
- **No bloated modals or cluttered toolbars** blocking the document canvas.

## 3. Constraints

- **Platform & Runtime:** Windows local development; Python `3.13.5` (`pip 25.1.1`) in `backend/.venv`, Node `v22.17.1` / npm `10.9.2`.
- **Zero paid/external APIs:** Everything runs locally with open-source libraries. No API keys required.
- **Privacy / Storage:** Uploaded PDFs and session state live strictly in an app-managed local temp directory (max upload 50 MB default) and are deleted on session close/reset (`DELETE /api/sessions/{id}`) or TTL sweep.
- **Coordinate System:** All positions, bboxes, font sizes, and strokes in the frontend state and API payloads are stored in **PDF points** (`72 pt = 1 in`, top-left origin matching PyMuPDF `fitz`). Pixel scaling applies only at render time so edits never drift across zoom levels or DPIs.

## 4. Approaches Considered

| Approach | Summary | Trade-offs |
|---|---|---|
| **1. Browser-Only (`pdfjs-dist` + `pdf-lib`)** | Pure static React app rendering via PDF.js and writing edits with `pdf-lib`. | Zero backend and 100% client-side, but cannot rewrite PDF internal content streams (covers old text with colored rectangles) and has weaker embedded font extraction/subset handling. |
| **2. Hybrid Full-Stack (React + Vite + TS + FastAPI + PyMuPDF)** *(Selected)* | Fast interactive React overlay editor backed by a local Python FastAPI service powered by PyMuPDF (`fitz`), `fontTools`, and Pillow. | Runs two local processes in dev, **but** delivers true embedded font extraction, glyph-coverage inspection, real content-stream redaction preserving images/graphics, form/metadata/page editing, and real PDF export verification. |
| **3. Browser-Only `mupdf` WASM** | Compiles MuPDF to WebAssembly to run in-browser with no backend. | No Python server, but heavy WASM bundle (10–20 MB), trickier Vite/bundler setup, and harder font-subset debugging. |

**Picked:** Approach 2 — best match for "same font and everything, literally edit everything in that PDF."

## 5. Architecture & Technical Design

### 5.1 Repository Layout
```text
pdf-studio/
├── backend/
│   ├── app/
│   │   ├── main.py              # FastAPI app, CORS, lifecycle cleanup
│   │   ├── sessions.py          # Temp session storage, TTL cleanup, asset store
│   │   ├── parser.py            # PyMuPDF page/text/image/link/form/annot extraction
│   │   ├── fonts.py             # Font extraction, subset detection, cmap & fallback matching
│   │   ├── exporter.py          # Deterministic edit-manifest application & true PDF export
│   │   ├── sample_pdf.py        # Generates a rich sample PDF on demand
│   │   └── models.py            # Pydantic request/response schemas
│   ├── tests/                   # pytest suite covering parser, fonts, exporter, API
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── api/client.ts        # Typed REST client
│   │   ├── store/editorStore.ts # Zustand state + undo/redo command history
│   │   ├── types/pdf.ts         # Shared coordinate, object, and edit-op types
│   │   ├── utils/coords.ts      # pt <-> px transforms, snapping, bbox math
│   │   ├── utils/fonts.ts       # Browser FontFace loading & fallback font resolution
│   │   ├── components/
│   │   │   ├── TopBar.tsx
│   │   │   ├── PageSidebar.tsx
│   │   │   ├── CanvasViewport.tsx
│   │   │   ├── PageStage.tsx    # Layered page renderer + interactive objects + inline editor
│   │   │   ├── Inspector.tsx    # Contextual right panel (text/image/shape/form/doc metadata)
│   │   │   └── EmptyState.tsx   # Drag-drop upload, Blank PDF, Try Sample PDF
│   │   ├── App.tsx
│   │   └── main.tsx
│   ├── vite.config.ts           # Proxies /api -> http://localhost:8000 in dev
│   └── package.json
└── docs/superpowers/specs/
```

### 5.2 Backend API Contract
All routes live under `/api`:

- `POST /api/sessions` — Multipart PDF upload OR `?blank=true` OR `?sample=true`. Returns `{ session_id, filename, page_count, pages, fonts, metadata, warnings, locked?, is_signed?, is_restricted? }`. If `locked: true`, returns minimal session handle so the UI can prompt for a password.
- `POST /api/sessions/{id}/unlock` — Body: `{ password }`. Unlocks an encrypted PDF and returns the full document model (or `401` on wrong password).
- `GET /api/sessions/{id}/document` — Full structured document model (same payload as create response, useful on refresh).
- `GET /api/sessions/{id}/fonts/{font_id}` — Streams extracted font binary with appropriate `Content-Type` (`font/ttf`, `font/otf`, etc.) and headers `X-Font-Family`, `X-Font-Is-Subset`.
- `GET /api/sessions/{id}/pages/{page_num}/render?dpi=144&annots=false` — Renders crisp PNG backdrop of original page (`page_num` 0-based). `annots=false` omits annotations/widgets so edited/deleted annotations don't ghost underneath live overlays (defaults to `false` for editable canvas backdrop, `true` when rendering static snapshots).
- `GET /api/sessions/{id}/pages/{page_num}/thumbnail?dpi=48` — Low-latency thumbnail PNG for sidebar.
- `POST /api/sessions/{id}/assets` — Uploads an image asset (PNG/JPEG/WebP), validates format/size, returns `{ asset_id, width, height, mime_type }`.
- `GET /api/sessions/{id}/assets/{asset_id}` — Serves uploaded asset back for live canvas display.
- `POST /api/sessions/{id}/append` — Uploads another PDF to append its pages into the session (returns newly appended page descriptors and font descriptors, using `source_doc_id` references so page reordering/export preserves vector quality).
- `POST /api/sessions/{id}/preview` — Body: `{ page_num, ops, dpi }`. Applies edit manifest in memory to a cloned document and returns PNG of that rendered page plus `X-PdfStudio-Warnings` (JSON array).
- `POST /api/sessions/{id}/export` — Body: `{ ops, filename? }`. Applies edit manifest to a cloned document, returns `application/pdf` bytes as download with `X-PdfStudio-Warnings`.
- `DELETE /api/sessions/{id}` — Deletes session temp directory.
- `GET /api/health` — Returns `{ ok: true, pymupdf_version, font_fallbacks_available }`.

### 5.3 Font Extraction, Subset Detection & Fallback Strategy
This is the core differentiator and has deterministic rules:
1. When parsing a document, enumerate all used fonts on every page via `page.get_fonts(full=True)`.
2. For each unique `xref`, call `doc.extract_font(xref)`.
3. Strip subset prefix (`^[A-Z]{6}\+`) to derive `base_family`; classify `is_subset` when the prefix is present or when `fontTools` detects partial glyph coverage.
4. Classify style attributes (`is_bold`, `is_italic`, `is_serif`, `is_mono`) from PDF font flags + font name tokens.
5. For `ttf` / `otf` streams: parse `cmap` via `fontTools.ttLib.TTFont` to get the exact set of supported Unicode code points; serve the binary directly at `/fonts/{font_id}` so the browser registers it via `FontFace`.
6. For non-browser-loadable streams (`cff`, `pfb`, `n/a`) or unparseable fonts: mark `extractable: false` and assign the best matching full TTF fallback.
7. **Fallback Font Resolution:** Probe a small prioritized map of locally available full TTF fonts (system fonts on Windows such as Arial/Segoe UI, Times New Roman, Courier New, Georgia, Calibri + bundled/standard base-14 equivalents) keyed by `(classification, is_bold, is_italic)`.
8. **Whole-Span Consistency Rule:** When exporting an edited existing text span/block, if **every** character in the new text is present in the extracted embedded font's `cmap` (and the font is usable by PyMuPDF for insertion), insert with the extracted font binary. If **any** character is missing from the subset, insert the **entire edited span** with the matched full fallback font so kerning and weight stay uniform within the line—and emit a warning entry (`font_fallback`) specifying which span fell back and which missing character triggered it.
9. The frontend receives each font's `supported_ranges` (or lightweight `missing_chars` check helper using the loaded font metadata) so it can display the exact live fallback indicator *while the user is typing*.

### 5.4 Edit Manifest & Deterministic Export Pipeline
The frontend maintains the **original parsed document** plus an ordered state of edits (with full undo/redo snapshots). On preview/export, it sends a declarative `EditManifest`:
- `pages`: ordered array of `{ source_doc_id, source_page_index, rotation_delta, is_blank, width_pt, height_pt }` (handles reorder, rotate, duplicate, delete, insert blank, append).
- `text_edits`: `{ id, page_uid, original_bbox, target_bbox, original_text, new_text, is_multiline, font_id, fallback_family, font_size_pt, color_hex, opacity, is_bold, is_italic, is_underline, align, line_height, letter_spacing, deleted, bg_fill_hex? }`.
- `text_additions`: new text boxes with the same style fields.
- `image_edits`: `{ id, page_uid, xref, original_bbox, target_bbox, replacement_asset_id?, deleted, opacity }`.
- `image_additions`: `{ id, page_uid, asset_id, target_bbox, opacity, rotation }`.
- `shapes`: `{ id, page_uid, kind: 'rect'|'ellipse'|'line'|'arrow'|'whiteout', true_redact?: boolean, bbox/points, stroke_hex, stroke_width_pt, fill_hex?, opacity }`.
- `freehand`: `{ id, page_uid, paths: [{ points: [[x,y],...] }], stroke_hex, stroke_width_pt, opacity }`.
- `links`: `{ id, page_uid, original_rect?, rect, uri?, target_page_index?, deleted }`.
- `form_updates`: `{ id, page_uid, xref, field_name, field_type, value }`.
- `annotations`: `{ id, page_uid, original_xref?, kind: 'note'|'highlight'|'freetext', rect, content, color_hex, deleted }`.
- `metadata`: `{ title?, author?, subject?, keywords? }`.

**Export execution order (per assembled output page):**
1. Assemble output page sequence from `source_doc_id` PDFs or blank pages; apply `rotation_delta`.
2. **Collect redactions** in three scoped passes:
   - *Text edits / deletions:* sample local background color around each redacted text box from the page raster when `bg_fill_hex` is not explicitly overridden; warn if high-variance imagery sits directly behind edited text. Run `page.apply_redactions(images=fitz.PDF_REDACT_IMAGE_NONE, graphics=fitz.PDF_REDACT_LINE_ART_NONE)` so underlying photos and table borders stay intact.
   - *Replaced / deleted images:* scope `PDF_REDACT_IMAGE_REMOVE` strictly to that image rect (`graphics=PDF_REDACT_LINE_ART_NONE`).
   - *True Redact boxes (`kind: 'whiteout', true_redact: true`):* run `page.apply_redactions(images=fitz.PDF_REDACT_IMAGE_REMOVE, graphics=fitz.PDF_REDACT_LINE_ART_REMOVE)` so underlying text, raster images, and vector graphics inside that rect are permanently stripped (visual cover-up boxes simply draw an opaque rectangle in step 5).
3. Draw replacement text (`text_edits` where `!deleted`) and `text_additions` using PyMuPDF `TextWriter` / `insert_textbox` / `insert_text` with the exact font binary or matched fallback font. Single-line runs extend horizontally on their baseline; multi-line boxes auto-expand downward if text wraps beyond `target_bbox` so text is never silently dropped.
4. Insert replacement/new images preserving aspect or matching resized `target_bbox`.
5. Draw `shapes` (including visual cover-up whiteout rectangles) and `freehand` strokes cleanly using PyMuPDF `Shape` API with proper opacity and arrow heads.
6. Apply `annotations` (highlighting/notes/free-text), `links`, and `form_updates` (matching widget by `xref` so radio groups update accurately, regenerating appearance streams).
7. Write `metadata`, run garbage collection (`garbage=3, deflate=True`), and stream PDF bytes back.

### 5.5 Frontend Interaction & Visual Design
Design system derived from **ui-ux-pro-max** (Minimalism & Swiss Style):
- **Colors:** Light neutral workspace desk `#EEF2F6`, panel surfaces `#FFFFFF`, primary ink `#0F172A` / `#1E293B`, scan-blue active accent `#2563EB`, muted text `#475569`, hairline borders `#E4E5E7`, destructive `#DC2626`. Optional dark-chrome toggle later left to builder.
- **UI Typography:** `Poppins` for headings/toolbar labels, `Open Sans` for controls/body (loaded cleanly with system sans fallbacks); **actual extracted PDF fonts** render inside the document canvas.
- **Workspace Layout:**
  - **TopBar (52px):** Brand mark + editable filename, Undo/Redo, Tool Switcher (Select/Edit, Add Text, Image, Shapes dropdown, Draw, Highlight, Note, Whiteout/Redact, Link, Pan), Zoom controls (`-`, `%`, `+`, Fit Width), **Preview Final** toggle, primary **Export PDF** button.
  - **Left Sidebar (180px, collapsible):** Page thumbnails with drag-to-reorder, rotate/duplicate/delete hover actions, `+ Blank Page`, `+ Append PDF`.
  - **Center Canvas:** Scrollable desk with shadow-elevated centered PDF pages. On edited existing text, the original region is masked locally with its sampled background color while the live inline editor (`contentEditable` styled with the loaded `FontFace`, exact size, color, line-height, letter-spacing) renders seamlessly on top.
  - **Right Inspector (272px, collapsible):** Contextual controls for the selected object (font selector + **Exact / Subset / Fallback** status badge, size, B/I/U, color swatch + hex + eyedropper, align, line-height, letter-spacing, opacity, X/Y/W/H numeric inputs, delete/duplicate). Shows Document Metadata + summary of any warnings when nothing is selected.
  - **Empty State:** Centered drop zone for PDFs + "Create Blank PDF" + "Try Sample PDF" button.
  - **Icons:** Lucide React SVGs only (no emojis as icons), visible keyboard focus states, `prefers-reduced-motion` respected.

## 6. Left to the Builder

- Exact Lucide icon pairings and micro-spacing tokens.
- Internal Zustand store slice structure and debouncing duration for optional preview refresh.
- Specific layout/copy of the generated sample PDF (must include at least 2 distinct fonts, colored text, an embedded PNG image, a vector shape/border, a clickable link, and a form text field/checkbox so every feature can be tested immediately).
- Exact fallback font probe order across Windows system font directories (`C:\Windows\Fonts`).
- Dev startup convenience script (`start.ps1` or npm script note in `README.md`) to launch backend + frontend together.

## 7. Verification Strategy

- **Backend (`pytest`):**
  - Upload, blank PDF, sample PDF generation, and session cleanup.
  - Text extraction returns spans with bbox, font metadata, size, color, origin.
  - Font extraction extracts TTF/OTF binaries, detects subset prefix & `cmap`, and triggers whole-span fallback when a replacement string contains a missing Unicode character.
  - Export test: edit text, delete text, add text, insert/replace/delete image, add shape/freehand, update link & form field, edit metadata, reorder/rotate pages — reopen exported PDF in PyMuPDF and verify all mutations, selectable text, and preservation of unedited images/lines.
  - `POST /api/sessions/{id}/preview` returns valid PNG bytes and warning headers.
- **Frontend (`vitest` + `tsc --noEmit` + `vite build`):**
  - `pt` ↔ `px` coordinate conversion accuracy across zoom levels and rotations.
  - Undo/redo history stack behavior (push, undo, redo, branch overwrite).
  - Manifest builder serialization for all edit types.
- **End-to-End Smoke Verification:**
  - Start FastAPI backend + Vite dev server, load sample PDF in browser, verify inline text edit renders with matching font, add image/shape/annotation, reorder pages, toggle Preview Final, and export/validate the downloaded PDF.
