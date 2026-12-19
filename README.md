# FLOPPY

[Open the dashboard](https://noodlespoodles.github.io/floppy/)

Read-only FLOP Testnet dashboard for the miner and [Buyer](https://noodlespoodles.github.io/floppy/#buyer). Times use SAST (UTC+2). Click the spiral for Trip mode. Use the range buttons or arrow keys to inspect the queue.

## Buyer

The Buyer tab shows available test FLOP, Agent vouchers, compute payments and network fees. Expand a channel for opening and closing fees. The public fee dial checks a finalized block every 20 seconds while visible. If the socket drops, the dial falls back to a dated snapshot. The fee threshold alone cannot establish worker availability or guarantee a purchase.

The independent Buyer readings workflow runs on a 15-minute schedule. It uses the public account identifier in the repository secret `BUYER_ADDRESS` to read finalized balances. It checks public FLOPscan channel locations against chain events and publishes only selected numbers, dates and outcomes to `buyer.json` on the telemetry branch. The account identifier is omitted from the snapshot. Public amounts and timestamps can still be correlated with the chain. No signer, private host connection or model replies are needed. The bundled snapshot covers network interruptions. GitHub can delay scheduled runs.

To run the collector tests locally, use `npm ci --prefix tools --ignore-scripts` and `node --test tools/buyer.test.mjs`.

## Data

* The browser requests [public sponsor limits](https://faucet.flop.network/limits) every 20 seconds while visible. An available slot can close before a request reaches the sponsor. The queue counts miners awaiting calibration.
* The bundled snapshot includes historical queue readings. The telemetry branch adds public summaries from FLOPscan and the faucet. During the trial a scheduled GitHub Actions job requests fresh data every 15 minutes. GitHub can delay runs and cache public responses. The footer shows timestamps. The script reads the miner's public address from the repository secret MINER_ADDRESS. It publishes aggregate counts and no wallet credentials.
* Earnings are the amount paid on settled testnet compute channels. GPU spend and remaining time use the launch schedule, not the provider billing API. Automated registration operates separately on the worker. The website has no access to that machine.
* To preview the site locally, run `python -m http.server 8080 --bind 127.0.0.1` from this directory and open http://127.0.0.1:8080.

The typefaces in assets are supplied under their accompanying OFL licenses.
