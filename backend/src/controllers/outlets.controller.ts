import type { Request, Response, NextFunction } from "express"
import * as outletsService from "../services/outlets.service"

export async function list(_req: Request, res: Response, next: NextFunction) {
  try {
    const result = await outletsService.listOutlets()
    res.status(200).json(result)
  } catch (error) {
    next(error)
  }
}
