import { Router, type Router as ExpressRouter } from "express";
import { search } from "../controllers/search.controller.js";

const searchRouter: ExpressRouter = Router();
searchRouter.post("/", search);

export default searchRouter;
