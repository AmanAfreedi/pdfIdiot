import time
from pathlib import Path

import pytest

from app.sessions import SessionStore


def test_create_get_and_delete_session(tmp_path: Path):
    store = SessionStore(base_dir=tmp_path)
    session, doc_id = store.create_session(b"%PDF-1.4 test", "hello.pdf")
    assert doc_id is not None
    assert session.source_docs[doc_id].read_bytes() == b"%PDF-1.4 test"

    fetched = store.get_session(session.session_id)
    assert fetched.filename == "hello.pdf"

    store.delete_session(session.session_id)
    assert not session.root_dir.exists()
    with pytest.raises(KeyError):
        store.get_session(session.session_id)


def test_invalid_session_id_rejected(tmp_path: Path):
    store = SessionStore(base_dir=tmp_path)
    with pytest.raises(KeyError):
        store.get_session("../../etc/passwd")


def test_add_source_doc_and_asset(tmp_path: Path):
    store = SessionStore(base_dir=tmp_path)
    session, _ = store.create_session(b"%PDF-1.4 first", "first.pdf")
    extra_id = store.add_source_doc(session.session_id, b"%PDF-1.4 second")
    assert session.source_docs[extra_id].exists()

    meta = store.add_asset(session.session_id, b"\x89PNGdata", "image/png", 100, 50)
    fetched = store.get_asset(session.session_id, meta.asset_id)
    assert fetched.width == 100
    assert fetched.height == 50
    assert fetched.path.read_bytes() == b"\x89PNGdata"


def test_sweep_expired_removes_stale_sessions(tmp_path: Path):
    store = SessionStore(base_dir=tmp_path)
    old_sess, _ = store.create_session(b"%PDF-1.4 old", "old.pdf")
    new_sess, _ = store.create_session(b"%PDF-1.4 new", "new.pdf")
    old_sess.last_accessed = time.time() - 7200

    removed = store.sweep_expired(max_age_seconds=3600)
    assert removed == 1
    assert not old_sess.root_dir.exists()
    assert store.get_session(new_sess.session_id).filename == "new.pdf"
