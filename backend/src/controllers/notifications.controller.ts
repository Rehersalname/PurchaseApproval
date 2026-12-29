import type { Request, Response, NextFunction } from "express"
import { matchedData } from "express-validator"
import * as notificationsService from "../services/notifications.service"

export async function list(req: Request, res: Response, next: NextFunction) {
  try {
    const { limit, cursor } = matchedData(req, { locations: ["query"] }) as {
      limit?: number
      cursor?: string
    }
    const result = await notificationsService.listMyNotifications(
      req.userId as string,
      req.role as NonNullable<typeof req.role>,
      { limit, cursor },
    )
    res.status(200).json(result)
  } catch (error) {
    next(error)
  }
}

export async function markRead(req: Request, res: Response, next: NextFunction) {
  try {
    const { id } = matchedData(req) as { id: string }
    const result = await notificationsService.markNotificationRead(
      req.userId as string,
      id,
    )
    res.status(200).json(result)
  } catch (error) {
    next(error)
  }
}
