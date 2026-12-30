// Tests exercise the real tools and SDK. Only the Workers binding is local.
import { vi } from "vitest";

interface RequestBody {
  messages: { content: string; role: string }[];
}

export const env = {
  AI: {
    run: vi.fn<(model: string, input: RequestBody) => Promise<Response>>(),
  },
  HAIRLINE_PUBLIC_URL: "https://hairline.test",
};
