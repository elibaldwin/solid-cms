import { expect, test } from "bun:test";
import { commerceUrl } from "../src/server/commerce";

test("TEST-2: the mock commerce platform fails when its port is taken, instead of using whatever answers there", async () => {
  const other = Bun.serve({ port: 0, fetch: () => Response.json({}) });
  delete process.env.COMMERCE_URL;
  process.env.COMMERCE_PORT = String(other.port);
  try {
    await expect(commerceUrl()).rejects.toThrow(`The mock commerce platform can't listen on port ${other.port}`);
  } finally {
    void other.stop(true);
  }
});
