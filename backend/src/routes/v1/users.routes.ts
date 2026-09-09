import { Router } from "express"
import * as usersController from "../../controllers/users.controller"
import { authenticate } from "../../middleware/authenticate"
import { authorize } from "../../middleware/authorize"
import { validate } from "../../middleware/validate"
import {
  createUserValidators,
  patchUserValidators,
} from "../../validators/user.validators"

export const usersRouter = Router()

usersRouter.get(
  "/",
  authenticate,
  authorize("ADMIN", "BOSS"),
  usersController.list,
)

usersRouter.post(
  "/",
  authenticate,
  authorize("ADMIN", "BOSS"),
  createUserValidators,
  validate,
  usersController.create,
)

usersRouter.patch(
  "/:id",
  authenticate,
  authorize("ADMIN", "BOSS"),
  patchUserValidators,
  validate,
  usersController.patch,
)
