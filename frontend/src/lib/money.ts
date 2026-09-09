export function formatMmk(value: number): string {
  return new Intl.NumberFormat("en", {
    style: "currency",
    currency: "MMK",
  }).format(value)
}
