export type BBox = [number, number, number, number];

export interface WarningItem {
  code: string;
  message: string;
  page_num?: number | null;
  object_id?: string | null;
}

export interface FontDescriptor {
  font_id: string;
  pdf_name: string;
  base_family: string;
  classification: 'sans' | 'serif' | 'mono';
  is_subset: boolean;
  is_bold: boolean;
  is_italic: boolean;
  extractable: boolean;
  pymupdf_usable: boolean;
  format: string | null;
  fallback_family: string;
  supported_unicode_ranges: [number, number][] | null;
}

export interface TextRun {
  id: string;
  bbox: BBox;
  origin: [number, number];
  text: string;
  is_multiline: boolean;
  font_id: string;
  font_name: string;
  font_size_pt: number;
  color_hex: string;
  bg_fill_hex?: string | null;
  is_bold: boolean;
  is_italic: boolean;
  line_height: number;
  letter_spacing: number;
  align: 'left' | 'center' | 'right';
}

export interface ImageBlock {
  id: string;
  xref: number;
  bbox: BBox;
  width_px: number;
  height_px: number;
}

export interface LinkItem {
  id: string;
  rect: BBox;
  uri?: string | null;
  target_page_index?: number | null;
}

export interface FormField {
  id: string;
  xref: number;
  field_name: string;
  field_type: 'text' | 'checkbox' | 'radio' | 'dropdown' | 'listbox' | 'unknown';
  rect: BBox;
  value: string | boolean | null;
  options: string[];
  export_value?: string | null;
}

export interface AnnotationItem {
  id: string;
  xref: number;
  kind: 'note' | 'highlight' | 'freetext';
  rect: BBox;
  content: string;
  color_hex: string;
}

export interface PageDescriptor {
  page_uid: string;
  source_doc_id: string;
  source_page_index: number;
  width_pt: number;
  height_pt: number;
  rotation: number;
  is_scanned_like: boolean;
  text_runs: TextRun[];
  images: ImageBlock[];
  links: LinkItem[];
  form_fields: FormField[];
  annotations: AnnotationItem[];
}

export interface DocumentMetadata {
  title: string;
  author: string;
  subject: string;
  keywords: string;
}

export interface DocumentModel {
  session_id: string;
  filename: string;
  page_count: number;
  pages: PageDescriptor[];
  fonts: Record<string, FontDescriptor>;
  metadata: DocumentMetadata;
  warnings: WarningItem[];
  locked: boolean;
  is_signed: boolean;
  is_restricted: boolean;
}

export interface PageSpec {
  page_uid: string;
  source_doc_id: string;
  source_page_index: number;
  rotation_delta: number;
  is_blank: boolean;
  width_pt: number;
  height_pt: number;
}

export interface TextEdit {
  id: string;
  page_uid: string;
  original_bbox: BBox;
  target_bbox: BBox;
  original_text: string;
  new_text: string;
  is_multiline: boolean;
  font_id: string | null;
  fallback_family: string | null;
  font_size_pt: number;
  color_hex: string;
  opacity: number;
  is_bold: boolean;
  is_italic: boolean;
  is_underline: boolean;
  align: 'left' | 'center' | 'right';
  line_height: number;
  letter_spacing: number;
  deleted: boolean;
  bg_fill_hex: string | null;
}

export interface TextAddition {
  id: string;
  page_uid: string;
  target_bbox: BBox;
  new_text: string;
  is_multiline: boolean;
  font_id: string | null;
  fallback_family: string | null;
  font_size_pt: number;
  color_hex: string;
  opacity: number;
  is_bold: boolean;
  is_italic: boolean;
  is_underline: boolean;
  align: 'left' | 'center' | 'right';
  line_height: number;
  letter_spacing: number;
}

export interface ImageEdit {
  id: string;
  page_uid: string;
  xref: number;
  original_bbox: BBox;
  target_bbox: BBox;
  replacement_asset_id: string | null;
  deleted: boolean;
  opacity: number;
}

export interface ImageAddition {
  id: string;
  page_uid: string;
  asset_id: string;
  target_bbox: BBox;
  opacity: number;
  rotation: number;
}

export type ShapeKind = 'rect' | 'ellipse' | 'line' | 'arrow' | 'whiteout';

export interface ShapeItem {
  id: string;
  page_uid: string;
  kind: ShapeKind;
  true_redact: boolean;
  bbox?: BBox | null;
  points?: [number, number][] | null;
  stroke_hex: string;
  stroke_width_pt: number;
  fill_hex: string | null;
  opacity: number;
}

export interface FreehandPath {
  points: [number, number][];
}

export interface FreehandItem {
  id: string;
  page_uid: string;
  paths: FreehandPath[];
  stroke_hex: string;
  stroke_width_pt: number;
  opacity: number;
}

export interface LinkEdit {
  id: string;
  page_uid: string;
  original_rect?: BBox | null;
  rect: BBox;
  uri?: string | null;
  target_page_index?: number | null;
  deleted: boolean;
}

export interface FormUpdate {
  id: string;
  page_uid: string;
  xref: number;
  field_name: string;
  field_type: string;
  value: string | boolean | null;
  rect?: BBox | null;
  export_value?: string | null;
}

export interface AnnotationEdit {
  id: string;
  page_uid: string;
  original_xref?: number | null;
  original_rect?: BBox | null;
  original_content?: string | null;
  kind: 'note' | 'highlight' | 'freetext';
  rect: BBox;
  content: string;
  color_hex: string;
  deleted: boolean;
}

export interface MetadataEdit {
  title?: string | null;
  author?: string | null;
  subject?: string | null;
  keywords?: string | null;
}

export interface EditManifest {
  pages: PageSpec[];
  text_edits: TextEdit[];
  text_additions: TextAddition[];
  image_edits: ImageEdit[];
  image_additions: ImageAddition[];
  shapes: ShapeItem[];
  freehand: FreehandItem[];
  links: LinkEdit[];
  form_updates: FormUpdate[];
  annotations: AnnotationEdit[];
  metadata: MetadataEdit | null;
}

export type ActiveTool =
  | 'select'
  | 'text'
  | 'image'
  | 'rect'
  | 'ellipse'
  | 'line'
  | 'arrow'
  | 'draw'
  | 'highlight'
  | 'note'
  | 'whiteout'
  | 'link'
  | 'pan';

export type SelectedObjectKind =
  | 'text_edit'
  | 'text_add'
  | 'image_edit'
  | 'image_add'
  | 'shape'
  | 'freehand'
  | 'annotation'
  | 'link'
  | 'form';

export interface SelectedRef {
  kind: SelectedObjectKind;
  id: string;
  page_uid: string;
}

export interface AssetResponse {
  asset_id: string;
  width: number;
  height: number;
  mime_type: string;
}

export interface AppendResponse {
  source_doc_id: string;
  pages: PageDescriptor[];
  fonts: Record<string, FontDescriptor>;
  warnings: WarningItem[];
}
