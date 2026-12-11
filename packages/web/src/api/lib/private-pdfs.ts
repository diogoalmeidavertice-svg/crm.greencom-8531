import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

export const MAX_PDFS = 3;
export const MAX_PDF_BYTES = 2 * 1024 * 1024;
export const PDF_TYPE = "application/pdf";
export const validPdfName = (name: string) => name.length <= 160 && !/[\p{Cc}\p{Cf}/\\]/u.test(name) && /.+\.pdf$/i.test(name);
export const isPdf = (data: Uint8Array) => data.length >= 5 && new TextDecoder().decode(data.subarray(0, 5)) === "%PDF-";

export function privateObjectStorage(defaultType = "application/octet-stream", fallbackName = "anexo") {
  const { S3_ENDPOINT: endpoint, S3_BUCKET: Bucket, S3_ACCESS_KEY_ID: accessKeyId, S3_SECRET_ACCESS_KEY: secretAccessKey } = process.env;
  if (!endpoint || !Bucket || !accessKeyId || !secretAccessKey) throw new Error("Private storage is not configured");
  const s3 = new S3Client({ endpoint, region: "auto", credentials: { accessKeyId, secretAccessKey }, requestChecksumCalculation: "WHEN_REQUIRED", responseChecksumValidation: "WHEN_REQUIRED" });
  return {
    downloadUrl: (Key: string, name: string) => getSignedUrl(s3, new GetObjectCommand({ Bucket, Key, ResponseContentType: "application/octet-stream", ResponseContentDisposition: `attachment; filename="${fallbackName}"; filename*=UTF-8''${encodeURIComponent(name).replace(/['()*]/g, c => `%${c.charCodeAt(0).toString(16)}`)}`, ResponseCacheControl: "private, no-store" }), { expiresIn: 60 }),
    save: (Key: string, Body: Uint8Array, ContentType = defaultType) => s3.send(new PutObjectCommand({ Bucket, Key, Body, ContentType }), { abortSignal: AbortSignal.timeout(8000) }),
    remove: (Key: string) => s3.send(new DeleteObjectCommand({ Bucket, Key }), { abortSignal: AbortSignal.timeout(5000) }),
  };
}

export const privatePdfStorage = () => privateObjectStorage(PDF_TYPE, "documento.pdf");
