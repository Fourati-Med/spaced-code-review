import { createRoot } from "react-dom/client";
import { App } from "./ui/App";
import { createReviewApi } from "./infrastructure/http";
import { tabSession } from "./infrastructure/sessionMemory";
import "./ui/styles.css";

const url = import.meta.env.VITE_API_URL ?? "";
createRoot(document.getElementById("root")!).render(
  <App api={createReviewApi(url)} memory={tabSession(url)} />,
);
