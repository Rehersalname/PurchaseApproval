import type { Readable } from "stream"
import { deleteStoredFile, openStoredFileStream, saveStoredFile } from "./file-store"

export async function saveAvatarFile(file: Express.Multer.File): Promise<string> {
  return saveStoredFile("avatar", file)
}

export async function openAvatarStream(storedName: string): Promise<Readable> {
  return openStoredFileStream("avatar", storedName)
}

export async function deleteAvatarFile(storedName: string): Promise<void> {
  await deleteStoredFile("avatar", storedName)
}
