import io
import json

import fitz
from fastapi.testclient import TestClient
from PIL import Image

from app import main as main_module
from app.main import app

client = TestClient(app)


def _make_png() -> bytes:
    buf = io.BytesIO()
    Image.new("RGB", (40, 30), (37, 99, 235)).save(buf, format="PNG")
    return buf.getvalue()


def _make_encrypted_pdf(password: str = "secret42") -> bytes:
    doc = fitz.open()
    page = doc.new_page()
    page.insert_text((72, 72), "Protected Content", fontname="helv", fontsize=14)
    data = doc.tobytes(
        encryption=fitz.PDF_ENCRYPT_AES_256,
        user_pw=password,
        owner_pw=password + "_owner",
    )
    doc.close()
    return data


def test_health_and_full_session_lifecycle():
    h = client.get("/api/health")
    assert h.status_code == 200
    assert h.json()["ok"] is True

    # Create sample session
    r = client.post("/api/sessions?sample=true")
    assert r.status_code == 200
    doc_data = r.json()
    sid = doc_data["session_id"]
    assert doc_data["page_count"] == 2
    assert len(doc_data["fonts"]) >= 2

    # Stream one extracted font
    extractable_fid = next(fid for fid, f in doc_data["fonts"].items() if f["extractable"])
    fr = client.get(f"/api/sessions/{sid}/fonts/{extractable_fid}")
    assert fr.status_code == 200
    assert len(fr.content) > 100

    # Render page backdrop and thumbnail
    pr = client.get(f"/api/sessions/{sid}/pages/0/render?dpi=72&annots=false")
    assert pr.status_code == 200 and pr.content.startswith(b"\x89PNG")
    tr = client.get(f"/api/sessions/{sid}/pages/0/thumbnail?dpi=36")
    assert tr.status_code == 200 and tr.content.startswith(b"\x89PNG")

    # Upload and fetch image asset
    ar = client.post(
        f"/api/sessions/{sid}/assets",
        files={"file": ("logo.png", _make_png(), "image/png")},
    )
    assert ar.status_code == 200
    asset_id = ar.json()["asset_id"]
    assert ar.json()["width"] == 40
    af = client.get(f"/api/sessions/{sid}/assets/{asset_id}")
    assert af.status_code == 200 and af.content.startswith(b"\x89PNG")

    # Append a blank PDF
    blank_pdf = fitz.open()
    blank_pdf.new_page()
    blank_bytes = blank_pdf.tobytes()
    blank_pdf.close()
    ap = client.post(
        f"/api/sessions/{sid}/append",
        files={"file": ("extra.pdf", blank_bytes, "application/pdf")},
    )
    assert ap.status_code == 200
    assert len(ap.json()["pages"]) == 1

    # Preview and export
    p0 = doc_data["pages"][0]
    run0 = p0["text_runs"][0]
    manifest = {
        "pages": [
            {
                "page_uid": p0["page_uid"],
                "source_doc_id": p0["source_doc_id"],
                "source_page_index": p0["source_page_index"],
                "width_pt": p0["width_pt"],
                "height_pt": p0["height_pt"],
            }
        ],
        "text_edits": [
            {
                "id": run0["id"],
                "page_uid": p0["page_uid"],
                "original_bbox": run0["bbox"],
                "target_bbox": run0["bbox"],
                "original_text": run0["text"],
                "new_text": "Edited Studio Headline",
                "font_id": run0["font_id"],
                "font_size_pt": run0["font_size_pt"],
                "color_hex": run0["color_hex"],
            }
        ],
    }

    pv = client.post(f"/api/sessions/{sid}/preview", json={"page_num": 0, "ops": manifest, "dpi": 72})
    assert pv.status_code == 200 and pv.content.startswith(b"\x89PNG")

    ex = client.post(f"/api/sessions/{sid}/export", json={"ops": manifest, "filename": "out.pdf"})
    assert ex.status_code == 200
    assert ex.content.startswith(b"%PDF-")
    json.loads(ex.headers["x-pdfstudio-warnings"])
    out_doc = fitz.open(stream=ex.content, filetype="pdf")
    assert "Edited Studio Headline" in out_doc[0].get_text().replace("\xa0", " ")
    out_doc.close()

    # Delete session
    dl = client.delete(f"/api/sessions/{sid}")
    assert dl.status_code == 200
    assert client.get(f"/api/sessions/{sid}/document").status_code == 404


def test_locked_pdf_unlock_flow():
    enc = _make_encrypted_pdf("secret42")
    r = client.post("/api/sessions", files={"file": ("locked.pdf", enc, "application/pdf")})
    assert r.status_code == 200
    data = r.json()
    assert data["locked"] is True
    sid = data["session_id"]

    # Wrong password -> 401
    bad = client.post(f"/api/sessions/{sid}/unlock", json={"password": "wrong"})
    assert bad.status_code == 401

    # Correct password -> unlocked model
    good = client.post(f"/api/sessions/{sid}/unlock", json={"password": "secret42"})
    assert good.status_code == 200
    unlocked = good.json()
    assert unlocked["locked"] is False
    assert unlocked["page_count"] == 1
    assert "Protected Content" in unlocked["pages"][0]["text_runs"][0]["text"]

    client.delete(f"/api/sessions/{sid}")


def test_invalid_and_oversized_uploads_rejected(monkeypatch):
    bad = client.post("/api/sessions", files={"file": ("fake.pdf", b"not a pdf at all", "application/pdf")})
    assert bad.status_code == 400

    monkeypatch.setattr(main_module, "MAX_UPLOAD_BYTES", 32)
    big = client.post("/api/sessions", files={"file": ("big.pdf", b"%PDF-1.4 " + b"x" * 100, "application/pdf")})
    assert big.status_code == 413


def test_unicode_export_filename_does_not_crash():
    r = client.post("/api/sessions?blank=true")
    assert r.status_code == 200
    data = r.json()
    sid = data["session_id"]
    manifest = {"pages": [{"page_uid": data["pages"][0]["page_uid"], "source_doc_id": data["pages"][0]["source_doc_id"], "source_page_index": 0}]}
    ex = client.post(f"/api/sessions/{sid}/export", json={"ops": manifest, "filename": "Report — résumé;最終.pdf"})
    assert ex.status_code == 200
    assert ex.content.startswith(b"%PDF-")
    client.delete(f"/api/sessions/{sid}")
