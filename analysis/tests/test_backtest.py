from datetime import date, timedelta

from backtest import came_back
from mohar.orders import Order

ON = date(2026, 6, 1)


def test_groups_use_only_what_was_known_that_day():
    regular = [Order("regular", ON - timedelta(days=d), 1) for d in (0, 10, 20)] + [
        Order("regular", ON + timedelta(days=60), 1)
    ]
    drifting = [Order("drifting", ON - timedelta(days=d), 1) for d in (30, 40, 50)] + [
        Order("drifting", ON + timedelta(days=61), 1)
    ]
    later_only = [Order("not yet a customer", ON + timedelta(days=5), 1)]
    seen, back = came_back(regular + drifting + later_only, ON)
    assert dict(seen) == {"regular": 1, "drifting": 1}
    assert back["regular"] == 1  # on day 60
    assert back["drifting"] == 0  # a day too late
