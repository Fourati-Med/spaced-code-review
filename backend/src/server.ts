import { env } from "node:process";
import { applicationFor } from "./application/Application";
import { SystemClock } from "./infrastructure/clock/SystemClock";
import { createHttpApp } from "./infrastructure/http/HttpApp";
import { inMemoryWorkspace } from "./infrastructure/persistence/InMemoryWorkspace";
import { lovelace } from "./infrastructure/persistence/Lovelace";

const port = Number(env.PORT ?? 8080);
const application = applicationFor(inMemoryWorkspace(lovelace()), new SystemClock());

createHttpApp(application).listen(port, () => {
  console.log(`Listening on http://localhost:${port}`);
});
