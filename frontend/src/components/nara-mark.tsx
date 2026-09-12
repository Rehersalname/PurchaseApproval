import { cn } from "@/lib/utils"

export function NaraMark({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 32 32"
      fill="none"
      className={cn("size-8 shrink-0", className)}
      aria-hidden
    >
      <rect width="32" height="32" rx="8" fill="#0F3D34" />
      <rect x="8" y="8" width="3.2" height="16" rx="1" fill="#F4F1EA" />
      <rect x="20.8" y="8" width="3.2" height="16" rx="1" fill="#F4F1EA" />
      <rect x="8" y="11.5" width="9.5" height="3" rx="1" fill="#F4F1EA" />
    </svg>
  )
}
