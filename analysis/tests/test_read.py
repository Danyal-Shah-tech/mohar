import io
import zipfile
from datetime import datetime

import pytest

from mohar import read
from mohar.problems import FileProblem
from mohar.read import read_table

from .files import csv_of, excel_of


def test_plain_csv():
    table = read_table(csv_of("Date,Customer,Total", "2026-12-01,Uzma,1500"))
    assert table.headers == ["Date", "Customer", "Total"]
    assert table.rows == [["2026-12-01", "Uzma", "1500"]]


@pytest.mark.parametrize("mark", [",", ";", "\t", "|"])
def test_other_separators_and_commas_inside_quotes(mark):
    table = read_table(
        csv_of(mark.join(["Date", "Customer", "Total"]), mark.join(["2026-12-01", '"Raza, Uzma"', '"1,500"']))
    )
    assert table.rows == [["2026-12-01", "Raza, Uzma", "1,500"]]


@pytest.mark.parametrize("encoding", ["utf-8", "utf-8-sig", "utf-16"])
def test_urdu_names_survive_every_encoding(encoding):
    assert read_table("Date,Customer,Total\n2026-12-01,عظمیٰ رضا,1500".encode(encoding)).rows[0][1] == "عظمیٰ رضا"


def test_old_windows_encoding_and_sep_line():
    assert read_table("sep=;\nDate;Customer;Total\n2026-12-01;Zoë;5".encode("cp1252")).rows == [
        ["2026-12-01", "Zoë", "5"]
    ]


def test_title_rows_above_the_header_are_skipped():
    table = read_table(
        csv_of("Sales report", "From 1 Dec to 28 Dec", "", "Date,Customer,Total", "2026-12-01,Uzma,1500", ",,")
    )
    assert table.headers == ["Date", "Customer", "Total"]
    assert len(table.rows) == 1


def test_a_file_without_a_header_keeps_its_first_order():
    table = read_table(csv_of("2026-12-01,Uzma,1500", "2026-12-02,Asad,400"))
    assert table.headers == ["Column 1", "Column 2", "Column 3"]
    assert len(table.rows) == 2


def test_excel_keeps_real_dates_and_uneven_rows():
    table = read_table(
        excel_of(["Date", "Customer", "Total"], [datetime(2026, 12, 1), "Uzma", 1500], [datetime(2026, 12, 2), "Asad"])
    )
    assert table.rows == [[datetime(2026, 12, 1), "Uzma", 1500], [datetime(2026, 12, 2), "Asad", None]]


@pytest.mark.parametrize(
    ("data", "code"),
    [
        (b"", "empty"), (b"\n\n", "empty"), (b"Date,Customer,Total\n", "empty"), (b"%PDF-1.7", "not_a_table"),
        (b"\xd0\xcf\x11\xe0old", "old_excel"), (b"PK\x03\x04broken", "broken"),
    ],
)  # fmt: skip
def test_files_it_cannot_use_get_a_clear_reason(data, code):
    with pytest.raises(FileProblem) as problem:
        read_table(data)
    assert problem.value.code == code


def test_limits(monkeypatch):
    monkeypatch.setattr(read, "MAX_ROWS", 3)
    with pytest.raises(FileProblem, match="more than 3 rows"):
        read_table(csv_of("Date,Customer,Total", *["2026-12-01,Uzma,1500"] * 4))


def test_a_zip_bomb_is_refused_before_it_is_opened(monkeypatch):
    monkeypatch.setattr(read, "MAX_UNZIPPED", 1000)
    out = io.BytesIO()
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as archive:
        archive.writestr("xl/worksheets/sheet1.xml", "0" * 100_000)
    with pytest.raises(FileProblem, match="too large"):
        read_table(out.getvalue())
