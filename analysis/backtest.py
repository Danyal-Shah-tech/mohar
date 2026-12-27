"""Do the groups mean anything? Look at a real shop on past dates, then see who came back.

    python backtest.py online-retail.csv

The file is the Online Retail dataset (UCI, CC BY 4.0): a UK gift shop's orders from December 2010 to December 2011.
"""

from __future__ import annotations

import sys
from collections import Counter
from datetime import date, timedelta
from pathlib import Path

from mohar import read
from mohar.columns import guess
from mohar.engine import GROUPS, analyse
from mohar.orders import Order, build_orders

WAIT = 60  # days to come back
DATES = [date(2011, 6, 1), date(2011, 7, 1), date(2011, 8, 1), date(2011, 9, 1), date(2011, 10, 1)]


def came_back(orders: list[Order], on: date) -> tuple[Counter[str], Counter[str]]:
    """Group everyone using only what was known on that day, then count who ordered in the next 60 days."""
    known = [o for o in orders if o.day <= on]
    later = {o.person for o in orders if on < o.day <= on + timedelta(days=WAIT) and o.amount > 0}
    seen, back = Counter(), Counter()
    for customer in analyse(known, on):
        seen[customer.group] += 1
        back[customer.group] += customer.key in later
    return seen, back


def main(path: str) -> None:
    read.MAX_ROWS = 1_000_000  # the limits are for the website, not for this
    table = read.read_table(Path(path).read_bytes())
    orders, people, _ = build_orders(table, guess(table)[0], date.today())
    print(f"{len(people):,} customers, {len(orders):,} orders")
    total_seen, total_back = Counter(), Counter()
    for on in DATES:
        seen, back = came_back(orders, on)
        total_seen += seen
        total_back += back
        print(on, "  ".join(f"{g} {back[g] / seen[g]:.0%} of {seen[g]}" for g in GROUPS if seen[g]))
    print("all dates ", "  ".join(f"{g} {total_back[g] / total_seen[g]:.0%} of {total_seen[g]}" for g in GROUPS))


if __name__ == "__main__":
    main(sys.argv[1])
