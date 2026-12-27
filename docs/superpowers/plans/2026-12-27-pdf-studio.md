# PDF Studio Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build PDF Studio, a real-time full-stack web PDF editor with exact embedded font extraction, live inline editing of text/images/shapes/freehand/annotations/links/forms/pages/metadata, and true PyMuPDF content-stream export.

**Architecture:** React 19 + Vite + TypeScript + Tailwind CSS v4 frontend rendering a crisp `annots=False` page backdrop with interactive PDF-point-coordinate overlays and live `FontFace` font rendering; Python 3.13 FastAPI + PyMuPDF (`fitz`) + `fontTools` + Pillow backend managing temp sessions, font extraction/cmap coverage/fallback resolution, parsing, preview PNG rendering, and deterministic 3-pass redaction + export.

**Tech Stack:** Python 3.13.5, FastAPI, Uvicorn, PyMuPDF (`pymupdf`), `fonttools`, `pillow`, `python-multipart`, `pytest`, `httpx`; Node 22.17.1, React 19, Vite, TypeScript, Tailwind CSS v4, Zustand, `lucide-react`, `vitest`.

**Spec:** [2026-12-27-pdf-studio-design.md](file:///C:/Users/amanp/.gemini/antigravity/scratch/pdf-studio/docs/superpowers/specs/2026-12-27-pdf-studio-design.md)

## Global Constraints

- Workspace root: `C:\Users\amanp\.gemini\antigravity\scratch\pdf-studio`.
- Backend virtualenv at `backend/.venv` (Python `3.13.5`, `pip 25.1.1`).
- Frontend runs Node `v22.17.1` / npm `10.9.2`; Vite proxies `/api` to `http://localhost:8000`.
- Zero paid/external APIs; no API keys required.
- Session files live strictly in an app-managed temp directory (max upload `50 MB`).
- All coordinates, bboxes, font sizes, and strokes use **PDF points (`72 pt = 1 in`, top-left origin matching PyMuPDF `fitz`)** in state and API payloads; scale to pixels only at render time.
- Text redaction uses `images=fitz.PDF_REDACT_IMAGE_NONE, graphics=fitz.PDF_REDACT_LINE_ART_NONE` so underlying photos/borders remain intact.
- Output PDFs must preserve selectable real PDF text — never flatten to screenshots.
- UI follows Minimalism & Swiss Style (`#EEF2F6` desk, `#FFFFFF` surfaces, `#0F172A`/`#1E293B` ink, `#2563EB` accent, `#475569` muted, `#E4E5E7` border, `#DC2626` destructive), `Poppins` + `Open Sans` UI fonts, Lucide React SVG icons only (no emoji icons), visible focus states, `prefers-reduced-motion` respected.

## Review Focus

1. **Subsetted font missing newly typed characters** (e.g., original `"Invoice"` edited to `"Invoice #987Z"`): must fall back the entire edited span to the matched full TTF and emit a `font_fallback` warning rather than rendering tofu `□` (pinned in Task 2 & Task 4).
2. **Mixed-style text line** (e.g., regular black `"Total: "` adjacent to bold blue `"$420.00"`): parser keeps distinct style runs separate so editing one run never flattens neighboring styling (pinned in Task 3).
3. **Rotated pages (90°/270°) and appended PDFs with mixed page sizes**: coordinate transforms and export assembly preserve displayed dimensions without clipping or drifting overlays (pinned in Task 4 & Task 6).
4. **Locked PDF unlock & invalid/oversized uploads**: wrong password returns `401`, correct password unlocks full model, non-PDF returns `400`, >50 MB returns `413` (pinned in Task 5).
5. **True Redact vs. Visual Cover-Up**: `true_redact: true` permanently strips text and raster images inside the rect; visual cover-up leaves underlying assets intact (pinned in Task 4).

---

### Task 1: Backend Scaffold, Pydantic Models & Session Store

**Files:**
- Create: `backend/requirements.txt`
- Create: `backend/app/__init__.py`
- Create: `backend/app/models.py`
- Create: `backend/app/sessions.py`
- Test: `backend/tests/test_sessions.py`

**Interfaces:**
- Produces:
  - Pydantic schemas in `backend/app/models.py`: `BBox` (`tuple[float, float, float, float]`), `FontDescriptor`, `TextRun`, `ImageBlock`, `LinkItem`, `FormField`, `AnnotationItem`, `PageDescriptor`, `DocumentMetadata`, `WarningItem`, `DocumentModel`, `SessionUnlockRequest`, `PageSpec`, `TextEdit`, `TextAddition`, `ImageEdit`, `ImageAddition`, `ShapeItem`, `FreehandPath`, `FreehandItem`, `LinkEdit`, `FormUpdate`, `AnnotationEdit`, `MetadataEdit`, `EditManifest`, `PreviewRequest`, `ExportRequest`, `AssetResponse`, `AppendResponse`.
  - `SessionStore` in `backend/app/sessions.py`: `create_session(pdf_bytes: bytes | None, filename: str, *, blank: bool = False, sample: bool = False) -> SessionData`, `get_session(session_id: str) -> SessionData`, `add_source_doc(session_id: str, pdf_bytes: bytes, filename: str) -> str`, `add_asset(session_id: str, data: bytes, mime_type: str, width: int, height: int) -> str`, `get_asset_path(session_id: str, asset_id: str) -> Path`, `delete_session(session_id: str) -> None`, `sweep_expired(max_age_seconds: int = 3600) -> int`.

- [ ] **Step 1: Write `backend/requirements.txt` and create `backend/.venv` installing deps**
  - Include: `fastapi`, `uvicorn[standard]`, `pymupdf`, `fonttools`, `pillow`, `python-multipart`, `pydantic`, `pytest`, `httpx`.
- [ ] **Step 2: Write failing tests in `backend/tests/test_sessions.py`**
  - Test creating/retrieving/deleting a session, saving source PDF bytes and assets, rejecting unknown `session_id` with `KeyError`, and `sweep_expired` removing stale directories.
- [ ] **Step 3: Run pytest to verify failure**
  - Run: `backend\.venv\Scripts\pytest backend/tests/test_sessions.py -v`
- [ ] **Step 4: Implement `backend/app/models.py` and `backend/app/sessions.py`**
  - Use `tempfile.gettempdir() / "pdf_studio_sessions"`, UUID4 hex IDs, thread-safe dict guard, atomic file writes, path-traversal guards on IDs.
- [ ] **Step 5: Run pytest to verify pass**
  - Run: `backend\.venv\Scripts\pytest backend/tests/test_sessions.py -v`
  - Expected: PASS

---

### Task 2: Font Extraction, Subset Detection, Unicode Coverage & Fallback Resolver

**Files:**
- Create: `backend/app/fonts.py`
- Test: `backend/tests/test_fonts.py`

**Interfaces:**
- Consumes: `FontDescriptor`, `WarningItem` from `backend/app/models.py`.
- Produces:
  - `FallbackFontInfo` dataclass (`family: str`, `path: Path`, `is_bold: bool`, `is_italic: bool`, `classification: str`).
  - `discover_fallback_fonts() -> dict[tuple[str, bool, bool], FallbackFontInfo]`
  - `strip_subset_prefix(name: str) -> tuple[str, bool]`
  - `classify_font(base_family: str, pdf_flags: int = 0) -> tuple[str, bool, bool]` returning `(classification, is_bold, is_italic)` where `classification` is `'sans' | 'serif' | 'mono'`.
  - `extract_document_fonts(doc: fitz.Document, fonts_dir: Path, source_doc_id: str) -> dict[str, ExtractedFont]` where `ExtractedFont` holds `descriptor: FontDescriptor`, `binary_path: Path | None`, `unicodes: set[int] | None`, `pymupdf_usable: bool`.
  - `resolve_font_for_text(text: str, font_id: str | None, requested_bold: bool, requested_italic: bool, requested_family: str | None, extracted_fonts: dict[str, ExtractedFont], fallbacks: dict[tuple[str, bool, bool], FallbackFontInfo]) -> tuple[Path | None, str, str, list[str]]` returning `(font_path, status ['exact'|'subset'|'fallback'], resolved_family, missing_chars)`.

- [ ] **Step 1: Write failing tests in `backend/tests/test_fonts.py`**
  - Test `strip_subset_prefix("ABCDEF+Roboto-Regular") == ("Roboto-Regular", True)` and `("Helvetica", False)`.
  - Test `classify_font` for sans, serif, mono, bold, italic via name and PDF flags.
  - Test `extract_document_fonts` on a PyMuPDF-created PDF with an embedded TTF font (verifying binary saved, `is_subset` detection, `unicodes` populated).
  - Test **Review Focus #1**: given a subset font whose `unicodes` only covers `"Invoice"`, `resolve_font_for_text("Invoice #987Z", ...)` returns `status="fallback"` with `missing_chars` containing `"#"`, `"9"`, `"8"`, `"7"`, `"Z"` and a valid full fallback TTF `Path`.
  - Test toggling Bold on a Regular-only font returns a Bold fallback variant (`status="fallback"`).
- [ ] **Step 2: Run pytest to verify failure**
- [ ] **Step 3: Implement `backend/app/fonts.py`**
  - Probe Windows system fonts (`C:\Windows\Fonts\arial.ttf`, `arialbd.ttf`, `ariali.ttf`, `arialbi.ttf`, `times.ttf`, `timesbd.ttf`, `timesi.ttf`, `timesbi.ttf`, `cour.ttf`, `courbd.ttf`, `couri.ttf`, `courbi.ttf`, `segoeui.ttf`, `calibri.ttf`, `georgia.ttf`) plus PyMuPDF built-in base-14 fallback when absent.
  - Parse `cmap` via `fontTools.ttLib.TTFont` (guarded safely so malformed CFF/Type1 streams degrade to `extractable=False` cleanly).
  - Serialize compact `supported_unicode_ranges: list[list[int]]` (merged `[start, end]` intervals) onto `FontDescriptor` so the frontend can check missing glyphs live without shipping thousands of individual code points.
- [ ] **Step 4: Run pytest to verify pass**
  - Expected: PASS

---

### Task 3: PDF Parser & Rich Sample PDF Generator

**Files:**
- Create: `backend/app/sample_pdf.py`
- Create: `backend/app/parser.py`
- Test: `backend/tests/test_parser.py`

**Interfaces:**
- Consumes: `models.py` schemas, `fonts.py` (`extract_document_fonts`, `discover_fallback_fonts`).
- Produces:
  - `generate_sample_pdf_bytes() -> bytes` (2-page PDF with 2 distinct embedded/styled fonts, colored text, mixed-style line, embedded PNG image, vector rectangle/borders, clickable URI link, text + checkbox AcroForm widgets, and metadata).
  - `generate_blank_pdf_bytes(width_pt: float = 612, height_pt: float = 792) -> bytes`.
  - `parse_document(doc: fitz.Document, source_doc_id: str, fonts_dir: Path, fallbacks: dict) -> tuple[list[PageDescriptor], dict[str, ExtractedFont], DocumentMetadata, list[WarningItem], dict[str, bool]]` (last dict: `is_signed`, `is_restricted`).

- [ ] **Step 1: Write failing tests in `backend/tests/test_parser.py`**
  - Test `generate_sample_pdf_bytes()` opens in PyMuPDF with 2 pages, has images, links, AcroForm widgets (text + checkbox), metadata, and multiple fonts.
  - Test **Review Focus #2 (mixed-style line)**: create a PDF page with `"Total: "` (regular black) + `"$420.00"` (bold blue) on the same baseline; assert `parse_document` returns 2 distinct `TextRun`s preserving separate font/color/bold properties.
  - Test same-style contiguous lines in a paragraph are grouped into a single multiline `TextRun` (`is_multiline=True`).
  - Test image extraction returns accurate bbox & xref, link extraction returns URI/page targets, AcroForm extraction returns widget `xref`, `field_name`, `field_type`, `value`, `options` (for choice/radio).
  - Test scanned-like page detection (full-page image, zero text) sets `is_scanned_like=True`.
- [ ] **Step 2: Run pytest to verify failure**
- [ ] **Step 3: Implement `backend/app/sample_pdf.py` and `backend/app/parser.py`**
  - Use `page.get_text("dict", flags=fitz.TEXT_PRESERVE_WHITESPACE)` for exact spans, origins, colors (convert 24-bit int to `#RRGGBB`), flags, font names.
  - Group spans on the same baseline with identical `(font_id, round(size, 1), color_hex)` and small horizontal gap; group consecutive same-style lines with consistent left/line-spacing into multiline `TextRun`s.
  - Extract images via `page.get_image_info(xrefs=True)` skipping zero-area or duplicate masks.
  - Detect signatures (`widget.field_type == fitz.PDF_WIDGET_TYPE_SIGNATURE`) and owner permissions restrictions (`doc.permissions`).
- [ ] **Step 4: Run pytest to verify pass**
  - Expected: PASS

---

### Task 4: Deterministic PDF Exporter & Preview Renderer

**Files:**
- Create: `backend/app/exporter.py`
- Test: `backend/tests/test_exporter.py`

**Interfaces:**
- Consumes: `EditManifest`, `SessionData`, `fonts.py` (`resolve_font_for_text`, `discover_fallback_fonts`).
- Produces:
  - `sample_background_color(page: fitz.Page, bbox: tuple[float, float, float, float]) -> tuple[tuple[float, float, float], bool]` returning `(rgb_0_to_1, is_complex_bg)`.
  - `build_edited_pdf(session: SessionData, manifest: EditManifest) -> tuple[bytes, list[WarningItem]]`.
  - `render_preview_png(session: SessionData, page_num: int, manifest: EditManifest, dpi: int = 144) -> tuple[bytes, list[WarningItem]]`.

- [ ] **Step 1: Write failing tests in `backend/tests/test_exporter.py`**
  - Test text edit replaces `"Original Title"` with `"Updated Title"`: reopen exported PDF in PyMuPDF, assert `"Updated Title"` is present, `"Original Title"` is removed, and text remains selectable.
  - Test text edit over a page containing an embedded image preserves that image (`images=PDF_REDACT_IMAGE_NONE`).
  - Test **Review Focus #1 (fallback on missing glyph)**: editing text in a subset font to include missing Unicode chars triggers `font_fallback` warning and exported PDF contains all typed chars cleanly.
  - Test **Review Focus #3 (rotated & mixed-size pages)**: reorder/rotate 90° and append a landscape page; verify output page count, dimensions, and rotated orientation.
  - Test **Review Focus #5 (True Redact vs. Visual Cover-Up)**: `kind="whiteout", true_redact=True` removes text AND embedded image inside rect; `true_redact=False` leaves the underlying image in `page.get_images()`.
  - Test multi-line text box auto-expands downward when text overflows original height (no dropped trailing words).
  - Test adding text, image, shapes (rect/ellipse/line/arrow), freehand ink, highlight/note annotations, URI link, AcroForm text/checkbox update (by `xref`), and metadata edit.
  - Test `render_preview_png` returns valid PNG bytes starting with `\x89PNG`.
- [ ] **Step 2: Run pytest to verify failure**
- [ ] **Step 3: Implement `backend/app/exporter.py`**
  - Follow exact 7-step execution order from spec Section 5.4 (3 scoped redaction passes: text, image replace/delete, true_redact whiteout).
  - For single-line text edits, insert along baseline using `fitz.TextWriter` / `insert_text` with font binary or matched fallback; for multiline edits, wrap lines using font text-length measurement and auto-expand `target_bbox` bottom downward so no line is ever dropped.
  - Preserve aspect/fill for replaced/added images; draw arrows with triangular heads via PyMuPDF `Shape`; apply `garbage=3, deflate=True`.
- [ ] **Step 4: Run pytest to verify pass**
  - Expected: PASS

---

### Task 5: FastAPI REST API Routes

**Files:**
- Create: `backend/app/main.py`
- Test: `backend/tests/test_api.py`

**Interfaces:**
- Consumes: `sessions.py`, `fonts.py`, `parser.py`, `sample_pdf.py`, `exporter.py`, `models.py`.
- Produces: FastAPI `app` exposing all `/api/*` endpoints from spec Section 5.2:
  - `GET /api/health`
  - `POST /api/sessions` (multipart `file` OR `?blank=true` OR `?sample=true`)
  - `POST /api/sessions/{id}/unlock`
  - `GET /api/sessions/{id}/document`
  - `GET /api/sessions/{id}/fonts/{font_id}`
  - `GET /api/sessions/{id}/pages/{page_num}/render?dpi=144&annots=false`
  - `GET /api/sessions/{id}/pages/{page_num}/thumbnail?dpi=48`
  - `POST /api/sessions/{id}/assets`
  - `GET /api/sessions/{id}/assets/{asset_id}`
  - `POST /api/sessions/{id}/append`
  - `POST /api/sessions/{id}/preview`
  - `POST /api/sessions/{id}/export`
  - `DELETE /api/sessions/{id}`

- [ ] **Step 1: Write failing tests in `backend/tests/test_api.py` using FastAPI `TestClient`**
  - Test `/api/health`, create sample session, create blank session, render backdrop PNG (`annots=false`), thumbnail PNG, stream font binary, upload & fetch PNG asset, append another PDF, preview PNG, export PDF with `X-PdfStudio-Warnings` header, delete session (then 404).
  - Test **Review Focus #4 (locked PDF & invalid/oversized uploads)**: upload encrypted PDF → `locked: true`; unlock with wrong password → `401`; unlock with right password → full document model; upload non-PDF text bytes → `400`; upload exceeding 50 MB limit (configured/patched in test) → `413`.
- [ ] **Step 2: Run pytest to verify failure**
- [ ] **Step 3: Implement `backend/app/main.py`**
  - Enable CORS for `http://localhost:5173` and `http://127.0.0.1:5173`, expose `X-PdfStudio-Warnings`, `X-Font-Family`, `X-Font-Is-Subset`, `Content-Disposition`.
  - Use `%PDF` magic-byte check + PyMuPDF open validation; reject invalid files cleanly with `400`.
- [ ] **Step 4: Run pytest to verify pass**
  - Expected: All backend tests PASS

---

### Task 6: Frontend Scaffold, Shared Types, Coordinate Math, Font Loader & API Client

**Files:**
- Create: `frontend/` (Vite + React + TypeScript + Tailwind CSS v4 + Zustand + `lucide-react` + `vitest`)
- Create: `frontend/vite.config.ts` (proxy `/api` → `http://localhost:8000`)
- Create: `frontend/src/types/pdf.ts`
- Create: `frontend/src/utils/coords.ts`
- Create: `frontend/src/utils/fonts.ts`
- Create: `frontend/src/api/client.ts`
- Test: `frontend/src/utils/__tests__/coords.test.ts`
- Test: `frontend/src/utils/__tests__/fonts.test.ts`

**Interfaces:**
- Produces:
  - TypeScript types mirroring backend Pydantic models in `frontend/src/types/pdf.ts`.
  - `ptToPx(pt: number, zoom: number): number`, `pxToPt(px: number, zoom: number): number`, `bboxToStyle(bbox: BBox, zoom: number)`, `snapValue(val: number, targets: number[], thresholdPt?: number)`, `effectivePageSize(page: PageDescriptor, rotationDelta: number)`.
  - `loadDocumentFonts(sessionId: string, fonts: Record<string, FontDescriptor>): Promise<Map<string, string>>`, `checkMissingGlyphs(text: string, ranges: [number, number][] | null): string[]`, `resolveCssFontFamily(...)`.
  - Typed `apiClient` in `frontend/src/api/client.ts` covering every `/api/*` endpoint.

- [ ] **Step 1: Scaffold Vite React TS project + install deps (`tailwindcss`, `@tailwindcss/vite`, `zustand`, `lucide-react`, `vitest`, `@types/node`)**
- [ ] **Step 2: Write failing Vitest tests** for `coords.ts` (including **Review Focus #3** 90°/270° rotated page width/height swap and `pt <-> px` roundtrip) and `fonts.ts` (`checkMissingGlyphs` binary/range search on subset ranges).
- [ ] **Step 3: Run `npx vitest run` to verify failure**
- [ ] **Step 4: Implement `types/pdf.ts`, `utils/coords.ts`, `utils/fonts.ts`, `api/client.ts`, `vite.config.ts`**
- [ ] **Step 5: Run `npx vitest run` to verify pass**
  - Expected: PASS

---

### Task 7: Zustand Editor Store with Undo/Redo History & Manifest Builder

**Files:**
- Create: `frontend/src/store/editorStore.ts`
- Test: `frontend/src/store/__tests__/editorStore.test.ts`

**Interfaces:**
- Produces:
  - `useEditorStore`: holds `sessionId`, `filename`, `locked`, `isSigned`, `isRestricted`, `docWarnings`, `pages` (ordered active list with `page_uid`, `source_doc_id`, `source_page_index`, `rotation_delta`, `is_blank`, `width_pt`, `height_pt`), `originalPagesByUid`, `fonts`, `loadedFontFamilies`, `metadata`, `textEdits`, `textAdditions`, `imageEdits`, `imageAdditions`, `shapes`, `freehand`, `links`, `formUpdates`, `annotations`, `activeTool`, `selectedRef`, `editingTextId`, `zoom`, `previewMode`, `warnings`, `past` / `future` history stacks.
  - Actions: `initDocument`, `resetSession`, `setTool`, `selectObject`, `setZoom`, `togglePreviewMode`, `updateTextEdit`, `deleteTextRun`, `addTextBox`, `updateImageEdit`, `addImage`, `addShape`, `updateShape`, `deleteShape`, `addFreehandStroke`, `deleteFreehand`, `updateAnnotation`, `addAnnotation`, `updateLink`, `addLink`, `updateFormField`, `updateMetadata`, `reorderPages`, `rotatePage`, `duplicatePage`, `deletePage`, `insertBlankPage`, `appendPages`, `undo`, `redo`, `buildManifest(): EditManifest`.

- [ ] **Step 1: Write failing tests in `frontend/src/store/__tests__/editorStore.test.ts`**
  - Test undo/redo push, undo, redo, branch overwrite after undo.
  - Test page reorder, rotate (+90/+270 wraps mod 360), duplicate, delete (prevents deleting last page).
  - Test `buildManifest()` accurately serializes modified text edits, image edits, visual vs. `true_redact` whiteout shapes, annotations, form updates (with `xref`), links, and metadata.
- [ ] **Step 2: Run `npx vitest run` to verify failure**
- [ ] **Step 3: Implement `frontend/src/store/editorStore.ts`**
- [ ] **Step 4: Run `npx vitest run` to verify pass**
  - Expected: PASS

---

### Task 8: Studio Shell — Theme CSS, EmptyState, UnlockDialog, TopBar & PageSidebar

**Files:**
- Modify: `frontend/index.html` (load `Poppins` + `Open Sans` Google Fonts with clean system sans fallback, title `PDF Studio`)
- Create: `frontend/src/index.css` (Tailwind v4 `@import "tailwindcss";` + Swiss design tokens + focus & reduced-motion rules)
- Create: `frontend/src/components/EmptyState.tsx`
- Create: `frontend/src/components/UnlockDialog.tsx`
- Create: `frontend/src/components/TopBar.tsx`
- Create: `frontend/src/components/PageSidebar.tsx`

- [ ] **Step 1: Implement `index.html` and `src/index.css`** with exact design tokens from the spec (`#EEF2F6` desk, `#FFFFFF` panels, `#0F172A`/`#1E293B` ink, `#2563EB` accent, `#475569` muted, `#E4E5E7` border, `#DC2626` destructive).
- [ ] **Step 2: Implement `EmptyState.tsx`** — clean drag-and-drop PDF upload card, "Create Blank PDF", "Try Sample PDF", clear error feedback.
- [ ] **Step 3: Implement `UnlockDialog.tsx`** — password prompt for locked PDFs with inline `401` wrong-password error and cancel action.
- [ ] **Step 4: Implement `TopBar.tsx`** — 52px bar with logo, editable filename, Undo/Redo, Tool Switcher (Select/Edit, Add Text, Image, Shapes dropdown [Rect/Ellipse/Line/Arrow], Draw, Highlight, Note, Whiteout/Redact, Link, Pan), Zoom controls (`-`, `%`, `+`, Fit Width), **Preview Final** toggle, primary **Export PDF** button with spinner/toast.
- [ ] **Step 5: Implement `PageSidebar.tsx`** — 180px collapsible sidebar with thumbnail images, drag-and-drop reorder, hover rotate/duplicate/delete buttons, `+ Blank Page`, `+ Append PDF`.
- [ ] **Step 6: Verify `npx tsc --noEmit` passes**

---

### Task 9: Interactive CanvasViewport, PageStage & App Wiring

**Files:**
- Create: `frontend/src/components/CanvasViewport.tsx`
- Create: `frontend/src/components/PageStage.tsx`
- Create: `frontend/src/App.tsx`

- [ ] **Step 1: Implement `PageStage.tsx`** with layered architecture:
  1. Crisp rendered backdrop PNG (`/render?dpi=144&annots=false`) — or real PyMuPDF `/preview` PNG when `previewMode` is active!
  2. Local background mask over modified/deleted original text runs (sampled edge fill color so edits blend seamlessly while typing).
  3. Existing & added text layer: hover outlines, click to select, double-click (or click when already selected) to open inline `contentEditable` styled with the loaded `FontFace`, exact font size, color, line-height, letter-spacing; single-line extends horizontally, multi-line wraps and auto-expands vertically; drag handle + Arrow-key nudge + resize handles + snap alignment guides.
  4. Image layer: select, drag/move, resize handles, delete, replace trigger.
  5. Shapes & freehand SVG overlay layer (rect, ellipse, line, arrow, visual cover-up whiteout vs. hatched `True Redact` preview, smooth pointer-capture freehand pen).
  6. Annotations (`Highlight` translucent overlay, `Note` sticky-note pin with popover editor), Links (clickable/editable outline badges), and interactive AcroForm fields (live text input, checkbox, radio by `xref`, dropdown).
- [ ] **Step 2: Implement `CanvasViewport.tsx`** — scrollable centered desk rendering pages with smooth zoom/pan, fit-width calculation, keyboard shortcuts (`Ctrl+Z`, `Ctrl+Shift+Z`, `Ctrl+Y`, `Delete`/`Backspace`, Arrow nudge, `Escape`, `Space` pan), and signed/restricted/scanned-page non-blocking banners.
- [ ] **Step 3: Wire `App.tsx`** connecting session lifecycle, font loading, file drag-drop upload, unlock dialog, preview refresh (debounced), export download + warning toast, keyboard shortcuts, and layout shell.
- [ ] **Step 4: Verify `npx tsc --noEmit` passes**

---

### Task 10: Contextual Inspector, Startup Script & README

**Files:**
- Create: `frontend/src/components/Inspector.tsx`
- Create: `start.ps1`
- Create: `README.md`

- [ ] **Step 1: Implement `Inspector.tsx`** (272px collapsible right panel):
  - **Text selected:** Font family dropdown (extracted PDF fonts + curated fallback/base-14 set), live **`Exact` / `Subset` / `Fallback` badge** (showing missing chars if subset fallback triggered), size, B/I/U toggles (auto-swapping Regular-only embedded fonts to variant/fallback), text color swatch + hex + eyedropper (EyeDropper API with graceful fallback), background mask fill override, alignment, line-height, letter-spacing, opacity, X/Y/W/H numeric inputs, duplicate/delete.
  - **Image selected:** Replace image button, opacity, X/Y/W/H inputs, delete.
  - **Shape / Whiteout selected:** Stroke color & width, fill color, opacity, and explicit **Visual Cover-Up / True Redact** toggle on whiteout shapes with warning note explaining permanent removal.
  - **Freehand selected:** Stroke color, width, opacity, delete.
  - **Annotation selected:** Kind label, note text content, color, delete.
  - **Link selected:** URI vs. internal page target editor, delete.
  - **Form field selected:** Field name/type/value editor (read-only geometry note).
  - **Nothing selected:** Document Metadata form (Title, Author, Subject, Keywords), page size info, list of loaded PDF fonts with subset status, and live export/fallback warnings summary.
- [ ] **Step 2: Create `start.ps1`** (launches backend Uvicorn + frontend Vite dev server cleanly in parallel jobs/windows) and concise **`README.md`**.
- [ ] **Step 3: Verify `npx tsc --noEmit` and `npm run build` succeed**

---

### Task 11: Full Verification & End-to-End Smoke Test

- [ ] **Step 1: Run complete backend test suite** (`backend\.venv\Scripts\pytest backend/tests -v`) — expect all tests PASS.
- [ ] **Step 2: Run complete frontend checks** (`npx tsc --noEmit`, `npx vitest run`, `npm run build`) — expect all pass with zero errors.
- [ ] **Step 3: Run live server + API smoke check & browser E2E check** (start FastAPI + Vite, open PDF Studio in browser, click **Try Sample PDF**, inspect font badges, edit text inline, add a shape/note, toggle **Preview Final**, and verify export returns a valid modified PDF).
- [ ] **Step 4: Summarize project, files, how to run, and recommend setting `C:\Users\amanp\.gemini\antigravity\scratch\pdf-studio` as the active workspace.**
