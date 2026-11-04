import express from "express";
import pg from "pg";
import fs from "fs";

const { Pool } = pg;

const password = fs.readFileSync(process.env.POSTGRES_PASSWORD_FILE, "utf8").trim();
const app = express();
const port = process.env.PORT || 3000;

const pool = new Pool({
  host: "db",
  port: 5432,
  user: process.env.POSTGRES_USER,
  password: password,
  database: process.env.POSTGRES_DB,
});

app.get("/api/health", async (req, res) => {
  try {
    const r = await pool.query("SELECT 1 as ok");
    res.json({ status: "ok", db: r.rows[0].ok });
  } catch (e) {
    res.status(500).json({ status: "error", error: e.message });
  }
});

app.get("/api/message", async (req, res) => {
  res.json({ message: "Hello from API" });
});

app.listen(port, () => {
  console.log(`API listening on port ${port}`);
});
