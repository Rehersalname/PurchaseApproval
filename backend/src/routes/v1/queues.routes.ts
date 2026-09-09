import { Router } from "express"
import * as queuesController from "../../controllers/queues.controller"
import { authenticate } from "../../middleware/authenticate"
import { authorize } from "../../middleware/authorize"

export const queuesRouter = Router()

queuesRouter.get(
  "/manager",
  authenticate,
  authorize("MANAGER"),
  queuesController.manager,
)

queuesRouter.get("/boss", authenticate, authorize("BOSS"), queuesController.boss)

queuesRouter.get(
  "/buyer",
  authenticate,
  authorize("BUYER"),
  queuesController.buyer,
)

queuesRouter.get(
  "/finance",
  authenticate,
  authorize("MANAGER"),
  queuesController.finance,
)
