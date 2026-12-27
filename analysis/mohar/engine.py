"""Sort customers into five groups, each judged against their own rhythm."""

from __future__ import annotations

from collections import defaultdict
from dataclasses import dataclass
from datetime import date, timedelta
from itertools import pairwise
from statistics import median

from .orders import Order

SHORTEST_GAP = 7  # someone who comes daily isn't lost after three days away
NEW_DAYS = 30
RECENT_DAYS = 120
HALF_YEAR = 180

GROUPS = ("regular", "drifting", "new", "occasional", "gone")


@dataclass(frozen=True)
class Customer:
    key: str
    visits: list[date]  # days with an order, oldest first
    spent: float
    spent_year: float
    quiet: int  # days since the last visit
    gap: float | None  # usual days between visits, known after three visits
    group: str


def group_of(visits: int, first_ago: int, quiet: int, gap: float | None) -> str:
    """Regular, drifting, new, occasional or gone.

    >>> group_of(visits=15, first_ago=400, quiet=83, gap=18)
    'drifting'
    >>> group_of(visits=13, first_ago=400, quiet=23, gap=30)
    'regular'
    >>> group_of(visits=1, first_ago=10, quiet=10, gap=None)
    'new'
    """
    if gap is None:
        if first_ago <= NEW_DAYS:
            return "new"
        return "occasional" if quiet <= RECENT_DAYS else "gone"
    late = quiet / max(gap, SHORTEST_GAP)
    if late <= 2:
        return "regular"
    # Five missed visits or half a year, but give slow rhythms at least three.
    if late <= 5 and quiet <= max(HALF_YEAR, 3 * gap):
        return "drifting"
    return "gone"


def analyse(orders: list[Order], as_of: date | None = None) -> list[Customer]:
    """One entry per customer. `as_of` is the last day in the file, so an old export still makes sense."""
    as_of = as_of or max(o.day for o in orders)
    by_person: defaultdict[str, list[Order]] = defaultdict(list)
    for order in orders:
        by_person[order.person].append(order)
    customers = []
    for person, theirs in by_person.items():
        visits = sorted({o.day for o in theirs if o.amount > 0})  # a refund is not a visit
        if not visits:
            continue
        gaps = [(b - a).days for a, b in pairwise(visits)]
        gap = float(median(gaps)) if len(visits) >= 3 else None
        quiet = (as_of - visits[-1]).days
        year_ago = as_of - timedelta(days=365)
        customers.append(
            Customer(
                key=person,
                visits=visits,
                spent=sum(o.amount for o in theirs),
                spent_year=sum(o.amount for o in theirs if o.day > year_ago),
                quiet=quiet,
                gap=gap,
                group=group_of(len(visits), (as_of - visits[0]).days, quiet, gap),
            )
        )
    return customers
