"""Small order files in the shapes real shops send."""

from __future__ import annotations

import io
from datetime import date

from openpyxl import Workbook

TODAY = date(2026, 12, 28)


def csv_of(*lines: str) -> bytes:
    return "\n".join(lines).encode()


def excel_of(*rows: list) -> bytes:
    book = Workbook()
    for row in rows:
        book.active.append(row)
    out = io.BytesIO()
    book.save(out)
    return out.getvalue()


SIMPLE = csv_of(
    "Date,Customer,Total",
    "2026-12-01,Uzma Raza,1500",
    "2026-12-11,Uzma Raza,900",
    "2026-12-21,Uzma Raza,1100",
    "2026-12-20,Asad Raza,400",
)

SHOPIFY = csv_of(
    "Name,Email,Financial Status,Paid at,Currency,Subtotal,Taxes,Total,Lineitem quantity,Lineitem name,Lineitem price,Billing Name,Phone,Cancelled at",
    "#1003,uzma@example.com,paid,2026-12-21 10:12:03 +0500,PKR,1000,0,1100,1,Karak blend,600,Uzma Raza,,",
    "#1003,uzma@example.com,,,,,,,1,Honey,400,,,",
    "#1002,asad@example.com,paid,2026-12-20 09:00:00 +0500,PKR,400,0,400,1,Honey,400,Asad Raza,,",
    "#1001,uzma@example.com,refunded,2026-12-11 18:00:00 +0500,PKR,900,0,900,1,Tea,900,Uzma Raza,,",
    "#1000,uzma@example.com,paid,2026-12-01 18:00:00 +0500,PKR,1500,0,1500,1,Tea,1500,U. Raza,,2026-12-02 10:00:00 +0500",
)
