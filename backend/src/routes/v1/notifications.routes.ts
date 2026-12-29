import { Router } from "express"
import * as notificationsController from "../../controllers/notifications.controller"
import { authenticate } from "../../middleware/authenticate"
import { authorize } from "../../middleware/authorize"
import { validate } from "../../middleware/validate"
import { AUTHENTICATED_ROLES } from "../../types/role"
import { pageQueryValidators } from "../../validators/pagination.validators"
import { idParamValidators } from "../../validators/purchase-request.validators"

export const notificationsRouter = Router()

notificationsRouter.get(
  "/",
  authenticate,
  authorize(...AUTHENTICATED_ROLES),
  pageQueryValidators,
  validate,
  notificationsController.list,
)

notificationsRouter.post(
  "/:id/read",
  authenticate,
  authorize(...AUTHENTICATED_ROLES),
  idParamValidators,
  validate,
  notificationsController.markRead,
)
