import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import multer from "multer";
import { extname, resolve } from "node:path";

const uploadDirectory = resolve(process.cwd(), "uploads");
mkdirSync(uploadDirectory, { recursive: true });

const storage = multer.diskStorage({
  destination: (_request, _file, callback) => callback(null, uploadDirectory),
  filename: (_request, file, callback) => callback(null, `${randomUUID()}${extname(file.originalname).toLowerCase()}`),
});

const fileFilter: multer.Options["fileFilter"] = (_request, file, callback) => {
  const isPdf = file.mimetype === "application/pdf" && extname(file.originalname).toLowerCase() === ".pdf";
  if (!isPdf) {
    const error = Object.assign(new Error("Only PDF files are allowed."), { status: 400 });
    callback(error);
    return;
  }
  callback(null, true);
};

export const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 10 * 1024 * 1024 },
});
