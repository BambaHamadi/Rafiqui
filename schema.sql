ALTER TABLE users
  ADD COLUMN IF NOT EXISTS doc_type TEXT CHECK (doc_type IN ('national_id', 'passport')),
  ADD COLUMN IF NOT EXISTS doc_number_hash TEXT UNIQUE,
  ADD COLUMN IF NOT EXISTS doc_last4 CHAR(4),
  ADD COLUMN IF NOT EXISTS password_hash TEXT;

ALTER TABLE otp_challenges
  ADD COLUMN IF NOT EXISTS channel TEXT NOT NULL DEFAULT 'whatsapp'
  CHECK (channel IN ('whatsapp', 'sms'));
DOC_HMAC_SECRET=change-this-to-another-long-random-secret
WHATSAPP_TOKEN=
WHATSAPP_PHONE_NUMBER_ID=
WHATSAPP_OTP_TEMPLATE=rafiqi_otp
SMS_API_URL=
SMS_API_KEY=
function normalizeMauritaniaPhone(raw: string): string | null {
  const digits = raw.replace(/\D/g, "");
  const local = digits.startsWith("222") ? digits.slice(3) : digits;
  if (!/^[234]\d{7}$/.test(local)) return null;
  return `+222${local}`;
}

function validateStrongPasswordNoDuplicateDigits(password: string): string | null {
  if (password.length < 10) return "PASSWORD_TOO_SHORT";
  if (!/[a-z]/.test(password)) return "PASSWORD_NEEDS_LOWERCASE";
  if (!/[A-Z]/.test(password)) return "PASSWORD_NEEDS_UPPERCASE";
  if (!/\d/.test(password)) return "PASSWORD_NEEDS_DIGIT";
  if (!/[^A-Za-z0-9]/.test(password)) return "PASSWORD_NEEDS_SYMBOL";

  const seenDigits = new Set<string>();
  for (const ch of password) {
    if (ch >= "0" && ch <= "9") {
      if (seenDigits.has(ch)) return "PASSWORD_DUPLICATE_DIGIT";
      seenDigits.add(ch);
    }
  }
  return null;
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

function hashDocument(docType: string, docNumber: string): string {
  const normalized = docNumber.trim().toUpperCase().replace(/\s+/g, "");
  return crypto
    .createHmac("sha256", process.env.DOC_HMAC_SECRET!)
    .update(`${docType}:${normalized}`)
    .digest("hex");
}

async function dispatchOtp(phone: string, code: string, channel: "whatsapp" | "sms") {
  if (channel === "whatsapp" && process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID) {
    const url = `https://facebook.com{process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`;
    const res = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to: phone.replace("+", ""),
        type: "template",
        template: {
          name: process.env.WHATSAPP_OTP_TEMPLATE || "rafiqi_otp",
          language: { code: "ar" },
          components: [{ type: "body", parameters: [{ type: "text", text: code }] }],
        },
      }),
    });
    if (!res.ok) throw new Error("WHATSAPP_SEND_FAILED");
    return;
  }

  if (channel === "sms" && process.env.SMS_API_URL && process.env.SMS_API_KEY) {
    const res = await fetch(process.env.SMS_API_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.SMS_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        to: phone,
        message: `رمز التحقق في رفيقي بنك هو: ${code} (صالح لمدة 5 دقائق)`,
      }),
    });
    if (!res.ok) throw new Error("SMS_SEND_FAILED");
    return;
  }

  if (APP_MODE === "staging") {
    console.log(`[STAGING OTP via ${channel.toUpperCase()}] ${phone} -> ${code}`);
    return;
  }
  throw new Error("OTP_PROVIDER_NOT_CONFIGURED");
}

app.post("/v1/auth/otp/request", async (req, res) => {
  const phone = normalizeMauritaniaPhone(String(req.body?.phone ?? ""));
  const channel = req.body?.channel === "sms" ? "sms" : "whatsapp";
  if (!phone) return res.status(400).json({ error: "INVALID_PHONE" });

  const code = String(crypto.randomInt(100000, 999999));
  const expiresAt = new Date(Date.now() + 5 * 60 * 1000);

  await pool.query(
    `INSERT INTO otp_challenges (phone, code_hash, channel, expires_at) VALUES ($1, $2, $3, $4)`,
    [phone, hashValue(code), channel, expiresAt]
  );

  try {
    await dispatchOtp(phone, code, channel);
    res.json({ sent: true, phone, channel });
  } catch (err: any) {
    res.status(502).json({ error: err.message });
  }
});

app.post("/v1/auth/register", async (req, res) => {
  const phone = normalizeMauritaniaPhone(String(req.body?.phone ?? ""));
  const code = String(req.body?.code ?? "").trim();
  const fullName = String(req.body?.fullName ?? "").trim();
  const docType = req.body?.docType === "passport" ? "passport" : req.body?.docType === "national_id" ? "national_id" : null;
  const docNumber = String(req.body?.docNumber ?? "").trim().toUpperCase();
  const password = String(req.body?.password ?? "");

  if (!phone) return res.status(400).json({ error: "INVALID_PHONE" });
  if (!fullName) return res.status(400).json({ error: "FULL_NAME_REQUIRED" });
  if (!docType) return res.status(400).json({ error: "INVALID_DOC_TYPE" });

  const docValid =
    docType === "national_id" ? /^\d{10}$/.test(docNumber) : /^[A-Z0-9]{6,12}$/.test(docNumber);
  if (!docValid) return res.status(400).json({ error: "INVALID_DOC_NUMBER" });

  const pwError = validateStrongPasswordNoDuplicateDigits(password);
  if (pwError) return res.status(400).json({ error: pwError });

  const ch = await pool.query(
    `SELECT * FROM otp_challenges
     WHERE phone = $1 AND consumed_at IS NULL AND expires_at > now()
     ORDER BY expires_at DESC LIMIT 1`,
    [phone]
  );
  if (!ch.rowCount) return res.status(400).json({ error: "OTP_EXPIRED" });

  const challenge = ch.rows[0];
  if (challenge.attempts >= 5) return res.status(429).json({ error: "TOO_MANY_ATTEMPTS" });
  if (challenge.code_hash !== hashValue(code)) {
    await pool.query(`UPDATE otp_challenges SET attempts = attempts + 1 WHERE id = $1`, [challenge.id]);
    return res.status(400).json({ error: "INVALID_OTP" });
  }

  const docHash = hashDocument(docType, docNumber);
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query(`UPDATE otp_challenges SET consumed_at = now() WHERE id = $1`, [challenge.id]);

    const userRes = await client.query(
      `INSERT INTO users (full_name, phone, pin_hash, password_hash, doc_type, doc_number_hash, doc_last4, kyc_status)
       VALUES ($1, $2, $3, $3, $4, $5, $6, 'pending')
       RETURNING id`,
      [fullName, phone, hashPassword(password), docType, docHash, docNumber.slice(-4)]
    );
    const userId = userRes.rows[0].id;

    const accRes = await client.query(
      `INSERT INTO accounts (user_id, currency, account_type) VALUES ($1, 'MRU', 'wallet') RETURNING id`,
      [userId]
    );
    const accountId = accRes.rows[0].id;

    await client.query("COMMIT");
    const token = jwt.sign({ userId, accountId }, JWT_SECRET, { expiresIn: "15m" });
    res.status(201).json({ accessToken: token, accountId });
  } catch (err: any) {
    await client.query("ROLLBACK");
    if (err.code === "23505") return res.status(409).json({ error: "ACCOUNT_OR_DOC_EXISTS" });
    res.status(500).json({ error: "REGISTER_FAILED" });
  } finally {
    client.release();
  }
});
