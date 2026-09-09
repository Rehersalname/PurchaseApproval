import type { Request, Response, NextFunction } from "express"
import { matchedData } from "express-validator"
import * as authService from "../services/auth.service"

export async function register(req: Request, res: Response, next: NextFunction) {
  try {
    const data = matchedData(req) as {
      name: string
      email: string
      password: string
    }
    const result = await authService.register(data)
    res.status(201).json(result)
  } catch (error) {
    next(error)
  }
}

export async function login(req: Request, res: Response, next: NextFunction) {
  try {
    const data = matchedData(req) as { email: string; password: string }
    const result = await authService.login(data)
    res.status(200).json(result)
  } catch (error) {
    next(error)
  }
}

export async function me(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await authService.getMe(req.userId as string)
    res.status(200).json(result)
  } catch (error) {
    next(error)
  }
}
