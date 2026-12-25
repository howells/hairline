// Signed links. A token carries what it is for, who or what, and when it runs
// out, so confirming an address or approving a chart needs no stored state.
import { z } from "zod";

const tokenSchema = z.object({
  expires: z.number(),
  purpose: z.enum(["approve", "confirm"]),
  subject: z.string(),
});

type Purpose = z.infer<typeof tokenSchema>["purpose"];

const ALGORITHM = { hash: "SHA-256", name: "HMAC" };

const keyFrom = async (secret: string) =>
  await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    ALGORITHM,
    false,
    ["sign", "verify"]
  );

const encode = (bytes: Uint8Array) =>
  btoa(String.fromCodePoint(...bytes))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "");

/** The bytes, or none when the text was never base64. */
const decode = (text: string) => {
  try {
    return Uint8Array.from(
      atob(text.replaceAll("-", "+").replaceAll("_", "/")),
      (character) => character.codePointAt(0) ?? 0
    );
  } catch {
    return new Uint8Array();
  }
};

export const signToken = async (
  secret: string,
  purpose: Purpose,
  subject: string,
  days: number
) => {
  const body = new TextEncoder().encode(
    JSON.stringify({
      expires: Date.now() + days * 86_400_000,
      purpose,
      subject,
    })
  );

  const signature = await crypto.subtle.sign(
    ALGORITHM,
    await keyFrom(secret),
    body
  );

  return `${encode(body)}.${encode(new Uint8Array(signature))}`;
};

/** The token's subject, or nothing when it is forged, spent or for something else. */
export const readToken = async (
  secret: string,
  purpose: Purpose,
  token: string
): Promise<string | undefined> => {
  const [body = "", signature = ""] = token.split(".");
  const bytes = decode(body);

  const genuine = await crypto.subtle.verify(
    ALGORITHM,
    await keyFrom(secret),
    decode(signature),
    bytes
  );

  if (!genuine) {
    return undefined;
  }

  const parsed = tokenSchema.parse(JSON.parse(new TextDecoder().decode(bytes)));

  return parsed.purpose === purpose && parsed.expires > Date.now()
    ? parsed.subject
    : undefined;
};
