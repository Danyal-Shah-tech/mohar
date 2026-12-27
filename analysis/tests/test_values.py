from datetime import date, datetime

import pytest

from mohar.values import currency_in, day_comes_first, parse_amount, parse_phone, read_date, settle


@pytest.mark.parametrize(
    ("text", "amount"),
    [
        ("1200", 1200), ("1,200", 1200), ("Rs. 1,20,000/-", 120000), ("PKR 500", 500), ("500 PKR", 500), ("₨90", 90),
        ("$1,234.50", 1234.5), ("1.200,50", 1200.5), ("1 200,50", 1200.5), ("12,50", 12.5), ("1.200.000", 1200000),
        ("(450)", -450), ("-Rs 500", -500), (3.5, 3.5), (0, 0),
    ],
)  # fmt: skip
def test_amounts_people_really_type(text, amount):
    assert parse_amount(text) == pytest.approx(amount)


@pytest.mark.parametrize(
    "text",
    ["", None, "free", "#1001", "INV-33", "0300-1234567", "27 Dec 2026", "12/27/2026", "15%", True, float("nan")],
)
def test_things_that_are_not_money(text):
    assert parse_amount(text) is None


@pytest.mark.parametrize(
    "text",
    [
        "2026-12-05", "2026-12-05T10:00:00Z", "2026/12/5", "2026-12-05 23:59:00 +0500", "5 Dec 2026", "Dec 5, 2026 at 4:05 pm",
        "05-Dec-26", "December 5, 2026", "20261205", 46361, 46361.75, "46361", 1796472000, 1796472000000, datetime(2026, 12, 5, 9),
    ],
)  # fmt: skip
def test_dates_in_every_common_shape(text):
    assert read_date(text, serials=True) == date(2026, 12, 5)


@pytest.mark.parametrize("text", ["", None, "hello", "5 May", "2026-13-40", "31 Feb 2026", 1.5, "1200", 46361])
def test_things_that_are_not_dates(text):
    assert read_date(text) is None


def test_the_whole_column_settles_day_or_month_first():
    assert day_comes_first([(3, 4, 2026), (27, 12, 2026)]) == (True, True)
    assert day_comes_first([(3, 4, 2026), (12, 27, 2026)]) == (False, True)
    in_order = [
        (1, 5, 2026),
        (1, 9, 2026),
        (2, 3, 2026),
        (2, 8, 2026),
        (3, 1, 2026),
    ]  # 5 Jan, 9 Jan, 3 Feb, 8 Feb, 1 Mar
    assert day_comes_first(in_order) == (False, False)
    assert day_comes_first([(5, 1, 2026), (9, 1, 2026), (3, 2, 2026), (8, 2, 2026)]) == (True, False)
    assert day_comes_first([date(2026, 1, 5)]) == (True, True)


def test_settle_uses_the_chosen_order_and_rejects_impossible_dates():
    assert settle((3, 4, 2026), day_first=True) == date(2026, 4, 3)
    assert settle((3, 4, 2026), day_first=False) == date(2026, 3, 4)
    assert settle((27, 12, 2026), day_first=False) is None


@pytest.mark.parametrize(
    "text", ["0300-1234567", "+92 300 1234567", "0092 300 1234567", 3001234567, 3001234567.0, "923001234567"]
)
def test_pakistani_numbers_become_whatsapp_numbers(text):
    assert parse_phone(text) == "923001234567"


def test_other_phones():
    assert parse_phone("+44 7700 900123") == "447700900123"
    assert parse_phone("9876543210") is None  # no country code, so don't guess
    assert parse_phone("") is None


def test_currency():
    assert currency_in(["Total (Rs)", "1200"]) == "PKR"
    assert currency_in(["$12", "$13"]) == "USD"
    assert currency_in(["Orders", "12"]) is None
