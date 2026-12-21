import type { ErrorRequestHandler } from "express";
import { CardNotFoundError, NoSessionError } from "../../application/Reviews";
import {
  CardNotProposedError,
  DuplicateSessionError,
  RepeatedReviewError,
} from "../../domain/session/Errors";

export const handleError: ErrorRequestHandler = (error, _req, res, _next) => {
  if (error instanceof CardNotFoundError) {
    res.status(404).end();
  } else if (error instanceof DuplicateSessionError) {
    res.status(409).json({ message: error.message });
  } else if (
    error instanceof NoSessionError ||
    error instanceof CardNotProposedError ||
    error instanceof RepeatedReviewError
  ) {
    res.status(400).json({ message: error.message });
  } else if (error instanceof RangeError || error instanceof URIError || [400, 413, 415].includes(error?.status)) {
    res.status(400).json({ message: "Invalid request." });
  } else {
    res.status(500).json({ message: "Internal server error." });
  }
};
