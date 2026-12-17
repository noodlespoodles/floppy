# FLOPPY

[Open the dashboard](https://noodlespoodles.github.io/floppy/)

Read-only FLOP Testnet dashboard for a single compute worker. The trial runs on 17 December 2026, 07:56 to 15:56 SAST. Times use UTC+2. Click the spiral for Trip mode. Use the range buttons or arrow keys to inspect the queue.

## Data

* The browser requests [public sponsor limits](https://faucet.flop.network/limits) every 20 seconds while visible. An available slot can close before a request reaches the sponsor. The queue counts miners awaiting calibration.
* The bundled snapshot includes historical queue readings. The telemetry branch adds public summaries from FLOPscan and the faucet. During the trial a scheduled GitHub Actions job requests fresh data every 15 minutes. GitHub can delay runs and cache public responses. The footer shows timestamps. The script reads the miner's public address from the repository secret MINER_ADDRESS. It publishes aggregate counts and no wallet credentials.
* Earnings are the amount paid on settled testnet compute channels. GPU spend and remaining time use the launch schedule, not the provider billing API. Automated registration operates separately on the worker. The website has no access to that machine.
* To preview the site locally, run `python -m http.server 8080 --bind 127.0.0.1` from this directory and open http://127.0.0.1:8080.

The typefaces in assets are supplied under their accompanying OFL licenses.
