import { Router } from "express"
import * as queuesController from "../../controllers/queues.controller"
import { authenticate } from "../../middleware/authenticate"
import { authorize } from "../../middleware/authorize"
import { validate } from "../../middleware/validate"
import { pageQueryValidators } from "../../validators/pagination.validators"

export const queuesRouter = Router()

queuesRouter.get(
  "/manager",
  authenticate,
  authorize("MANAGER"),
  pageQueryValidators,
  validate,
  queuesController.manager,
)

queuesRouter.get(
  "/boss",
  authenticate,
  authorize("BOSS"),
  pageQueryValidators,
  validate,
  queuesController.boss,
)

queuesRouter.get(
  "/buyer",
  authenticate,
  authorize("BUYER"),
  pageQueryValidators,
  validate,
  queuesController.buyer,
)

queuesRouter.get(
  "/manual",
  authenticate,
  authorize("MANAGER"),
  pageQueryValidators,
  validate,
  queuesController.manual,
)
