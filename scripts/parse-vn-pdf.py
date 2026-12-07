# Parses the official 16th National Assembly roster PDF into a JSON roster.
#
#   python scripts/parse-vn-pdf.py
#
# Requires pdfplumber (`python -m pip install pdfplumber`). The PDF is the
# official list attached to Resolution 232/NQ-HDBCQG of 21 March 2026,
# published by quochoi.vn. The parser reads the table on every page and tracks
# the province heading; it writes scripts/.cache/vn/members-source.json for
# scripts/refresh-vn.mjs.

import json
import os
import re
import urllib.request

import pdfplumber

PDF_URL = (
    "https://quochoi.vn/content/tintuc/Lists/News/Attachments/98964/"
    "Cong%20bo%20Danh%20sach%20chinh%20thuc%20-%20ban%20chuan.pdf"
)
PDF_PATH = "scripts/.cache/misc/vn-16na.pdf"
OUT_PATH = "scripts/.cache/vn/members-source.json"

PROVINCE_RE = re.compile(
    r"^\s*(\d+)\s*[–-]\s*(THÀNH PHỐ|TỈNH)\s+(.+?)\s*$", re.MULTILINE
)
DATE_RE = re.compile(r"^\d{1,2}/\d{1,2}/\d{4}$")


def clean(value):
    if value is None:
        return ""
    return re.sub(r"\s+", " ", value).strip()


def title_case(name):
    # The official PDF prints names in uppercase; Vietnamese title case is
    # readable and preserves the diacritics.
    return name.title()


def main():
    os.makedirs(os.path.dirname(PDF_PATH), exist_ok=True)
    if not os.path.exists(PDF_PATH):
        print("downloading the 16th Assembly roster PDF")
        urllib.request.urlretrieve(PDF_URL, PDF_PATH)

    rows = []
    current_province = None
    with pdfplumber.open(PDF_PATH) as pdf:
        for page in pdf.pages:
            text = page.extract_text() or ""
            headings = [
                clean(match.group(3))
                for match in PROVINCE_RE.finditer(text)
                if len(match.group(3)) > 1
            ]
            if headings:
                current_province = headings[-1]
            for table in page.extract_tables():
                for row in table:
                    if len(row) < 3:
                        continue
                    number = clean(row[0])
                    name = clean(row[1])
                    dob = clean(row[2])
                    if not number.isdigit() or not name or not DATE_RE.match(dob):
                        continue
                    rows.append(
                        {
                            "name": title_case(name),
                            "dob": dob,
                            "provinceUpper": current_province,
                        }
                    )

    if len(rows) != 500:
        raise SystemExit(f"expected 500 deputies, got {len(rows)}")

    os.makedirs(os.path.dirname(OUT_PATH), exist_ok=True)
    with open(OUT_PATH, "w", encoding="utf-8") as handle:
        json.dump(rows, handle, ensure_ascii=False, indent=1)
    print(f"wrote {len(rows)} deputies to {OUT_PATH}")


if __name__ == "__main__":
    main()
