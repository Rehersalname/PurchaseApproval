import { Router } from "express"
import { authRouter } from "./auth.routes"
import { reportsRouter } from "./reports.routes"
import { notificationsRouter } from "./notifications.routes"
import { outletsRouter } from "./outlets.routes"
import { purchaseRequestsRouter } from "./purchase-requests.routes"
import { queuesRouter } from "./queues.routes"
import { usersRouter } from "./users.routes"

export const v1Router = Router()

v1Router.use("/auth", authRouter)
v1Router.use("/users", usersRouter)
v1Router.use("/outlets", outletsRouter)
v1Router.use("/purchase-requests", purchaseRequestsRouter)
v1Router.use("/queues", queuesRouter)
v1Router.use("/notifications", notificationsRouter)
v1Router.use("/reports", reportsRouter)
