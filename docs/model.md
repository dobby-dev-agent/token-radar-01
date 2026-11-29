# How radar-3 prices a launch

This note is the design record behind `lib/model.ts`. It states what the model does, what it
refuses to do, and the snapshot figures each choice rests on. All figures below are computed
from the sealed snapshot itself (758 protocols, as of 2026-11-14), so anyone can reproduce
them from `input/snapshot.json` with the same definitions the code uses.

## The one idea

A pre-token protocol has no price. The only honest anchor is what the market already pays,
per dollar of TVL, for live tokens of the same kind. So every row is:

    implied = TVL x peer multiple x growth multiplier x maturity multiplier

with the peer multiple taken from the snapshot's own live protocols. There is no hand-set
base rate and no per-name adjustment anywhere in the pipeline: one function scores all
178 rows, and the dashboard recomputes each row in the page and shows whether it matches
the board.

## Peers, and why exchanges are not peers

A peer is a live protocol in the same category with both a market cap and a TVL on record:
119 such protocols across 33 categories. Exchange (CEX) protocols are excluded, not because
of the number they produce but because of what they are: an exchange token's value rests on
fee income, custody and regulation, not on protocol TVL, so its mcap/TVL ratio measures a
different business.

The exclusion is disclosed with its size. The global median mcap/TVL is 0.2138 across all
128 live protocols with both figures, and 0.2460 across the 119 non-exchange peers: a
+15.1% shift. A reader who disagrees with the exclusion can see exactly what it costs.

## The median, and why not a trimmed mean

Category multiples are medians. The alternative, a 10% trimmed mean, was computed and
rejected: across all live protocols it gives 0.5426, more than double the median, because
the ratio distribution has a long right tail (a handful of tokens trade at 3-12x TVL and
one at 400x). A trimmed mean still lets that tail set the price of every launch in the
category. The median is the typical peer, which is the claim the board actually makes.

## Thin categories: geometric shrinkage

Only 8 categories have five or more live peers. The other 25 are thin, and some are extreme:
Risk Curators has a single peer at 2.975x, Collateral Management a single peer at 12.16x,
Token Locker two peers at a 9.52x median, Prediction Market a single peer at 400.2x. Any
rule that trusts a one-peer median prices a launch off one other protocol's market mood;
any rule that ignores thin categories entirely prices a third of the board off one global
number and says nothing about it.

Radar-3 blends, in proportion to the evidence:

- 5+ peers: the category median stands on its own (basis `category`).
- 1-4 peers: the category median is blended with the global median with weight n/(n+5)
  on the category (basis `shrunk`).
- 0 peers: the global median (basis `global`).

The blend is geometric — taken in log space — because multiples are ratios. In linear
space a 400x single peer would still drag its category to 67x at weight 1/6; in log space
the same peer yields 0.845x, a strong but sane price, and a mild category figure barely
moves. The clamp to [0.05, 3] then binds only true extremes. Every row states which of
the three bases supplied its multiple and how many peers stand behind it.

## Range and confidence, on every row

A point estimate hides the width of its own evidence, so each row also carries the value
the same formula produces at the peer spread's 25th and 75th percentile multiples (shrunk
the same way when the category is thin). Confidence is a direct read of the evidence:
high when a category median rests on 8 or more peers, medium at 3 or more, low below
that. On this snapshot the board splits 64 high, 25 medium and 89 low — the low rows are
priced, but they are labelled as what they are.

## Growth and maturity: corrections, not stories

Seven-day TVL change is clamped to ±50% and weighted 0.4, so one hot or cold week moves a
value by at most a fifth; a protocol that doubles in a week has usually bought that growth
with incentives, and the model declines to capitalise it at face value. Maturity is a step,
not a slope: 0.75 under one year listed, 0.85 at one to two years, 0.93 at two to three,
1.00 at three or more. An unknown listing age is priced as one to two years rather than
punished as zero or rewarded as old.

## What the model does not know

The snapshot has no revenue, no FDV and no token supply, so the multiple is a market-cap
multiple, not a fully-diluted one; a launch with a small float would price differently and
the board cannot see it. Seven days is the only growth window the snapshot carries. The
model's answer to both limits is the same: show the working, show the range, and grade the
confidence — never dress a thin estimate as a thick one.
