import { Router } from "express"
import { authRouter } from "./auth.routes"
import { financeRouter } from "./finance.routes"
import { notificationsRouter } from "./notifications.routes"
import { purchaseRequestsRouter } from "./purchase-requests.routes"
import { queuesRouter } from "./queues.routes"
import { usersRouter } from "./users.routes"

export const v1Router = Router()

v1Router.use("/auth", authRouter)
v1Router.use("/users", usersRouter)
v1Router.use("/purchase-requests", purchaseRequestsRouter)
v1Router.use("/queues", queuesRouter)
v1Router.use("/notifications", notificationsRouter)
v1Router.use("/finance", financeRouter)
