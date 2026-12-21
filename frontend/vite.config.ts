import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: { "^/(metrics|cards|review-sessions)(/|[?]|$)": "http://localhost:8080" },
  },
  test: {
    coverage: { include: ["src/**/*.{ts,tsx}"] },
  },
});
