# Beds24 Auto Action webhook

Staging endpoint:

`https://staging.chez-nours.com/api/v1/webhooks/beds24/auto-action`

Configure the Auto Action as an HTTP POST and include a body such as:

```json
{
  "eventKey": "[BOOKID]-PRE_ARRIVAL_2-[CURRENTDATE]",
  "bookingId": "[BOOKID]",
  "eventType": "PRE_ARRIVAL_2",
  "templateId": "CN_ARRIVAL_GUIDE",
  "occurredAt": "[CURRENTDATE]"
}
```

Authenticate with the same value as `BEDS24_WEBHOOK_SECRET`, preferably in the
`X-Beds24-Webhook-Secret` header. If the Auto Action screen cannot set a
custom header, use `?secret=...` on the URL instead.

Recommended triggers:

- booking: immediate — `BOOKING_CREATED`
- check-in: -14 days — `PRE_ARRIVAL_14`
- check-in: -7 days — `PRE_ARRIVAL_7`
- check-in: -3 days — `PRE_ARRIVAL_3`
- check-in: -2 days — `PRE_ARRIVAL_2` (payment complete and access released)
- check-in: immediate — `ARRIVAL_DAY`
- check-out: -1 day — `PRE_DEPARTURE_1`
- check-out: immediate +8 hours — `INVOICE_READY`
- check-out: +1 day — `POST_STAY_THANKS`
- check-out: +3 days — `REVIEW_REQUEST`

The endpoint is idempotent by `eventKey`, re-reads the authoritative booking,
applies the Chez Nours information-code plan, and stores a redacted processing
result in PostgreSQL. It does not contain guest-facing copy or access secrets.

For Beds24 to send the guest e-mail, configure the corresponding Email action
in the same Auto Action. The webhook alone is a trigger and does not change
Beds24's e-mail template content.
