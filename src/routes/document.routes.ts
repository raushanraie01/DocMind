import { Router, type Router as ExpressRouter } from "express";
import { uploadDocument } from "../controllers/document.controller.js";
import { upload } from "../middleware/upload.middleware.js";

const documentRouter: ExpressRouter = Router();
documentRouter.post("/upload", upload.single("file"), uploadDocument);

export default documentRouter;
