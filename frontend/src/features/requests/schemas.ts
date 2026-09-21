import { z } from "zod"

export const purchaseRequestSchema = z.object({
  title: z.string().min(1, { message: "Title is required" }),
  description: z.string().optional(),
  budgetAmount: z.coerce.number().min(0, { message: "Budget must be 0 or greater" }),
  currency: z.literal("MMK"),
  outletId: z.string().min(1, { message: "Choose an outlet" }),
})

export const receiptSchema = z.object({
  amount: z.coerce.number().min(0, { message: "Amount must be 0 or greater" }),
})

export const reviewSchema = z.object({
  note: z.string().optional(),
})

export const refuseSchema = z.object({
  note: z.string().trim().min(1, { message: "A note is required" }),
})

export type PurchaseRequestInput = z.input<typeof purchaseRequestSchema>
export type PurchaseRequestValues = z.output<typeof purchaseRequestSchema>
export type ReceiptInput = z.input<typeof receiptSchema>
export type ReceiptValues = z.output<typeof receiptSchema>
export type ReviewValues = z.output<typeof reviewSchema>
export type RefuseValues = z.output<typeof refuseSchema>
export const varianceAcknowledgeSchema = refuseSchema
export type VarianceAcknowledgeValues = RefuseValues
