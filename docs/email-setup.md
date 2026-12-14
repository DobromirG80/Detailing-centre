# Inquiry email and reconciliation

Use a client-owned Resend project and a verified sending domain or subdomain. Publish the required SPF and DKIM records and review alignment with the existing DMARC policy. Configure a domain-scoped, sending-only API key where available, a verified sender in `INQUIRY_EMAIL_FROM` and an authorized business recipient in `INQUIRY_EMAIL_TO`. Store the key as server-only `INQUIRY_RESEND_KEY`. For protected tests, use isolated credentials, synthetic inquiry data and a real inbox whose owner has authorized receiving the test messages. [Resend domain setup](https://resend.com/docs/dashboard/domains/introduction)

The app sends a plain-text Bulgarian notification after finding the persisted lead. The subject includes the inquiry ID for search. The body includes the studio, date and time in Europe/Sofia, customer name and phone, service category and selection, applicable vehicle size and the stored indicative quote. Transient errors allow one bounded retry with the same original message and `inquiry/<UUID>` idempotency key within Resend’s 24-hour window. A permanent rejection stops the attempt. A later receipt check or matching replay only confirms storage. [Resend idempotency keys](https://resend.com/docs/dashboard/emails/idempotency-keys)

A successful Resend response means provider acceptance. The application records «Приет от доставчика» and the returned email ID after checking the row identity. Verify inbox arrival separately in the protected provider test.

## Business-day review

1. Open the «За проверка» filter view on the private lead sheet each business day. This status is written with every new lead so it also catches interrupted notifications and failed status updates.
2. Search the studio inbox and Resend history for the inquiry reference. If Resend accepted the email, update K to «Приет от доставчика» and record the provider ID in L. Review delivery or bounce history separately.
3. If the owner handles the lead directly in Sheets, mark K «Обработено ръчно». Confirm provider history before manually resending. An expired idempotency key never triggers an automatic resend.
4. Keep notes and business follow-up in J and I. For duplicate rows, follow the [sheet reconciliation procedure](./google-sheets-setup.md#duplicate-rows-and-review).

A failed notification leaves the saved lead available to the studio and does not invalidate the visitor’s confirmation.
