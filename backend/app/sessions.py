from __future__ import annotations

import re
import shutil
import tempfile
import threading
import time
import uuid
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

SAFE_ID_RE = re.compile(r"^[a-f0-9]{16,64}$")
MAX_UPLOAD_BYTES = 50 * 1024 * 1024  # 50 MB


def _validate_id(value: str, label: str = "id") -> str:
    if not SAFE_ID_RE.match(value):
        raise KeyError(f"Invalid {label}: {value!r}")
    return value


@dataclass
class AssetMeta:
    asset_id: str
    path: Path
    mime_type: str
    width: int
    height: int


@dataclass
class SessionData:
    session_id: str
    filename: str
    root_dir: Path
    fonts_dir: Path
    assets_dir: Path
    docs_dir: Path
    created_at: float
    last_accessed: float
    source_docs: dict[str, Path] = field(default_factory=dict)
    assets: dict[str, AssetMeta] = field(default_factory=dict)
    extracted_fonts: dict[str, Any] = field(default_factory=dict)
    locked: bool = False
    password: str | None = None
    lock: threading.RLock = field(default_factory=threading.RLock)


class SessionStore:
    def __init__(self, base_dir: Path | None = None) -> None:
        self.base_dir = base_dir or (Path(tempfile.gettempdir()) / "pdf_studio_sessions")
        self.base_dir.mkdir(parents=True, exist_ok=True)
        self._sessions: dict[str, SessionData] = {}
        self._guard = threading.RLock()

    def create_session(
        self,
        pdf_bytes: bytes | None,
        filename: str,
        *,
        locked: bool = False,
    ) -> tuple[SessionData, str | None]:
        session_id = uuid.uuid4().hex
        root_dir = self.base_dir / session_id
        fonts_dir = root_dir / "fonts"
        assets_dir = root_dir / "assets"
        docs_dir = root_dir / "docs"
        for d in (root_dir, fonts_dir, assets_dir, docs_dir):
            d.mkdir(parents=True, exist_ok=True)

        now = time.time()
        session = SessionData(
            session_id=session_id,
            filename=filename or "document.pdf",
            root_dir=root_dir,
            fonts_dir=fonts_dir,
            assets_dir=assets_dir,
            docs_dir=docs_dir,
            created_at=now,
            last_accessed=now,
            locked=locked,
        )

        source_doc_id: str | None = None
        if pdf_bytes is not None:
            source_doc_id = uuid.uuid4().hex
            doc_path = docs_dir / f"{source_doc_id}.pdf"
            doc_path.write_bytes(pdf_bytes)
            session.source_docs[source_doc_id] = doc_path

        with self._guard:
            self._sessions[session_id] = session
        return session, source_doc_id

    def get_session(self, session_id: str) -> SessionData:
        _validate_id(session_id, "session_id")
        with self._guard:
            session = self._sessions.get(session_id)
            if session is None:
                raise KeyError(f"Session not found: {session_id}")
            session.last_accessed = time.time()
            return session

    def add_source_doc(self, session_id: str, pdf_bytes: bytes) -> str:
        session = self.get_session(session_id)
        source_doc_id = uuid.uuid4().hex
        doc_path = session.docs_dir / f"{source_doc_id}.pdf"
        doc_path.write_bytes(pdf_bytes)
        with session.lock:
            session.source_docs[source_doc_id] = doc_path
        return source_doc_id

    def get_primary_source_doc_id(self, session: SessionData) -> str:
        if not session.source_docs:
            raise KeyError("Session has no source document")
        return next(iter(session.source_docs.keys()))

    def add_asset(
        self,
        session_id: str,
        data: bytes,
        mime_type: str,
        width: int,
        height: int,
    ) -> AssetMeta:
        session = self.get_session(session_id)
        ext_map = {"image/png": ".png", "image/jpeg": ".jpg", "image/webp": ".webp"}
        ext = ext_map.get(mime_type, ".bin")
        asset_id = uuid.uuid4().hex
        path = session.assets_dir / f"{asset_id}{ext}"
        path.write_bytes(data)
        meta = AssetMeta(
            asset_id=asset_id,
            path=path,
            mime_type=mime_type,
            width=width,
            height=height,
        )
        with session.lock:
            session.assets[asset_id] = meta
        return meta

    def get_asset(self, session_id: str, asset_id: str) -> AssetMeta:
        _validate_id(asset_id, "asset_id")
        session = self.get_session(session_id)
        with session.lock:
            meta = session.assets.get(asset_id)
            if meta is None or not meta.path.exists():
                raise KeyError(f"Asset not found: {asset_id}")
            return meta

    def delete_session(self, session_id: str) -> None:
        _validate_id(session_id, "session_id")
        with self._guard:
            session = self._sessions.pop(session_id, None)
        if session is not None and session.root_dir.exists():
            shutil.rmtree(session.root_dir, ignore_errors=True)

    def sweep_expired(self, max_age_seconds: int = 3600) -> int:
        cutoff = time.time() - max_age_seconds
        expired_ids: list[str] = []
        with self._guard:
            for sid, sess in self._sessions.items():
                if sess.last_accessed < cutoff:
                    expired_ids.append(sid)
        for sid in expired_ids:
            self.delete_session(sid)
        return len(expired_ids)
