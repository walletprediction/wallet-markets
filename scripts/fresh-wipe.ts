/*
  Fresh-launch wipe. Clears every market, round, bet, balance, deposit, payout, user, session, wallet check and
  cursor so the app starts as a brand-new launch. Keeps: the schema, the `kols` table (the listed wallets), manual
  wallet blocks, the RPC credit counter. It does not touch the pot wallet or its key (those live in the host env).

  Safe by default: with no flag it only prints what it would delete (dry run).
    node scripts/fresh-wipe.ts                 dry run against DB_PATH
    node scripts/fresh-wipe.ts --yes           really wipe. Backs the db up first (vacuum into <db>.bak-prefresh-<time>)
  Refuses to run while real money is still owed: any open round with bets, any payout that is not sent/blocked,
  or any queued deposit refund not yet sent. Pass --force-owed only after a human checked /api/ops/pot. Stop the app before running it
  (the app and this script must not write at the same time).
*/
import { openDb } from "../src/db.ts";
import { config } from "../src/config.ts";

const yes = process.argv.includes("--yes");
const forceOwed = process.argv.includes("--force-owed");
const db = openDb(config.dbPath);
const n = (sql: string) => (db.prepare(sql).get() as { n: number }).n;
const has = (t: string) => n(`select count(*) n from sqlite_master where type='table' and name='${t}'`) > 0;

const keep = new Set(["kols", "sqlite_sequence"]);
const tables = (db.prepare("select name from sqlite_master where type='table' and name not like 'sqlite_%' order by name").all() as { name: string }[])
  .map((r) => r.name).filter((t) => !keep.has(t));
console.log(`db: ${config.dbPath}`);
for (const t of tables) console.log(`  ${t.padEnd(16)} ${n(`select count(*) n from "${t}"`)} rows`);

const owed = {
  openBets: has("bets") ? n("select count(*) n from bets b join rounds r on r.id = b.round_id where r.status = 'open'") : 0,
  payoutsInFlight: has("payouts") ? n("select count(*) n from payouts where status not in ('sent','blocked')") : 0,
  refundsPending: has("deposits") && has("payouts") ? n("select count(*) n from deposits d where d.status = 'refund_queued' and not exists (select 1 from payouts p where p.key = 'dep:' || d.sig || ' refund' and p.status = 'sent')") : 0,
};
console.log("owed:", owed);
if ((owed.openBets || owed.payoutsInFlight || owed.refundsPending) && !forceOwed) {
  console.error("REFUSING: players are still owed money or have bets in open rounds. Settle or refund first, then rerun (or --force-owed after a human check).");
  process.exit(2);
}
if (!yes) { console.log("dry run only. add --yes to wipe."); process.exit(0); }

const backup = `${config.dbPath}.bak-prefresh-${new Date().toISOString().replace(/[:.]/g, "-")}`;
db.prepare("vacuum into ?").run(backup);
console.log("backup:", backup);

db.exec("pragma foreign_keys = off; begin immediate;");
try {
  for (const t of tables) {
    if (t === "meta") db.exec("delete from meta where k not like 'rpc_credits%'");
    else if (t === "wallet_blocks") db.exec("delete from wallet_blocks where source != 'manual'");
    else db.exec(`delete from "${t}"`);
  }
  if (has("sqlite_sequence")) db.exec("delete from sqlite_sequence where name != 'kols'");
  db.exec("commit");
} catch (e) { db.exec("rollback"); throw e; }
db.exec("pragma foreign_keys = on");
db.exec("vacuum");
console.log("wiped. restart the app; the feed repopulates markets from scratch.");
