import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    projects: [
      {
        test: {
          name: "unit",
          include: ["tests/{unit,plans}/**/*.test.{ts,tsx}"],
        },
      },
      {
        test: {
          name: "db",
          include: ["tests/integration/**/*.test.{ts,tsx}"],
          // Each query is a round trip to Neon in Singapore, about 0.2 s from a
          // GitHub runner, and one import alone makes 16 of them in a row.
          testTimeout: 60_000,
          hookTimeout: 60_000,
        },
      },
    ],
  },
});
