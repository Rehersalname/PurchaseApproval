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

export async function manager(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await purchaseRequestsService.listQueue("manager", actor(req), pageQuery(req))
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

export async function buyer(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await purchaseRequestsService.listQueue("buyer", actor(req), pageQuery(req))
    res.status(200).json(result)
  } catch (error) {
    next(error)
  }
}

export async function manual(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await purchaseRequestsService.listQueue("manual", actor(req), pageQuery(req))
    res.status(200).json(result)
  } catch (error) {
    next(error)
  }
}
