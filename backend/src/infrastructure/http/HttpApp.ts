import express, { type RequestHandler } from "express";
import type { Application } from "../../application/Application";
import { cardInput, measurement, reviewInput, sessionDate } from "./Input";
import { cardResponse, evaluationResponse, reviewResponse } from "./Responses";
import { handleError } from "./Errors";

const cors: RequestHandler = (req, res, next) => {
  res.set("Access-Control-Allow-Origin", "*");
  if (req.method === "OPTIONS") {
    res.set("Access-Control-Allow-Methods", "GET, POST, PATCH");
    res.set("Access-Control-Allow-Headers", "Content-Type");
    res.status(204).end();
    return;
  }
  next();
};

export function createHttpApp(application: Application) {
  const app = express();
  app.disable("x-powered-by");
  app.use(cors);
  app.use(express.json());

  app.get("/metrics", (_req, res) => {
    res.json(application.getMetrics().map(({ code, label, unit, comparison }) =>
      ({ code, label, unit, comparison }),
    ));
  });

  app.get("/cards", async (req, res) => {
    const tags = new URL(req.url, "http://localhost").searchParams.getAll("tags");
    const cards = await application.getCards(tags);
    res.json(cards.map(cardResponse));
  });

  app.post("/cards", async (req, res) => {
    const card = await application.createCard(cardInput(req.body));
    res.status(201).json(cardResponse(card));
  });

  app.post("/review-sessions", async (req, res) => {
    const hasBody = Number(req.headers["content-length"]) > 0 || req.headers["transfer-encoding"];
    if (req.body === undefined && hasBody) {
      throw new RangeError("Expected JSON.");
    }
    const { date, cards } = await application.startReviewSession(sessionDate(req.body));
    res.status(201).json({ date, cards: cards.map(cardResponse) });
  });

  app.post("/cards/:cardId/evaluation", async (req, res) => {
    const input = measurement(req.params.cardId, req.body);
    res.json(evaluationResponse(await application.evaluateMeasurement(input)));
  });

  app.patch("/cards/:cardId/review", async (req, res) => {
    const input = reviewInput(req.params.cardId, req.body);
    res.json(reviewResponse(await application.reviewCard(input)));
  });

  app.use(handleError);
  return app;
}
