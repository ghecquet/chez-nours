export class PostgresReservationRepository {
  constructor({ database } = {}) {
    if (!database || typeof database.query !== 'function') throw new TypeError('database is required');
    this.database = database;
  }

  async historyForCustomer(customerId) {
    const result = await this.database.query(
      `SELECT booking_id, guest_email, guest_count, check_in, check_out,
              total_minor, currency, status, created_at, updated_at
       FROM bookings WHERE guest_email = (SELECT normalized_email FROM customers WHERE id = $1)
       ORDER BY created_at DESC, booking_id DESC`,
      [String(customerId)],
    );
    const dateOnly = (value) => value instanceof Date ? value.toISOString().slice(0, 10) : String(value).slice(0, 10);
    return result.rows.map((row) => ({
      id: row.booking_id,
      status: row.status,
      itinerary: { checkIn: dateOnly(row.check_in), checkOut: dateOnly(row.check_out), guestCount: Number(row.guest_count) },
      billing: { totalMinor: Number(row.total_minor), currency: row.currency },
    }));
  }

  async findOwned(customerId, bookingId) {
    const rows = await this.historyForCustomer(customerId);
    return rows.find((row) => row.id === String(bookingId)) ?? null;
  }
}
