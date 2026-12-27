import pytest

from mohar.columns import guess, plain
from mohar.read import read_table

from .files import SHOPIFY, csv_of


def names(data: bytes) -> tuple[dict[str, str], bool]:
    table = read_table(data)
    mapping, sure = guess(table)
    return {role: table.headers[i] for role, i in mapping.as_dict().items() if i is not None}, sure


def test_plain():
    assert plain("InvoiceDate") == plain("invoice_date") == plain("Invoice Date:") == "invoice date"


def test_shopify_orders_export():
    found, sure = names(SHOPIFY)
    assert sure
    assert found["customer"] == "Billing Name"
    assert found["order"] == "Name"  # Shopify's order number
    assert (found["date"], found["amount"], found["email"], found["status"]) == (
        "Paid at",
        "Total",
        "Email",
        "Financial Status",
    )


def test_one_line_per_item_uses_price_times_quantity():
    data = csv_of(
        "InvoiceNo,StockCode,Quantity,InvoiceDate,UnitPrice,CustomerID",
        "536365,85123A,6,12/1/2010 8:26,2.55,17850",
        "536366,71053,2,12/13/2010 8:28,3.39,17851",
    )
    found, sure = names(data)
    assert sure
    assert "amount" not in found
    assert (found["quantity"], found["unit_price"], found["customer"]) == ("Quantity", "UnitPrice", "CustomerID")


@pytest.mark.parametrize(
    "header",
    [
        "Bill Date,Party Name,Bill Amount",
        "date,client,amount (pkr)",
        "Created At,Customer Name,Grand Total",
        "DATE,CUSTOMER,TOTAL RS",
    ],
)
def test_hand_made_headers(header):
    found, sure = names(csv_of(header, "01/12/2026,Uzma Raza,1500", "13/12/2026,Asad Raza,400"))
    assert sure
    assert set(found) >= {"customer", "date", "amount"}


def test_tax_and_discount_totals_are_not_sales():
    found, _ = names(
        csv_of(
            "Date,Customer,Total Discount,Total Tax,Net Amount", "2026-12-01,Uzma,10,20,1500", "2026-12-02,Asad,1,2,400"
        )
    )
    assert found["amount"] == "Net Amount"


def test_unclear_headers_are_guessed_but_never_used_without_asking():
    found, sure = names(csv_of("A,B,C,D", "2026-12-01,Uzma,7,1500", "2026-12-02,Asad,3,400", "2026-12-03,Uzma,1,300"))
    assert not sure
    assert (found["date"], found["customer"], found["amount"]) == ("A", "B", "D")


def test_a_column_called_date_that_holds_no_dates_is_ignored():
    found, sure = names(csv_of("Date,Customer,Total,When", "yes,Uzma,1500,2026-12-01", "no,Asad,400,2026-12-02"))
    assert found["date"] == "When"
    assert not sure
