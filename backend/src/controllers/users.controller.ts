import type { Request, Response, NextFunction } from "express"
import type { Role } from "@prisma/client"
import { matchedData } from "express-validator"
import * as usersService from "../services/users.service"

export async function list(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await usersService.listUsers()
    res.status(200).json(result)
  } catch (error) {
    next(error)
  }
}

export async function create(req: Request, res: Response, next: NextFunction) {
  try {
    const data = matchedData(req) as {
      name: string
      email: string
      password: string
      role: Role
    }
    const result = await usersService.createUser(data)
    res.status(201).json(result)
  } catch (error) {
    next(error)
  }
}

export async function patch(req: Request, res: Response, next: NextFunction) {
  try {
    const data = matchedData(req) as {
      id: string
      name?: string
      role?: Role
      isActive?: boolean
    }
    const result = await usersService.patchUser(req.userId as string, data.id, {
      name: data.name,
      role: data.role,
      isActive: data.isActive,
    })
    res.status(200).json(result)
  } catch (error) {
    next(error)
  }
}
