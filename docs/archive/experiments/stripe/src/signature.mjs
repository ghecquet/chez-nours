import { createHmac, timingSafeEqual } from "node:crypto";

function parseHeader(header) {
  return String(header || "")
    .split(",")
    .map((part) => part.trim().split("="))
    .reduce((values, [key, value]) => {
      if (key && value) (values[key] ||= []).push(value);
      return values;
    }, {});
}

export function signStripePayload(rawBody, secret, timestamp) {
  const digest = createHmac("sha256", secret)
    .update(`${timestamp}.${rawBody}`)
    .digest("hex");
  return `t=${timestamp},v1=${digest}`;
}

export function verifyStripeSignature(rawBody, header, secret, {
  nowSeconds = Math.floor(Date.now() / 1000),
  toleranceSeconds = 300,
} = {}) {
  if (typeof rawBody !== "string" && !Buffer.isBuffer(rawBody)) {
    throw new TypeError("Webhook verification requires the untouched raw body.");
  }
  const raw = Buffer.isBuffer(rawBody) ? rawBody.toString("utf8") : rawBody;
  const values = parseHeader(header);
  const timestamp = Number(values.t?.[0]);
  if (!Number.isSafeInteger(timestamp) || !values.v1?.length) {
    throw new Error("Invalid Stripe-Signature header.");
  }
  if (Math.abs(nowSeconds - timestamp) > toleranceSeconds) {
    throw new Error("Stripe signature timestamp is outside the tolerance.");
  }
  const expected = createHmac("sha256", secret)
    .update(`${timestamp}.${raw}`)
    .digest();
  const valid = values.v1.some((candidate) => {
    if (!/^[a-f0-9]{64}$/i.test(candidate)) return false;
    const supplied = Buffer.from(candidate, "hex");
    return supplied.length === expected.length && timingSafeEqual(supplied, expected);
  });
  if (!valid) throw new Error("Stripe signature verification failed.");
  return { timestamp };
}
