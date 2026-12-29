import { Router } from "express"
import multer from "multer"
import * as usersController from "../../controllers/users.controller"
import { authenticate } from "../../middleware/authenticate"
import { authorize } from "../../middleware/authorize"
import { exclusiveUserAction } from "../../middleware/exclusive-user-action"
import { validate } from "../../middleware/validate"
import { AUTHENTICATED_ROLES } from "../../types/role"
import {
  avatarValidators,
  changeOwnPasswordValidators,
  createUserValidators,
  listUserValidators,
  patchUserValidators,
  resetUserPasswordValidators,
  userIdParamValidators,
} from "../../validators/user.validators"

export const usersRouter = Router()

const avatarUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
})

usersRouter.get(
  "/",
  authenticate,
  authorize("ADMIN", "BOSS"),
  listUserValidators,
  validate,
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

usersRouter.post(
  "/me/password",
  authenticate,
  authorize(...AUTHENTICATED_ROLES),
  exclusiveUserAction("password"),
  changeOwnPasswordValidators,
  validate,
  usersController.changeOwnPassword,
)

usersRouter.post(
  "/:id/password",
  authenticate,
  authorize("ADMIN", "BOSS"),
  resetUserPasswordValidators,
  validate,
  usersController.resetPassword,
)

usersRouter.post(
  "/me/avatar",
  authenticate,
  authorize(...AUTHENTICATED_ROLES),
  exclusiveUserAction("avatar"),
  avatarUpload.single("avatar"),
  avatarValidators,
  validate,
  usersController.uploadAvatar,
)

usersRouter.delete(
  "/me/avatar",
  authenticate,
  authorize(...AUTHENTICATED_ROLES),
  exclusiveUserAction("avatar"),
  usersController.deleteAvatar,
)

usersRouter.get(
  "/:id/avatar-file",
  authenticate,
  authorize(...AUTHENTICATED_ROLES),
  userIdParamValidators,
  validate,
  usersController.avatarFile,
)

usersRouter.patch(
  "/:id",
  authenticate,
  authorize("ADMIN", "BOSS"),
  patchUserValidators,
  validate,
  usersController.patch,
)

usersRouter.delete(
  "/:id",
  authenticate,
  authorize("ADMIN", "BOSS"),
  userIdParamValidators,
  validate,
  usersController.remove,
)
