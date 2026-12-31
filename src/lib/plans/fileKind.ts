function headerText(bytes: Uint8Array, length = 80): string {
  return new TextDecoder("utf-8", { fatal: false }).decode(bytes.slice(0, length)).replace(/^\uFEFF/, "");
}

export function isDxfPlan(bytes: Uint8Array, mime: string, fileName: string): boolean {
  const name = fileName.toLowerCase();
  const mimeLower = mime.toLowerCase();
  if (name.endsWith(".dxf") || mimeLower.includes("dxf")) return true;
  const head = headerText(bytes).trimStart();
  return /^(0\s+SECTION|999\b)/.test(head);
}

export function isIfcPlan(bytes: Uint8Array, mime: string, fileName: string): boolean {
  const name = fileName.toLowerCase();
  const mimeLower = mime.toLowerCase();
  if (name.endsWith(".ifc") || mimeLower.includes("ifc")) return true;
  return headerText(bytes).includes("ISO-10303-21");
}

export function isCadPlanName(fileName: string, mime = ""): boolean {
  const value = `${fileName} ${mime}`.toLowerCase();
  return value.includes(".dxf") || value.includes(".ifc") || value.includes("dxf") || value.includes("ifc");
}
