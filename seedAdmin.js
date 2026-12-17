require("dotenv").config();
const bcrypt = require("bcryptjs");
const pool = require("./src/dbconnection/db");

async function seedAdmin() {
  const name = process.env.ADMIN_NAME || "System Admin";
  const email = process.env.ADMIN_EMAIL || "admin@example.com";
  const password = process.env.ADMIN_PASSWORD;

  if (!password || password.length < 8) {
    throw new Error("Set ADMIN_PASSWORD (at least 8 characters) in .env before seeding.");
  }

  const existing = await pool.query("SELECT id FROM users WHERE email=$1", [email.toLowerCase()]);
  if (existing.rowCount) {
    console.log("Admin already exists:", email);
    return;
  }

  const hash = await bcrypt.hash(password, 12);
  await pool.query(
    "INSERT INTO users (name,email,password,role) VALUES ($1,$2,$3,'admin')",
    [name, email.toLowerCase(), hash]
  );
  console.log("Admin created:", email);
}

seedAdmin()
  .catch((error) => { console.error(error.message); process.exitCode = 1; })
  .finally(() => pool.end());
