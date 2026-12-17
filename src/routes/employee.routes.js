const router = require("express").Router();
const employee = require("../controllers/employee.controller");
const { authenticateToken, authorizeRoles } = require("../middleware/auth.middleware");

router.use(authenticateToken);
router.get("/my-profile", authorizeRoles("employee"), employee.getMyProfile);
router.get("/departments", authorizeRoles("admin"), employee.getDepartments);
router.get("/stats", authorizeRoles("admin"), employee.getDashboardStats);
router.post("/", authorizeRoles("admin"), employee.createEmployee);
router.get("/", authorizeRoles("admin"), employee.getEmployees);
router.get("/:id", authorizeRoles("admin"), employee.getEmployeeById);
router.put("/:id", authorizeRoles("admin"), employee.updateEmployee);
router.delete("/:id", authorizeRoles("admin"), employee.deleteEmployee);
router.patch("/:id/deactivate", authorizeRoles("admin"), employee.deactivateEmployee);

module.exports = router;
