const express = require("express");
const cors = require("cors");
const admin = require("firebase-admin");

// 1) Load Firebase service account from env (Base64-encoded JSON)
const saB64 = process.env.FIREBASE_SERVICE_ACCOUNT; // set on Render
if (!saB64) {
  console.error("Missing FIREBASE_SERVICE_ACCOUNT env var");
  process.exit(1);
}
const sa = JSON.parse(Buffer.from(saB64, "base64").toString("utf8"));

// 2) Init Admin SDK (your Firebase Spark/free project)
admin.initializeApp({
  credential: admin.credential.cert(sa),
  projectId: sa.project_id
});
const db = admin.firestore();

// 3) Express app
const app = express();
app.use(cors());
app.use(express.json());

// PUBLIC: GET /quotes/random
app.get("/quotes/random", async (_req, res) => {
  try {
    const snap = await db.collection("quotes").get();
    const all = snap.docs.map(d => d.data());
    const pick = all.length
      ? all[Math.floor(Math.random() * all.length)]
      : { quote: "Keep going — future you will thank you.", author: "Unknown" };
    res.json(pick);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// PROTECTED: POST /quotes  (requires x-admin-key)
function requireAdminKey(req, res, next) {
  const incoming = req.header("x-admin-key");
  const configured = process.env.ADMIN_KEY;
  if (!configured) return res.status(500).json({ error: "Admin key not configured" });
  if (!incoming || incoming !== configured) return res.status(401).json({ error: "Unauthorized" });
  next();
}

app.post("/quotes", requireAdminKey, async (req, res) => {
  const { quote, author } = req.body || {};
  if (!quote || typeof quote !== "string") {
    return res.status(400).json({ error: "Field 'quote' (string) is required." });
  }
  await db.collection("quotes").add({ quote, author: author || "Unknown" });
  res.status(201).json({ status: "ok" });
});

const port = process.env.PORT || 3000;
app.listen(port, () => console.log(`Quotes API listening on ${port}`));
