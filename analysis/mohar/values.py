"""Turn what people type into spreadsheets into numbers, dates and phone numbers."""

from __future__ import annotations

import re
from datetime import date, datetime, timedelta
from itertools import pairwise

# code: (symbol shown in the app, plural word, how it turns up in files)
CURRENCIES = {
    "PKR": ("Rs", "rupees", ("pkr", "rs", "₨")),
    "INR": ("₹", "rupees", ("inr", "₹")),
    "USD": ("$", "dollars", ("usd", "us$", "$")),
    "GBP": ("£", "pounds", ("gbp", "£")),
    "EUR": ("€", "euros", ("eur", "€")),
    "AED": ("AED", "dirhams", ("aed", "dhs")),
    "SAR": ("SAR", "riyals", ("sar",)),
}
_TOKENS = sorted((t for _, _, names in CURRENCIES.values() for t in names), key=len, reverse=True)
_MONEY = "|".join(re.escape(t) for t in _TOKENS)

_NUMBER = re.compile(r"\d(?:[\d.,' \u00a0\u202f]*\d)?")
_BEFORE = re.compile(rf"[\s(+-]*(?:(?:{_MONEY})\.?)?[\s(+-]*", re.I)
_AFTER = re.compile(rf"[\s)]*(?:/[-=]|-|%)?\s*(?:(?:{_MONEY})\.?)?(?:/[-=])?[\s)]*", re.I)


def parse_amount(value: object) -> float | None:
    """Read "Rs. 1,20,000/-", "(450)", "1.200,50" or a plain number. None if it isn't money."""
    if value is None or isinstance(value, bool):
        return None
    if isinstance(value, int | float):
        return float(value) if value == value else None
    text = str(value).strip()
    found = _NUMBER.search(text)
    if not found:
        return None
    before, after = text[: found.start()], text[found.end() :]
    if not _BEFORE.fullmatch(before) or not _AFTER.fullmatch(after) or after.strip() == "%":
        return None
    digits = re.sub(r"[' \u00a0\u202f]", "", found.group())
    if re.match(r"0\d", digits):  # 0300..., 007: an ID or a phone number, not money
        return None
    amount = _to_float(digits)
    if amount is None:
        return None
    return -amount if "-" in before or "(" in before else amount


def _to_float(digits: str) -> float | None:
    comma, dot = digits.rfind(","), digits.rfind(".")
    if comma >= 0 and dot >= 0:  # whichever comes last is the decimal point
        thousands, point = (",", ".") if dot > comma else (".", ",")
        digits = digits.replace(thousands, "").replace(point, ".")
    elif comma >= 0:  # 1,200 and 1,20,000 are thousands; 12,5 and 12,50 are decimals
        whole = re.fullmatch(r"\d{1,3}(,\d{2,3})*,\d{3}", digits)
        digits = digits.replace(",", "") if whole else digits.replace(",", ".")
    elif digits.count(".") > 1:
        digits = digits.replace(".", "")
    try:
        return float(digits)
    except ValueError:
        return None


def currency_in(texts: list[str]) -> str | None:
    """The currency that shows up most often in these texts, as a code such as PKR."""
    counts = dict.fromkeys(CURRENCIES, 0)
    for text in texts:
        low = text.lower()
        for code, (_, _, names) in CURRENCIES.items():
            if any(re.search(rf"(?<![a-z]){re.escape(name)}(?![a-z])", low) for name in names):
                counts[code] += 1
    best = max(counts, key=lambda code: counts[code])
    return best if counts[best] else None


MONTHS = {
    name: i
    for i, name in enumerate(["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"], 1)
}
_YEAR_FIRST = re.compile(r"(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?!\d)")
_YEAR_LAST = re.compile(r"(\d{1,2})[-/. ](\d{1,2})[-/. ](\d{4}|\d{2})(?!\d)")
EXCEL_DAY_ZERO = date(1899, 12, 30)

# A date, or the three numbers of a date whose first two could be day and month either way round.
Unsure = tuple[int, int, int]


def read_date(value: object, serials: bool = False) -> date | Unsure | None:
    """Read one cell. `serials` also accepts Excel day numbers, Unix times and 20261227."""
    if isinstance(value, datetime):
        return value.date()
    if isinstance(value, date):
        return value
    if value is None or isinstance(value, bool):
        return None
    if isinstance(value, int | float):
        return _from_number(float(value)) if serials else None
    text = str(value).strip()
    if match := _YEAR_FIRST.match(text):
        year, month, day = map(int, match.groups())
        return _date(year, month, day)
    if match := _YEAR_LAST.match(text):
        a, b, year = map(int, match.groups())
        return (a, b, _full_year(year))
    if serials and re.fullmatch(r"\d+(\.\d+)?", text):
        return _from_number(float(text))
    return _from_words(text)


def _date(year: int, month: int, day: int) -> date | None:
    try:
        return date(year, month, day)
    except ValueError:
        return None


def _full_year(year: int) -> int:
    return year if year > 99 else 2000 + year


def _from_number(number: float) -> date | None:
    if 20_000 <= number <= 80_000:
        return EXCEL_DAY_ZERO + timedelta(days=int(number))
    if 19_900_101 <= number <= 21_001_231:
        whole = int(number)
        return _date(whole // 10_000, whole // 100 % 100, whole % 100)
    if number > 1e11:  # milliseconds
        number /= 1000
    if 6e8 <= number <= 4.2e9:
        return date(1970, 1, 1) + timedelta(seconds=number)
    return None


def _from_words(text: str) -> date | None:
    """27 Dec 2026, December 27, 2026 at 4:05 pm, 27-Dec-26."""
    parts = re.findall(r"[A-Za-z]+|\d+", text)
    month = next((MONTHS[p[:3].lower()] for p in parts if p[:3].lower() in MONTHS and p.isalpha()), None)
    numbers = [p for p in parts if p.isdigit()]
    if month is None or len(numbers) < 2:
        return None
    year = next((p for p in numbers if len(p) == 4), None)
    if year is None:
        day, year = numbers[0], numbers[1]
    else:
        day = next((p for p in numbers if len(p) <= 2), "0")
    return _date(_full_year(int(year)), month, int(day))


def settle(value: date | Unsure | None, day_first: bool) -> date | None:
    if isinstance(value, tuple):
        a, b, year = value
        return _date(year, b, a) if day_first else _date(year, a, b)
    return value


def day_comes_first(values: list[date | Unsure | None]) -> tuple[bool, bool]:
    """Is 03/04/2026 the 3rd of April? Look at the whole column. Returns (day first, certain)."""
    unsure = [v for v in values if isinstance(v, tuple)]
    if not unsure:
        return True, True
    if any(a > 12 for a, _, _ in unsure):
        return True, True
    if any(b > 12 for _, b, _ in unsure):
        return False, True
    # Exports are nearly always in date order, so the reading with fewer jumps back is the right one.
    jumps = []
    for day_first in (True, False):
        days = [d for v in values if (d := settle(v, day_first))]
        steps = [(b - a).days for a, b in pairwise(days) if a != b]
        jumps.append(min(sum(s < 0 for s in steps), sum(s > 0 for s in steps)))
    return jumps[0] <= jumps[1], False


def parse_phone(value: object) -> str | None:
    """Digits WhatsApp accepts, with the country code. Pakistani numbers may leave it out."""
    if value is None or isinstance(value, bool):
        return None
    text = str(int(value)) if isinstance(value, float) and value == int(value) else str(value).strip()
    digits = re.sub(r"\D", "", text)
    if digits.startswith("00"):
        text, digits = "+", digits[2:]
    if re.fullmatch(r"0?3\d{9}", digits):  # Excel drops the leading zero of 0300 1234567
        return "92" + digits[-10:]
    if (text.startswith("+") or digits.startswith("92")) and 10 <= len(digits) <= 15:
        return digits
    return None
