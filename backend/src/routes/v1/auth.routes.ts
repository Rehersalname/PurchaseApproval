import { Router } from "express"
import * as authController from "../../controllers/auth.controller"
import { authRateLimit } from "../../middleware/auth-rate-limit"
import { authenticate } from "../../middleware/authenticate"
import { authorize } from "../../middleware/authorize"
import { publicRoute } from "../../middleware/public-route"
import { validate } from "../../middleware/validate"
import { AUTHENTICATED_ROLES } from "../../types/role"
import { loginValidators } from "../../validators/auth.validators"

export const authRouter = Router()

authRouter.post(
  "/login",
  publicRoute,
  authRateLimit,
  loginValidators,
  validate,
  authController.login,
)

authRouter.get(
  "/me",
  authenticate,
  authorize(...AUTHENTICATED_ROLES),
  authController.me,
)
