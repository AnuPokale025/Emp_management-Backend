const express = require("express");
const router = express.Router();

const {
    createReport,
    getMyReports,
    getAllReports,
    updateReport,
    deleteReport,
    deleteMyReport
} = require("../controllers/report.controller");

// Middleware imports
const { authenticateToken, authorizeRoles } = require("../middleware/auth.middleware");

// Employee APIs

// Create report
router.post(
    "/",
    authenticateToken,
    authorizeRoles("employee"),
    createReport
);


// Get employee's own reports
router.get(
    "/my",
    authenticateToken,
    authorizeRoles("employee"),
    getMyReports
);

// Admin APIs

// Get all employee reports
router.get(
    "/",
    authenticateToken,
    authorizeRoles("admin"),
    getAllReports
);


// Update report status
router.patch(
    "/:id",
    authenticateToken,
    authorizeRoles("admin"),
    updateReport
);

module.exports = router;