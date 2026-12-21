import type { JwtPayload } from "@/types/server";
import type { OwnedProject } from "@/services/projectAccessService";

export interface UploadedFile {
  fieldname: string;
  originalname: string;
  encoding: string;
  mimetype: string;
  size: number;
  destination: string;
  filename: string;
  path: string;
}

export interface HttpRequest {
  // JSON bodies stay untyped at the HTTP boundary; handlers validate the fields they use.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  body: any;
  query: Record<string, string | string[] | undefined>;
  params: Record<string, string>;
  headers: Record<string, string | undefined>;
  user?: JwtPayload;
  project?: OwnedProject;
  file?: UploadedFile;
  files?: UploadedFile[];
  header(name: string): string | undefined;
}

export interface HttpResponse {
  statusCode: number;
  headers: Record<string, string>;
  body?: unknown;
  downloadPath?: string;
  downloadName?: string;
  status(code: number): HttpResponse;
  json(payload: unknown): HttpResponse;
  setHeader(name: string, value: string): void;
  download(filePath: string, filename: string): HttpResponse;
}
