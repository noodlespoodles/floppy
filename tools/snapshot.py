"""Publish a small aggregate from public FLOP Testnet records, never raw API rows."""
import json
import os
import re
import sys
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from pathlib import Path
from time import sleep, time
from urllib.error import HTTPError
from urllib.request import Request, urlopen

SCAN = "https://testnet.flopscan.io/api"
FAUCET = "https://faucet.flop.network"
UNIT = 10**18


def iso(seconds):
    return datetime.fromtimestamp(seconds, timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z")


def get(url, missing=None):
    request = Request(url, headers={"Accept": "application/json", "User-Agent": "FloppyDashboard/1.0"})
    for attempt in range(2):
        try:
            with urlopen(request, timeout=7) as response:
                return json.load(response)
        except HTTPError as err:
            if missing and err.code == 404 and json.load(err).get("error") == missing:
                return None
            if attempt or err.code < 500:
                raise
        except OSError:
            if attempt:
                raise
        sleep(2)


def registration(address):
    row = get(f"{SCAN}/miners/{address}", "Miner not found")
    if row is None:
        return {"registered": False}
    if row["address"] != address or type(row["isActive"]) is not bool:
        raise ValueError
    phase = (row.get("calibration") or {}).get("phase")
    return {"registered": row["isActive"], "calibration": phase if re.fullmatch(r"[A-Za-z _-]{1,32}", phase or "") else None}


def sponsorship(address):
    row = get(f"{FAUCET}/sponsor/status/{address}", "no sponsorship")
    if row is None:
        return {"sponsored": False}
    if row.get("account") != address or row.get("role") != "miner":
        raise ValueError
    settled = {leg["kind"] for leg in row["legs"] if leg["state"] == "settled"}
    return {"sponsored": row["success"] is True and {"stake", "ops"} <= settled}


def session_data(address):
    # Offset pagination can shift while new sessions open. Reject partial totals.
    seen = set()
    rows = []
    total = None
    paid = timed_out = amount = 0
    while total is None or len(rows) < total:
        page = get(f"{SCAN}/compute-channels?miner={address}&limit=100&offset={len(rows)}")
        meta, batch = page["pagination"], page["data"]
        if total is None:
            total = meta["total"]
        if (meta["total"] != total or meta["offset"] != len(rows) or meta["limit"] < 1
                or len(batch) != min(meta["limit"], total - len(rows))
                or meta["hasMore"] != (len(rows) + len(batch) < total)):
            raise ValueError
        for r in batch:
            if r["miner"] != address or r["channelId"] in seen:
                raise ValueError
            seen.add(r["channelId"])
            status = r["status"]
            raw = int(r["minerPaid"]) if status == "settled" and r["paymentStatus"] == "PAID" else 0
            if raw < 0:
                raise ValueError
            paid += raw > 0
            timed_out += status == "timedout"
            amount += raw
            rows.append({"at": iso(int(r["updatedAt"]) / 1000), "paid": raw / UNIT,
                         "status": status if status in ("open", "settled", "timedout", "closed") else "other"})
    return {"sessions": total, "paid": paid, "timedOut": timed_out, "earned": amount / UNIT,
            "latest": sorted(rows, key=lambda r: r["at"], reverse=True)[:10]}


def queue_point(now):
    data = get(f"{FAUCET}/limits")
    m = data["sponsor"]["miner"]
    stamp = int(datetime.fromisoformat(m["asOf"].replace("Z", "+00:00")).timestamp())
    if data["network"] != "testnet" or data.get("stale") or m.get("stale") or not -30 <= now - stamp <= 180:
        raise ValueError
    eligible = (m["status"] == "open" and m["automatic"]["open"] is True
                and not any(item.get("signingHeld") for item in (data, data["claimService"], m))
                and int(m["capacity"]["used"]) < int(m["capacity"]["max"])
                and int(m["automatic"]["uncalibrated"]) < int(m["automatic"]["max"])
                and int(m["dailyNewSponsorships"]["used"]) < int(m["dailyNewSponsorships"]["limit"])
                and int(m["dailyStakeBudget"]["usedFlop"]) < int(m["dailyStakeBudget"]["limitFlop"]))
    return {"point": [stamp, int(m["automatic"]["uncalibrated"]), int(eligible)]}


def snapshot(address, history):
    result = dict.fromkeys(("registered", "sponsored", "calibration", "sessions", "paid", "timedOut", "earned"))
    result["latest"] = []
    with ThreadPoolExecutor(max_workers=4) as pool:
        jobs = {pool.submit(read, address): read for read in (registration, sponsorship, session_data)}
        jobs[pool.submit(queue_point, int(time()))] = queue_point
        for task, read in jobs.items():
            try:
                result.update(task.result())
            except Exception:
                # HTTP and JSON exceptions can contain addresses. Only emit a field name.
                print(f"Unavailable source: {read.__name__}", file=sys.stderr)
    now = int(time())
    samples = {}
    for row in [*history, result.pop("point", None)]:
        if (isinstance(row, list) and len(row) == 3 and all(type(n) is int for n in row)
                and now - 48 * 3600 <= row[0] <= now + 30 and row[1] >= 0 and row[2] in (0, 1)):
            samples[row[0]] = row
    return {"asOf": iso(now), **result, "queue": sorted(samples.values())}


if __name__ == "__main__":
    address = os.environ.get("MINER_ADDRESS", "")
    if not re.fullmatch(r"[1-9A-HJ-NP-Za-km-z]{48}", address):
        sys.exit("Set MINER_ADDRESS to a valid Testnet address.")
    history = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8-sig")).get("queue", []) if len(sys.argv) > 1 else []
    print(json.dumps(snapshot(address, history), allow_nan=False, separators=(",", ":")))
