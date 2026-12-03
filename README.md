# Wallet Prediction Market

Every time a Solana launchpad coin graduates, a market opens: which listed wallet buys it next? Markets run in rounds. Put tokens on the wallet you think buys next. If you call it, you get paid.

Betting is closed until launch. It opens when the token's contract address is set in `NEW_CA` and `BETTING_MODE=real`.

## Run

    node --version      # 24.2 or newer, no dependencies to install
    npm start           # API, feed and watcher on :8787
    npm test
    npm run build:web   # static site into dist/

Config lives in `.env` (see `.env.example`) and `site.config.json`. Secrets, including the pot wallet key, are set only in the host environment and never committed.

## Launch

1. Set `NEW_CA` (the token mint). `node scripts/flip-real.ts <mint>` checks it on chain and prints the env values to set.
2. Set `BETTING_MODE=real`. Bets are verified token transfers into the pot wallet; payouts are sent from it.
3. `node scripts/fresh-wipe.ts` clears all markets, bets, balances and sessions for a clean start (dry run by default).
