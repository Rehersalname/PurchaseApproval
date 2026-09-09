import type { RequestHandler } from "express"

const publicRouteHandler: RequestHandler = (_req, _res, next) => {
  next()
}

export const publicRoute = Object.assign(publicRouteHandler, {
  isPublic: true as const,
})
