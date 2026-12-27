from __future__ import annotations

from typing import Literal
from pydantic import BaseModel, Field

BBox = tuple[float, float, float, float]


class WarningItem(BaseModel):
    code: str
    message: str
    page_num: int | None = None
    object_id: str | None = None


class FontDescriptor(BaseModel):
    font_id: str
    pdf_name: str
    base_family: str
    classification: Literal["sans", "serif", "mono"] = "sans"
    is_subset: bool = False
    is_bold: bool = False
    is_italic: bool = False
    extractable: bool = False
    pymupdf_usable: bool = False
    format: str | None = None
    fallback_family: str = "Arial"
    supported_unicode_ranges: list[list[int]] | None = None


class TextRun(BaseModel):
    id: str
    bbox: BBox
    origin: tuple[float, float]
    text: str
    is_multiline: bool = False
    font_id: str
    font_name: str
    font_size_pt: float
    color_hex: str = "#000000"
    bg_fill_hex: str | None = None
    is_bold: bool = False
    is_italic: bool = False
    line_height: float = 1.2
    letter_spacing: float = 0.0
    align: Literal["left", "center", "right"] = "left"


class ImageBlock(BaseModel):
    id: str
    xref: int
    bbox: BBox
    width_px: int = 0
    height_px: int = 0


class LinkItem(BaseModel):
    id: str
    rect: BBox
    uri: str | None = None
    target_page_index: int | None = None


class FormField(BaseModel):
    id: str
    xref: int
    field_name: str
    field_type: Literal["text", "checkbox", "radio", "dropdown", "listbox", "unknown"]
    rect: BBox
    value: str | bool | None = None
    options: list[str] = Field(default_factory=list)
    export_value: str | None = None


class AnnotationItem(BaseModel):
    id: str
    xref: int
    kind: Literal["note", "highlight", "freetext"]
    rect: BBox
    content: str = ""
    color_hex: str = "#FDE047"


class PageDescriptor(BaseModel):
    page_uid: str
    source_doc_id: str
    source_page_index: int
    width_pt: float
    height_pt: float
    rotation: int = 0
    is_scanned_like: bool = False
    text_runs: list[TextRun] = Field(default_factory=list)
    images: list[ImageBlock] = Field(default_factory=list)
    links: list[LinkItem] = Field(default_factory=list)
    form_fields: list[FormField] = Field(default_factory=list)
    annotations: list[AnnotationItem] = Field(default_factory=list)


class DocumentMetadata(BaseModel):
    title: str = ""
    author: str = ""
    subject: str = ""
    keywords: str = ""


class DocumentModel(BaseModel):
    session_id: str
    filename: str
    page_count: int = 0
    pages: list[PageDescriptor] = Field(default_factory=list)
    fonts: dict[str, FontDescriptor] = Field(default_factory=dict)
    metadata: DocumentMetadata = Field(default_factory=DocumentMetadata)
    warnings: list[WarningItem] = Field(default_factory=list)
    locked: bool = False
    is_signed: bool = False
    is_restricted: bool = False


class SessionUnlockRequest(BaseModel):
    password: str


class PageSpec(BaseModel):
    page_uid: str
    source_doc_id: str
    source_page_index: int
    rotation_delta: int = 0
    is_blank: bool = False
    width_pt: float = 612.0
    height_pt: float = 792.0


class TextEdit(BaseModel):
    id: str
    page_uid: str
    original_bbox: BBox
    target_bbox: BBox
    original_text: str
    new_text: str
    is_multiline: bool = False
    font_id: str | None = None
    fallback_family: str | None = None
    font_size_pt: float
    color_hex: str = "#000000"
    opacity: float = 1.0
    is_bold: bool = False
    is_italic: bool = False
    is_underline: bool = False
    align: Literal["left", "center", "right"] = "left"
    line_height: float = 1.2
    letter_spacing: float = 0.0
    deleted: bool = False
    bg_fill_hex: str | None = None


class TextAddition(BaseModel):
    id: str
    page_uid: str
    target_bbox: BBox
    new_text: str
    is_multiline: bool = True
    font_id: str | None = None
    fallback_family: str | None = None
    font_size_pt: float = 14.0
    color_hex: str = "#000000"
    opacity: float = 1.0
    is_bold: bool = False
    is_italic: bool = False
    is_underline: bool = False
    align: Literal["left", "center", "right"] = "left"
    line_height: float = 1.2
    letter_spacing: float = 0.0


class ImageEdit(BaseModel):
    id: str
    page_uid: str
    xref: int
    original_bbox: BBox
    target_bbox: BBox
    replacement_asset_id: str | None = None
    deleted: bool = False
    opacity: float = 1.0


class ImageAddition(BaseModel):
    id: str
    page_uid: str
    asset_id: str
    target_bbox: BBox
    opacity: float = 1.0
    rotation: int = 0


class ShapeItem(BaseModel):
    id: str
    page_uid: str
    kind: Literal["rect", "ellipse", "line", "arrow", "whiteout"]
    true_redact: bool = False
    bbox: BBox | None = None
    points: list[tuple[float, float]] | None = None
    stroke_hex: str = "#1E293B"
    stroke_width_pt: float = 1.5
    fill_hex: str | None = None
    opacity: float = 1.0


class FreehandPath(BaseModel):
    points: list[tuple[float, float]]


class FreehandItem(BaseModel):
    id: str
    page_uid: str
    paths: list[FreehandPath]
    stroke_hex: str = "#1E293B"
    stroke_width_pt: float = 2.0
    opacity: float = 1.0


class LinkEdit(BaseModel):
    id: str
    page_uid: str
    original_rect: BBox | None = None
    rect: BBox
    uri: str | None = None
    target_page_index: int | None = None
    deleted: bool = False


class FormUpdate(BaseModel):
    id: str
    page_uid: str
    xref: int
    field_name: str
    field_type: str
    value: str | bool | None = None
    rect: BBox | None = None
    export_value: str | None = None


class AnnotationEdit(BaseModel):
    id: str
    page_uid: str
    original_xref: int | None = None
    original_rect: BBox | None = None
    original_content: str | None = None
    kind: Literal["note", "highlight", "freetext"]
    rect: BBox
    content: str = ""
    color_hex: str = "#FDE047"
    deleted: bool = False


class MetadataEdit(BaseModel):
    title: str | None = None
    author: str | None = None
    subject: str | None = None
    keywords: str | None = None


class EditManifest(BaseModel):
    pages: list[PageSpec] = Field(default_factory=list)
    text_edits: list[TextEdit] = Field(default_factory=list)
    text_additions: list[TextAddition] = Field(default_factory=list)
    image_edits: list[ImageEdit] = Field(default_factory=list)
    image_additions: list[ImageAddition] = Field(default_factory=list)
    shapes: list[ShapeItem] = Field(default_factory=list)
    freehand: list[FreehandItem] = Field(default_factory=list)
    links: list[LinkEdit] = Field(default_factory=list)
    form_updates: list[FormUpdate] = Field(default_factory=list)
    annotations: list[AnnotationEdit] = Field(default_factory=list)
    metadata: MetadataEdit | None = None


class PreviewRequest(BaseModel):
    page_num: int = 0
    ops: EditManifest
    dpi: int = 144


class ExportRequest(BaseModel):
    ops: EditManifest
    filename: str | None = None


class AssetResponse(BaseModel):
    asset_id: str
    width: int
    height: int
    mime_type: str


class AppendResponse(BaseModel):
    source_doc_id: str
    pages: list[PageDescriptor]
    fonts: dict[str, FontDescriptor]
    warnings: list[WarningItem] = Field(default_factory=list)
