const express = require("express");
const router = express.Router();

const {
    getEmployeeStatus
} = require("../controllers/dashboard.controller");

// Employee status API
router.get("/employee-status", getEmployeeStatus);

module.exports = router;