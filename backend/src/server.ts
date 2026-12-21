import { env } from "node:process";
import { resolve } from "node:path";
import express from "express";
import { applicationFor } from "./application/Application";
import { SystemClock } from "./infrastructure/clock/SystemClock";
import { createHttpApp } from "./infrastructure/http/HttpApp";
import { inMemoryWorkspace } from "./infrastructure/persistence/InMemoryWorkspace";
import { lovelace } from "./infrastructure/persistence/Lovelace";

const port = Number(env.PORT ?? 8080);
const application = applicationFor(inMemoryWorkspace(lovelace()), new SystemClock());

const app = createHttpApp(application);
app.use(express.static(resolve(__dirname, "../../frontend/dist")));
app.listen(port, () => {
  console.log(`Listening on http://localhost:${port}`);
});
