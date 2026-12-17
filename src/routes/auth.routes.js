const router = require("express").Router();
const auth = require("../controllers/auth.controller");
const { authenticateToken, authorizeRoles } = require("../middleware/auth.middleware");

router.post("/login", auth.login);
router.post("/logout", authenticateToken, auth.logout);
router.get("/me", authenticateToken, auth.me);
router.post("/register", authenticateToken, authorizeRoles("admin"), auth.register);

module.exports = router;
