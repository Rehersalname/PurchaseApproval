import type { Request, Response, NextFunction } from "express"
import { matchedData } from "express-validator"
import * as purchaseRequestsService from "../services/purchase-requests.service"
import { inlineContentDisposition } from "../utils/content-disposition"

function actor(req: Request) {
  return { userId: req.userId as string, role: req.role as string }
}

export async function list(req: Request, res: Response, next: NextFunction) {
  try {
    const query = matchedData(req, { locations: ["query"] }) as {
      status?: string
      submitterId?: string
      createdFrom?: string
      createdTo?: string
      updatedFrom?: string
      updatedTo?: string
      closedFrom?: string
      closedTo?: string
      limit?: number
      cursor?: string
    }
    const { limit, cursor, ...filters } = query
    const result = await purchaseRequestsService.listPurchaseRequests(
      filters,
      actor(req),
      { limit, cursor },
    )
    res.status(200).json(result)
  } catch (error) {
    next(error)
  }
}

export async function exportCsv(req: Request, res: Response, next: NextFunction) {
  try {
    const query = matchedData(req, { locations: ["query"] }) as {
      status?: string
      submitterId?: string
      createdFrom?: string
      createdTo?: string
      updatedFrom?: string
      updatedTo?: string
      closedFrom?: string
      closedTo?: string
    }
    const csv = await purchaseRequestsService.exportPurchaseRequestsCsv({
      status: query.status,
      submitterId: query.submitterId,
      createdFrom: query.createdFrom,
      createdTo: query.createdTo,
      updatedFrom: query.updatedFrom,
      updatedTo: query.updatedTo,
      closedFrom: query.closedFrom,
      closedTo: query.closedTo,
    })
    res.setHeader("Content-Type", "text/csv; charset=utf-8")
    res.setHeader(
      "Content-Disposition",
      'attachment; filename="purchase-requests.csv"',
    )
    res.status(200).send(csv)
  } catch (error) {
    next(error)
  }
}

export async function getById(req: Request, res: Response, next: NextFunction) {
  try {
    const { id } = matchedData(req) as { id: string }
    const result = await purchaseRequestsService.getPurchaseRequest(id)
    res.status(200).json(result)
  } catch (error) {
    next(error)
  }
}

export async function create(req: Request, res: Response, next: NextFunction) {
  try {
    const data = matchedData(req) as {
      title: string
      description?: string
      budgetAmount: number
      currency?: string
      outletId: string
      submit?: boolean
    }
    const result = await purchaseRequestsService.createPurchaseRequest(actor(req), data)
    res.status(201).json(result)
  } catch (error) {
    next(error)
  }
}

export async function patch(req: Request, res: Response, next: NextFunction) {
  try {
    const data = matchedData(req) as {
      id: string
      title?: string
      description?: string | null
      budgetAmount?: number
      currency?: string
      outletId?: string
    }
    const result = await purchaseRequestsService.patchPurchaseRequest(
      actor(req),
      data.id,
      data,
    )
    res.status(200).json(result)
  } catch (error) {
    next(error)
  }
}

export async function submit(req: Request, res: Response, next: NextFunction) {
  try {
    const { id } = matchedData(req) as { id: string }
    const result = await purchaseRequestsService.submitPurchaseRequest(actor(req), id)
    res.status(200).json(result)
  } catch (error) {
    next(error)
  }
}

export async function withdraw(req: Request, res: Response, next: NextFunction) {
  try {
    const { id } = matchedData(req) as { id: string }
    const result = await purchaseRequestsService.withdrawPurchaseRequest(actor(req), id)
    res.status(200).json(result)
  } catch (error) {
    next(error)
  }
}

export async function financeReview(req: Request, res: Response, next: NextFunction) {
  try {
    const data = matchedData(req) as {
      id: string
      decision: "APPROVE" | "REJECT"
      note?: string
    }
    const result = await purchaseRequestsService.financeReview(actor(req), data.id, data)
    res.status(200).json(result)
  } catch (error) {
    next(error)
  }
}

export async function bossReview(req: Request, res: Response, next: NextFunction) {
  try {
    const data = matchedData(req) as {
      id: string
      decision: "APPROVE" | "REJECT"
      note?: string
    }
    const result = await purchaseRequestsService.bossReview(actor(req), data.id, data)
    res.status(200).json(result)
  } catch (error) {
    next(error)
  }
}

export async function purchasingRefuse(req: Request, res: Response, next: NextFunction) {
  try {
    const data = matchedData(req) as { id: string; note: string }
    const result = await purchaseRequestsService.purchasingRefuse(actor(req), data.id, {
      note: data.note,
    })
    res.status(200).json(result)
  } catch (error) {
    next(error)
  }
}

export async function varianceAcknowledge(req: Request, res: Response, next: NextFunction) {
  try {
    const data = matchedData(req) as { id: string; note: string }
    const result = await purchaseRequestsService.varianceAcknowledge(actor(req), data.id, {
      note: data.note,
    })
    res.status(200).json(result)
  } catch (error) {
    next(error)
  }
}

export async function logReceipt(req: Request, res: Response, next: NextFunction) {
  try {
    const data = matchedData(req) as { id: string; amount: number }
    const files = Array.isArray(req.files) ? req.files : []
    const result = await purchaseRequestsService.logReceipt(actor(req), data.id, {
      amount: data.amount,
      files,
    })
    res.status(200).json(result)
  } catch (error) {
    next(error)
  }
}

export async function receiptFile(req: Request, res: Response, next: NextFunction) {
  try {
    const { id, receiptId } = matchedData(req) as { id: string; receiptId: string }
    const { stream, mimeType, downloadName } =
      await purchaseRequestsService.streamReceiptFile(id, receiptId)
    res.setHeader("Content-Type", mimeType)
    res.setHeader("Content-Disposition", inlineContentDisposition(downloadName))
    stream.on("error", next)
    stream.pipe(res)
  } catch (error) {
    next(error)
  }
}

export async function replaceProposalPhotos(req: Request, res: Response, next: NextFunction) {
  try {
    const { id } = matchedData(req) as { id: string }
    const files = Array.isArray(req.files) ? req.files : []
    const result = await purchaseRequestsService.replaceProposalPhotos(actor(req), id, files)
    res.status(200).json(result)
  } catch (error) {
    next(error)
  }
}

export async function proposalPhotoFile(req: Request, res: Response, next: NextFunction) {
  try {
    const { id, photoId } = matchedData(req) as { id: string; photoId: string }
    const { stream, mimeType, downloadName } =
      await purchaseRequestsService.streamProposalPhotoFile(id, photoId)
    res.setHeader("Content-Type", mimeType)
    res.setHeader("Content-Disposition", inlineContentDisposition(downloadName))
    stream.on("error", next)
    stream.pipe(res)
  } catch (error) {
    next(error)
  }
}

