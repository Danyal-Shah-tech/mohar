from datetime import date, timedelta

import pytest

from mohar.engine import GROUPS, analyse, group_of
from mohar.orders import Order

AS_OF = date(2026, 12, 27)


def visits(person: str, *days_ago: int, amount: float = 100) -> list[Order]:
    return [Order(person, AS_OF - timedelta(days=d), amount) for d in days_ago]


@pytest.mark.parametrize(
    ("quiet", "group"),
    [(0, "regular"), (40, "regular"), (41, "drifting"), (100, "drifting"), (101, "gone")],
)
def test_late_is_judged_against_a_20_day_rhythm(quiet, group):
    assert group_of(visits=10, first_ago=300, quiet=quiet, gap=20) == group


def test_daily_customers_get_two_weeks_before_anyone_worries():
    assert group_of(visits=50, first_ago=60, quiet=14, gap=1) == "regular"
    assert group_of(visits=50, first_ago=60, quiet=15, gap=1) == "drifting"


def test_half_a_year_is_gone_unless_the_rhythm_is_slow():
    assert group_of(visits=5, first_ago=500, quiet=181, gap=45) == "gone"
    assert group_of(visits=5, first_ago=900, quiet=250, gap=100) == "drifting"
    assert group_of(visits=5, first_ago=900, quiet=301, gap=100) == "gone"


def test_people_with_one_or_two_visits():
    assert group_of(visits=1, first_ago=30, quiet=30, gap=None) == "new"
    assert group_of(visits=2, first_ago=200, quiet=5, gap=None) == "occasional"
    assert group_of(visits=1, first_ago=121, quiet=121, gap=None) == "gone"


def test_rhythm_is_the_median_gap_so_one_holiday_does_not_change_it():
    [customer] = analyse(visits("uzma", 0, 10, 20, 90, 100, 110), AS_OF)
    assert customer.gap == 10


def test_two_orders_on_one_day_are_one_visit_and_a_refund_is_none():
    orders = [*visits("uzma", 5, 5, 15), *visits("uzma", 1, amount=-100), *visits("hina", 3, amount=-50)]
    [customer] = analyse(orders, AS_OF)
    assert (len(customer.visits), customer.quiet, customer.spent) == (2, 5, 200)


def test_this_year_leaves_out_older_spending():
    [customer] = analyse(visits("uzma", 10, 364, 365, 400), AS_OF)
    assert (customer.spent, customer.spent_year) == (400, 200)


def test_an_old_export_is_measured_from_its_own_last_day():
    old = [
        Order(o.person, o.day - timedelta(days=1000), o.amount) for o in visits("uzma", 0, 10, 20) + visits("hina", 5)
    ]
    assert {c.key: c.group for c in analyse(old)} == {"uzma": "regular", "hina": "new"}


def test_every_customer_lands_in_exactly_one_known_group():
    everyone = [o for i in range(60) for o in visits(f"c{i}", *range(i, 400, i * 3 + 1))]
    customers = analyse(everyone, AS_OF)
    assert len(customers) == 60
    assert {c.group for c in customers} <= set(GROUPS)
