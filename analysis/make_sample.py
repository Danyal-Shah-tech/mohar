"""Make the sample tea shop: an invented order file, then its report through the same code as an upload.

python make_sample.py        # writes ../web/public/sample-orders.csv and ../web/data/sample-report.json
"""

from __future__ import annotations

import csv
import io
import json
import random
from datetime import date, timedelta
from pathlib import Path

from mohar.report import report_for

WEB = Path(__file__).resolve().parent.parent / "web"
START, END = date(2025, 7, 1), date(2026, 12, 27)
FIRST = (
    "Ayesha Bilal Hina Usman Sana Hamza Maryam Ali Zainab Omar Fatima Saad Noor Imran Rabia Kashif Iqra "
    "Asad Mehwish Junaid Amna Faisal Sidra Tariq Komal Waqas Laiba Shoaib Nimra Adeel Hafsa Yasir Areeba "
    "Danish Maham Fahad Sadia Rizwan Anam Zeeshan Bushra Salman Kiran Nabeel Uzma Haris Lubna Owais Saima "
    "Taimoor"
).split()
LAST = (
    "Ahmed Khan Malik Raza Sheikh Iqbal Butt Qureshi Mirza Hussain Aslam Javed Akhtar Farooq Nawaz "
    "Siddiqui Chaudhry Abbasi Mughal Awan"
).split()
ITEMS = [
    ("Kashmiri chai 250 g", 1450), ("Karak blend 500 g", 1890), ("Cardamom pods 100 g", 1250), ("Green tea with mint", 980),
    ("Masala chai tin", 1650), ("Saffron 1 g", 1100), ("Honey 500 g", 2200), ("Tea gift box", 3900),
]  # fmt: skip


def make_orders(seed: int = 11, customers: int = 640) -> list[tuple[date, str, str, int]]:
    """Three kinds of people: some come back like clockwork, some now and then, some once."""
    rng = random.Random(seed)
    names = [f"{a} {b}" for a in FIRST for b in LAST]
    rng.shuffle(names)
    orders = []
    for name in names[:customers]:
        day = START + timedelta(days=int((END - START).days * rng.random() ** 0.8))
        kind = rng.choices(["loyal", "casual", "once"], [0.30, 0.34, 0.36])[0]
        gap = {"loyal": rng.lognormvariate(3.25, 0.33), "casual": rng.lognormvariate(4.2, 0.4), "once": 0}[kind]
        leaves = {"loyal": 0.045, "casual": 0.22, "once": 1}[kind]
        favourite = rng.randrange(len(ITEMS))
        basket = rng.lognormvariate(0, 0.35) * (1.35 if kind == "loyal" else 1)
        while day <= END:
            item, price = ITEMS[favourite if rng.random() < 0.7 else rng.randrange(len(ITEMS))]
            packs = rng.choices([1, 2, 3], [0.62, 0.28, 0.10])[0]
            orders.append((day, name, item, round(price * packs * basket / 10) * 10))
            if rng.random() < leaves:
                break
            day += timedelta(days=max(3, int(rng.lognormvariate(0, 0.28) * gap)))
    return sorted(orders, key=lambda order: order[0])


def as_csv(orders: list[tuple[date, str, str, int]]) -> str:
    out = io.StringIO()
    rows = csv.writer(out, lineterminator="\n")
    rows.writerow(["Order ID", "Order date", "Customer", "Item", "Total (Rs)"])
    for number, (day, name, item, total) in enumerate(orders, 1001):
        rows.writerow([number, day.strftime("%d/%m/%Y"), name, item, f"{total:,}"])
    return out.getvalue()


def main() -> None:
    text = as_csv(make_orders())
    (WEB / "public" / "sample-orders.csv").write_text(text, encoding="utf-8")
    result = report_for(text.encode(), today=END)
    (WEB / "data" / "sample-report.json").write_text(
        json.dumps(result["report"], separators=(",", ":")) + "\n", encoding="utf-8"
    )
    print(f"{len(result['report']['customers'])} customers, {result['report']['orders']:,} orders")


if __name__ == "__main__":
    main()
