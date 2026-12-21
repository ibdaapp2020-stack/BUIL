export function formatQty(value: number | null | undefined): string {
  if (value == null || Number.isNaN(value)) return "—";
  const rounded = Math.round(value);
  if (Math.abs(value - rounded) < 1e-9) {
    return String(rounded).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  }
  return value.toFixed(2);
}

/** Visual order for PDF drawing. Excel and the UI keep logical Unicode order. */
export function toVisualRtl(input: string): string {
  if (!/[\u0590-\u05FF]/.test(input)) return input;
  const reversed = [...input].reverse().join("");
  return reversed.replace(/[A-Za-z0-9]+(?:[.,:%/-][A-Za-z0-9]+)*/g, (token) =>
    [...token].reverse().join(""),
  );
}
