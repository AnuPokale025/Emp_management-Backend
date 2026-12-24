const pool = require("../dbconnection/db");

const getEmployeeStatus = async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT
                COUNT(*) FILTER (
                    WHERE is_active = TRUE
                ) AS active,

                COUNT(*) FILTER (
                    WHERE is_active = FALSE
                ) AS inactive

            FROM users
            WHERE role = 'employee'
        `);

        res.status(200).json({
            success: true,
            data: {
                active: Number(result.rows[0].active),
                inactive: Number(result.rows[0].inactive)
            }
        });

    } catch (error) {
        console.error("Employee status error:", error);

        res.status(500).json({
            success: false,
            message: "Failed to fetch employee status"
        });
    }
};

module.exports = { getEmployeeStatus };