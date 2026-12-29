import type { Readable } from "stream"
import { deleteStoredFile, openStoredFileStream, saveStoredFile } from "./file-store"

export async function saveReceiptFile(file: Express.Multer.File): Promise<string> {
  return saveStoredFile("receipt", file)
}

export async function openReceiptStream(storedName: string): Promise<Readable> {
  return openStoredFileStream("receipt", storedName)
}

export async function deleteReceiptFile(storedName: string): Promise<void> {
  await deleteStoredFile("receipt", storedName)
}
