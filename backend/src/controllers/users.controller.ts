import type { Request, Response, NextFunction } from "express"
import type { Role } from "@prisma/client"
import { matchedData } from "express-validator"
import * as usersService from "../services/users.service"
import { inlineContentDisposition } from "../utils/content-disposition"

export async function list(req: Request, res: Response, next: NextFunction) {
  try {
    const { limit, cursor } = matchedData(req, { locations: ["query"] }) as {
      limit?: number
      cursor?: string
    }
    const result = await usersService.listUsers({ limit, cursor })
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

export async function remove(req: Request, res: Response, next: NextFunction) {
  try {
    const { id } = matchedData(req) as { id: string }
    await usersService.deleteUser(req.userId as string, id)
    res.status(204).send()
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

export async function changeOwnPassword(req: Request, res: Response, next: NextFunction) {
  try {
    const data = matchedData(req) as { currentPassword: string; newPassword: string }
    await usersService.changeOwnPassword(req.userId as string, data)
    res.status(204).send()
  } catch (error) {
    next(error)
  }
}

export async function resetPassword(req: Request, res: Response, next: NextFunction) {
  try {
    const data = matchedData(req) as { id: string; password: string }
    await usersService.resetUserPassword(req.userId as string, data.id, data.password)
    res.status(204).send()
  } catch (error) {
    next(error)
  }
}

export async function uploadAvatar(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.file) {
      throw new Error("avatar file missing")
    }
    const result = await usersService.uploadOwnAvatar(req.userId as string, req.file)
    res.status(200).json(result)
  } catch (error) {
    next(error)
  }
}

export async function deleteAvatar(req: Request, res: Response, next: NextFunction) {
  try {
    await usersService.deleteOwnAvatar(req.userId as string)
    res.status(204).send()
  } catch (error) {
    next(error)
  }
}

export async function avatarFile(req: Request, res: Response, next: NextFunction) {
  try {
    const { id } = matchedData(req) as { id: string }
    const { stream, mimeType, originalName } = await usersService.streamAvatarFile(id)
    res.setHeader("Content-Type", mimeType)
    res.setHeader("Content-Disposition", inlineContentDisposition(originalName))
    stream.on("error", next)
    stream.pipe(res)
  } catch (error) {
    next(error)
  }
}
