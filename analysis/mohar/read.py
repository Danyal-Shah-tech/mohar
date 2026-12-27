"""Open the uploaded file and find its table: CSV, TSV or Excel."""

from __future__ import annotations

import csv
import io
import zipfile
from dataclasses import dataclass
from itertools import islice

from openpyxl import load_workbook

from .problems import FileProblem
from .values import parse_amount, read_date

MAX_ROWS = 100_000
MAX_UNZIPPED = 120_000_000  # a small .xlsx can unpack to gigabytes, so check before opening
LOOK = 15  # exports often start with a title or a date range before the header


@dataclass(frozen=True)
class Table:
    headers: list[str]
    rows: list[list[object]]


def read_table(data: bytes) -> Table:
    if not data.strip():
        raise FileProblem("empty", "This file is empty.")
    if data[:4] == b"PK\x03\x04":
        rows = _read_excel(data)
    elif data[:4] == b"\xd0\xcf\x11\xe0":
        raise FileProblem(
            "old_excel", "This is an old .xls file, or it has a password. Save it as .xlsx or CSV and try again."
        )
    elif data[:4] in (b"%PDF", b"\x89PNG", b"\xff\xd8\xff\xe0"):
        raise FileProblem("not_a_table", "This isn't a spreadsheet. Upload a CSV or Excel file of your orders.")
    else:
        rows = _read_text(data)
    rows = [row for row in rows if any(_filled(cell) for cell in row)]
    if len(rows) < 2:
        raise FileProblem("empty", "There are no orders in this file.")
    if len(rows) > MAX_ROWS:
        raise FileProblem(
            "too_long", f"This file has more than {MAX_ROWS:,} rows. Export a shorter period, such as the last year."
        )
    return _find_header(rows)


def _filled(cell: object) -> bool:
    return cell is not None and str(cell).strip() != ""


def _read_excel(data: bytes) -> list[list[object]]:
    try:
        with zipfile.ZipFile(io.BytesIO(data)) as archive:
            if sum(item.file_size for item in archive.infolist()) > MAX_UNZIPPED:
                raise FileProblem(
                    "too_long", "This Excel file is too large to open. Save the orders sheet as CSV and try again."
                )
        book = load_workbook(io.BytesIO(data), read_only=True, data_only=True)
    except FileProblem:
        raise
    except Exception as error:  # openpyxl raises many kinds of errors for damaged files
        raise FileProblem(
            "broken", "This Excel file couldn't be opened. Save it again as .xlsx or CSV and try once more."
        ) from error
    best: list[list[object]] = []
    for sheet in book.worksheets[:10]:
        sheet.reset_dimensions()  # some exporters write the wrong size, which hides rows
        rows = [list(row) for row in islice(sheet.iter_rows(values_only=True), MAX_ROWS + LOOK)]
        if len(rows) > len(best):
            best = rows
    return best


def _read_text(data: bytes) -> list[list[object]]:
    text = _decode(data)
    first, _, rest = text.partition("\n")
    if first.lower().startswith("sep="):  # Excel writes this line to name the separator
        return list(csv.reader(io.StringIO(rest), delimiter=first.strip()[4:5] or ","))
    return list(csv.reader(io.StringIO(text), delimiter=_separator(text)))


def _decode(data: bytes) -> str:
    if data[:2] in (b"\xff\xfe", b"\xfe\xff"):
        return data.decode("utf-16", errors="replace")
    try:
        return data.decode("utf-8-sig")
    except UnicodeDecodeError:
        return data.decode("cp1252", errors="replace")


def _separator(text: str) -> str:
    """The separator that splits the first lines into the most equal columns."""
    lines = list(islice(io.StringIO(text), 40))

    def score(mark: str) -> tuple[int, int]:
        widths = [len(row) for row in csv.reader(lines, delimiter=mark) if row]
        common = max(set(widths), key=widths.count, default=1)
        return (widths.count(common) if common > 1 else 0, common)

    return max(",;\t|", key=score)


def _find_header(rows: list[list[object]]) -> Table:
    """The header is the first row about as wide as the data that holds only words."""
    width = max(sum(_filled(c) for c in row) for row in rows[: LOOK * 2])
    for i, row in enumerate(rows[:LOOK]):
        cells = [c for c in row if _filled(c)]
        words = [c for c in cells if parse_amount(c) is None and read_date(c) is None]
        if len(cells) >= max(2, width * 0.6) and len(words) == len(cells):
            return _table([str(c).strip() if _filled(c) else "" for c in row], rows[i + 1 :])
    return _table([], rows)


def _table(headers: list[str], rows: list[list[object]]) -> Table:
    if not rows:
        raise FileProblem("empty", "There are no orders in this file.")
    width = max(len(headers), max(len(row) for row in rows[:200]))
    headers = [name or f"Column {i + 1}" for i, name in enumerate(headers + [""] * (width - len(headers)))]
    return Table(headers, [(row + [None] * (width - len(row)))[:width] for row in rows])
