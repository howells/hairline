// Tests exercise the real tools and SDK. Only the Workers binding is local.
import { vi } from "vitest";

export const env = {
  AI: { run: vi.fn<() => Promise<Response>>() },
  HAIRLINE_PUBLIC_URL: "https://hairline.test",
};
