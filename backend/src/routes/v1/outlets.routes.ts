import { Router } from "express"
import * as outletsController from "../../controllers/outlets.controller"
import { authenticate } from "../../middleware/authenticate"
import { authorize } from "../../middleware/authorize"
import { AUTHENTICATED_ROLES } from "../../types/role"

export const outletsRouter = Router()

outletsRouter.get(
  "/",
  authenticate,
  authorize(...AUTHENTICATED_ROLES),
  outletsController.list,
)
