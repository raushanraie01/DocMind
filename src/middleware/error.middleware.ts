import type { ErrorRequestHandler } from "express";
import multer from "multer";

export const errorHandler: ErrorRequestHandler = (error, _request, response, _next) => {
  const isMulterError = error instanceof multer.MulterError;
  const status = isMulterError
    ? error.code === "LIMIT_FILE_SIZE"
      ? 413
      : 400
    : typeof error?.status === "number"
      ? error.status
      : 500;
  const message = isMulterError
    ? error.code === "LIMIT_FILE_SIZE"
      ? "File exceeds the 10 MB upload limit."
      : error.code === "LIMIT_UNEXPECTED_FILE"
        ? `Unexpected file field${error.field ? ` '${error.field}'` : ""}. Send one PDF using the 'file' field.`
        : error.code === "LIMIT_FILE_COUNT"
          ? "Only one PDF file can be uploaded at a time."
          : `Invalid file upload (${error.code}).`
    : status >= 500
      ? "Internal server error"
      : String(error.message ?? "Request failed");

  if (status >= 500) console.error(error);
  response.status(status).json({ success: false, message });
};
