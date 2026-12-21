import "dotenv/config";
import crypto from "crypto";
import express from "express";
import cors from "cors";
import jwt from "jsonwebtoken";
import { Pool } from "pg";
import { executeTransfer } from "./transfer";

const app = express();
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const JWT_SECRET = process.env.JWT_SECRET!;
const APP_MODE = process.env.APP_MODE ?? "staging";

app.use(express.json());
app.use(
  cors({
    origin: [process.env.ALLOWED_ORIGIN ?? "https://github.io", "http://localhost:5500"],
  })
);

function hashValue(value: string) {
  return crypto.createHash("sha256").update(value).digest("hex");
}

function auth(req: express.Request, res: express.Response, next: express.NextFunction) {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) {
    return res.status(401).json({ error: "UNAUTHORIZED" });
  }
  try {
    const payload = jwt.verify(header.slice(7), JWT_SECRET) as { userId: string; accountId: string };
    (req as any).session = payload;
    next();
  } catch {
    return res.status(401).json({ error: "INVALID_TOKEN" });
  }
}

app.post("/v1/auth/otp/request", async (req, res) => {
  const phone = String(req.body?.phone ?? "").trim();
  if (!phone) return res.status(400).json({ error: "PHONE_REQUIRED" });

  const code = String(crypto.randomInt(100000, 999999));
  const expiresAt = new Date(Date.now() + 5 * 60 * 1000);

  await pool.query(
    `INSERT INTO otp_challenges (phone, code_hash, expires_at) VALUES ($1, $2, $3)`,
    [phone, hashValue(code), expiresAt]
  );

  if (APP_MODE === "staging") {
    console.log(`[STAGING OTP] ${phone} -> ${code}`);
  }
  // في الإنتاج: أرسل code عبر مزوّد SMS معتمد بدلاً من طباعته
  res.json({ sent: true });
});

app.post("/v1/auth/otp/verify", async (req, res) => {
  const phone = String(req.body?.phone ?? "").trim();
  const code = String(req.body?.code ?? "").trim();
  const fullName = String(req.body?.fullName ?? "مستخدم رفيقي").trim();

  const ch = await pool.query(
    `SELECT * FROM otp_challenges
     WHERE phone = $1 AND consumed_at IS NULL AND expires_at > now()
     ORDER BY expires_at DESC LIMIT 1`,
    [phone]
  );
  if (!ch.rowCount) return res.status(400).json({ error: "OTP_EXPIRED" });

  const row = ch.rows[0];
  if (row.attempts >= 5) return res.status(429).json({ error: "TOO_MANY_ATTEMPTS" });

  if (row.code_hash !== hashValue(code)) {
    await pool.query(`UPDATE otp_challenges SET attempts = attempts + 1 WHERE id = $1`, [row.id]);
    return res.status(400).json({ error: "INVALID_OTP" });
  }

  await pool.query(`UPDATE otp_challenges SET consumed_at = now() WHERE id = $1`, [row.id]);

  let userRes = await pool.query(`SELECT id FROM users WHERE phone = $1`, [phone]);
  if (!userRes.rowCount) {
    userRes = await pool.query(
      `INSERT INTO users (full_name, phone, pin_hash) VALUES ($1, $2, $3) RETURNING id`,
      [fullName, phone, hashValue("unset")]
    );
  }
  const userId = userRes.rows[0].id;

  let accRes = await pool.query(
    `SELECT id FROM accounts WHERE user_id = $1 AND account_type = 'wallet' LIMIT 1`,
    [userId]
  );
  if (!accRes.rowCount) {
    accRes = await pool.query(
      `INSERT INTO accounts (user_id, currency, account_type) VALUES ($1, 'MRU', 'wallet') RETURNING id`,
      [userId]
    );
  }
  const accountId = accRes.rows[0].id;

  const token = jwt.sign({ userId, accountId }, JWT_SECRET, { expiresIn: "15m" });
  res.json({ accessToken: token, accountId });
});

app.get("/v1/wallets/me", auth, async (req, res) => {
  const { accountId } = (req as any).session;
  const bal = await pool.query(
    `SELECT COALESCE(SUM(
       CASE WHEN direction = 'credit' THEN amount_minor ELSE -amount_minor END
     ), 0) AS balance_minor
     FROM ledger_entries WHERE account_id = $1`,
    [accountId]
  );
  res.json({ currency: "MRU", balanceMinor: String(bal.rows[0].balance_minor) });
});

app.get("/v1/transactions", auth, async (req, res) => {
  const { accountId } = (req as any).session;
  const rows = await pool.query(
    `SELECT t.id, t.tx_type, t.description, t.created_at, e.direction, e.amount_minor
     FROM ledger_entries e
     JOIN ledger_transactions t ON t.id = e.transaction_id
     WHERE e.account_id = $1
     ORDER BY t.created_at DESC
     LIMIT 50`,
    [accountId]
  );
  res.json({ items: rows.rows });
});

app.post("/v1/transfers", auth, async (req, res) => {
  const { accountId } = (req as any).session;
  const idempotencyKey = String(req.headers["idempotency-key"] ?? "").trim();
  const recipientPhone = String(req.body?.recipientPhone ?? "").trim();
  const description = String(req.body?.description ?? "تحويل").trim();
  const amountMinor = BigInt(req.body?.amountMinor ?? 0);

  if (!idempotencyKey) return res.status(400).json({ error: "IDEMPOTENCY_KEY_REQUIRED" });

  const rec = await pool.query(
    `SELECT a.id FROM accounts a
     JOIN users u ON u.id = a.user_id
     WHERE u.phone = $1 AND a.account_type = 'wallet' LIMIT 1`,
    [recipientPhone]
  );
  if (!rec.rowCount) return res.status(404).json({ error: "RECIPIENT_NOT_FOUND" });

  try {
    const result = await executeTransfer({
      idempotencyKey,
      senderAccountId: accountId,
      recipientAccountId: rec.rows[0].id,
      amountMinor,
      description,
    });
    res.json(result);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

const port = Number(process.env.PORT ?? 3000);
app.listen(port, () => console.log(`RAFIQI API running on http://localhost:${port}`));
