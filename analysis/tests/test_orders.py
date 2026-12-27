from datetime import date

import pytest

from mohar.columns import Mapping, guess
from mohar.orders import build_orders
from mohar.problems import FileProblem
from mohar.read import read_table

from .files import SHOPIFY, TODAY, csv_of


def orders_in(data: bytes, day_first: bool | None = None):
    table = read_table(data)
    return build_orders(table, guess(table)[0], TODAY, day_first)


def test_shopify_item_lines_become_one_order_and_refunds_are_left_out():
    orders, people, notes = orders_in(SHOPIFY)
    assert [(o.person, o.day, o.amount) for o in orders] == [
        ("uzma@example.com", date(2026, 12, 21), 1100),
        ("asad@example.com", date(2026, 12, 20), 400),
    ]
    assert people["uzma@example.com"].name == "Uzma Raza"
    assert notes.called_off == 2  # one refunded, one cancelled
    assert notes.currency == "PKR"


def test_item_lines_add_up_but_a_repeated_order_total_counts_once():
    header = "Order ID,Date,Customer,Total"
    items = [f"{n},2026-12-01,Uzma,{100 + i}" for n in range(6) for i in range(2)]
    assert sum(o.amount for o in orders_in(csv_of(header, *items))[0]) == 6 * 201
    repeated = [f"{n},2026-12-01,Uzma,{100 + n}" for n in range(6) for _ in range(2)]
    assert sum(o.amount for o in orders_in(csv_of(header, *repeated))[0]) == 100 + 101 + 102 + 103 + 104 + 105


def test_the_same_person_written_three_ways():
    orders, people, _ = orders_in(
        csv_of("Date,Customer,Total", "2026-12-01,uzma  raza,1", "2026-12-02,UZMA RAZA,1", "2026-12-03,Uzma Raza,1")
    )
    assert {o.person for o in orders} == {"uzma raza"}
    assert people["uzma raza"].name == "Uzma Raza"


def test_two_people_with_one_name_are_kept_apart_by_phone():
    orders, people, _ = orders_in(
        csv_of("Date,Customer,Phone,Total", "2026-12-01,Ali Khan,0300-0000001,1", "2026-12-02,Ali Khan,0300-0000002,1")
    )
    assert len({o.person for o in orders}) == 2
    assert {p.phone for p in people.values()} == {"923000000001", "923000000002"}


def test_walk_in_sales_belong_to_nobody():
    orders, _, notes = orders_in(
        csv_of("Date,Customer,Total", "2026-12-01,Walk-in Customer,500", "2026-12-01,CASH,250", "2026-12-02,Uzma,100")
    )
    assert [o.person for o in orders] == ["uzma"]
    assert (notes.walk_in, notes.walk_in_sales) == (2, 750)


def test_rows_it_cannot_use_are_counted_by_reason():
    _, _, notes = orders_in(
        csv_of(
            "Date,Customer,Total",
            "2026-12-01,Uzma,100",
            "2026-12-02,Uzma,120",
            "2026-12-03,Asad,90",
            ",Asad,5",
            "2026-12-03,,5",
            "2026-12-03,Hina,",
            "2062-12-03,Hina,5",
        )
    )
    assert (notes.rows, notes.no_date, notes.no_customer, notes.no_amount) == (7, 2, 1, 1)


def test_the_owner_can_flip_day_and_month():
    data = csv_of("Date,Customer,Total", "03/04/2026,Uzma,100", "03/04/2026,Asad,120")
    assert orders_in(data)[0][0].day == date(2026, 4, 3)
    assert not orders_in(data)[2].day_first_sure
    assert orders_in(data, day_first=False)[0][0].day == date(2026, 3, 4)


def test_wrong_columns_say_so():
    table = read_table(csv_of("Date,Customer,Total", "2026-12-01,Uzma,100", "2026-12-02,Asad,100"))
    with pytest.raises(FileProblem, match="No orders could be read"):
        build_orders(table, Mapping(customer=1, date=2, amount=0), TODAY)
    with pytest.raises(FileProblem, match="Choose which columns"):
        build_orders(table, Mapping(customer=1), TODAY)
