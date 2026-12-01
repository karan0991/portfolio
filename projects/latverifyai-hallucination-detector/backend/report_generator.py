"""
PDF report generator
Supports dark and light themes; defaults to dark.
"""

import io
import os
from datetime import datetime
from fpdf import FPDF

_LOGO_PATH = os.path.join(os.path.dirname(__file__), "..", "frontend", "public", "logo.png")

# ── Brand palette helpers ────────────────────────────────────────────────────

class _Colors:
    def __init__(
        self,
        BG, CARD, CARD2,
        PURPLE, WHITE, LIGHT, MUTED,
        GREEN, RED, AMBER,
    ):
        self.BG     = BG
        self.CARD   = CARD
        self.CARD2  = CARD2
        self.PURPLE = PURPLE
        self.WHITE  = WHITE
        self.LIGHT  = LIGHT
        self.MUTED  = MUTED
        self.GREEN  = GREEN
        self.RED    = RED
        self.AMBER  = AMBER


_DARK = _Colors(
    BG     = (10,  10,  22),
    CARD   = (22,  22,  46),
    CARD2  = (28,  26,  55),
    PURPLE = (120, 88,  255),
    WHITE  = (255, 255, 255),
    LIGHT  = (195, 192, 228),
    MUTED  = (110, 106, 155),
    GREEN  = (34,  197, 94),
    RED    = (239, 68,  68),
    AMBER  = (251, 146, 60),
)

_LIGHT_THEME = _Colors(
    BG     = (250, 249, 255),   # faint off-white page background
    CARD   = (232, 228, 252),   # visible lavender card — distinct from BG
    CARD2  = (220, 215, 248),   # darker lavender for claim header rows
    PURPLE = (72,  34,  210),   # deeper purple — better contrast on light
    WHITE  = (15,  10,  40),    # primary text = deep navy (NOT white)
    LIGHT  = (50,  45,  90),    # body / secondary text — dark purple-gray
    MUTED  = (110, 105, 150),   # tertiary / labels — readable mid-tone
    GREEN  = (14,  90,  44),    # deep green — legible on light bg
    RED    = (175, 20,  20),    # deep red — legible on light bg
    AMBER  = (140, 65,  0),     # deep amber — legible on light bg
)


def _safe(text: str) -> str:
    return (
        text
        .replace("—", "--").replace("–", "-")
        .replace("‘", "'").replace("’", "'")
        .replace("“", '"').replace("”", '"')
        .replace("…", "...").replace(" ", " ")
        .encode("latin-1", errors="replace").decode("latin-1")
    )


def _verdict_color(verdict: str, c: _Colors) -> tuple[int, int, int]:
    if verdict == "supported":
        return c.GREEN
    if verdict == "contradicted":
        return c.RED
    return c.AMBER


def _trust_label(confidence: float) -> str:
    if confidence >= 0.82:
        return "Definite"
    if confidence >= 0.63:
        return "Clear"
    if confidence >= 0.44:
        return "Likely"
    if confidence >= 0.25:
        return "Uncertain"
    return "Inconclusive"


class _PDF(FPDF):
    def __init__(self, colors: _Colors):
        super().__init__()
        self._c = colors

    def header(self):
        c = self._c
        self.set_fill_color(*c.BG)
        self.rect(0, 0, 210, 297, "F")
        self.set_fill_color(*c.PURPLE)
        self.rect(0, 0, 210, 1.5, "F")

    def footer(self):
        c = self._c
        self.set_y(-13)
        self.set_font("Helvetica", "", 7)
        self.set_text_color(*c.MUTED)
        self.set_x(10)
        self.cell(95, 5, "LAT-VERIFY  |  Hallucination Detection Report", align="L")
        self.cell(95, 5, f"Page {self.page_no()}", align="R")


def _section_header(pdf: _PDF, title: str, c: _Colors) -> None:
    y = pdf.get_y()
    pdf.set_fill_color(*c.PURPLE)
    pdf.rect(10, y, 3, 6, "F")
    pdf.set_font("Helvetica", "B", 9)
    pdf.set_text_color(*c.WHITE)
    pdf.set_xy(16, y)
    pdf.cell(0, 6, title, ln=True)
    pdf.ln(3)


def generate_pdf(data: dict, theme: str = "dark") -> bytes:
    c = _DARK if theme != "light" else _LIGHT_THEME

    score  = float(data.get("score", 0.0))
    status = str(data.get("status", "Unverified"))
    risk   = round(100.0 - score, 1)
    sc     = c.GREEN if status == "Verified" else (c.AMBER if status == "Partially Verified" else c.RED)

    pdf = _PDF(c)
    pdf.set_auto_page_break(auto=True, margin=18)
    pdf.add_page()

    # ── Brand header — logo on LEFT, big, high-res super-sampled ─────────────
    if os.path.exists(_LOGO_PATH):
        try:
            # For crisp logos in PDF, avoid relying purely on FPDF's internal scaling.
            # Instead, we read the original image, upscale it, and pass it cleanly.
            from PIL import Image
            img = Image.open(_LOGO_PATH).convert("RGBA")
            
            # Crop empty transparent pixels to get true bounds
            alpha = img.split()[-1]
            bbox = alpha.getbbox()
            if bbox:
                img = img.crop(bbox)
                
            orig_w, orig_h = img.size
            aspect = orig_w / orig_h
            
            max_pdf_w = 100.0
            max_pdf_h = 28.0
            
            if aspect > (max_pdf_w / max_pdf_h):
                pdf_w = max_pdf_w
                pdf_h = pdf_w / aspect
            else:
                pdf_h = max_pdf_h
                pdf_w = pdf_h * aspect

            target_px = (int(pdf_w * 4), int(pdf_h * 4))
            
            img = img.resize(
                (target_px[0] * 4, target_px[1] * 4),
                Image.LANCZOS,
            ).resize(target_px, Image.LANCZOS)
            
            buf = io.BytesIO()
            img.save(buf, format="PNG")
            buf.seek(0)
            
            y_offset = 5 + (28 - pdf_h) / 2
            pdf.image(buf, x=10, y=y_offset, w=pdf_w, h=pdf_h)
        except Exception:
            pdf.image(_LOGO_PATH, x=10, y=5, w=120, h=0)

    pdf.set_font("Helvetica", "", 8)
    pdf.set_text_color(*c.MUTED)
    pdf.set_xy(10, 38)
    ts  = datetime.now().strftime("%d %B %Y, %H:%M")
    rid = str(data.get("result_id", "") or "")
    meta = f"Verification Report  |  {ts}" + (f"  |  ID: {rid}" if rid else "")
    pdf.cell(0, 5, _safe(meta))

    # Divider
    pdf.set_draw_color(*c.PURPLE)
    pdf.set_line_width(0.4)
    pdf.line(10, 46, 200, 46)
    pdf.set_y(51)

    # ── Score block ────────────────────────────────────────────────────────
    pdf.set_font("Helvetica", "B", 52)
    pdf.set_text_color(*sc)
    pdf.set_xy(10, 52)
    pdf.cell(75, 26, f"{score:.1f}%")

    # Status pill — text always white regardless of theme
    pill_x, pill_y, pill_w = 13, 80, 60
    pdf.set_fill_color(*sc)
    pdf.rect(pill_x, pill_y, pill_w, 7, "F")
    pdf.set_font("Helvetica", "B", 7)
    pdf.set_text_color(255, 255, 255)
    pdf.set_xy(pill_x, pill_y + 1.5)
    pdf.cell(pill_w, 4, status.upper(), align="C")

    # Progress bar (right side)
    bx, by, bw, bh = 88, 57, 112, 7
    pdf.set_fill_color(*c.CARD)
    pdf.rect(bx, by, bw, bh, "F")
    pdf.set_fill_color(*sc)
    pdf.rect(bx, by, max(1.0, (score / 100.0) * bw), bh, "F")

    pdf.set_font("Helvetica", "", 7)
    pdf.set_text_color(*c.MUTED)
    pdf.set_xy(bx, by + 9)
    pdf.cell(bw, 4, f"Trust Score: {score:.1f}%   |   Hallucination Risk: {risk:.1f}%")
    pdf.set_xy(bx, by + 14)
    pdf.cell(bw, 4, "Verified by: Gemini AI + RAG (Wikipedia / Wikidata)")

    pdf.set_y(92)

    # ── Stats row ─────────────────────────────────────────────────────────
    stats = [
        ("SENTENCES",      data.get("sentence_count", 0)),
        ("TOKENS",         data.get("token_count", 0)),
        ("CLAIMS CHECKED", len(data.get("claims", []))),
    ]
    col_w = 58
    sy = pdf.get_y()
    for i, (label, val) in enumerate(stats):
        cx = 10 + i * (col_w + 3)
        pdf.set_fill_color(*c.CARD)
        pdf.rect(cx, sy, col_w, 15, "F")
        pdf.set_fill_color(*c.PURPLE)
        pdf.rect(cx, sy, 2.5, 15, "F")
        pdf.set_font("Helvetica", "B", 15)
        pdf.set_text_color(*c.WHITE)
        pdf.set_xy(cx + 6, sy + 2)
        pdf.cell(col_w - 10, 7, str(val))
        pdf.set_font("Helvetica", "", 6.5)
        pdf.set_text_color(*c.MUTED)
        pdf.set_xy(cx + 6, sy + 9)
        pdf.cell(col_w - 10, 5, label)
    pdf.set_y(sy + 19)

    # ── Input ─────────────────────────────────────────────────────────────
    _section_header(pdf, "INPUT", c)

    pdf.set_font("Helvetica", "B", 6.5)
    pdf.set_text_color(*c.MUTED)
    pdf.set_x(10)
    pdf.cell(0, 4, "PROMPT", ln=True)
    pdf.set_font("Helvetica", "", 8)
    pdf.set_text_color(*c.LIGHT)
    pdf.set_x(10)
    pdf.multi_cell(190, 4.5, _safe(str(data.get("prompt", ""))[:400]))

    pdf.ln(3)
    pdf.set_font("Helvetica", "B", 6.5)
    pdf.set_text_color(*c.MUTED)
    pdf.set_x(10)
    pdf.cell(0, 4, "ANALYZED TEXT", ln=True)
    pdf.set_font("Helvetica", "", 8)
    pdf.set_text_color(*c.LIGHT)
    pdf.set_x(10)
    pdf.multi_cell(190, 4.5, _safe(str(data.get("generated_text", ""))[:700]))
    pdf.ln(6)

    # ── Claims ────────────────────────────────────────────────────────────
    verification = data.get("verification", [])
    if verification:
        _section_header(pdf, "CLAIM-BY-CLAIM ANALYSIS", c)

        for idx, cv in enumerate(verification, 1):
            verdict    = str(cv.get("verdict", "unverifiable"))
            confidence = float(cv.get("confidence", 0.0))
            claim_text = _safe(str(cv.get("claim", "")))
            disputed   = bool(cv.get("disputed", False))
            ev_src     = _safe(str(cv.get("evidence_source", "") or ""))
            evidence   = _safe(str(cv.get("evidence", "") or ""))
            breakdown  = cv.get("breakdown", [])
            vc = _verdict_color(verdict, c)
            trust = _trust_label(confidence)

            if pdf.get_y() > 252:
                pdf.add_page()

            ry = pdf.get_y()

            # Header row: card + colored left border
            pdf.set_fill_color(*c.CARD2)
            pdf.rect(10, ry, 190, 7, "F")
            pdf.set_fill_color(*vc)
            pdf.rect(10, ry, 3, 7, "F")

            # Verdict badge
            pdf.set_fill_color(*vc)
            pdf.rect(15, ry + 1, 28, 5, "F")
            pdf.set_font("Helvetica", "B", 6)
            pdf.set_text_color(255, 255, 255)
            pdf.set_xy(15, ry + 2)
            pdf.cell(28, 3, verdict.upper(), align="C")

            # Disputed tag
            tag_x = 45
            if disputed:
                pdf.set_fill_color(*c.AMBER)
                pdf.rect(tag_x, ry + 1, 22, 5, "F")
                pdf.set_font("Helvetica", "B", 6)
                pdf.set_text_color(255, 255, 255)
                pdf.set_xy(tag_x, ry + 2)
                pdf.cell(22, 3, "DISPUTED", align="C")
                tag_x += 24

            # Trust label instead of raw percentage
            pdf.set_font("Helvetica", "", 6.5)
            pdf.set_text_color(*c.MUTED)
            pdf.set_xy(tag_x + 2, ry + 2)
            pdf.cell(50, 3, trust)

            # Claim number
            pdf.set_font("Helvetica", "B", 7)
            pdf.set_text_color(*c.MUTED)
            pdf.set_xy(162, ry + 2)
            pdf.cell(36, 3, f"#{idx}", align="R")

            pdf.set_y(ry + 9)

            # Claim text
            pdf.set_font("Helvetica", "B", 8)
            pdf.set_text_color(*c.WHITE)
            pdf.set_x(14)
            pdf.multi_cell(184, 4.5, claim_text)

            # Evidence text
            if evidence:
                pdf.set_font("Helvetica", "", 7)
                pdf.set_text_color(*c.LIGHT)
                pdf.set_x(14)
                pdf.multi_cell(184, 4, f"Evidence: {evidence[:500]}")

            # Source
            if ev_src:
                pdf.set_font("Helvetica", "I", 6.5)
                pdf.set_text_color(*c.MUTED)
                pdf.set_x(14)
                pdf.multi_cell(184, 3.8, f"Source: {ev_src}")

            # Per-verifier breakdown
            if breakdown:
                pdf.ln(1.5)
                for b in breakdown:
                    bv    = str(b.get("verdict", "unverifiable"))
                    bvc   = _verdict_color(bv, c)
                    bconf = float(b.get("confidence", 0))
                    btrust = _trust_label(bconf)
                    bsrc  = _safe(str(b.get("source", "") or ""))

                    pdf.set_x(14)
                    pdf.set_font("Helvetica", "", 6.5)
                    pdf.set_text_color(*c.MUTED)
                    pdf.cell(65, 3.5, _safe(f"  {b.get('verifier', '')}:"))
                    pdf.set_text_color(*bvc)
                    pdf.set_font("Helvetica", "B", 6.5)
                    pdf.cell(35, 3.5, f"{bv.upper()} ({btrust})", ln=True)
                    if bsrc:
                        pdf.set_x(18)
                        pdf.set_font("Helvetica", "I", 6)
                        pdf.set_text_color(*c.MUTED)
                        pdf.cell(0, 3, bsrc, ln=True)

            # Bottom separator
            pdf.ln(2)
            pdf.set_draw_color(*c.CARD2)
            pdf.set_line_width(0.3)
            pdf.line(10, pdf.get_y(), 200, pdf.get_y())
            pdf.ln(4)

    # ── AI Report ─────────────────────────────────────────────────────────
    report_text = _safe(str(data.get("report", "") or ""))
    if report_text:
        if pdf.get_y() > 240:
            pdf.add_page()
        _section_header(pdf, "AI-GENERATED VERIFICATION SUMMARY", c)
        pdf.set_font("Helvetica", "I", 9)
        pdf.set_text_color(*c.LIGHT)
        pdf.set_x(10)
        pdf.multi_cell(190, 5, report_text)

    return bytes(pdf.output())
