"""Work out which column holds the customer, the date and the amount."""

from __future__ import annotations

import re
from dataclasses import asdict, dataclass

from .read import Table
from .values import parse_amount, read_date

SAMPLE = 300

# Header names seen in Shopify, WooCommerce, Daraz, Square and hand-made files, best first.
KNOWN = {
    "customer": [
        "customer name", "customer", "client name", "client", "buyer name", "buyer", "billing name", "party name", "party",
        "shipping name", "recipient name", "full name", "billing full name", "account name", "member", "name", "customer id",
        "customer email", "email", "customer unique id", "user id", "customer phone", "phone", "mobile",
    ],
    "date": [
        "order date", "date", "created at", "paid at", "invoice date", "purchase date", "sale date", "sales date",
        "transaction date", "date created", "order purchase timestamp", "bill date", "timestamp", "datetime", "date time", "day",
    ],
    "amount": [
        "total", "order total", "grand total", "total amount", "net total", "amount", "net amount", "total price", "total sales",
        "total paid", "paid amount", "net sales", "order amount", "order value", "bill amount", "sales", "sale", "revenue",
        "line total", "subtotal", "value", "spent", "paid price", "price",
    ],
    "order": [
        "order id", "order", "order number", "order no", "invoice no", "invoice number", "invoice", "bill no", "bill number",
        "receipt no", "receipt number", "receipt", "transaction id", "sale id", "name",
    ],
    "phone": [
        "phone", "phone number", "mobile", "mobile number", "mobile no", "contact", "contact number", "contact no", "whatsapp",
        "customer phone", "billing phone", "shipping phone", "cell",
    ],
    "email": ["email", "customer email", "billing email", "email address"],
    "quantity": ["quantity", "qty", "units", "lineitem quantity"],
    "unit_price": ["unit price", "price", "rate", "item price", "price each"],
    "currency": ["currency", "currency code"],
    "status": ["order status", "status", "financial status", "payment status"],
    "cancelled": ["cancelled at", "canceled at"],
}  # fmt: skip
NOT_THE_TOTAL = re.compile(
    r"\b(tax|vat|gst|discount|shipping|delivery|fee|tip|refund\w*|cost|profit|balance|outstanding|qty|quantity|weight|points)\b"
)


@dataclass(frozen=True)
class Mapping:
    """Column numbers, counted from 0. None means the file has no such column."""

    customer: int | None = None
    date: int | None = None
    amount: int | None = None
    order: int | None = None
    phone: int | None = None
    email: int | None = None
    quantity: int | None = None
    unit_price: int | None = None
    currency: int | None = None
    status: int | None = None
    cancelled: int | None = None

    @property
    def complete(self) -> bool:
        priced = self.amount is not None or (self.quantity is not None and self.unit_price is not None)
        return self.customer is not None and self.date is not None and priced

    def as_dict(self) -> dict[str, int | None]:
        return asdict(self)


@dataclass(frozen=True)
class Profile:
    """What a column's cells look like."""

    name: str
    filled: float
    dates: float
    amounts: float
    distinct: float
    letters: float


def plain(header: str) -> str:
    """InvoiceDate, invoice_date and "Invoice Date:" all become "invoice date"."""
    spaced = re.sub(r"(?<=[a-z0-9])(?=[A-Z])", " ", header)
    return re.sub(r"[^a-z0-9]+", " ", spaced.lower()).strip()


def profile(table: Table, column: int) -> Profile:
    cells = [row[column] for row in table.rows[:SAMPLE]]
    values = [c for c in cells if c is not None and str(c).strip()]
    if not values:
        return Profile(plain(table.headers[column]), 0, 0, 0, 0, 0)
    n = len(values)
    name = plain(table.headers[column])
    serials = any(word in name.split() for word in ("date", "time", "at", "timestamp", "day"))
    return Profile(
        name=name,
        filled=n / len(cells),
        dates=sum(read_date(v, serials) is not None for v in values) / n,
        amounts=sum(parse_amount(v) is not None for v in values) / n,
        distinct=len({str(v).strip().lower() for v in values}) / n,
        letters=sum(bool(re.search(r"[^\W\d_]", str(v))) for v in values) / n,
    )


def _header_score(role: str, name: str) -> int:
    """100 for the best-known name, less for each weaker one, 40 for a partial match."""
    known = KNOWN[role]
    # "Total (PKR)" and "Amount Rs" are still "total" and "amount".
    bare = re.sub(r"\b(pkr|rs|inr|usd|gbp|eur|aed|sar)\b", "", name).strip()
    if bare in known:
        return 100 - known.index(bare)
    if role == "amount" and NOT_THE_TOTAL.search(name):
        return 0
    words = {
        "customer": ("customer", "client", "buyer"),
        "date": ("date",),
        "amount": ("total", "amount", "sales"),
    }.get(role, ())
    if any(word in name.split() for word in words):
        return (
            0
            if role == "customer" and re.search(r"\b(phone|address|city|country|group|type|note|notes)\b", name)
            else 40
        )
    return 0


def _fits(role: str, p: Profile) -> bool:
    if role == "date":
        return p.dates >= 0.6
    if role in ("amount", "quantity", "unit_price"):
        return p.amounts >= 0.6
    return p.filled > 0


def guess(table: Table) -> tuple[Mapping, bool]:
    """The most likely column for each role, and whether the guess is safe to use without asking."""
    profiles = [profile(table, i) for i in range(len(table.headers))]
    found: dict[str, int | None] = {}
    for role in KNOWN:
        scores = [(_header_score(role, p.name) if _fits(role, p) else 0, -i) for i, p in enumerate(profiles)]
        best, where = max(scores)
        found[role] = -where if best else None

    # Shopify calls the order number "Name", so a column can't be both.
    if found["order"] is not None and found["order"] == found["customer"]:
        numbered = profiles[found["order"]].distinct > 0.95 and profiles[found["order"]].letters < 0.5
        found["customer" if numbered else "order"] = None
    sure = all(found[role] is not None for role in ("customer", "date"))
    if found["amount"] is None and None not in (found["quantity"], found["unit_price"]):
        pass  # one line per item: price times quantity
    elif found["amount"] is None or (profiles[found["amount"]].name == "price" and found["quantity"] is not None):
        sure = sure and found["quantity"] is not None and found["unit_price"] is not None
        found["amount"] = None if sure else _by_content(profiles, "amount", found)
    for role in ("customer", "date"):
        if found[role] is None:
            found[role] = _by_content(profiles, role, found)
    mapping = Mapping(**found)
    return mapping, sure and mapping.complete


def _by_content(profiles: list[Profile], role: str, taken: dict[str, int | None]) -> int | None:
    """No header helped, so go by what the cells look like. These guesses are always shown to the owner."""
    used = {i for r, i in taken.items() if i is not None and r in ("customer", "date", "amount", "order")}
    free = [(i, p) for i, p in enumerate(profiles) if i not in used and p.filled >= 0.5]
    if role == "date":
        fits = [i for i, p in free if p.dates >= 0.8]
        return fits[0] if fits else None
    if role == "amount":
        fits = [i for i, p in free if p.amounts >= 0.8 and p.dates < 0.8 and not NOT_THE_TOTAL.search(p.name)]
        return fits[-1] if fits else None  # totals sit at the end of a row
    fits = [i for i, p in free if p.letters >= 0.7 and p.dates < 0.5 and 0.02 < p.distinct < 0.98]
    return max(fits, key=lambda i: profiles[i].distinct) if fits else None
