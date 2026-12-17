// The PostgreSQL booking runtime serves one accommodation. Serialize decisions
// about its inventory on the database connection that commits those decisions.
export async function lockBookingInventory(tx) {
  await tx.query("SELECT pg_advisory_xact_lock(hashtext('chez-nours:booking-inventory'))");
}
