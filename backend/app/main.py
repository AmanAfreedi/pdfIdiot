from __future__ import annotations

import io
import json
import re
import time
from contextlib import asynccontextmanager
from urllib.parse import quote

import fitz
from fastapi import FastAPI, File, HTTPException, Query, Response, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, StreamingResponse
from PIL import Image

from app.exporter import build_edited_pdf, render_preview_png
from app.fonts import discover_fallback_fonts
from app.models import (
    AppendResponse,
    AssetResponse,
    DocumentModel,
    ExportRequest,
    PreviewRequest,
    SessionUnlockRequest,
)
from app.parser import parse_document
from app.sample_pdf import generate_blank_pdf_bytes, generate_sample_pdf_bytes
from app.sessions import MAX_UPLOAD_BYTES, SessionData, SessionStore

store = SessionStore()
_FALLBACKS_CACHE = discover_fallback_fonts()
_last_sweep_at = 0.0


@asynccontextmanager
async def lifespan(_app: FastAPI):
    store.sweep_expired()
    yield


app = FastAPI(title="PDF Studio API", version="1.0.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:4173",
        "http://127.0.0.1:4173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=[
        "X-PdfStudio-Warnings",
        "X-Font-Family",
        "X-Font-Is-Subset",
        "Content-Disposition",
    ],
)


def _safe_filename(name: str | None) -> str:
    base = (name or "edited.pdf").strip()
    base = re.sub(r'[\\/:*?"<>|\r\n;]+', "_", base)
    if not base.lower().endswith(".pdf"):
        base += ".pdf"
    return base


def _ascii_header_filename(name: str) -> str:
    ascii_name = name.encode("ascii", "ignore").decode("ascii").strip()
    ascii_name = re.sub(r'["\\;\r\n]+', "_", ascii_name)
    if not ascii_name or not ascii_name.lower().endswith(".pdf"):
        ascii_name = "document.pdf"
    return ascii_name


def _validate_pdf_bytes(data: bytes) -> None:
    if len(data) > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail=f"File exceeds maximum size of {MAX_UPLOAD_BYTES // (1024 * 1024)} MB.")
    if not data or b"%PDF-" not in data[:1024]:
        raise HTTPException(status_code=400, detail="Uploaded file is not a valid PDF.")


def _open_session_doc(session: SessionData, source_doc_id: str | None = None) -> fitz.Document:
    sid = source_doc_id or store.get_primary_source_doc_id(session)
    doc_path = session.source_docs.get(sid)
    if not doc_path or not doc_path.exists():
        raise HTTPException(status_code=404, detail="Source document not found.")
    doc = fitz.open(doc_path)
    if doc.needs_pass and session.password:
        doc.authenticate(session.password)
    return doc


def _build_document_model(session: SessionData) -> DocumentModel:
    all_pages = []
    all_warnings = []
    is_signed = False
    is_restricted = False
    merged_fonts = {}

    for src_id, src_path in session.source_docs.items():
        if not src_path.exists():
            continue
        doc = fitz.open(src_path)
        try:
            if doc.needs_pass:
                if session.password and doc.authenticate(session.password):
                    pass
                else:
                    return DocumentModel(
                        session_id=session.session_id,
                        filename=session.filename,
                        locked=True,
                    )
            pages, extracted_fonts, metadata, warnings, flags = parse_document(
                doc, src_id, session.fonts_dir, _FALLBACKS_CACHE
            )
            all_pages.extend(pages)
            all_warnings.extend(warnings)
            merged_fonts.update(extracted_fonts)
            is_signed = is_signed or flags["is_signed"]
            is_restricted = is_restricted or flags["is_restricted"]
            if src_id == store.get_primary_source_doc_id(session):
                primary_meta = metadata
        finally:
            doc.close()

    with session.lock:
        session.extracted_fonts = merged_fonts
        session.locked = False

    return DocumentModel(
        session_id=session.session_id,
        filename=session.filename,
        page_count=len(all_pages),
        pages=all_pages,
        fonts={fid: ef.descriptor for fid, ef in merged_fonts.items()},
        metadata=locals().get("primary_meta") or DocumentModel(session_id="", filename="").metadata,
        warnings=all_warnings,
        locked=False,
        is_signed=is_signed,
        is_restricted=is_restricted,
    )


def _get_session_or_404(session_id: str) -> SessionData:
    try:
        return store.get_session(session_id)
    except KeyError:
        raise HTTPException(status_code=404, detail="Session not found.")


@app.get("/api/health")
def health() -> dict:
    return {
        "ok": True,
        "pymupdf_version": fitz.VersionBind,
        "font_fallbacks_available": len(_FALLBACKS_CACHE),
    }


@app.post("/api/sessions", response_model=DocumentModel)
async def create_session(
    file: UploadFile | None = File(default=None),
    blank: bool = Query(default=False),
    sample: bool = Query(default=False),
) -> DocumentModel:
    if sample:
        pdf_bytes = generate_sample_pdf_bytes()
        filename = "sample-invoice.pdf"
    elif blank:
        pdf_bytes = generate_blank_pdf_bytes()
        filename = "untitled.pdf"
    elif file is not None:
        pdf_bytes = await file.read(MAX_UPLOAD_BYTES + 1)
        _validate_pdf_bytes(pdf_bytes)
        filename = _safe_filename(file.filename)
    else:
        raise HTTPException(status_code=400, detail="Provide a PDF file, ?blank=true, or ?sample=true.")

    try:
        probe = fitz.open(stream=pdf_bytes, filetype="pdf")
        needs_pass = bool(probe.needs_pass)
        probe.close()
    except Exception:
        raise HTTPException(status_code=400, detail="Could not parse uploaded PDF.")

    global _last_sweep_at
    now = time.time()
    if now - _last_sweep_at > 600:
        _last_sweep_at = now
        store.sweep_expired()

    session, _src_id = store.create_session(pdf_bytes, filename, locked=needs_pass)
    if needs_pass:
        return DocumentModel(
            session_id=session.session_id,
            filename=session.filename,
            locked=True,
        )

    try:
        return _build_document_model(session)
    except Exception:
        store.delete_session(session.session_id)
        raise HTTPException(status_code=400, detail="Could not parse uploaded PDF.")


@app.post("/api/sessions/{session_id}/unlock", response_model=DocumentModel)
def unlock_session(session_id: str, payload: SessionUnlockRequest) -> DocumentModel:
    session = _get_session_or_404(session_id)
    if not session.locked:
        return _build_document_model(session)
    src_id = store.get_primary_source_doc_id(session)
    doc = fitz.open(session.source_docs[src_id])
    try:
        if doc.needs_pass and not doc.authenticate(payload.password):
            raise HTTPException(status_code=401, detail="Incorrect PDF password.")
    finally:
        doc.close()

    with session.lock:
        session.password = payload.password
        session.locked = False
    return _build_document_model(session)


@app.get("/api/sessions/{session_id}/document", response_model=DocumentModel)
def get_document(session_id: str) -> DocumentModel:
    session = _get_session_or_404(session_id)
    return _build_document_model(session)


@app.get("/api/sessions/{session_id}/fonts/{font_id}")
def get_font(session_id: str, font_id: str):
    session = _get_session_or_404(session_id)
    ef = session.extracted_fonts.get(font_id)
    if ef is None or ef.binary_path is None or not ef.binary_path.exists():
        raise HTTPException(status_code=404, detail="Font binary not found.")

    fmt = (ef.descriptor.format or "ttf").lower()
    mime_map = {
        "ttf": "font/ttf",
        "otf": "font/otf",
        "woff": "font/woff",
        "woff2": "font/woff2",
    }
    media_type = mime_map.get(fmt, "application/octet-stream")
    return FileResponse(
        path=ef.binary_path,
        media_type=media_type,
        headers={
            "X-Font-Family": quote(ef.descriptor.base_family, safe=" -_."),
            "X-Font-Is-Subset": "true" if ef.descriptor.is_subset else "false",
            "Cache-Control": "private, max-age=3600",
        },
    )


@app.get("/api/sessions/{session_id}/pages/{page_num}/render")
def render_page(
    session_id: str,
    page_num: int,
    dpi: int = Query(default=144, ge=36, le=300),
    annots: bool = Query(default=False),
    source_doc_id: str | None = Query(default=None),
):
    session = _get_session_or_404(session_id)
    if session.locked:
        raise HTTPException(status_code=423, detail="PDF is password-protected.")
    doc = _open_session_doc(session, source_doc_id)
    try:
        if page_num < 0 or page_num >= len(doc):
            raise HTTPException(status_code=404, detail="Page out of range.")
        pix = doc[page_num].get_pixmap(dpi=dpi, alpha=False, annots=annots)
        return Response(content=pix.tobytes("png"), media_type="image/png", headers={"Cache-Control": "private, max-age=300"})
    finally:
        doc.close()


@app.get("/api/sessions/{session_id}/pages/{page_num}/thumbnail")
def render_thumbnail(
    session_id: str,
    page_num: int,
    dpi: int = Query(default=48, ge=24, le=120),
    source_doc_id: str | None = Query(default=None),
):
    session = _get_session_or_404(session_id)
    if session.locked:
        raise HTTPException(status_code=423, detail="PDF is password-protected.")
    doc = _open_session_doc(session, source_doc_id)
    try:
        if page_num < 0 or page_num >= len(doc):
            raise HTTPException(status_code=404, detail="Page out of range.")
        pix = doc[page_num].get_pixmap(dpi=dpi, alpha=False, annots=True)
        return Response(content=pix.tobytes("png"), media_type="image/png", headers={"Cache-Control": "private, max-age=300"})
    finally:
        doc.close()


@app.post("/api/sessions/{session_id}/assets", response_model=AssetResponse)
async def upload_asset(session_id: str, file: UploadFile = File(...)) -> AssetResponse:
    session = _get_session_or_404(session_id)
    if session.locked:
        raise HTTPException(status_code=423, detail="PDF is password-protected.")
    data = await file.read(20 * 1024 * 1024 + 1)
    if len(data) > 20 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="Image exceeds 20 MB limit.")
    try:
        img = Image.open(io.BytesIO(data))
        fmt = (img.format or "").upper()
        if fmt not in ("PNG", "JPEG", "WEBP"):
            raise HTTPException(status_code=400, detail="Only PNG, JPEG, and WebP images are supported.")
        img.load()
        width, height = img.size
        mime_map = {"PNG": "image/png", "JPEG": "image/jpeg", "WEBP": "image/webp"}
        mime_type = mime_map[fmt]
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid image file.")

    meta = store.add_asset(session_id, data, mime_type, width, height)
    return AssetResponse(asset_id=meta.asset_id, width=width, height=height, mime_type=mime_type)


@app.get("/api/sessions/{session_id}/assets/{asset_id}")
def get_asset(session_id: str, asset_id: str):
    session = _get_session_or_404(session_id)
    if session.locked:
        raise HTTPException(status_code=423, detail="PDF is password-protected.")
    try:
        meta = store.get_asset(session_id, asset_id)
    except KeyError:
        raise HTTPException(status_code=404, detail="Asset not found.")
    return FileResponse(path=meta.path, media_type=meta.mime_type)


@app.post("/api/sessions/{session_id}/append", response_model=AppendResponse)
async def append_pdf(session_id: str, file: UploadFile = File(...)) -> AppendResponse:
    session = _get_session_or_404(session_id)
    if session.locked:
        raise HTTPException(status_code=423, detail="PDF is password-protected.")
    pdf_bytes = await file.read(MAX_UPLOAD_BYTES + 1)
    _validate_pdf_bytes(pdf_bytes)

    try:
        doc = fitz.open(stream=pdf_bytes, filetype="pdf")
        if doc.needs_pass:
            doc.close()
            raise HTTPException(status_code=400, detail="Appended PDFs cannot be password-protected.")
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(status_code=400, detail="Could not parse appended PDF.")

    import uuid
    temp_src_id = uuid.uuid4().hex
    try:
        pages, extracted_fonts, _meta, warnings, _flags = parse_document(
            doc, temp_src_id, session.fonts_dir, _FALLBACKS_CACHE
        )
    except Exception:
        raise HTTPException(status_code=400, detail="Could not parse appended PDF.")
    finally:
        doc.close()

    # Only register doc bytes once parsing succeeds cleanly
    doc_path = session.docs_dir / f"{temp_src_id}.pdf"
    doc_path.write_bytes(pdf_bytes)
    with session.lock:
        session.source_docs[temp_src_id] = doc_path
        session.extracted_fonts.update(extracted_fonts)

    return AppendResponse(
        source_doc_id=temp_src_id,
        pages=pages,
        fonts={fid: ef.descriptor for fid, ef in extracted_fonts.items()},
        warnings=warnings,
    )


@app.post("/api/sessions/{session_id}/preview")
def preview_page(session_id: str, payload: PreviewRequest):
    session = _get_session_or_404(session_id)
    if session.locked:
        raise HTTPException(status_code=423, detail="PDF is password-protected.")
    try:
        png_bytes, warnings = render_preview_png(session, payload.page_num, payload.ops, dpi=max(36, min(240, payload.dpi)))
    except IndexError:
        raise HTTPException(status_code=400, detail="Document has no pages.")
    warn_header = json.dumps([w.model_dump() for w in warnings], ensure_ascii=True)
    return Response(
        content=png_bytes,
        media_type="image/png",
        headers={"X-PdfStudio-Warnings": warn_header, "Cache-Control": "no-store"},
    )


@app.post("/api/sessions/{session_id}/export")
def export_pdf(session_id: str, payload: ExportRequest):
    session = _get_session_or_404(session_id)
    if session.locked:
        raise HTTPException(status_code=423, detail="PDF is password-protected.")
    pdf_bytes, warnings = build_edited_pdf(session, payload.ops)
    dl_name = _safe_filename(payload.filename or session.filename)
    ascii_dl = _ascii_header_filename(dl_name)
    warn_header = json.dumps([w.model_dump() for w in warnings], ensure_ascii=True)
    return StreamingResponse(
        io.BytesIO(pdf_bytes),
        media_type="application/pdf",
        headers={
            "Content-Disposition": f"attachment; filename=\"{ascii_dl}\"; filename*=UTF-8''{quote(dl_name)}",
            "X-PdfStudio-Warnings": warn_header,
        },
    )


@app.delete("/api/sessions/{session_id}")
def delete_session(session_id: str) -> dict:
    try:
        store.delete_session(session_id)
    except KeyError:
        raise HTTPException(status_code=404, detail="Session not found.")
    return {"deleted": True}
