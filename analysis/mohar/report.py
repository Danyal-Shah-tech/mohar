"""The report the web app draws: small enough to send, complete enough to need no second request."""

from __future__ import annotations

from collections import defaultdict
from datetime import date

from .columns import Mapping, guess
from .engine import analyse
from .orders import Notes, Order, Person, build_orders
from .problems import FileProblem
from .read import Table, read_table
from .values import CURRENCIES

STAMPS = 24  # a card has 24 places, so older visits are only counted
MAX_CUSTOMERS = 20_000


def report_for(data: bytes, today: date, columns: Mapping | None = None, day_first: bool | None = None) -> dict:
    """Read a file and return its report, or the columns to choose from when they aren't clear."""
    table = read_table(data)
    guessed, sure = guess(table)
    chosen = columns or guessed
    if columns is None and not sure:
        return {"status": "choose", "columns": _choices(table), "guess": guessed.as_dict()}
    if any(i is not None and not 0 <= i < len(table.headers) for i in chosen.as_dict().values()):
        raise FileProblem("columns", "Those columns aren't in this file. Choose them again.")
    orders, people, notes = build_orders(table, chosen, today, day_first)
    return {
        "status": "ready",
        "report": summarise(orders, people, notes),
        "columns": _choices(table),
        "guess": chosen.as_dict(),
    }


def _choices(table: Table) -> list[dict]:
    choices = []
    for i, name in enumerate(table.headers):
        filled = [str(row[i]).strip() for row in table.rows[:50] if row[i] is not None and str(row[i]).strip()]
        choices.append({"name": name[:80], "samples": [v[:40] for v in dict.fromkeys(filled)][:3]})
    return choices


def summarise(orders: list[Order], people: dict[str, Person], notes: Notes) -> dict:
    as_of = max(o.day for o in orders)
    customers = analyse(orders, as_of)
    if len(customers) > MAX_CUSTOMERS:
        raise FileProblem(
            "too_long", f"This file has more than {MAX_CUSTOMERS:,} customers. Export a shorter period and try again."
        )
    customers.sort(key=lambda c: (-c.spent_year, -c.spent, c.key))
    symbol, word, _ = CURRENCIES.get(notes.currency or "", (None, None, None))
    return {
        "version": 1,
        "asOf": as_of.isoformat(),
        "since": min(o.day for o in orders).isoformat(),
        "currency": {"symbol": symbol, "word": word} if symbol else None,
        "orders": sum(o.amount > 0 for o in orders),
        "sales": round(sum(o.amount for o in orders), 2),
        "customers": [
            {
                "name": people[c.key].name,
                "phone": people[c.key].phone,
                "group": c.group,
                "visits": len(c.visits),
                "days": [(as_of - day).days for day in reversed(c.visits[-STAMPS:])],  # newest first, in days ago
                "gap": c.gap,
                "spent": round(c.spent, 2),
                "year": round(c.spent_year, 2),
            }
            for c in customers
        ],
        "months": _months(orders),
        "notes": {
            "rows": notes.rows,
            "noCustomer": notes.no_customer,
            "noDate": notes.no_date,
            "noAmount": notes.no_amount,
            "calledOff": notes.called_off,
            "walkIn": notes.walk_in,
            "walkInSales": round(notes.walk_in_sales, 2),
            "dayFirst": notes.day_first,
            "dayFirstSure": notes.day_first_sure,
        },
    }


def _months(orders: list[Order]) -> list[dict]:
    """Sales per month from a customer's first order (fresh) and from everyone who came back."""
    months: dict[str, list[float]] = defaultdict(lambda: [0.0, 0.0])
    first = {}
    for order in sorted(orders, key=lambda o: o.day):
        first.setdefault(order.person, order.day)
        months[order.day.strftime("%Y-%m")][order.day != first[order.person]] += order.amount
    return [{"month": m, "fresh": round(a, 2), "back": round(b, 2)} for m, (a, b) in sorted(months.items())]
