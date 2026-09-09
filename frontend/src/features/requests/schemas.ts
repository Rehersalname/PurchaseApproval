import { z } from "zod"

export const purchaseRequestSchema = z.object({
  title: z.string().min(1, { message: "Title is required" }),
  description: z.string().optional(),
  budgetAmount: z.coerce.number().min(0, { message: "Budget must be 0 or greater" }),
  currency: z.literal("MMK"),
})

export const receiptSchema = z.object({
  amount: z.coerce.number().min(0, { message: "Amount must be 0 or greater" }),
})

export const reviewSchema = z.object({
  note: z.string().optional(),
})

export const manualCloseSchema = z.object({
  note: z.string().min(1, { message: "A note is required" }),
})

export type PurchaseRequestInput = z.input<typeof purchaseRequestSchema>
export type PurchaseRequestValues = z.output<typeof purchaseRequestSchema>
export type ReceiptInput = z.input<typeof receiptSchema>
export type ReceiptValues = z.output<typeof receiptSchema>
export type ReviewValues = z.output<typeof reviewSchema>
export type ManualCloseValues = z.output<typeof manualCloseSchema>
