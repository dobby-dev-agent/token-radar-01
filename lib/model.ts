// The token radar's model: one snapshot of the protocol universe in, one ranked board out.
//
// The board covers every slug in the snapshot's watchlist (the floor, never a ceiling) and adds
// pre-token protocols below the watchlist floor: the early rows the radar exists to find. A protocol
// is pre-token when its index entry records no token (no market cap, no CoinGecko id, no symbol);
// the snapshot's live-token protocols are kept apart and shown as the market's own values, never
// mixed into the ranked board.
//
// Implied value (model radar-3) follows only from the snapshot's own figures. The base is not a
// flat constant: it is the multiple the market already pays for the same kind of protocol, shrunk
// toward the market-wide median when the category's own evidence is thin.
//
//   peers       = the snapshot's live-token protocols in the same category (mcap and TVL both
//                 present, CEX excluded: an exchange token is not a protocol token), each with
//                 ratio mcap / TVL
//   Mc          = the category's median ratio; Mg = the median ratio across every live protocol
//   multiple    = Mc when the category has at least FULL_PEERS peers;
//                 a geometric blend of Mc and Mg weighted n/(n+SHRINK_K) when it has some but
//                 fewer (multiples are ratios, so the blend is in log space: an extreme figure
//                 from one or two peers is pulled in far harder than a mild one); Mg when it
//                 has none; clamped to [MULTIPLE_MIN, MULTIPLE_MAX] either way
//   range       = the same shrinkage applied to the category's P25 and P75 ratios, so every row
//                 carries the spread of its own evidence, not a single point dressed as fact
//   growthMult  = 1 + clamp(change_7d, -50, 50)/100 x 0.4, so one hot or cold week moves a value
//                 by at most a fifth: a correction, never the story
//   maturity    = a step, not a slope: under a year 0.75, one to two years 0.85, two to three
//                 0.93, three or more 1.00; an unknown age is priced as one to two years
//   implied     = max(1, round(tvl_usd x multiple x growthMult x maturity))
//   confidence  = high when a category median rests on 8+ peers, medium on 3+, low below that
//
// Every figure a row's value rests on (its multiple, its peer count, how the multiple was
// supplied, the peers themselves, and the range) is written to data.js, so the dashboard shows
// the working for every number. No protocol name is ever special-cased: the same function
// scores every row.

/** The snapshot's protocol entry: exactly the ten fields the sealed input carries. */
export interface SnapshotProtocol {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
}

/** The whole snapshot document. */
export interface Snapshot {
  as_of: string;
  source: string;
  floor_usd: number;
  protocols: SnapshotProtocol[];
  watchlist: string[];
}

/** The model's constants, as the dashboard states them. */
export interface ModelConstants {
  /** The multiple never goes below this, however cheap the category's tokens trade. */
  multiple_min: number;
  /** The multiple never goes above this, however rich the category's tokens trade. */
  multiple_max: number;
  /** A category needs at least this many live peers before its median is used unshrunk. */
  full_peers: number;
  /** Shrinkage strength: a category median is blended with the global median as n/(n+k). */
  shrink_k: number;
  /** How much of a week's TVL move the value absorbs (the rest is noise until it persists). */
  growth_weight: number;
  growth_floor: number;
  growth_cap: number;
  /** An unlisted age is priced as this many days: the one-to-two-year maturity step. */
  unknown_age_days: number;
}

export const MODEL: ModelConstants = {
  multiple_min: 0.05,
  multiple_max: 3,
  full_peers: 5,
  shrink_k: 5,
  growth_weight: 0.4,
  growth_floor: -50,
  growth_cap: 50,
  unknown_age_days: 550,
};

/** The maturity steps: [at least this many days listed, the multiplier]. Checked in order. */
export const MATURITY_STEPS: ReadonlyArray<readonly [number, number]> = [
  [1095, 1.0],
  [730, 0.93],
  [365, 0.85],
  [0, 0.75],
];

/** The model's version label: the dashboard names it and the rules quote it. */
export const MODEL_VERSION = 'radar-3';

/** How many pre-token protocols below the watchlist floor the early radar carries, by TVL. */
export const EARLY_ROWS = 160;

/** How many live-token protocols the Live token view carries, by market cap. */
export const LIVE_ROWS = 24;

/** How many peers per category data.js carries for the detail view's median table. */
export const PEERS_SHOWN = 10;

/** A farm step: the action, what it costs, and how long it takes. */
export interface FarmStep {
  text: string;
  cost: string;
  time: string;
}

/** One row of board.json: the ranked board's row. */
export interface BoardRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
  token_status: 'pre-token';
  age_days: number | null;
  implied_value_usd: number;
  model: {
    /** The multiple this row's implied value actually used, after any shrinkage. */
    base_multiple: number;
    growth_pct: number;
    growth_multiplier: number;
    maturity_multiplier: number;
    age_days: number | null;
  };
  farm_steps: string[];
}

/** How a row's multiple was supplied: its own category, a shrunk blend, or the global median. */
export type MultipleBasis = 'category' | 'shrunk' | 'global';

/** How much evidence stands behind a row's multiple. */
export type Confidence = 'high' | 'medium' | 'low';

/** The dashboard's compact view of one row, with farm plans generated in the page. */
export interface RadarRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  age_days: number | null;
  implied_value_usd: number;
  /** The peer multiple this row used, and the evidence behind it. */
  peer_multiple: number;
  peer_count: number;
  peer_basis: MultipleBasis;
  growth_multiplier: number;
  maturity_multiplier: number;
  /** The implied value at the peer spread's P25 and P75: the row's own evidence range. */
  implied_low_usd: number;
  implied_high_usd: number;
  confidence: Confidence;
}

/** A live-token protocol: it already trades, so the board shows the market's own value, not a model's. */
export interface LiveRow {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  mcap_usd: number | null;
  change_7d: number | null;
}

/** One live peer behind a category's multiple: its name and the figures its ratio came from. */
export interface PeerInfo {
  name: string;
  tvl_usd: number;
  mcap_usd: number;
  ratio: number;
}

/** One category's multiple, as the dashboard's model panel states it. */
export interface MultipleInfo {
  category: string;
  multiple: number;
  peer_count: number;
  basis: MultipleBasis;
}

/** Everything the dashboard needs: the board, the live set, and the model it runs. */
export interface RadarData {
  as_of: string;
  source: string;
  floor_usd: number;
  model: ModelConstants;
  model_version: string;
  watchlist_size: number;
  board_size: number;
  early_size: number;
  live_size: number;
  /** The global fallback multiple and how many live protocols it medians. */
  global_multiple: number;
  global_peer_count: number;
  /** Every category that appears on the board, with the multiple its rows used. */
  multiples: MultipleInfo[];
  /** The peers behind each board category's multiple (absent for a global-basis category). */
  peers: Record<string, PeerInfo[]>;
  rows: RadarRow[];
  live: LiveRow[];
}

/** Why the snapshot is not one this model can score. */
export class SnapshotError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SnapshotError';
  }
}

const DAY_MS = 86_400_000;

/** A finite number, else `fallback`. */
function finite(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

/** A whole day count from `from` to `to`, clamped at zero; null when either date is absent or bad. */
export function ageDays(asOf: string, listedAt: string | null): number | null {
  if (listedAt === null) return null;
  const a = Date.parse(`${asOf}T00:00:00Z`);
  const b = Date.parse(`${listedAt}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return Math.max(0, Math.floor((a - b) / DAY_MS));
}

const round4 = (n: number): number => Math.round(n * 1e4) / 1e4;

/** The median of a non-empty list of numbers. */
function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

/** The q-quantile of a non-empty list, linear interpolation between closest ranks. */
function quantile(values: number[], q: number): number {
  const sorted = [...values].sort((a, b) => a - b);
  if (sorted.length === 1) return sorted[0]!;
  const at = (sorted.length - 1) * q;
  const lo = Math.floor(at);
  const hi = Math.ceil(at);
  return sorted[lo]! + (sorted[hi]! - sorted[lo]!) * (at - lo);
}

/** A live protocol that can stand as a valuation peer: it trades, it has TVL, it is not an exchange. */
function isPeer(p: SnapshotProtocol): boolean {
  return p.mcap_usd !== null && p.mcap_usd > 0 && p.tvl_usd > 0 && p.category !== 'CEX';
}

/** The multiple one protocol gets, the peers behind it, and how the median supplied it. */
export interface Multiple {
  multiple: number;
  peer_count: number;
  basis: MultipleBasis;
  /** The multiples at the peer spread's P25 and P75, shrunk the same way as `multiple`. */
  low_multiple: number;
  high_multiple: number;
}

/** Blend a category figure with the global one, geometrically: multiples are ratios, so the
 *  blend is taken in log space with weight n/(n+k) on the category. An extreme category figure
 *  drawn from one or two peers is pulled in far harder than a mild one. */
function shrink(categoryValue: number, globalValue: number, n: number, k: number): number {
  const w = n / (n + k);
  return Math.exp(w * Math.log(categoryValue) + (1 - w) * Math.log(globalValue));
}

/**
 * The peer multiples of a whole snapshot, worked out once: each category's live peers, their
 * median mcap/TVL ratio and their P25/P75 spread, and the same figures across every peer.
 * A category with at least MODEL.full_peers peers stands on its own median; below that its
 * median is shrunk toward the global one in proportion to how thin its evidence is, and its
 * rows say so; with no peers at all it takes the global median outright.
 */
export function peerMultiples(snapshot: Snapshot, model: ModelConstants = MODEL): {
  forCategory: (category: string | null) => Multiple;
  global: Multiple;
  byCategory: Map<string, PeerInfo[]>;
} {
  const byCategory = new Map<string, PeerInfo[]>();
  const ratiosByCategory = new Map<string, number[]>();
  const allRatios: number[] = [];
  for (const p of snapshot.protocols) {
    if (!isPeer(p)) continue;
    const ratio = p.mcap_usd! / p.tvl_usd;
    allRatios.push(ratio);
    if (p.category !== null) {
      const list = byCategory.get(p.category) ?? [];
      list.push({ name: p.name, tvl_usd: p.tvl_usd, mcap_usd: p.mcap_usd!, ratio: round4(ratio) });
      byCategory.set(p.category, list);
      const ratios = ratiosByCategory.get(p.category) ?? [];
      ratios.push(ratio);
      ratiosByCategory.set(p.category, ratios);
    }
  }
  const clampMultiple = (m: number): number => Math.min(model.multiple_max, Math.max(model.multiple_min, m));
  const spread = (ratios: number[]): { mid: number; low: number; high: number } => ({
    mid: ratios.length > 0 ? median(ratios) : model.multiple_min,
    low: ratios.length > 0 ? quantile(ratios, 0.25) : model.multiple_min,
    high: ratios.length > 0 ? quantile(ratios, 0.75) : model.multiple_min,
  });
  const g = spread(allRatios);
  const global: Multiple = {
    multiple: round4(clampMultiple(g.mid)),
    peer_count: allRatios.length,
    basis: 'global',
    low_multiple: round4(clampMultiple(g.low)),
    high_multiple: round4(clampMultiple(g.high)),
  };
  const cache = new Map<string | null, Multiple>();
  const forCategory = (category: string | null): Multiple => {
    const hit = cache.get(category);
    if (hit !== undefined) return hit;
    const ratios = category === null ? undefined : ratiosByCategory.get(category);
    let result: Multiple;
    if (ratios === undefined || ratios.length === 0) {
      result = { ...global };
    } else if (ratios.length >= model.full_peers) {
      const c = spread(ratios);
      result = {
        multiple: round4(clampMultiple(c.mid)),
        peer_count: ratios.length,
        basis: 'category',
        low_multiple: round4(clampMultiple(c.low)),
        high_multiple: round4(clampMultiple(c.high)),
      };
    } else {
      const c = spread(ratios);
      const n = ratios.length;
      result = {
        multiple: round4(clampMultiple(shrink(c.mid, g.mid, n, model.shrink_k))),
        peer_count: n,
        basis: 'shrunk',
        low_multiple: round4(clampMultiple(shrink(c.low, g.low, n, model.shrink_k))),
        high_multiple: round4(clampMultiple(shrink(c.high, g.high, n, model.shrink_k))),
      };
    }
    cache.set(category, result);
    return result;
  };
  return { forCategory, global, byCategory };
}

/** The maturity multiplier for an age in days: a step for each full era of operating history. */
export function maturityFor(ageForModel: number): number {
  for (const [days, mult] of MATURITY_STEPS) if (ageForModel >= days) return mult;
  return 0.75;
}

/** How much evidence stands behind a multiple: the basis first, then the peer count. */
export function confidenceFor(multiple: Multiple): Confidence {
  if (multiple.basis === 'category' && multiple.peer_count >= 8) return 'high';
  if (multiple.basis !== 'global' && multiple.peer_count >= 3) return 'medium';
  return 'low';
}

/** The multipliers and the implied value one protocol gets under `model`. */
export function impliedValue(
  protocol: SnapshotProtocol,
  asOf: string,
  model: ModelConstants,
  multiple: Multiple,
): { implied: number; growthPct: number; growthMult: number; maturityMult: number; age: number | null } {
  const age = ageDays(asOf, protocol.listed_at);
  const rawGrowth = finite(protocol.change_7d, 0);
  const growthPct = Math.min(model.growth_cap, Math.max(model.growth_floor, rawGrowth));
  const growthMult = 1 + (growthPct / 100) * model.growth_weight;
  const maturityMult = maturityFor(age ?? model.unknown_age_days);
  const base = protocol.tvl_usd * multiple.multiple;
  const implied = Math.max(1, Math.round(base * growthMult * maturityMult));
  return { implied, growthPct, growthMult, maturityMult, age };
}

/** DefiLlama's version-marker rule: a name ending in a release is a pool of another protocol. */
const VERSIONED = /\s(V\d+(\.\d+)?|v\d+(\.\d+)?|\d+\.\d+)$/;

/** Categories that are a wrapped, staked or bridged product of another protocol, or an exchange. */
const DERIVATIVE_CATEGORIES = new Set(['Bridge', 'Canonical Bridge', 'Liquid Staking', 'Liquid Restaking', 'Restaked BTC', 'CEX']);

/** A name carrying the whole word wrapped, staked or staking is a derivative of something that trades. */
const DERIVATIVE_NAME = /\b(wrapped|staked|staking)\b/i;

/** Names that begin with an exchange's name are that exchange's product, not a launch of their own. */
const EXCHANGE_PREFIX = /^(Binance|Coinbase|Bybit|Kraken|Bitget|OKX|Bitfinex|Gemini)\b/;

/** Whether a protocol records no token at all. */
export function isPreToken(p: SnapshotProtocol): boolean {
  return p.mcap_usd === null && p.gecko_id === null && p.symbol === null;
}

/**
 * Whether a protocol is one the board may rank: pre-token, and not a wrapped, staked or bridged
 * product of one that trades. The same exclusions the snapshot's watchlist states, applied to
 * every row, above and below the floor alike.
 */
export function isRankable(p: SnapshotProtocol): boolean {
  return (
    isPreToken(p) &&
    !(p.category !== null && DERIVATIVE_CATEGORIES.has(p.category)) &&
    !DERIVATIVE_NAME.test(p.name) &&
    !EXCHANGE_PREFIX.test(p.name) &&
    !VERSIONED.test(p.name)
  );
}

/** The snapshot's protocol by slug. */
function bySlug(protocols: SnapshotProtocol[]): Map<string, SnapshotProtocol> {
  return new Map(protocols.map((p) => [p.slug, p]));
}

/** The protocols the board ranks, strongest first, with ranks 1..n. */
export function buildBoard(snapshot: Snapshot, model: ModelConstants = MODEL): BoardRow[] {
  const index = bySlug(snapshot.protocols);
  const multiples = peerMultiples(snapshot, model);
  const chosen = new Map<string, SnapshotProtocol>();
  // The watchlist is the floor: every slug, even one the snapshot no longer carries (it cannot, but
  // the board's coverage is the gate's row and is never gambled on a missing record).
  for (const slug of snapshot.watchlist) {
    const p = index.get(slug);
    if (p !== undefined) chosen.set(slug, p);
  }
  // The early radar: pre-token protocols below the watchlist floor, by TVL, capped. Never a
  // replacement for a watchlist row: a chosen protocol stays chosen.
  const early = snapshot.protocols
    .filter((p) => !chosen.has(p.slug) && isRankable(p) && p.tvl_usd < snapshot.floor_usd)
    .sort((a, b) => b.tvl_usd - a.tvl_usd || (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0))
    .slice(0, EARLY_ROWS);
  for (const p of early) chosen.set(p.slug, p);

  const scored = [...chosen.values()].map((p) => {
    const multiple = multiples.forCategory(p.category);
    const { implied, growthPct, growthMult, maturityMult, age } = impliedValue(p, snapshot.as_of, model, multiple);
    return { p, implied, growthPct, growthMult, maturityMult, age, multiple };
  });
  scored.sort((a, b) => b.implied - a.implied || (a.p.slug < b.p.slug ? -1 : a.p.slug > b.p.slug ? 1 : 0));
  return scored.map((s, i) => ({
    rank: i + 1,
    slug: s.p.slug,
    name: s.p.name,
    category: s.p.category,
    chains: s.p.chains,
    tvl_usd: s.p.tvl_usd,
    change_7d: s.p.change_7d,
    mcap_usd: s.p.mcap_usd,
    listed_at: s.p.listed_at,
    gecko_id: s.p.gecko_id,
    symbol: s.p.symbol,
    token_status: 'pre-token',
    age_days: s.age,
    implied_value_usd: s.implied,
    model: {
      base_multiple: s.multiple.multiple,
      growth_pct: s.growthPct,
      growth_multiplier: round4(s.growthMult),
      maturity_multiplier: round4(s.maturityMult),
      age_days: s.age,
    },
    farm_steps: farmSteps(s.p, s.age).map(stepText),
  }));
}

/** A step as one string: its action, then its cost and time, within the gate's 20..600 characters. */
export function stepText(step: FarmStep): string {
  let s = `${step.text} Cost: ${step.cost}. Time: ${step.time}.`;
  if (s.length > 600) s = `${s.slice(0, 596)}...`;
  if (s.length < 20) s = `${s} Hold the position and check the protocol's own page.`;
  return s;
}

/** The first chain a protocol names, or a neutral phrase. */
function chainOf(p: SnapshotProtocol): string {
  return p.chains.length > 0 ? p.chains[0]! : 'its main chain';
}

/** How much capital one farm position needs, from the protocol's own TVL. */
function capitalFor(p: SnapshotProtocol): number {
  if (p.tvl_usd >= 5_000_000_000) return 250;
  if (p.tvl_usd >= 1_000_000_000) return 150;
  if (p.tvl_usd >= 100_000_000) return 100;
  return 50;
}

/** How long to hold, from the protocol's age: younger protocols get a longer qualifying window. */
function holdDaysFor(age: number | null): number {
  if (age === null) return 30;
  if (age < 180) return 60;
  if (age < 365) return 45;
  return 30;
}

/** The category's one action, in the words a farmer can follow. */
function actionFor(p: SnapshotProtocol, capital: number, chain: string): string {
  const c = (p.category ?? '').toLowerCase();
  const name = p.name;
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral')) return `Supply $${capital} of USDC to ${name} on ${chain} and keep the position open.`;
  if (c.includes('dex') || c.includes('yield') || c.includes('leveraged farm')) return `Provide $${capital} of liquidity to ${name}'s main pool on ${chain} and keep the position open.`;
  if (c.includes('bridge')) return `Bridge $${capital} of USDC to ${chain} through ${name} and use the bridged funds in its app.`;
  if (c.includes('staking') || c.includes('restak')) return `Stake $${capital} of the chain's staking asset through ${name} and keep the receipt.`;
  if (c.includes('perpetual') || c.includes('derivative')) return `Deposit $${capital} of USDC as margin on ${name} and open one small hedge.`;
  if (c.includes('prediction')) return `Fund $${capital} and place one market position on ${name}.`;
  if (c.includes('curator') || c.includes('allocator')) return `Deposit $${capital} into a ${name} vault on ${chain} and keep the shares.`;
  if (c.includes('stable')) return `Mint or deposit $${capital} of the stable asset through ${name} on ${chain}.`;
  if (c.includes('rwa')) return `Mint $${capital} of the protocol's yield asset on ${chain} and hold it.`;
  if (c.includes('insurance')) return `Buy $${capital} of cover from ${name} on ${chain} and keep the policy.`;
  return `Deposit $${capital} of USDC into ${name} on ${chain} and keep the position open.`;
}

/**
 * A protocol's farm plan: six steps, each an action with a cost and a time. The plan is derived
 * from the protocol's own record (category, chains, TVL, age), never from a hand-written list
 * of names.
 */
export function farmSteps(p: SnapshotProtocol, age: number | null): FarmStep[] {
  const chain = chainOf(p);
  const capital = capitalFor(p);
  const hold = holdDaysFor(age);
  const action = actionFor(p, capital, chain);
  return [
    {
      text: `Use a fresh wallet that holds only the funds you plan to farm, and keep its seed phrase offline.`,
      cost: 'under $3 of gas for the first transaction',
      time: '5 minutes',
    },
    {
      text: action,
      cost: `$${capital} of capital and about $${capital >= 150 ? 8 : 4} of gas`,
      time: '15 minutes to set up',
    },
    {
      text: `Make one qualifying action each week, such as a deposit, a borrow, a swap or a vote.`,
      cost: 'about $2 of gas a week',
      time: '10 minutes a week',
    },
    {
      text: `Hold the position for at least ${hold} days so the activity is counted in more than one snapshot.`,
      cost: `the $${capital} stays in the position`,
      time: `${hold} days`,
    },
    {
      text: `Before you withdraw, open the protocol's own points or rewards page and claim only from the link it publishes.`,
      cost: 'no fee to check, and never pay to claim',
      time: '10 minutes',
    },
    {
      text: `Write the wallet, the dates and every transaction in a farm log so you can repeat the position or unwind it.`,
      cost: 'nothing but the log',
      time: '5 minutes',
    },
  ];
}

/** The live-token protocols, by market cap, for the dashboard's Live token view. */
export function liveRows(snapshot: Snapshot): LiveRow[] {
  return snapshot.protocols
    .filter((p) => !isPreToken(p) && p.category !== 'CEX')
    .sort((a, b) => (b.mcap_usd ?? 0) - (a.mcap_usd ?? 0) || b.tvl_usd - a.tvl_usd)
    .slice(0, LIVE_ROWS)
    .map((p) => ({
      slug: p.slug,
      name: p.name,
      category: p.category,
      chains: p.chains,
      tvl_usd: p.tvl_usd,
      mcap_usd: p.mcap_usd,
      change_7d: p.change_7d,
    }));
}

/** A board row's compact form for data.js, with the farm plan generated in the page. */
export function radarRow(row: BoardRow, multiple: Multiple): RadarRow {
  const atMultiple = (m: number): number =>
    Math.max(1, Math.round(row.tvl_usd * m * row.model.growth_multiplier * row.model.maturity_multiplier));
  return {
    rank: row.rank,
    slug: row.slug,
    name: row.name,
    category: row.category,
    chains: row.chains,
    tvl_usd: row.tvl_usd,
    change_7d: row.change_7d,
    mcap_usd: row.mcap_usd,
    listed_at: row.listed_at,
    age_days: row.age_days,
    implied_value_usd: row.implied_value_usd,
    peer_multiple: multiple.multiple,
    peer_count: multiple.peer_count,
    peer_basis: multiple.basis,
    growth_multiplier: row.model.growth_multiplier,
    maturity_multiplier: row.model.maturity_multiplier,
    implied_low_usd: atMultiple(multiple.low_multiple),
    implied_high_usd: atMultiple(multiple.high_multiple),
    confidence: confidenceFor(multiple),
  };
}

/** Everything the dashboard renders, from the snapshot. */
export function buildRadar(snapshot: Snapshot, model: ModelConstants = MODEL): { board: BoardRow[]; radar: RadarData } {
  const board = buildBoard(snapshot, model);
  const live = liveRows(snapshot);
  const early = board.filter((r) => !snapshot.watchlist.includes(r.slug)).length;
  const multiples = peerMultiples(snapshot, model);
  // The categories the board actually uses, with the multiple and basis each row saw, and the
  // peers behind a category or shrunk multiple (largest market caps first, capped) for the
  // detail view's table.
  const usedCategories = [...new Set(board.map((r) => r.category ?? 'Other'))].sort();
  const multipleTable: MultipleInfo[] = usedCategories.map((category) => {
    const m = multiples.forCategory(category === 'Other' ? null : category);
    return { category, multiple: m.multiple, peer_count: m.peer_count, basis: m.basis };
  });
  const peers: Record<string, PeerInfo[]> = {};
  for (const info of multipleTable) {
    if (info.basis === 'global') continue;
    const list = multiples.byCategory.get(info.category) ?? [];
    peers[info.category] = [...list].sort((a, b) => b.mcap_usd - a.mcap_usd).slice(0, PEERS_SHOWN);
  }
  const radar: RadarData = {
    as_of: snapshot.as_of,
    source: snapshot.source,
    floor_usd: snapshot.floor_usd,
    model,
    model_version: MODEL_VERSION,
    watchlist_size: snapshot.watchlist.length,
    board_size: board.length,
    early_size: early,
    live_size: live.length,
    global_multiple: multiples.global.multiple,
    global_peer_count: multiples.global.peer_count,
    multiples: multipleTable,
    peers,
    rows: board.map((r) => radarRow(r, multiples.forCategory(r.category))),
    live,
  };
  return { board, radar };
}

/** The snapshot out of a file's text, refused unless it is the shape the model scores. */
export function parseSnapshot(text: string): Snapshot {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new SnapshotError('snapshot.json is not JSON');
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw new SnapshotError('snapshot.json is not a JSON object');
  const o = raw as Record<string, unknown>;
  if (typeof o.as_of !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(o.as_of)) throw new SnapshotError('snapshot.json has no as_of date');
  if (typeof o.source !== 'string') throw new SnapshotError('snapshot.json has no source');
  if (typeof o.floor_usd !== 'number' || !Number.isSafeInteger(o.floor_usd) || o.floor_usd <= 0) throw new SnapshotError('snapshot.json has no floor_usd');
  if (!Array.isArray(o.protocols)) throw new SnapshotError('snapshot.json has no protocols array');
  if (!Array.isArray(o.watchlist) || o.watchlist.some((s) => typeof s !== 'string')) throw new SnapshotError('snapshot.json has no watchlist of slugs');
  const protocols = o.protocols.map((v, i) => {
    if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new SnapshotError(`snapshot.json's protocol ${i} is not an object`);
    const p = v as Record<string, unknown>;
    if (typeof p.slug !== 'string' || typeof p.name !== 'string' || typeof p.tvl_usd !== 'number' || !Number.isFinite(p.tvl_usd)) {
      throw new SnapshotError(`snapshot.json's protocol ${i} lacks a slug, a name or a TVL`);
    }
    return {
      slug: p.slug,
      name: p.name,
      category: typeof p.category === 'string' ? p.category : null,
      chains: Array.isArray(p.chains) ? p.chains.filter((c): c is string => typeof c === 'string') : [],
      tvl_usd: p.tvl_usd,
      change_7d: typeof p.change_7d === 'number' && Number.isFinite(p.change_7d) ? p.change_7d : null,
      mcap_usd: typeof p.mcap_usd === 'number' && Number.isFinite(p.mcap_usd) ? p.mcap_usd : null,
      listed_at: typeof p.listed_at === 'string' ? p.listed_at : null,
      gecko_id: typeof p.gecko_id === 'string' ? p.gecko_id : null,
      symbol: typeof p.symbol === 'string' ? p.symbol : null,
    };
  });
  return {
    as_of: o.as_of,
    source: o.source,
    floor_usd: o.floor_usd,
    protocols,
    watchlist: o.watchlist as string[],
  };
}

/** Why a board is not one the gate will take, or null: coverage, ranks, order, one shared implied value, and farm steps. */
export function boardIssue(board: BoardRow[], snapshot: Snapshot): string | null {
  const slugs = new Set(board.map((r) => r.slug));
  const missing = snapshot.watchlist.filter((s) => !slugs.has(s));
  if (missing.length > 0) return `the board misses ${missing.length} watchlist slug${missing.length === 1 ? '' : 's'}: ${missing.slice(0, 5).join(', ')}`;
  const ranks = board.map((r) => r.rank).sort((a, b) => a - b);
  for (let i = 0; i < ranks.length; i++) if (ranks[i] !== i + 1) return `rank ${i + 1} is ${ranks[i]}`;
  for (let i = 1; i < board.length; i++) if (board[i]!.implied_value_usd > board[i - 1]!.implied_value_usd) return `row ${i + 1} outranks row ${i} on implied value`;
  if (board.length >= 2 && board[0]!.implied_value_usd === board[board.length - 1]!.implied_value_usd) {
    return `all ${board.length} rows share the same implied value $${board[0]!.implied_value_usd}: a board that ranks nothing by value is not a ranking`;
  }
  for (const r of board) {
    const steps = r.farm_steps;
    if (steps.length < 3 || steps.length > 12) return `${r.slug} has ${steps.length} farm steps`;
    for (const s of steps) if (s.length < 20 || s.length > 600) return `${r.slug} has a farm step of ${s.length} characters`;
    if (!Number.isSafeInteger(r.implied_value_usd) || r.implied_value_usd <= 0) return `${r.slug} has implied value ${r.implied_value_usd}`;
  }
  return null;
}

/** A compact data.js: the dashboard's whole dataset as one script, no fetch and no network. */
export function dataScript(radar: RadarData): string {
  return `window.RADAR=${JSON.stringify(radar)};\n`;
}
