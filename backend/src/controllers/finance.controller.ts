import type { Request, Response, NextFunction } from "express"
import { matchedData } from "express-validator"
import * as financeService from "../services/finance.service"

export async function summary(_req: Request, res: Response, next: NextFunction) {
  try {
    const result = await financeService.getFinanceSummary()
    res.status(200).json(result)
  } catch (error) {
    next(error)
  }
}

export async function ledger(_req: Request, res: Response, next: NextFunction) {
  try {
    const result = await financeService.listLedger()
    res.status(200).json(result)
  } catch (error) {
    next(error)
  }
}

export async function reports(req: Request, res: Response, next: NextFunction) {
  try {
    const { from, to } = matchedData(req, { locations: ["query"] }) as {
      from?: string
      to?: string
    }
    const result = await financeService.getFinanceReports(from, to)
    res.status(200).json(result)
  } catch (error) {
    next(error)
  }
}

export async function exportReports(req: Request, res: Response, next: NextFunction) {
  try {
    const { from, to } = matchedData(req, { locations: ["query"] }) as {
      from?: string
      to?: string
    }
    const csv = await financeService.exportFinanceReportsCsv(from, to)
    res.setHeader("Content-Type", "text/csv; charset=utf-8")
    res.setHeader("Content-Disposition", 'attachment; filename="finance-report.csv"')
    res.status(200).send(csv)
  } catch (error) {
    next(error)
  }
}

export async function listAccounts(_req: Request, res: Response, next: NextFunction) {
  try {
    const result = await financeService.listAccounts()
    res.status(200).json(result)
  } catch (error) {
    next(error)
  }
}

export async function patchAccount(req: Request, res: Response, next: NextFunction) {
  try {
    const data = matchedData(req) as { id: string; openingBalance: number }
    const result = await financeService.patchAccount(data.id, {
      openingBalance: data.openingBalance,
    })
    res.status(200).json(result)
  } catch (error) {
    next(error)
  }
}
