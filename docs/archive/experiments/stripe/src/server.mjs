import http from "node:http";
import { renderVerificationPage } from "./view.mjs";

async function readRaw(request) {
  const chunks = [];
  for await (const chunk of request) chunks.push(chunk);
  return Buffer.concat(chunks);
}

function jsonResult(status, body) {
  return {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
    body: JSON.stringify(body),
  };
}

export async function handleSpikeRequest({ method, url: requestUrl, headers = {}, rawBody = Buffer.alloc(0) }, harness) {
  const url = new URL(requestUrl, "http://spike.invalid");
  const header = (name) => headers[name] || headers[name.toLowerCase()] || headers[name.toUpperCase()];
  try {
    if (method === "POST" && url.pathname === "/api/checkout-sessions") {
      const body = JSON.parse(rawBody.toString("utf8"));
      const result = await harness.createCheckoutSession({
        holdId: body.holdId,
        idempotencyKey: header("idempotency-key"),
      });
      return jsonResult(201, result);
    }
    if (method === "POST" && url.pathname === "/webhooks/stripe") {
      const result = await harness.receiveWebhook(rawBody, header("stripe-signature"));
      return jsonResult(200, result);
    }
    if (method === "GET" && url.pathname === "/payment/return") {
      const verification = harness.getVerificationState(url.searchParams.get("holdId"));
      const locale = url.searchParams.get("locale") || "fr";
      return {
        status: 200,
        headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" },
        body: renderVerificationPage(verification, locale),
      };
    }
    return jsonResult(404, { code: "NOT_FOUND" });
  } catch (error) {
    return jsonResult(400, { code: "SPIKE_REQUEST_REJECTED", detail: error.message });
  }
}

export function createSpikeServer({ harness }) {
  return http.createServer(async (request, response) => {
    const result = await handleSpikeRequest({
      method: request.method,
      url: request.url,
      headers: request.headers,
      rawBody: await readRaw(request),
    }, harness);
    response.writeHead(result.status, result.headers);
    response.end(result.body);
  });
}
