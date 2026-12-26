"""Draws the documentation's figures into docs/assets/figures/.

Research figures use the site's own definitions (measured profit, the oracle price for gas and builder payments, the
exchange price for the oracle gap), taken per redemption from the dashboard's queries (research/shown_export.js).
Methodology figures use the site's published data saved in figure-data/ (25 December 2026); research figures use the research
snapshot figure-data/research_2026-11-21.json (research/research_tab, data to 21 November 2026, without the K3 exploit's 96
redemptions and the 25 distorted ones of 29 October 2026). Every number drawn comes from those files, so the figures match the text.

    ../research/.venv/bin/python tools/make_figures.py        (needs matplotlib)
"""
import json
import math
from pathlib import Path

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import FancyBboxPatch, Rectangle

ROOT = Path(__file__).resolve().parent.parent
DATA, OUT = ROOT / "figure-data", ROOT / "docs" / "assets" / "figures"
OUT.mkdir(parents=True, exist_ok=True)

# the research report's palette and type (research/anatomy_sections.py), so old and new figures look alike
BLUE, ORANGE, GREEN = "#2a78d6", "#eb6834", "#1baf7a"
BLUE_L, ORANGE_D, ORANGE_L = "#8fbbee", "#b8481a", "#f5ae8c"
INK, INK2, MUTED, GRID, AWAY = "#1d1d1b", "#55554f", "#8a8a83", "#e4e3dd", "#c3c2b7"
RED, AMBER, OK = "#e5484d", "#f2a516", "#1baf7a"
plt.rcParams.update({"font.family": "Helvetica", "font.size": 9, "axes.edgecolor": AWAY, "axes.labelcolor": INK2,
                     "xtick.color": INK2, "ytick.color": INK2, "axes.spines.top": False, "axes.spines.right": False,
                     "axes.grid": True, "grid.color": GRID, "grid.linewidth": 0.6, "axes.axisbelow": True,
                     "legend.frameon": False, "figure.dpi": 100, "savefig.dpi": 200, "savefig.bbox": "tight"})
CLASSES = [("ahead_blocks", "A1 ahead, 1–5 blocks before", BLUE_L), ("ahead_same", "A2 ahead, same block", BLUE),
           ("behind_adjacent", "B1 directly after", ORANGE_D), ("behind_same", "B2 same block, further down", ORANGE),
           ("behind_blocks", "B3 1–5 blocks after", ORANGE_L), ("away", "C away from any update", AWAY)]

load = lambda name: json.loads((DATA / name).read_text())
RESEARCH = __import__("os").environ.get("RESEARCH_FILE", "research_2026-12-25.json")
R = load(RESEARCH)
EXC = R["excluded"]
_d = lambda t: __import__("datetime").datetime.utcfromtimestamp(t).strftime("%-d %B %Y")
DATA_TO = "25 December 2026"   # the date the research data was refreshed (the latest redemption is earlier when none came since)
FOOT = (f"Data: every redemption from {_d(R['period'][0])} to {DATA_TO} ({R['redemptions']:,} redemptions; the latest on {_d(R['period'][1])}). "
        f"Always left out: the {EXC['exploit']} redemptions of the K3 Capital exploit (18 November 2026) and the {EXC['distorted']} at distorted "
        f"on-chain prices (29 October 2026).")


def save(fig, name, foot_y=-0.02):
    if name.startswith("r_") and name != "r_windows_timeline.png":
        import textwrap
        fig.text(0.0, foot_y, "\n".join(textwrap.wrap(FOOT, int(fig.get_figwidth() * 17))), fontsize=7, color=MUTED, ha="left", va="top",
                 transform=fig.transFigure, linespacing=1.4)
    fig.savefig(OUT / name, facecolor="white")
    plt.close(fig)
    print("wrote", name)


# ---------------------------------------------------------------------------------------------------------------- methodology
def pipeline():
    """From the chain to the site: sources, the export job's steps every 10 minutes, and what it publishes."""
    fig, ax = plt.subplots(figsize=(11, 5.6)); ax.axis("off"); ax.grid(False); ax.set_xlim(0, 11); ax.set_ylim(0, 5.6)
    def box(x, y, w, h, title, body, edge=BLUE, fill="white", tsize=9):
        ax.add_patch(FancyBboxPatch((x, y), w, h, boxstyle="round,pad=0.02,rounding_size=0.08", fc=fill, ec=edge, lw=1.2))
        ax.add_patch(Rectangle((x, y + h - 0.06), w, 0.06, color=edge, lw=0))
        ax.text(x + 0.12, y + h - 0.2, title, fontsize=tsize, color=INK, va="top", weight="bold")
        if body: ax.text(x + 0.12, y + h - 0.48, body, fontsize=7.6, color=INK2, va="top", linespacing=1.35)
    def arrow(x0, y0, x1, y1, c=MUTED):
        ax.annotate("", xy=(x1, y1), xytext=(x0, y0), arrowprops=dict(arrowstyle="-|>", color=c, lw=1.1, shrinkA=0, shrinkB=0))
    # columns
    for x, t in ((0.15, "Sources"), (3.35, "Export job · every 10 minutes"), (8.3, "Published")):
        ax.text(x, 5.4, t, fontsize=10.5, color=INK, weight="bold")
    src = [("Ethereum (Alchemy node)", "Liquity V2 contracts: BOLD burns,\nreceipts, blocks, contract state", "steps 1–4", 4.05),
           ("Etherscan", "event logs: trove operations, batches,\nliquidations, deposits, pool swaps", "step 4", 2.88),
           ("Coinbase and Bitstamp", "ETH-USD 1-minute candles\n(the exchange price)", "step 2", 1.71),
           ("ENS, Liquity's delegate list", "names of redeemers and\nbatch managers", "steps 2, 4", 0.54)]
    for t, b, used, y in src:
        box(0.15, y, 2.75, 1.05, t, b, edge=AWAY)
        ax.text(2.82, y + 0.07, f"used in {used}", fontsize=7, color=BLUE, ha="right", style="italic")
        arrow(2.92, y + 0.52, 3.3, y + 0.52)
    ax.add_patch(FancyBboxPatch((3.3, 0.45), 4.55, 4.75, boxstyle="round,pad=0.02,rounding_size=0.1", fc="#f6f8fc", ec=BLUE_L, lw=1, ls="--"))
    steps = [("1  Find new redemptions", "through BOLD burns, then\neach transaction's receipt", 4.3),
             ("2  Price and measure each one", "pool, exchange and oracle prices;\ngas, builders, the redeemer's result", 3.35),
             ("3  Snapshot troves and branches", "every trove, branch and batch\nmanager, read at one block", 2.4),
             ("4  Read new events", "trove operations, batches, liquidations,\ndeposits, pool swaps, branch samples", 1.45)]
    for t, b, y in steps: box(3.45, y, 2.75, 0.8, t, b)
    # database and computation
    cx, cy = 7.15, 2.75
    from matplotlib.patches import Ellipse
    ax.add_patch(Rectangle((cx - 0.5, cy - 0.5), 1.0, 1.0, fc="white", ec=INK2, lw=1.1))
    ax.add_patch(Ellipse((cx, cy - 0.5), 1.0, 0.26, fc="white", ec=INK2, lw=1.1))
    ax.add_patch(Rectangle((cx - 0.495, cy - 0.5), 0.99, 0.6, fc="white", ec="none"))
    ax.add_patch(Ellipse((cx, cy + 0.5), 1.0, 0.26, fc="white", ec=INK2, lw=1.1))
    ax.plot([cx - 0.5, cx - 0.5], [cy - 0.5, cy + 0.5], color=INK2, lw=1.1); ax.plot([cx + 0.5, cx + 0.5], [cy - 0.5, cy + 0.5], color=INK2, lw=1.1)
    ax.text(cx, cy - 0.05, "SQLite\ndatabase", ha="center", va="center", fontsize=8.5, color=INK)
    box(3.45, 0.55, 4.25, 0.72, "5  Compute the figures", "from the database: the files the pages and the bot read", edge=GREEN)
    for _, _, y in steps: arrow(6.2, y + 0.4, cx - 0.52, cy + (y + 0.4 - cy) * 0.3)
    arrow(cx, cy - 0.64, cx, 1.28, INK2)
    # outputs: one connector from step 5 to the site and the alerts; the releases from the database
    outs = [("boldbot.io", "desktop and phone pages,\nrefreshed every 10 minutes", 3.9, BLUE),
            ("Telegram alerts", "followed troves and deposits,\nchecked after every update", 2.65, BLUE),
            ("Weekly releases (planned)", "the whole dataset every Friday:\nSQLite, Parquet, CSV, checksums", 1.4, ORANGE)]
    for t, b, y, c in outs: box(8.3, y, 2.55, 0.95, t, b, edge=c)
    ax.plot([7.7, 8.05], [0.91, 0.91], color=GREEN, lw=1.2); ax.plot([8.05, 8.05], [0.91, 4.37], color=GREEN, lw=1.2)
    arrow(8.05, 4.37, 8.3, 4.37, GREEN); arrow(8.05, 3.12, 8.3, 3.12, GREEN)
    ax.plot([cx + 0.5, 7.95], [cy, cy], color=ORANGE, lw=1.2); ax.plot([7.95, 7.95], [cy, 1.87], color=ORANGE, lw=1.2); arrow(7.95, 1.87, 8.3, 1.87, ORANGE)
    ax.text(0.15, 0.2, "Only blocks with 3 confirmations are read. A failed step keeps what is stored; the site is normally 10–15 minutes behind the chain.",
            fontsize=7.6, color=MUTED)
    save(fig, "m_pipeline.png")


def fee_decay():
    """The redemption fee: 0.5% floor + a base rate raised by each redemption and halved every 6 hours."""
    supply = 19.4e6
    events = [(2, 120e3), (2.4, 90e3), (9, 60e3), (20, 150e3), (20.3, 100e3), (20.6, 80e3)]   # (hour, BOLD redeemed), illustrative
    hours = [i / 20 for i in range(0, 48 * 20 + 1)]
    base, last, out, ev = 0.0, 0.0, [], list(events)
    for h in hours:
        base *= 0.5 ** ((h - last) / 6); last = h
        while ev and ev[0][0] <= h:
            base += ev.pop(0)[1] / supply * 100
        out.append(0.5 + base)
    fig, ax = plt.subplots(figsize=(8, 3))
    ax.fill_between(hours, 0, 0.5, color=GRID, linewidth=0)
    ax.plot(hours, out, color=BLUE, linewidth=1.8)
    for h, a in events:
        ax.annotate("", xy=(h, 0.52), xytext=(h, 0.42), arrowprops=dict(arrowstyle="-|>", color=ORANGE, lw=1))
    ax.text(0.3, 0.25, "0.5% floor", color=INK2, fontsize=8.5)
    ax.text(19.4, max(out) - 0.02, "each redemption adds\nits share of BOLD supply", color=INK2, fontsize=8.5, va="top", ha="right")
    ax.text(32, 0.5 + (max(out) - 0.5) * 0.5 ** (11.4 / 6) + 0.12, "halves every 6 hours\nwithout redemptions", color=INK2, fontsize=8.5)
    ax.set_xlim(0, 48); ax.set_ylim(0, max(out) * 1.15)
    ax.set_xlabel("hours"); ax.set_ylabel("redemption fee (%)")
    ax.set_title("The redemption fee over two days (illustrative redemptions, BOLD supply 19.4M)", loc="left", fontsize=9.5, color=INK)
    save(fig, "m_fee.png")


def branch_order():
    """Inside a branch: troves redeemed from the lowest rate up; a 510 BOLD share redeems two troves and part of the third."""
    troves = [("4.10%", 180), ("4.25%", 220), ("4.60%", 300), ("5.00%", 260), ("5.40%", 340), ("6.10%", 200)]
    fig, ax = plt.subplots(figsize=(8, 2.4)); ax.grid(False); ax.axis("off")
    x, left = 0, 510
    for i, (rate, debt) in enumerate(troves):
        take = min(debt, max(left, 0)); left -= debt
        ax.add_patch(Rectangle((x, 0), debt - 4, 1, color="#f1f0ec", ec=AWAY))
        if take > 0:
            ax.add_patch(Rectangle((x, 0), take - (4 if take == debt else 0), 1, color=ORANGE, alpha=0.85, ec="none"))
        ax.text(x + debt / 2, 1.18, rate, ha="center", fontsize=8.5, color=INK)
        ax.text(x + debt / 2, -0.28, f"{debt} BOLD", ha="center", fontsize=8, color=INK2)
        x += debt
    ax.annotate("", xy=(510, 1.7), xytext=(0, 1.7), arrowprops=dict(arrowstyle="<->", color=ORANGE_D, lw=1.2))
    ax.text(255, 1.85, "510 BOLD allocated to this branch", ha="center", fontsize=9, color=ORANGE_D)
    ax.text(x + 20, 0.5, "higher rates:\nnot reached", fontsize=8.5, color=INK2, va="center")
    ax.text(0, 2.35, "Redeemed from the lowest rate up", fontsize=9.5, color=INK)
    ax.set_xlim(-10, x + 150); ax.set_ylim(-0.6, 2.6)
    save(fig, "m_branch_order.png")


def two_step():
    """System-wide distance in two steps, with the snapshot of 25 December 2026 and trove 0x9276…cbe2 (WETH, 3.40M in front)."""
    snap = load("troves_2026-12-25.json")
    U = P = 0; br = {}
    for b in snap["branches"]:
        ok = b["coll"] * b["oraclePrice"] / b["debt"] >= b["scr"]
        unb = max(b["debt"] - b["spDeposits"], 0) if ok else 0
        br[b["name"]] = (unb, b["debt"] - unb if ok else 0); U += unb; P += br[b["name"]][1]
    unb, rest = br["WETH"]
    queue = sorted([t for t in snap["troves"] if t["branch"] == 0 and t.get("queue") is not None], key=lambda t: t["queue"])
    F = 0
    for t in queue:
        if t["id"].lower().startswith("0x9276e3c7"): break
        F += t["debt"]
    dist = F * U / unb if F <= unb else U + (F - unb) * P / rest
    taken = lambda x: x * unb / U if x <= U else min(unb + (x - U) * rest / P, unb + rest)
    xs = [i * 1e5 for i in range(0, 200)]
    fig, ax = plt.subplots(figsize=(8, 3.6))
    ax.plot([x / 1e6 for x in xs], [taken(x) / 1e6 for x in xs], color=BLUE, linewidth=2)
    ax.axvspan(0, U / 1e6, color=ORANGE, alpha=0.07, linewidth=0)
    ax.axhline(F / 1e6, color=MUTED, linestyle="--", linewidth=0.9)
    ax.plot([dist / 1e6], [F / 1e6], "o", color=ORANGE_D, markersize=6)
    ax.text(0.2, F / 1e6 + 0.08, f"debt in front of the trove on WETH: {F / 1e6:.2f}M", fontsize=8.5, color=INK2)
    ax.text(dist / 1e6 + 0.3, F / 1e6 - 0.15, f"reached after {dist / 1e6:.2f}M\nredeemed system-wide", fontsize=8.5, color=ORANGE_D, va="top")
    ax.text(U / 2e6, 4.35, f"step 1: by unbacked debt\nWETH takes {unb / U * 100:.0f}% of each redemption", ha="center", fontsize=8.5, color=INK)
    ax.text(U / 1e6 + (20 - U / 1e6) / 2, 4.35, f"step 2: by debt\nWETH takes {rest / P * 100:.0f}%", ha="center", fontsize=8.5, color=INK)
    ax.axvline(U / 1e6, color=ORANGE, linewidth=0.8, linestyle=":")
    ax.text(U / 1e6 + 0.15, 0.2, f"{U / 1e6:.2f}M: all unbacked\ndebt redeemed", fontsize=8, color=INK2)
    ax.set_xlim(0, 20); ax.set_ylim(0, 5); ax.set_xlabel("BOLD redeemed across all branches (millions)"); ax.set_ylabel("BOLD taken from WETH (M)")
    ax.set_title("How much a redemption wave takes from one branch (snapshot of 25 December 2026)", loc="left", fontsize=9.5, color=INK)
    save(fig, "m_two_step.png")
    return F, U, unb, rest, P, dist


def queue_bands():
    """The colours: system-wide distance against the average and the busiest week of the last 180 days."""
    snap = load("troves_2026-12-25.json"); avg, busy = snap["weeks"]["typical"] / 1e6, snap["weeks"]["busiest"] / 1e6
    fig, ax = plt.subplots(figsize=(8, 1.7)); ax.grid(False); ax.axis("off")
    top = 16
    for a, b, c, label in ((0, avg, RED, "red: an average week\nwould reach it"), (avg, busy, AMBER, "amber: only a week as busy\nas the busiest would"),
                           (busy, top, OK, "green: neither would")):
        ax.add_patch(Rectangle((a, 0), b - a, 1, color=c, alpha=0.75, ec="white", lw=2))
        ax.text((a + b) / 2, -0.75, label, ha="center", va="top", fontsize=8.5, color=INK)
    for v, name in ((avg, f"average week {avg:.2f}M"), (busy, f"busiest week {busy:.2f}M")):
        ax.plot([v, v], [1, 1.35], color=INK, lw=1); ax.text(v, 1.45, name, ha="center", fontsize=8.5, color=INK)
    ax.text(0, 2.05, "System-wide distance of a trove (BOLD to be redeemed across all branches before it is reached, millions)", fontsize=9, color=INK2)
    for v in range(0, top + 1, 2):
        ax.plot([v, v], [0, -0.12], color=MUTED, lw=0.8); ax.text(v, -0.22, f"{v}M", ha="center", va="top", fontsize=7.5, color=INK2)
    ax.set_xlim(-1.2, top + 0.6); ax.set_ylim(-1.9, 2.3)
    save(fig, "m_queue_bands.png")


def chart_steps():
    """Branch trends at 90 days: every 2-hour sample against the latest in each 8-hour step (what the site draws)."""
    bm = load("batch_managers_2026-12-25.json"); ps = bm["branches"]["WETH"]["samples"]; end = bm["end"]
    pts = [(p[0], p[2] / p[1] * 100) for p in ps if p[1] and p[0] >= end - 90 * 86400]
    step = 8 * 3600
    kept = [p for i, p in enumerate(pts) if i == len(pts) - 1 or p[0] // step != pts[i + 1][0] // step]
    day = lambda t: (t - end) / 86400
    fig, ax = plt.subplots(figsize=(8, 3))
    ax.plot([day(t) for t, _ in pts], [v for _, v in pts], color=AWAY, linewidth=1, label=f"every 2-hour sample ({len(pts)} points)")
    ax.plot([day(t) for t, _ in kept], [v for _, v in kept], color=BLUE, linewidth=1.6, label=f"latest in each 8-hour step ({len(kept)} points, as drawn at 90D)")
    ax.axhline(100, color=MUTED, linestyle="--", linewidth=0.8)
    ax.set_xlabel("days before the data time"); ax.set_ylabel("WETH pool coverage (%)")
    ax.legend(loc="lower left", fontsize=8)
    ax.set_title("Why a short peak can be missing at 90 days: WETH pool coverage, last 90 days", loc="left", fontsize=9.5, color=INK)
    save(fig, "m_chart_steps.png")


def waterfall():
    """An average redemption scaled to 10,000 BOLD, from stats.json (redemptions at normal on-chain prices, exploit left out)."""
    s = load("stats_2026-12-25.json"); k = 10000 / s["ref_bold"]
    disc, fee, model, gross, tip, gas, net = (s[x] * k for x in ("ref_discount_usd", "ref_fee_usd", "ref_gross_model_usd", "ref_gross_usd",
                                                                    "ref_tip_usd", "ref_gas_usd", "ref_net_usd"))
    gap = model + fee - disc
    steps = [("Oracle\ngap", gap, "edge"), ("BOLD\ndiscount", disc, "edge"), ("Redemption\nfee", -fee, "cost"), ("Estimated\ngross", model, "total"),
             ("On-chain vs\nexchange", gross - model, "edge" if gross > model else "cost"), ("Measured\ngross", gross, "total"),
             ("Builder\npayments", -tip, "cost"), ("Gas", -gas, "cost"), ("Net\nprofit", net, "total")]
    fig, ax = plt.subplots(figsize=(9, 3.8)); run = 0
    for i, (name, v, kind) in enumerate(steps):
        if kind == "total":
            ax.bar(i, v, color=BLUE, width=0.62); run = v; y = v
        else:
            ax.bar(i, v, bottom=run, color=GREEN if v > 0 else RED, width=0.62); run += v; y = max(run, run - v)
        ax.text(i, y + 2.5, f"{v:+.1f}" if kind != "total" else f"{v:.1f}", ha="center", fontsize=8.5, color=INK)
    ax.set_xticks(range(len(steps))); ax.set_xticklabels([s[0] for s in steps], fontsize=8)
    ax.set_ylabel("USD per 10,000 BOLD"); ax.axhline(0, color=MUTED, linewidth=0.8); ax.set_ylim(0, (gap + disc) * 1.12)
    ax.set_title(f"An average redemption, scaled to 10,000 BOLD\n{s['ref_count']:,} redemptions at normal on-chain prices, exploit left out, to 25 December 2026",
                 loc="left", fontsize=9.5, color=INK)
    save(fig, "m_waterfall.png")


# ---------------------------------------------------------------------------------------------------------------- research
def r_windows_timeline():
    """Schematic of one upward ETH move: window A (every branch priced too low), window B (only wstETH), and where each timing class lands.
    The update's own block is drawn wider, as the update lands partway through it: A2 above it, B1 directly after it, B2 further down."""
    # x: blocks after ETH crosses the 0.5% threshold; the update's block (+2) is stretched to 3 units so its three positions can be told apart
    def X(b):            # block number -> drawing position
        return b if b <= 2 else (2 + (b - 2) * 3 if b <= 3 else b + 2)
    fig, ax = plt.subplots(figsize=(10, 4.4))
    UPD, CLOSE = 3.5, X(7.5)                          # the ETH/USD update halfway through its block; the stETH/USD update in block +7
    t = [i / 20 for i in range(-50, 241)]
    mkt = [2500 + 15 / (1 + math.exp(-(x - 0.4) * 2.6)) for x in t]
    eth = [2500 if x < UPD else 2515 for x in t]
    steth = [2485 if x < CLOSE else 2510 for x in t]
    wst = [max(e, st) if abs(e / st - 1) <= 0.01 else st for e, st in zip(eth, steth)]
    ax.axvspan(0, UPD, color=BLUE, alpha=0.08, linewidth=0); ax.axvspan(UPD, CLOSE, color=ORANGE, alpha=0.08, linewidth=0)
    ax.axvspan(X(2), X(3), ymin=0, ymax=0.2, color=MUTED, alpha=0.12, linewidth=0)
    ax.plot(t, mkt, color=INK, linestyle="--", linewidth=1.3, label="ETH on the exchanges")
    ax.step(t, eth, where="post", color=BLUE, linewidth=2, label="ETH/USD feed = WETH and rETH redemption price")
    ax.step(t, steth, where="post", color=MUTED, linewidth=1.2, label="stETH/USD feed")
    ax.step(t, wst, where="post", color=ORANGE, linewidth=2, label="wstETH redemption price")
    ax.text(UPD / 2, 2520.5, "Window A\nevery branch priced too low", ha="center", color=BLUE, fontsize=9)
    ax.text((UPD + CLOSE) / 2, 2520.5, "Window B\nonly wstETH priced too low", ha="center", color=ORANGE_D, fontsize=9)
    ax.annotate("ETH/USD update lands\n(halfway through its block)", xy=(UPD, 2507), xytext=(UPD + 1.6, 2503), fontsize=8, color=INK2, arrowprops=dict(arrowstyle="-", color=MUTED))
    ax.annotate("stETH/USD update:\nwindow B closes", xy=(CLOSE, 2497), xytext=(CLOSE + 0.6, 2492), fontsize=8, color=INK2, arrowprops=dict(arrowstyle="-", color=MUTED))
    ax.annotate("ETH moves 0.5%:\nthe update is due", xy=(0, 2503), xytext=(-2.9, 2509), fontsize=8, color=INK2, arrowprops=dict(arrowstyle="-", color=MUTED))
    marks = [(X(0.5), "A1", BLUE_L), (X(1.5), "A1", BLUE_L), (2.7, "A2", BLUE), (3.85, "B1", ORANGE_D), (4.6, "B2", ORANGE), (X(3.5), "B3", ORANGE_L), (X(5.5), "B3", ORANGE_L)]
    for x, lab, c in marks:
        ax.plot([x], [2480.6], marker="v", color=c, markersize=8, markeredgecolor="white")
        ax.text(x, 2477.8, lab, ha="center", fontsize=8.5, color=INK)
    ax.text((X(2) + X(3)) / 2, 2475.0, "the update's block", ha="center", fontsize=7.5, color=INK2)
    ticks = [-2, -1, 0, 1, 2, 3, 4, 5, 6, 7, 8]
    ax.set_xticks([X(b) for b in ticks]); ax.set_xticklabels([f"{b:+d}" if b else "0" for b in ticks])
    ax.set_xlim(-3, X(8.6)); ax.set_ylim(2474, 2524)
    ax.set_xlabel("blocks (12 s) after ETH crosses the 0.5% threshold (the update's block drawn wider)"); ax.set_ylabel("USD per ETH")
    ax.legend(loc="upper center", bbox_to_anchor=(0.5, -0.17), ncol=2, fontsize=8)
    ax.set_title("One upward ETH move opens two windows (schematic). C, not shown: redemptions more than a minute from any update.",
                 loc="left", fontsize=9, color=INK)
    save(fig, "r_windows_timeline.png")


def r_timing():
    bins = R["timing"]["bins"]; labels = [b["label"] for b in bins]
    fig, ax = plt.subplots(figsize=(7.5, 3))
    x = range(len(bins))
    ax.bar([i - 0.19 for i in x], [b["observed"] for b in bins], width=0.36, color=BLUE, label="observed")
    ax.bar([i + 0.19 for i in x], [b["expected"] for b in bins], width=0.36, color=AWAY, label="if timing were unrelated to the update")
    for i, b in enumerate(bins):
        ax.text(i - 0.19, b["observed"] + 0.5, f"{b['observed']:.1f}%", ha="center", fontsize=8, color=INK)
        ax.text(i + 0.19, b["expected"] + 0.5, f"{b['expected']:.1f}%", ha="center", fontsize=8, color=INK2)
    ax.set_xticks(list(x)); ax.set_xticklabels(["same block", "next block", "2–5 blocks later\n(within a minute)", "1–10 minutes"])
    ax.set_ylabel("share of WETH redemptions (%)"); ax.set_ylim(0, 36)
    ax.legend(fontsize=8, loc="upper left")
    ax.set_title(f"When the next ETH/USD update came after a WETH redemption ({R['timing']['weth_txs']:,} redemptions)", loc="left", fontsize=9.5, color=INK)
    save(fig, "r_timing.png")


def r_offsets():
    o = R["offsets"]; labels = [x["label"] for x in o]
    fig, (a1, a2) = plt.subplots(2, 1, figsize=(8, 5), sharex=True, gridspec_kw=dict(hspace=0.35))
    cols = [BLUE_L] * 5 + [BLUE] + [ORANGE] + [ORANGE_L] * 5
    a1.bar(range(len(o)), [x["txs"] for x in o], color=cols, width=0.72)
    for i, x in enumerate(o): a1.text(i, x["txs"] + 6, str(x["txs"]), ha="center", fontsize=8, color=INK2)
    a1.set_ylabel("redemptions"); a1.set_title("Redemptions by block relative to the ETH/USD update", loc="left", fontsize=9.5, color=INK)
    for b, c, m in (("WETH", BLUE, "o"), ("wstETH", ORANGE, "s"), ("rETH", GREEN, "^")):
        a2.plot(range(len(o)), [x[b] for x in o], color=c, marker=m, markersize=4.5, linewidth=1.6, label=b)
    a2.axvline(5.5, color=INK2, linestyle="--", linewidth=0.9); a2.text(5.45, 1.38, "update", ha="right", fontsize=8, color=INK2)
    a2.axhline(0, color=MUTED, linewidth=0.8); a2.legend(ncol=3, fontsize=8, loc="upper left")
    a2.set_ylabel("median gap captured (%)"); a2.set_xticks(range(len(o))); a2.set_xticklabels(labels)
    a2.set_xlabel("blocks relative to the ETH/USD update")
    a2.set_title("Gap per branch: before the update every branch is underpriced; after it, only wstETH", loc="left", fontsize=9.5, color=INK)
    save(fig, "r_offsets.png")


def r_block():
    ib = R["inside_block"]
    cases = [("A2", "Ahead, same block", ib["A2"]["cases"], ib["A2"]["block"], ib["A2"]["redemption"], ib["A2"]["update"], "ETH/USD update", BLUE),
             ("B1", "Directly after (backrun)", ib["B1"]["cases"], ib["B1"]["block"], ib["B1"]["redemption"], ib["B1"]["update"], "ETH/USD update", ORANGE_D),
             ("", "Before the stETH/USD update\n(window B closes)", ib["B4"]["cases"], ib["B4"]["block"], ib["B4"]["redemption"], ib["B4"]["update"], "stETH/USD update", ORANGE),
             ("C", "Away from updates", ib["C"]["cases"], ib["C"]["block"], ib["C"]["redemption"], None, None, MUTED)]
    fig, axes = plt.subplots(1, 4, figsize=(9, 4))
    for ax, (code, title, n, size, red, upd, uname, col) in zip(axes, cases):
        ax.grid(False); ax.axis("off"); H = 300
        ax.add_patch(Rectangle((0.42, 0), 0.16, H, color="#f3f2ee", ec=AWAY))
        y = lambda p: H - p / size * H
        ax.add_patch(Rectangle((0.42, y(red) - 3), 0.16, 6, color=col)); ax.text(0.62, y(red), f"redemption\nposition {red}", va="center", fontsize=8, color=INK)
        if upd is not None:
            ax.add_patch(Rectangle((0.42, y(upd) - 2), 0.16, 4, color=INK2)); ax.text(0.38, y(upd), f"{uname}\nposition {upd}", va="center", ha="right", fontsize=8, color=INK2)
        ax.text(0.5, -18, f"median block: {size} txs", ha="center", fontsize=8, color=MUTED)
        ax.set_title(f"{code}  {title}\n{n:,} cases".strip(), fontsize=9, color=INK, loc="center")
        ax.set_xlim(0, 1); ax.set_ylim(-35, H + 5)
    save(fig, "r_block.png")


def r_operators():
    ops = R["operators"]; fig, ax = plt.subplots(figsize=(8, 3.6))
    for i, o in enumerate(ops):
        left = 0
        for k, label, c in CLASSES:
            v = o["mix"].get(k, 0); ax.barh(i, v, left=left, color=c, height=0.66, edgecolor="white", linewidth=0.6); left += v
        ax.text(101, i, f"{o['txs']:,}", va="center", fontsize=8, color=INK2)
    ax.set_yticks(range(len(ops))); ax.set_yticklabels([f"bot {i + 1}" for i in range(len(ops))]); ax.invert_yaxis()
    ax.set_xlim(0, 108); ax.set_xlabel("share of the bot's redemptions (%)"); ax.grid(axis="y", visible=False)
    ax.legend(handles=[Rectangle((0, 0), 1, 1, color=c) for _, _, c in CLASSES], labels=[l for _, l, _ in CLASSES], ncol=3, fontsize=7.5,
              loc="upper center", bbox_to_anchor=(0.5, -0.18))
    ax.set_title("Timing mix of the ten most active redemption contracts (number of redemptions on the right)", loc="left", fontsize=9.5, color=INK)
    save(fig, "r_operators.png", foot_y=-0.2)


def r_quarters():
    q = R["quarters"]; labels = [x["quarter"] for x in q]
    fig, (a1, a2) = plt.subplots(1, 2, figsize=(9, 3))
    a1.bar(labels, [x["builders"] for x in q], color=BLUE); a1.set_ylabel("% of gross profit")
    for i, x in enumerate(q): a1.text(i, x["builders"] + 1, f"{x['builders']:.0f}%", ha="center", fontsize=8, color=INK2)
    a1.set_title("Builders' share of the bots' gross profit", loc="left", fontsize=9.5, color=INK)
    a2.plot(labels, [x["effective_operators"] for x in q], color=ORANGE, marker="o", linewidth=1.6, label="effective operators")
    a2.plot(labels, [x["senders"] for x in q], color=AWAY, marker="o", linewidth=1.2, label="sender addresses")
    a2.legend(fontsize=8); a2.set_title("More addresses, not more competitors", loc="left", fontsize=9.5, color=INK)
    for a in (a1, a2): a.tick_params(axis="x", labelsize=7.5, rotation=30)
    save(fig, "r_quarters.png")


def r_peg():
    bk = R["peg"]["buckets"]; fig, (a1, a2) = plt.subplots(1, 2, figsize=(9.5, 3.4), gridspec_kw=dict(width_ratios=[1.25, 1]))
    for i, b in enumerate(bk):
        bottom = 0
        for k, label, c in CLASSES:
            v = b["mix"].get(k, 0); a1.bar(i, v, bottom=bottom, color=c, width=0.64, edgecolor="white", linewidth=0.6); bottom += v
        a1.text(i, 102, f"{b['txs']:,}", ha="center", fontsize=8, color=INK2)
    a1.set_xticks(range(len(bk))); a1.set_xticklabels([b["label"] for b in bk], fontsize=8); a1.set_ylim(0, 110)
    a1.set_ylabel("share of redemptions (%)"); a1.set_xlabel("BOLD price in the block before")
    a1.set_title("When redemptions happen, by BOLD price", loc="left", fontsize=9.5, color=INK)
    c = R["peg"]["contest"]; ns = ["1", "2", "3"]
    a2.bar([i - 0.19 for i in range(3)], [c[f"below_{n}"]["builders"] for n in ns], width=0.36, color=AWAY, label="BOLD < $0.999")
    a2.bar([i + 0.19 for i in range(3)], [c[f"above_{n}"]["builders"] for n in ns], width=0.36, color=BLUE, label="BOLD ≥ $0.999")
    for i, n in enumerate(ns):
        for side, dx in (("below", -0.19), ("above", 0.19)):
            v = c[f"{side}_{n}"]; a2.text(i + dx, v["builders"] + 1, f"{v['builders']:.0f}%", ha="center", fontsize=8, color=INK)
            a2.text(i + dx, -5, f"n={v['opportunities']}", ha="center", fontsize=7, color=MUTED)
    a2.set_xticks(range(3)); a2.set_xticklabels(["1 operator", "2 operators", "3 or more"]); a2.set_ylim(-8, 60)
    a2.set_ylabel("builders' share of gross profit (%)"); a2.legend(fontsize=8, loc="upper left")
    a2.set_title("Competition for one oracle update", loc="left", fontsize=9.5, color=INK)
    fig.legend(handles=[Rectangle((0, 0), 1, 1, color=cc) for _, _, cc in CLASSES], labels=[l for _, l, _ in CLASSES], ncol=3, fontsize=7.5,
               loc="lower center", bbox_to_anchor=(0.32, -0.12))
    save(fig, "r_peg.png", foot_y=-0.2)


def r_borrowers():
    """What redemptions cost the troves redeemed, per BOLD price: the site's real-rate definition (collateral at market price minus the
    BOLD at its pool price), as a share of the BOLD redeemed."""
    bk = R["peg"]["buckets"]; fig, ax = plt.subplots(figsize=(7, 2.8))
    vals = [b["loss_pct"] for b in bk]
    ax.bar(range(len(bk)), vals, color=[RED if v > 0 else GREEN for v in vals], width=0.6)
    for i, v in enumerate(vals): ax.text(i, v + 0.015 if v >= 0 else v - 0.015, f"{v:.2f}%", ha="center", va="bottom" if v >= 0 else "top", fontsize=8.5, color=INK)
    ax.set_ylim(min(0, min(vals)) - 0.05, max(vals) * 1.2)
    ax.axhline(0, color=MUTED, linewidth=0.8); ax.set_xticks(range(len(bk))); ax.set_xticklabels([b["label"] for b in bk], fontsize=8)
    ax.set_ylabel("% of the BOLD redeemed"); ax.set_xlabel("BOLD price in the block before")
    ax.set_title("What redemptions cost the troves redeemed, per BOLD price", loc="left", fontsize=9.5, color=INK)
    save(fig, "r_borrowers.png")


if __name__ == "__main__":
    for f in (pipeline, fee_decay, branch_order, two_step, queue_bands, chart_steps, waterfall,
              r_windows_timeline, r_timing, r_offsets, r_block, r_operators, r_quarters, r_peg, r_borrowers):
        f()
