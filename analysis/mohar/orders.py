"""Turn table rows into orders that belong to one person each."""

from __future__ import annotations

import re
from collections import Counter, defaultdict
from dataclasses import dataclass, field
from datetime import date, timedelta

from .columns import Mapping
from .problems import FileProblem
from .read import Table
from .values import currency_in, day_comes_first, parse_amount, parse_phone, read_date, settle

# Counter sales have no one behind them to win back.
NOBODY = re.compile(
    r"(walk\s*-?\s*in|cash|counter|guest|retail|unknown|general|misc\w*|n/?a|none|null|nan|-+)(\s+(customer|client|sale|sales|buyer))?"
)
CALLED_OFF = re.compile(r"\b(cancell?ed|refunded|voided|failed|returned|rejected|expired)\b", re.I)


@dataclass(frozen=True)
class Order:
    person: str
    day: date
    amount: float


@dataclass
class Person:
    name: str
    phone: str | None = None


@dataclass
class Notes:
    """What the owner should know about how the file was read."""

    rows: int = 0
    no_customer: int = 0
    no_date: int = 0
    no_amount: int = 0
    called_off: int = 0
    walk_in: int = 0
    walk_in_sales: float = 0
    day_first: bool = True
    day_first_sure: bool = True
    currency: str | None = None


@dataclass
class _Lines:
    """The rows of one order."""

    person: str | None = None
    day: date | None = None
    amounts: list[float] = field(default_factory=list)


def build_orders(
    table: Table, columns: Mapping, today: date, day_first: bool | None = None
) -> tuple[list[Order], dict[str, Person], Notes]:
    if not columns.complete:
        raise FileProblem("columns", "Choose which columns hold the customer, the date and the amount.")
    notes = Notes(rows=len(table.rows))
    raw_days = [read_date(row[columns.date], serials=True) for row in table.rows]
    guessed, sure = day_comes_first(raw_days)
    notes.day_first = guessed if day_first is None else day_first
    notes.day_first_sure = sure
    notes.currency = _currency(table, columns)

    people: dict[str, Person] = {}
    lines: dict[object, _Lines] = defaultdict(_Lines)
    for number, row in enumerate(table.rows):
        if _called_off(row, columns):
            notes.called_off += 1
            continue
        order_id = str(row[columns.order] or "").strip() if columns.order is not None else ""
        order = lines[order_id or number]
        order.person = order.person or _person(row, columns, people)
        order.day = order.day or _sensible(settle(raw_days[number], notes.day_first), today)
        if (amount := _amount(row, columns)) is not None:
            order.amounts.append(amount)

    once = _total_repeats(lines.values())
    orders = []
    for order in lines.values():
        amount = (order.amounts[0] if once else sum(order.amounts)) if order.amounts else None
        if order.person == "":
            notes.walk_in += 1
            notes.walk_in_sales += amount or 0
        elif order.person is None:
            notes.no_customer += 1
        elif order.day is None:
            notes.no_date += 1
        elif amount is None:
            notes.no_amount += 1
        else:
            orders.append(Order(order.person, order.day, amount))
    if not any(o.amount > 0 for o in orders):
        raise FileProblem(
            "no_orders",
            "No orders could be read with these columns. Check which column holds the customer, the date and the amount.",
        )
    return orders, people, notes


def _text(row: list[object], column: int | None) -> str:
    if column is None or row[column] is None:
        return ""
    value = row[column]
    if isinstance(value, float) and value == int(value):  # customer number 17850.0
        value = int(value)
    return re.sub(r"\s+", " ", str(value)).strip()


def _person(row: list[object], columns: Mapping, people: dict[str, Person]) -> str | None:
    """A key for the person: their email or phone if there is one, since names repeat. "" means nobody."""
    name, email = _text(row, columns.customer), _text(row, columns.email).lower()
    phone = parse_phone(row[columns.phone]) if columns.phone is not None else None
    if not name and not email and not phone:
        return None
    if NOBODY.fullmatch(name.lower()) and not email and not phone:
        return ""
    key = email or phone or name.casefold()
    person = people.setdefault(key, Person(name or email or f"+{phone}", phone))
    person.name = name or person.name  # keep the latest spelling
    person.phone = phone or person.phone
    return key


def _amount(row: list[object], columns: Mapping) -> float | None:
    if columns.amount is not None:
        return parse_amount(row[columns.amount])
    quantity, price = parse_amount(row[columns.quantity]), parse_amount(row[columns.unit_price])
    return None if quantity is None or price is None else quantity * price


def _sensible(day: date | None, today: date) -> date | None:
    return day if day and date(1990, 1, 1) <= day <= today + timedelta(days=1) else None


def _called_off(row: list[object], columns: Mapping) -> bool:
    return bool(_text(row, columns.cancelled)) or bool(CALLED_OFF.search(_text(row, columns.status)))


def _total_repeats(orders) -> bool:
    """Some exports repeat the order total on every item line. Adding those up would double the sales."""
    many = [o.amounts for o in orders if len(o.amounts) > 1]
    return len(many) >= 5 and sum(len(set(a)) == 1 for a in many) / len(many) >= 0.95


def _currency(table: Table, columns: Mapping) -> str | None:
    rows = table.rows[:200]
    texts = [_text(row, columns.currency) for row in rows] if columns.currency is not None else []
    priced = columns.amount if columns.amount is not None else columns.unit_price
    texts += [table.headers[priced]] + [_text(row, priced) for row in rows if isinstance(row[priced], str)]
    return currency_in(texts)


def merge_days(orders: list[Order]) -> dict[str, Counter[date]]:
    """Amount per person per day. Two orders on one day are one visit."""
    days: dict[str, Counter[date]] = defaultdict(Counter)
    for order in orders:
        days[order.person][order.day] += order.amount
    return days
