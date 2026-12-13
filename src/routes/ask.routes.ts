import { Router, type Router as ExpressRouter } from "express";
import { ask } from "../controllers/ask.controller.js";

const askRouter: ExpressRouter = Router();
askRouter.post("/", ask);

export default askRouter;
