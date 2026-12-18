const bcrypt = require("bcryptjs");
const pool = require("../dbconnection/db");

const employeeSelect = `

  SELECT e.id, u.id AS user_id, u.name, u.email, u.is_active,
         d.id AS department_id, d.department_name,
         e.designation, e.salary, e.phone, e.joining_date, e.created_at
  FROM employees e
  JOIN users u ON u.id = e.user_id
  LEFT JOIN departments d ON d.id = e.department_id
`;

exports.createEmployee = async (req, res) => {
  const { name, email, password, department_id, designation, salary, phone, joining_date } = req.body;
  if (!name || !email || !password) {
    return res.status(400).json({ message: "Name, email and password are required" });
  }
  if (password.length < 8) return res.status(400).json({ message: "Password must be at least 8 characters" });

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const existing = await client.query("SELECT id FROM users WHERE email = $1", [email.toLowerCase()]);
    if (existing.rowCount) {
      await client.query("ROLLBACK");
      return res.status(409).json({ message: "Email already registered" });
    }

    const hash = await bcrypt.hash(password, 12);
    const userResult = await client.query(
      `INSERT INTO users (name, email, password, role)
       VALUES ($1, $2, $3, 'employee') RETURNING id`,
      [name.trim(), email.toLowerCase(), hash]
    );
    const employeeResult = await client.query(
      `INSERT INTO employees (user_id, department_id, designation, salary, phone, joining_date)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
      [userResult.rows[0].id, department_id || null, designation || null,
       salary === "" || salary == null ? null : Number(salary), phone || null, joining_date || null]
    );
    await client.query("COMMIT");
    res.status(201).json({ message: "Employee created successfully", id: employeeResult.rows[0].id });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Create employee error:", error);
    res.status(500).json({ message: "Unable to create employee" });
  } finally {
    client.release();
  }
};

exports.getEmployees = async (req, res) => {
  try {
    const { search = "", department_id, page = 1, limit = 10 } = req.query;
    const pageNumber = Math.max(parseInt(page, 10) || 1, 1);
    const pageSize = Math.min(Math.max(parseInt(limit, 10) || 10, 1), 100);
    const offset = (pageNumber - 1) * pageSize;
    const values = [`%${search}%`];
    let where = "WHERE (u.name ILIKE $1 OR u.email ILIKE $1 OR COALESCE(e.designation, '') ILIKE $1)";
    if (department_id) {
      values.push(Number(department_id));
      where += ` AND e.department_id = $${values.length}`;
    }
    const count = await pool.query(
      `SELECT COUNT(*) FROM employees e JOIN users u ON u.id=e.user_id ${where}`,
      values
    );
    const rows = await pool.query(
      `${employeeSelect} ${where}
       ORDER BY e.id DESC LIMIT $${values.length + 1} OFFSET $${values.length + 2}`,
      [...values, pageSize, offset]
    );
    res.json({
      employees: rows.rows,
      pagination: { page: pageNumber, limit: pageSize, total: Number(count.rows[0].count),
        totalPages: Math.ceil(Number(count.rows[0].count) / pageSize) }
    });
  } catch (error) {
    console.error("Get employees error:", error);
    res.status(500).json({ message: "Unable to fetch employees" });
  }
};

exports.getEmployeeById = async (req, res) => {
  try {
    const result = await pool.query(`${employeeSelect} WHERE e.id = $1`, [req.params.id]);
    if (!result.rowCount) return res.status(404).json({ message: "Employee not found" });
    res.json({ employee: result.rows[0] });
  } catch (error) {
    console.error("Get employee error:", error);
    res.status(500).json({ message: "Unable to fetch employee" });
  }
};

exports.updateEmployee = async (req, res) => {
  const { name, email, department_id, designation, salary, phone, joining_date } = req.body;
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const found = await client.query("SELECT user_id FROM employees WHERE id = $1", [req.params.id]);
    if (!found.rowCount) {
      await client.query("ROLLBACK");
      return res.status(404).json({ message: "Employee not found" });
    }
    const userId = found.rows[0].user_id;
    if (email) {
      const duplicate = await client.query("SELECT id FROM users WHERE email=$1 AND id<>$2", [email.toLowerCase(), userId]);
      if (duplicate.rowCount) {
        await client.query("ROLLBACK");
        return res.status(409).json({ message: "Email already in use" });
      }
    }
    await client.query(
      `UPDATE users SET name=COALESCE($1,name), email=COALESCE($2,email)
       WHERE id=$3`,
      [name?.trim() || null, email?.toLowerCase() || null, userId]
    );
    await client.query(
      `UPDATE employees SET department_id=$1, designation=$2, salary=$3, phone=$4, joining_date=$5
       WHERE id=$6`,
      [department_id || null, designation || null, salary === "" || salary == null ? null : Number(salary),
       phone || null, joining_date || null, req.params.id]
    );
    await client.query("COMMIT");
    res.json({ message: "Employee updated successfully" });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Update employee error:", error);
    res.status(500).json({ message: "Unable to update employee" });
  } finally {
    client.release();
  }
};

exports.deleteEmployee = async (req, res) => {
  try {
    const result = await pool.query("DELETE FROM employees WHERE id=$1 RETURNING user_id", [req.params.id]);
    if (!result.rowCount) return res.status(404).json({ message: "Employee not found" });
    await pool.query("DELETE FROM users WHERE id=$1", [result.rows[0].user_id]);
    res.json({ message: "Employee deleted successfully" });
  } catch (error) {
    console.error("Delete employee error:", error);
    res.status(500).json({ message: "Unable to delete employee" });
  }
};

exports.deactivateEmployee = async (req, res) => {
  try {
    const result = await pool.query(
      `UPDATE users SET is_active = NOT is_active
       WHERE id=(SELECT user_id FROM employees WHERE id=$1)
       RETURNING is_active`,
      [req.params.id]
    );
    if (!result.rowCount) return res.status(404).json({ message: "Employee not found" });
    res.json({ message: result.rows[0].is_active ? "Employee activated" : "Employee deactivated",
      is_active: result.rows[0].is_active });
  } catch (error) {
    console.error("Deactivate employee error:", error);
    res.status(500).json({ message: "Unable to change employee status" });
  }
};

exports.getMyProfile = async (req, res) => {
  try {
    const result = await pool.query(
      `${employeeSelect} WHERE u.id=$1`,
      [req.user.id]
    );
    if (!result.rowCount) return res.status(404).json({ message: "Employee profile not found" });
    res.json({ employee: result.rows[0] });
  } catch (error) {
    console.error("My profile error:", error);
    res.status(500).json({ message: "Unable to fetch profile" });
  }
};

exports.getDepartments = async (req, res) => {
  try {
    const result = await pool.query("SELECT id, department_name FROM departments ORDER BY department_name");
    res.json({ departments: result.rows });
  } catch (error) {
    res.status(500).json({ message: "Unable to fetch departments" });
  }
};

exports.getDashboardStats = async (req, res) => {
  try {
    const [employees, active, departments] = await Promise.all([
      pool.query("SELECT COUNT(*) FROM employees"),
      pool.query("SELECT COUNT(*) FROM employees e JOIN users u ON u.id=e.user_id WHERE u.is_active=true"),
      pool.query("SELECT COUNT(*) FROM departments"),
    ]);
    res.json({
      totalEmployees: Number(employees.rows[0].count),
      activeEmployees: Number(active.rows[0].count),
      inactiveEmployees: Number(employees.rows[0].count) - Number(active.rows[0].count),
      totalDepartments: Number(departments.rows[0].count),
    });
  } catch (error) {
    res.status(500).json({ message: "Unable to fetch dashboard statistics" });
  }
};
