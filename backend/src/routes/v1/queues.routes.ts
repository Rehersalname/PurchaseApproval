import { Router } from "express"
import * as queuesController from "../../controllers/queues.controller"
import { authenticate } from "../../middleware/authenticate"
import { authorize } from "../../middleware/authorize"
import { validate } from "../../middleware/validate"
import { pageQueryValidators } from "../../validators/pagination.validators"

export const queuesRouter = Router()

queuesRouter.get(
  "/boss",
  authenticate,
  authorize("BOSS"),
  pageQueryValidators,
  validate,
  queuesController.boss,
)

queuesRouter.get(
  "/finance",
  authenticate,
  authorize("FINANCE_MANAGER"),
  pageQueryValidators,
  validate,
  queuesController.finance,
)

queuesRouter.get(
  "/purchasing",
  authenticate,
  authorize("PURCHASING"),
  pageQueryValidators,
  validate,
  queuesController.purchasing,
)

queuesRouter.get(
  "/operations",
  authenticate,
  authorize("OPERATION_MANAGER"),
  pageQueryValidators,
  validate,
  queuesController.operations,
)
