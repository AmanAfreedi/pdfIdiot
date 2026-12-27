# PDF Studio

Real-time web-based PDF editor built with **React + Vite + TypeScript + Tailwind CSS v4** and **Python FastAPI + PyMuPDF (`fitz`)**.

## Features
- **Exact Embedded Font Extraction:** Serves embedded TTF/OTF binaries straight from the PDF to the browser (`FontFace` API), inspects subset Unicode coverage (`cmap`), and cleanly falls back to a full metric-matched font when newly typed characters aren't in the subset.
- **Edit Existing & New Content:** Click any text run/block to edit inline with matching font, size, color, bold/italic/underline, alignment, line height, letter spacing, and opacity. Move, resize, replace, or delete embedded images. Add text boxes, images, shapes (rect/ellipse/line/arrow), freehand ink/signatures, highlight/sticky-note annotations, and links.
- **Visual Cover-Up vs. True Redact:** Switch any whiteout box between opaque cover-up and true PyMuPDF redaction (permanently removes underlying text, images, and vector art).
- **AcroForm Fields & Metadata:** Edit interactive text, checkbox, radio, and dropdown field values plus document metadata.
- **Page Management:** Drag-and-drop reorder, rotate, duplicate, delete, insert blank page, and append another PDF.
- **Real PDF Export & Preview Final:** Toggle **Preview Final** to inspect the actual PyMuPDF-rendered page before downloading a valid, selectable-text PDF.
- **Locked / Signed PDF Support:** Password-protected PDFs show an unlock prompt; signed/restricted PDFs display a clear warning.

## Run Locally

```powershell
.\start.ps1
```

Or run both servers manually:

```powershell
# Terminal 1 — Backend
cd backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000

# Terminal 2 — Frontend
cd frontend
npm run dev
```

Open **http://localhost:5173** and click **Try Sample PDF** to test immediately.

## Tests

```powershell
# Backend
cd backend
.\.venv\Scripts\pytest tests -v

# Frontend
cd frontend
npx tsc --noEmit
npm test
npm run build
```
