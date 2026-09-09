import type { Request, Response, NextFunction } from "express"
import * as purchaseRequestsService from "../services/purchase-requests.service"

export async function manager(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await purchaseRequestsService.listQueue("manager", {
      userId: req.userId as string,
      role: req.role as string,
    })
    res.status(200).json(result)
  } catch (error) {
    next(error)
  }
}

export async function boss(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await purchaseRequestsService.listQueue("boss", {
      userId: req.userId as string,
      role: req.role as string,
    })
    res.status(200).json(result)
  } catch (error) {
    next(error)
  }
}

export async function buyer(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await purchaseRequestsService.listQueue("buyer", {
      userId: req.userId as string,
      role: req.role as string,
    })
    res.status(200).json(result)
  } catch (error) {
    next(error)
  }
}

export async function finance(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await purchaseRequestsService.listQueue("finance", {
      userId: req.userId as string,
      role: req.role as string,
    })
    res.status(200).json(result)
  } catch (error) {
    next(error)
  }
}
