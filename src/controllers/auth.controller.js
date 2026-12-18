const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const pool = require("../dbconnection/db");

const cookieSecurityOptions = () => ({
  secure: process.env.NODE_ENV === "production" || process.env.COOKIE_SECURE === "true",
  sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
});

const cookieOptions = () => ({
  httpOnly: true,
  ...cookieSecurityOptions(),
  maxAge: 24 * 60 * 60 * 1000,
  path: "/",
});

function createToken(user) {
  return jwt.sign(
    { id: user.id, email: user.email, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || "1d" }
  );
}

// Admin-only endpoint. Create the first admin with: npm run seed:admin
exports.register = async (req, res) => {
  const { name, email, password, role = "employee" } = req.body;

  if (!name || !email || !password) {
    return res.status(400).json({ message: "Name, email and password are required" });
  }
  if (password.length < 8) {
    return res.status(400).json({ message: "Password must be at least 8 characters" });
  }
  if (!["admin", "employee"].includes(role)) {
    return res.status(400).json({ message: "Invalid role" });
  }

  try {
    const existing = await pool.query("SELECT id FROM users WHERE email = $1", [email.toLowerCase()]);
    if (existing.rowCount) return res.status(409).json({ message: "Email already registered" });

    const hash = await bcrypt.hash(password, 12);
    const result = await pool.query(
      `INSERT INTO users (name, email, password, role)
       VALUES ($1, $2, $3, $4)
       RETURNING id, name, email, role, is_active`,
      [name.trim(), email.toLowerCase(), hash, role]
    );
    res.status(201).json({ message: "User created successfully", user: result.rows[0] });
  } catch (error) {
    console.error("Register error:", error);
    res.status(500).json({ message: "Unable to create user" });
  }
};

exports.login = async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ message: "Email and password are required" });

  try {
    const result = await pool.query(
      "SELECT id, name, email, password, role, is_active FROM users WHERE email = $1",
      [email.toLowerCase()]
    );
    const user = result.rows[0];
    if (!user || !(await bcrypt.compare(password, user.password))) {
      return res.status(401).json({ message: "Invalid email or password" });
    }
    if (!user.is_active) return res.status(403).json({ message: "Your account is deactivated" });

    const token = createToken(user);
    res.cookie("token", token, cookieOptions());
    res.json({
      message: "Login successful",
      user: { id: user.id, name: user.name, email: user.email, role: user.role }
    });
  } catch (error) {
    console.error("Login error:", error);
    res.status(500).json({ message: "Unable to login" });
  }
};

exports.logout = (req, res) => {
  res.clearCookie("token", {
    httpOnly: true,
    ...cookieSecurityOptions(),
    path: "/",
  });
  res.json({ message: "Logged out successfully" });
};

exports.me = async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT id, name, email, role, is_active, created_at FROM users WHERE id = $1",
      [req.user.id]
    );
    if (!result.rowCount || !result.rows[0].is_active) {
      return res.status(401).json({ message: "User account is unavailable" });
    }
    res.json({ user: result.rows[0] });
  } catch (error) {
    console.error("Current user error:", error);
    res.status(500).json({ message: "Unable to get current user" });
  }
};
