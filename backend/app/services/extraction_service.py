from dataclasses import dataclass
from pathlib import Path
from docx import Document as DocxDocument
import fitz  # PyMuPDF
from PIL import Image

from app.core.config import get_settings
from app.utils.text_processing import clean_extracted_text


@dataclass
class ExtractedPage:
    page_number: int
    text: str
    metadata: dict


@dataclass
class ExtractionResult:
    pages: list[ExtractedPage]
    total_pages: int
    status_note: str


def _optional_ocr_image(pil_image: Image.Image) -> tuple[str, bool]:
    settings = get_settings()
    if not settings.ENABLE_OCR:
        return "", False
    try:
        import pytesseract  # Optional runtime dependency when ENABLE_OCR=true

        if settings.TESSERACT_CMD:
            pytesseract.pytesseract.tesseract_cmd = settings.TESSERACT_CMD
        text = clean_extracted_text(pytesseract.image_to_string(pil_image))
        return text, True
    except Exception:
        return "", False


def extract_document_pages(file_path: Path, file_type: str) -> ExtractionResult:
    ext = file_type.lower()

    if ext == "pdf":
        pages: list[ExtractedPage] = []
        scanned_pages = 0
        with fitz.open(str(file_path)) as doc:
            for idx, page in enumerate(doc, start=1):
                raw = page.get_text("text") or ""
                cleaned = clean_extracted_text(raw)
                is_scanned = len(cleaned) < 20
                ocr_applied = False
                if is_scanned:
                    scanned_pages += 1
                    settings = get_settings()
                    if settings.ENABLE_OCR:
                        pix = page.get_pixmap(dpi=150)
                        pil_img = Image.frombytes("RGB", [pix.width, pix.height], pix.samples)
                        ocr_text, ocr_applied = _optional_ocr_image(pil_img)
                        if ocr_text:
                            cleaned = ocr_text
                pages.append(
                    ExtractedPage(
                        page_number=idx,
                        text=cleaned,
                        metadata={
                            "scanned_or_low_text": is_scanned,
                            "ocr_applied": ocr_applied,
                        },
                    )
                )
        status_note = (
            f"extracted_with_{scanned_pages}_low_text_pages" if scanned_pages else "extracted"
        )
        return ExtractionResult(pages=pages, total_pages=len(pages), status_note=status_note)

    if ext == "docx":
        doc = DocxDocument(str(file_path))
        sections: list[str] = []
        current_block: list[str] = []
        for para in doc.paragraphs:
            txt = clean_extracted_text(para.text)
            if not txt:
                continue
            style_name = para.style.name if para.style else ""
            if style_name.startswith("Heading"):
                if current_block:
                    sections.append("\n".join(current_block))
                    current_block = []
                current_block.append(f"## {txt}")
            else:
                current_block.append(txt)
        if current_block:
            sections.append("\n".join(current_block))

        if not sections:
            sections = [""]

        pages = [
            ExtractedPage(
                page_number=idx,
                text=sec,
                metadata={"structure": "docx_section"},
            )
            for idx, sec in enumerate(sections, start=1)
        ]
        return ExtractionResult(pages=pages, total_pages=len(pages), status_note="extracted")

    if ext == "txt":
        raw_bytes = file_path.read_bytes()
        try:
            decoded = raw_bytes.decode("utf-8")
        except UnicodeDecodeError:
            decoded = raw_bytes.decode("latin-1", errors="replace")
        cleaned = clean_extracted_text(decoded)
        # Split long TXT into ~3000 char virtual pages for consistent citation ranges
        chunk_len = 3000
        slices = [cleaned[i : i + chunk_len] for i in range(0, len(cleaned), chunk_len)] or [""]
        pages = [
            ExtractedPage(page_number=idx, text=part, metadata={"structure": "text_segment"})
            for idx, part in enumerate(slices, start=1)
        ]
        return ExtractionResult(pages=pages, total_pages=len(pages), status_note="extracted")

    if ext in {"png", "jpg", "jpeg"}:
        with Image.open(str(file_path)) as img:
            width, height = img.size
            fmt = img.format or ext.upper()
            ocr_text, ocr_applied = _optional_ocr_image(img)
        pages = [
            ExtractedPage(
                page_number=1,
                text=ocr_text,
                metadata={
                    "width": width,
                    "height": height,
                    "image_format": fmt,
                    "ocr_applied": ocr_applied,
                    "vision_note": "Image stored and validated. No multimodal image interpretation performed unless OCR/vision model is configured.",
                },
            )
        ]
        note = "ocr_extracted" if ocr_applied else "image_validated_no_ocr"
        return ExtractionResult(pages=pages, total_pages=1, status_note=note)

    return ExtractionResult(pages=[], total_pages=0, status_note="unsupported")
