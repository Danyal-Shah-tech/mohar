import json

import pytest
from fastapi.testclient import TestClient

import main

from .files import SIMPLE, csv_of

client = TestClient(main.app, raise_server_exceptions=False)


def upload(data: bytes, name: str = "orders.csv", **form):
    return client.post("/api/analyse", files={"file": (name, data)}, data=form)


def test_upload_answers_with_a_report_that_is_never_cached():
    answer = upload(SIMPLE)
    assert answer.status_code == 200
    assert answer.headers["cache-control"] == "no-store"
    assert answer.json()["report"]["orders"] == 4


def test_waking_the_service():
    assert client.get("/api/analyse").json() == {"ready": True}


def test_choosing_columns_and_flipping_dates():
    data = csv_of("A,B,C", "03/04/2026,Uzma,100", "03/04/2026,Asad,120")
    assert upload(data).json()["status"] == "choose"
    columns = json.dumps({"customer": 1, "date": 0, "amount": 2})
    assert upload(data, columns=columns).json()["report"]["asOf"] == "2026-04-03"
    assert upload(data, columns=columns, day_first="false").json()["report"]["asOf"] == "2026-03-04"


@pytest.mark.parametrize(
    "columns", ["not json", '{"customer": -1}', '{"wrong": 1}', '{"customer": 1, "date": 0, "amount": 99}']
)
def test_bad_columns_are_refused_politely(columns):
    answer = upload(SIMPLE, columns=columns)
    assert answer.status_code == 422
    assert answer.json()["code"] == "columns"


def test_too_big(monkeypatch):
    monkeypatch.setattr(main, "MAX_BYTES", 10)
    assert upload(SIMPLE).json()["code"] == "too_big"


def test_no_file():
    assert client.post("/api/analyse").json()["code"] == "no_file"


def test_a_crash_never_shows_or_logs_customer_data(monkeypatch, caplog):
    def crash(*_args):
        raise ValueError("Uzma Raza, 0300 1234567")

    monkeypatch.setattr(main, "report_for", crash)
    answer = upload(SIMPLE)
    assert answer.status_code == 500
    assert "Uzma" not in answer.text + caplog.text
