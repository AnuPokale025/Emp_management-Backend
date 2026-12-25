const pool = require("../dbconnection/db");

// 1. Employee creates report
const createReport = async (req, res) => {
    try {
        const { subject, category, description, priority, date } = req.body;

        if (!subject || !category || !description) {
            return res.status(400).json({
                success: false,
                message: "Please fill all required fields"
            });
        }

        const result = await pool.query(
            `INSERT INTO employee_reports
            (employee_id, subject, category, description, priority, date)
            VALUES ($1, $2, $3, $4, $5, $6)
            RETURNING *`,
            [
                req.user.id,
                subject,
                category,
                description,
                priority || "medium",
                date
            ]
        );

        res.status(201).json({
            success: true,
            message: "Report submitted successfully",
            data: result.rows[0]
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({
            success: false,
            message: "Failed to submit report"
        });
    }
};


// 2. Employee views their own reports
const getMyReports = async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT * FROM employee_reports
             WHERE employee_id = $1
             ORDER BY created_at DESC`,
            [req.user.id]
        );

        res.status(200).json({
            success: true,
            data: result.rows
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Failed to fetch reports"
        });
    }
};



// 3. Admin views all employee reports
const getAllReports = async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT
                r.*,
                u.name AS employee_name,
                u.email AS employee_email
            FROM employee_reports r
            JOIN users u ON r.employee_id = u.id
            ORDER BY r.created_at DESC
        `);

        res.status(200).json({
            success: true,
            data: result.rows
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Failed to fetch all reports"
        });
    }
};


// 4. Admin updates report status and response
const updateReport = async (req, res) => {
    try {
        const { status, admin_response } = req.body;
        const { id } = req.params;

        const allowedStatus = [
            "pending",
            "in_progress",
            "resolved",
            "rejected"
        ];

        if (!allowedStatus.includes(status)) {
            return res.status(400).json({
                success: false,
                message: "Invalid report status"
            });
        }

        const result = await pool.query(
            `UPDATE employee_reports
             SET status = $1,
                 admin_response = $2,
                 reviewed_by = $3,
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = $4
             RETURNING *`,
            [status, admin_response || null, req.user.id, id]
        );

        if (result.rowCount === 0) {
            return res.status(404).json({
                success: false,
                message: "Report not found"
            });
        }

        res.status(200).json({
            success: true,
            message: "Report updated successfully",
            data: result.rows[0]
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({
            success: false,
            message: "Failed to update report"
        });
    }
};

module.exports = {
    createReport,
    getMyReports,
    getAllReports,
    updateReport,
    
};