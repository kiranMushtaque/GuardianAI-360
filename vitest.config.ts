import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // Find tests in both src/ and tests/
    include: ["src/**/*.test.ts", "tests/**/*.test.ts"],
    globals: true,
  },
});
