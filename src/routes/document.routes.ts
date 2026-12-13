import { Router, type Router as ExpressRouter } from "express";
import { processUploadedDocument, uploadDocument } from "../controllers/document.controller.js";
import { upload } from "../middleware/upload.middleware.js";

const documentRouter: ExpressRouter = Router();
documentRouter.post("/upload", upload.single("file"), uploadDocument);
documentRouter.post("/:documentId/process", processUploadedDocument);

export default documentRouter;
