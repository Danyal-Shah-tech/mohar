<p align="center">
  <img src="docs/logo.svg" alt="Mohar" width="300">
</p>

<p align="center"><strong>Every customer has a stamp card. See whose has gone quiet.</strong></p>

<p align="center"><a href="https://mohar-cards.vercel.app"><strong>Try it: mohar-cards.vercel.app</strong></a></p>

Mohar (مہر) is Urdu for a stamp. Give it a shop's order file and it makes a loyalty card for every customer: an ink stamp for each visit, and a dashed red ring for each visit that should have happened by now. The shop owner sees who to message today, with the message already written in English or Roman Urdu.

![The home page: a stamp card for Uzma Raza with 15 stamps and four missed visits](docs/home.webp)

## What it does

- **Reads the file as it is.** Shopify exports, Excel sheets and hand-made CSVs. It finds the customer, date and amount columns by itself and asks only when it isn't sure.
- **Judges people by their own rhythm.** Three quiet weeks mean a lot for someone who comes every five days and nothing for someone who comes every month.
- **Ends in something to do.** A list of customers to message first, a WhatsApp button, and a CSV to download.
- **Needs no account.** The page opens on an invented tea shop you can click through, and your own file works straight away. An account only saves reports.

![Regulars are 30 of every 100 customers and bring in 62 of every 100 rupees](docs/money.webp)

## How it decides

| Group | Rule |
|---|---|
| Regulars | Three visits or more, and quiet for no longer than twice their usual gap |
| Drifting away | Used to come steadily, now quiet for more than twice their usual gap |
| New | First order in the last 30 days |
| Now and then | One or two visits, the latest within four months |
| Gone | Quiet for five usual gaps or about half a year |

The usual gap is the median number of days between visits, so one long holiday doesn't change it. The code is in [`engine.py`](analysis/mohar/engine.py).

### Does it mean anything?

I ran the rules on a real shop, the [Online Retail dataset](https://archive.ics.uci.edu/dataset/352/online+retail) (a UK gift shop, 4,372 customers), pretending it was the first of June, July, August, September and October 2011. Then I looked at who ordered again within 60 days:

| Group on that day | Customers checked | Came back within 60 days |
|---|---:|---:|
| Regulars | 4,611 | 71% |
| Drifting away | 569 | 59% |
| Now and then | 5,322 | 34% |
| New | 1,182 | 33% |
| Gone | 4,103 | 23% |

Drifting customers do come back less than regulars, but far more often than people who are gone, which makes them the ones worth a message. Someone can be counted on more than one of the five dates. To repeat it, run [`backtest.py`](analysis/backtest.py) on the dataset saved as CSV.

### What a short file can't tell

A file doesn't know who was already a customer before it begins, so returning customers look new in its first months. Cutting the same shop's file short made their share of a month's sales come out 27 points too low with one earlier month to go by, 10 with three and 5 with five. So Mohar says "at least" when a file is short, and compares with last year only when the file goes back five months further.

## What real files look like

These all have tests, because they all happen:

- Amounts such as `Rs. 1,20,000/-`, `1.200,50` and `(450)`
- Dates such as `27/12/2026`, `Dec 27, 2026 at 4:05 pm` and Excel day numbers. When `03/04/2026` could be read two ways, the whole column decides, and the owner can flip it
- One order spread over several item lines, with the total written once, or repeated on every line
- Price and quantity but no total
- Cancelled and refunded orders, and walk-in sales with nobody's name on them
- Two people called Ali Khan with different phone numbers, and one person spelled three ways
- Title rows above the header, semicolons for commas, old Windows encodings, Urdu names

Whatever is left out is counted and shown, never dropped silently.

## How it's built

```mermaid
flowchart LR
  file[Order file] --> api["Analysis service<br>Python, FastAPI"]
  api --> page["Website<br>Next.js, React, TypeScript"]
  page -- saved reports --> db[("Postgres<br>Neon")]
```

- **`analysis/`** reads the file and groups the customers. Plain Python with openpyxl for Excel, no pandas, so it starts fast on a free plan. A file with 100,000 orders takes about a second.
- **`web/`** draws the report. Sign-in is [Better Auth](https://www.better-auth.com), and the styling is plain CSS.
- **`vercel.json`** runs both on one address as two services.

**Your data.** An order file is read in memory and never stored or logged. Saving a report keeps the results only, under your account, and deleting the account deletes them. Files are limited to 4 MB, which is Vercel's limit on a request.

## Run it yourself

You need Python 3.13 and Node 24.

```bash
git clone https://github.com/Danyal-Shah-tech/mohar.git
cd mohar/analysis
python -m venv .venv && source .venv/bin/activate
pip install -r requirements-dev.txt
uvicorn main:app --port 8000
```

In a second terminal:

```bash
cd mohar/web
npm install
npm run dev
```

Then open http://localhost:3000. For accounts, copy `.env.example` to `.env.local`, point `DATABASE_URL` at any Postgres and run `npm run migrate`.

### Tests

```bash
cd analysis && ruff check . && pytest           # 130 tests: parsing, columns, orders, groups, API
cd web && npm run types && npm run lint && npm test
npm run build && npm run e2e                    # a browser on desktop and phone: upload, save, sign out, bad files
```

GitHub runs all of them on every push.

## Limits

- There's no "forgot password" email yet, because sending email needs a domain.
- People who bought before the file begins look new in its first months. The page says so.
- The groups describe what has happened. They don't know about holidays, moves or prices.

## Where it came from

It started as the [RFM notebook](https://github.com/Danyal-Shah-tech/Elevvo-Internship-Tasks/blob/main/RFM_Analysis.ipynb) from my internship. That notebook scored every customer with the same cut-offs and stopped at a chart. I wanted the version a shopkeeper could use.

Built by [Danyal Shah](https://danyal-shah-tech.github.io/). MIT licence. The tea shop and everyone in it are invented.
