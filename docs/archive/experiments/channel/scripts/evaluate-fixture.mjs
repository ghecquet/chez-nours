import { readFile } from "node:fs/promises";

const fixturePath = process.argv[2];
if (!fixturePath) {
  console.error("usage: node evaluate-fixture.mjs <fixture.json>");
  process.exitCode = 2;
} else {
  const fixture = JSON.parse(await readFile(fixturePath, "utf8"));
  const evaluatedAt = Date.parse(fixture.evaluatedAt);

  if (!Number.isFinite(evaluatedAt)) {
    throw new Error("evaluatedAt must be an ISO-8601 instant");
  }

  const secondsOld = (value) => {
    const instant = Date.parse(value);
    if (!Number.isFinite(instant)) return Number.POSITIVE_INFINITY;
    return Math.max(0, (evaluatedAt - instant) / 1000);
  };

  const decisions = fixture.properties.map((property) => {
    const reasons = [];
    const availabilityAgeSeconds = secondsOld(property.availabilityObservedAt);
    const healthAgeSeconds = secondsOld(property.lastProviderSuccessAt);

    if (property.connectionState !== "connected") reasons.push("provider-disconnected");
    if (availabilityAgeSeconds > fixture.thresholds.availabilityMaxAgeSeconds) {
      reasons.push("availability-stale");
    }
    if (healthAgeSeconds > fixture.thresholds.healthMaxAgeSeconds) {
      reasons.push("provider-health-stale");
    }
    if (property.cursorGap) reasons.push("event-cursor-gap");
    if (property.unresolvedConflict) reasons.push("unresolved-conflict");

    return {
      propertyId: property.propertyId,
      decision: reasons.length === 0 ? "ALLOW" : "CLOSE",
      availabilityAgeSeconds,
      healthAgeSeconds,
      reasons
    };
  });

  const latestEvents = new Map();
  let duplicatesOrOlder = 0;
  for (const event of fixture.events) {
    const key = `${event.provider}:${event.externalId}`;
    const current = latestEvents.get(key);
    if (!current || event.version > current.version) {
      latestEvents.set(key, event);
    } else {
      duplicatesOrOlder += 1;
    }
  }

  console.log(JSON.stringify({
    evaluatedAt: fixture.evaluatedAt,
    decisions,
    eventProjection: {
      inputCount: fixture.events.length,
      retainedCount: latestEvents.size,
      duplicatesOrOlder,
      retained: [...latestEvents.values()]
        .sort((left, right) => left.externalId.localeCompare(right.externalId))
    }
  }, null, 2));
}
