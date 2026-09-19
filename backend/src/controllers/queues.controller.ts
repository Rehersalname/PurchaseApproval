import type { Request, Response, NextFunction } from "express"
import { matchedData } from "express-validator"
import * as purchaseRequestsService from "../services/purchase-requests.service"

function actor(req: Request) {
  return { userId: req.userId as string, role: req.role as string }
}

function pageQuery(req: Request) {
  return matchedData(req, { locations: ["query"] }) as {
    limit?: number
    cursor?: string
  }
}

export async function finance(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await purchaseRequestsService.listQueue("finance", actor(req), pageQuery(req))
    res.status(200).json(result)
  } catch (error) {
    next(error)
  }
}

export async function boss(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await purchaseRequestsService.listQueue("boss", actor(req), pageQuery(req))
    res.status(200).json(result)
  } catch (error) {
    next(error)
  }
}

export async function purchasing(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await purchaseRequestsService.listQueue("purchasing", actor(req), pageQuery(req))
    res.status(200).json(result)
  } catch (error) {
    next(error)
  }
}

export async function operations(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await purchaseRequestsService.listQueue("operations", actor(req), pageQuery(req))
    res.status(200).json(result)
  } catch (error) {
    next(error)
  }
}
