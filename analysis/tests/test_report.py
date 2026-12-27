import json
from datetime import date

import pytest

import make_sample
from mohar.columns import Mapping
from mohar.problems import FileProblem
from mohar.report import STAMPS, report_for

from .files import SHOPIFY, SIMPLE, TODAY, csv_of, excel_of


def test_a_small_shop_from_start_to_finish():
    result = report_for(SIMPLE, TODAY)
    report = result["report"]
    assert result["status"] == "ready"
    assert (report["asOf"], report["since"], report["orders"], report["sales"]) == ("2026-12-21", "2026-12-01", 4, 3900)
    uzma = report["customers"][0]
    assert uzma == {
        "name": "Uzma Raza",
        "phone": None,
        "group": "regular",
        "visits": 3,
        "days": [0, 10, 20],
        "gap": 10.0,
        "spent": 3500,
        "year": 3500,
    }
    assert report["months"] == [{"month": "2026-12", "fresh": 1900, "back": 2000}]


def test_excel_and_csv_of_the_same_orders_agree():
    rows = [line.split(",") for line in SIMPLE.decode().split("\n")]
    typed = [rows[0], *([date.fromisoformat(d), name, int(total)] for d, name, total in rows[1:])]
    assert report_for(excel_of(*typed), TODAY)["report"] == report_for(SIMPLE, TODAY)["report"]


def test_shopify_report_shows_rupees():
    assert report_for(SHOPIFY, TODAY)["report"]["currency"] == {"symbol": "Rs", "word": "rupees"}


def test_unclear_columns_come_back_as_a_question_with_samples():
    data = csv_of("A,B,C", "2026-12-01,Uzma,1500", "2026-12-02,Asad,400", "2026-12-03,Uzma,300")
    result = report_for(data, TODAY)
    assert result["status"] == "choose"
    assert result["columns"][1] == {"name": "B", "samples": ["Uzma", "Asad"]}
    answered = report_for(data, TODAY, Mapping(customer=1, date=0, amount=2))
    assert answered["status"] == "ready"


def test_columns_outside_the_file_are_refused():
    with pytest.raises(FileProblem, match="aren't in this file"):
        report_for(SIMPLE, TODAY, Mapping(customer=1, date=0, amount=9))


def test_a_card_never_gets_more_stamps_than_it_has_places():
    rows = [f"2026-{m:02d}-{d:02d},Uzma,10" for m in range(1, 13) for d in (1, 11, 21)]
    [uzma] = report_for(csv_of("Date,Customer,Total", *rows), TODAY)["report"]["customers"]
    assert uzma["visits"] == 36
    assert len(uzma["days"]) == STAMPS
    assert uzma["days"] == sorted(uzma["days"])


def test_the_sample_on_the_site_is_what_an_upload_of_the_sample_file_gives():
    text = make_sample.as_csv(make_sample.make_orders())
    assert (make_sample.WEB / "public" / "sample-orders.csv").read_text(encoding="utf-8") == text
    shown = json.loads((make_sample.WEB / "data" / "sample-report.json").read_text(encoding="utf-8"))
    assert report_for(text.encode(), TODAY)["report"] == shown
