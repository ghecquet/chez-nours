const json = (value, status = 200) => new Response(JSON.stringify(value), {
  status,
  headers: { "content-type": "application/json" },
});

async function allocate(db, input) {
  const { commandKey, holdId, nights } = input;
  if (!commandKey || !holdId || !Array.isArray(nights) || nights.length === 0) {
    return json({ code: "INVALID_REQUEST" }, 400);
  }
  const fingerprint = JSON.stringify({ holdId, nights });
  const prior = await db.prepare(
    "SELECT fingerprint, result_json FROM command_results WHERE command_key = ?",
  ).bind(commandKey).first();
  if (prior) {
    return prior.fingerprint === fingerprint
      ? json(JSON.parse(prior.result_json))
      : json({ code: "IDEMPOTENCY_CONFLICT" }, 409);
  }

  const createdAt = new Date().toISOString();
  const expiresAt = new Date(Date.now() + 30 * 60_000).toISOString();
  const result = { holdId, status: "ACTIVE" };
  const statements = [
    db.prepare(
      "INSERT INTO holds(id, status, expires_at, created_at) VALUES (?, 'ACTIVE', ?, ?)",
    ).bind(holdId, expiresAt, createdAt),
    ...nights.map((night) => db.prepare(
      "INSERT INTO night_allocations(property_id, night, kind, owner_id, expires_at) "
      + "VALUES ('chez-nours', ?, 'HOLD', ?, ?)",
    ).bind(night, holdId, expiresAt)),
    db.prepare(
      "INSERT INTO command_results(command_key, fingerprint, hold_id, result_json, created_at) "
      + "VALUES (?, ?, ?, ?, ?)",
    ).bind(commandKey, fingerprint, holdId, JSON.stringify(result), createdAt),
  ];

  try {
    await db.batch(statements);
    return json(result, 201);
  } catch (error) {
    // A racing retry of the same command can observe the committed result.
    const raced = await db.prepare(
      "SELECT fingerprint, result_json FROM command_results WHERE command_key = ?",
    ).bind(commandKey).first();
    if (raced?.fingerprint === fingerprint) return json(JSON.parse(raced.result_json));
    return json({ code: "ALLOCATION_CONFLICT" }, 409);
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === "GET" && url.pathname === "/health") return json({ ok: true });
    if (request.method === "GET" && url.pathname === "/state") {
      const holds = await env.DB.prepare("SELECT id, status FROM holds ORDER BY id").all();
      const allocations = await env.DB.prepare(
        "SELECT property_id, night, owner_id FROM night_allocations ORDER BY property_id, night",
      ).all();
      const commands = await env.DB.prepare(
        "SELECT command_key, fingerprint, result_json FROM command_results ORDER BY command_key",
      ).all();
      return json({ holds: holds.results, allocations: allocations.results, commands: commands.results });
    }
    if (request.method === "POST" && url.pathname === "/reset") {
      await env.DB.batch([
        env.DB.prepare("DELETE FROM night_allocations"),
        env.DB.prepare("DELETE FROM holds"),
        env.DB.prepare("DELETE FROM command_results"),
      ]);
      return json({ ok: true });
    }
    if (request.method === "POST" && url.pathname === "/allocate") {
      return allocate(env.DB, await request.json());
    }
    if (request.method === "POST" && url.pathname === "/expire") {
      const { holdId } = await request.json();
      const expired = new Date(Date.now() - 60_000).toISOString();
      await env.DB.batch([
        env.DB.prepare("UPDATE holds SET expires_at = ? WHERE id = ?").bind(expired, holdId),
        env.DB.prepare("UPDATE night_allocations SET expires_at = ? WHERE owner_id = ?").bind(expired, holdId),
        env.DB.prepare("DELETE FROM night_allocations WHERE expires_at <= ?").bind(new Date().toISOString()),
        env.DB.prepare(
          "UPDATE holds SET status = 'EXPIRED' WHERE status = 'ACTIVE' AND expires_at <= ?",
        ).bind(new Date().toISOString()),
      ]);
      return json({ ok: true });
    }
    return json({ code: "NOT_FOUND" }, 404);
  },
};
