
require("dotenv").config();

const express = require("express");
const cors = require("cors");
const cookieParser = require("cookie-parser");
const pool = require("./src/dbconnection/db");


const app = express();

app.use(express.json());
app.use(cookieParser());


const allowedOrigins = [
  "http://localhost:3000",
  "https://emp-management-frontend-lovat.vercel.app/"
];

app.use(
  cors({
    origin: function (origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(new Error("CORS: Origin not allowed"));
      }
    },
    credentials: true
  })
);

// Test API
app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "Employee Management API is running"
  });
});

// Routes
app.use("/api/auth", require("./src/routes/auth.routes"));
app.use("/api/employees", require("./src/routes/employee.routes"));
app.use("/api/dashboard", require("./src/routes/dashboard.routes"));
app.use("/api/reports", require("./src/routes/report.routes"));

// Error handling
app.use((err, req, res, next) => {
  console.error("Server Error:", err.message);

  res.status(500).json({
    
    message: "Internal server error"
  });
});

const PORT = process.env.PORT || 5000;

async function startServer() {
  try {
    await pool.query("SELECT 1");
    console.log("PostgreSQL connected successfully");
  } catch (error) {
    console.error("PostgreSQL connection failed:", error.message);
    process.exitCode = 1;
    await pool.end();
    return;
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on port ${PORT}`);
  });
}

startServer();
