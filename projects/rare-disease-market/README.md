# Rare disease market sizing, Canada and US

An interactive, bottom-up market model for three rare diseases: cystic fibrosis, hemophilia A and spinal muscular atrophy.

Page: open `index.html`

## Question

How large is each treatment market once you count patients step by step, and which inputs should be checked first?

## Method

For each country:

    people     = population × prevalence
    diagnosed  = people × diagnosed share
    eligible   = diagnosed × eligible share
    treated    = eligible × treated share
    net price  = list price × (1 - discount)

- TAM: people × net price
- SAM: eligible × net price
- Treated market: treated × net price
- SOM: treated market × the share a new entrant could win

Canadian money is converted to US$ for combined totals. Each input has a low, base and high value. The sensitivity chart moves one input at a time.

Each default is tagged in `data/assumptions.js`:

- **Source**: stated in the cited document
- **Derived**: simple arithmetic on cited figures, shown in the note
- **Assumption**: my judgement, with the reason

## Findings (base case, both countries, US$ per year)

| Disease | People treated | TAM | SAM | Treated market | Low to high | SOM |
|---|---|---|---|---|---|---|
| Cystic fibrosis | 27,740 | 10.11B | 9.37B | 7.37B | 4.89B to 12.16B | 1.11B |
| Hemophilia A | 6,644 | 8.19B | 2.75B | 2.25B | 760M to 7.08B | 338M |
| Spinal muscular atrophy | 7,762 | 2.72B | 2.42B | 2.05B | 933M to 3.46B | 308M |

1. Cystic fibrosis is the largest market here, and about 78% of eligible people are already treated.
2. In hemophilia A, who counts as eligible is a main driver. I count severe disease only.
3. Net price is the number to check next. None of the discounts is sourced.

## Limitations

- Net prices are confidential. Every discount is an assumption.
- All six list prices are cited, but the US hemophilia A and SMA prices date from launch (2017 and 2020). Check today's prices before quoting a total.
- The new entrant share is a placeholder, so SOM is illustrative.
- One price stands in for a whole drug class. One-time SMA gene therapy is treated as a yearly cost, which overstates that market.
- The hemophilia severity share for the US covers types A and B together.
- Canadian treatment rates are weak. The cystic fibrosis figure is from 2022.
- Sources cover different years, and the model has no growth over time.

This is a student project and is not investment or medical advice.

## Files

- `index.html`, `style.css`, `app.js`: the page
- `calc.js`: calculation functions
- `data/assumptions.js`: defaults, ranges, notes and sources
- `test.js`: checks, run with `node test.js`

There is no build step. Open `index.html` directly or serve the folder.
