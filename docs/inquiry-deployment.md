# DocDetail inquiry deployment

DocDetail validates contact details and calculates the quote on the Next.js server. Vercel Firewall rate limits requests at the edge. The Next.js route applies same-origin, honeypot and Turnstile checks before forwarding a signed request. The Google Apps Script Web App writes through SpreadsheetApp and attempts a MailApp notification only after reading back the complete row. The browser only communicates with DocDetail.

## Manual Apps Script setup

1. Prepare a private lead spreadsheet with the [existing A–P headers](./google-sheets-setup.md#column-order) and new [customer confirmation columns R/S](./google-sheets-setup.md#customer-confirmation-columns). Preserve Q and existing data. For protected testing, use a separate spreadsheet and authorized test inbox. Copy the spreadsheet ID from its URL and confirm the exact tab name.
2. Create one Apps Script project for the spreadsheet with the Google account that will operate the integration. Paste [apps-script/Code.gs](../apps-script/Code.gs) into `Code.gs`. Use the V8 runtime.
3. Generate a shared secret privately with `openssl rand -hex 32`. Under **Project Settings → Script properties**, set the values below. Keep project editors limited to trusted operators because they can access Script Properties. [Script Properties](https://developers.google.com/apps-script/guides/properties)
4. Use **Deploy → New deployment → Web app**. Choose **Execute as me** and **Who has access → Anyone**, including visitors without a Google sign-in. Authorize the spreadsheet and mail scopes with the deployment account. Copy the production URL ending in `/exec`. Google requires a reachable endpoint for this server-to-server setup. The script authenticates POSTs itself before opening the spreadsheet. If the Google Workspace administrator disallows anonymous Web App access, that account is incompatible with this setup. [Web app deployment](https://developers.google.com/apps-script/guides/web) · [Access settings](https://developers.google.com/apps-script/manifest/web-app-api-executable)
5. Enter the matching server variables from [.env.example](../.env.example) in the intended protected Production target when you are ready to test. Enable the Vercel system variables that the existing production gate checks. Keep separate script deployments, spreadsheets, recipients and secrets for protected tests and live operations. To update the script, edit the existing deployment and select a new version to keep the same `/exec` URL.

| Script property | Value |
|---|---|
| `INQUIRY_APPS_SCRIPT_SECRET` | Exactly the same 64 lowercase hex characters as the server value |
| `INQUIRY_SHEET_ID` | Private spreadsheet ID |
| `INQUIRY_SHEET_TAB` | Exact sheet tab name. Defaults to `Запитвания` |
| `INQUIRY_NOTIFICATION_RECIPIENTS` | Fixed authorized addresses separated by commas |

## Diagnose Google Web App authorization

The deployment owner’s browser session can hide a Google access problem. An HTTP `401` or `403` on the initial `/exec` POST, or a redirect to Google sign-in, indicates that Google refused anonymous transport before the script could process the request. The inquiry form can retry the same reference after configuration is corrected. A failure retrieving the Content Service result after dispatch is still treated as uncertain and requires a read-only receipt.

1. In the Google account that owns the script and can edit the private Sheet, open **Deploy → Manage deployments**. Inspect the active Web App entry and its canonical `/exec` URL. The deployment must run as the owner and grant access to users without a Google account. In Google's deployment model this is `USER_DEPLOYING` and `ANYONE_ANONYMOUS`. **Anyone with a Google account** is a separate access level. Resolve any outstanding scope prompts in the script editor using the deployment owner account. [Web Apps](https://developers.google.com/apps-script/guides/web) · [Access settings](https://developers.google.com/apps-script/manifest/web-app-api-executable)
2. Use a cookie-free POST with no customer data or credentials to verify the exact URL. For this script, the expected final result is HTTP 200 with `{"status":"unauthorized"}`, because the request lacks an HMAC. The corresponding `doPost` should appear in **Executions**. A Google HTML error, sign-in redirect, or no execution means the URL is not ready. If the Google account or policy does not allow signed-out access, have the account administrator resolve that restriction or use an owner-controlled Google account permitted to deploy the Web App and edit the private sheet. Keep HMAC authentication intact. Another deployment with the same effective access restriction will fail the same check. [Content Service redirects](https://developers.google.com/apps-script/guides/content#redirects)

   ```sh
   curl -sS -L -H 'Content-Type: application/json' --data '{}' \
     'https://script.google.com/macros/s/<deployment-id>/exec'
   ```

3. Point Vercel’s **Production** `INQUIRY_APPS_SCRIPT_URL` at that verified URL. Redeploy if you changed the environment value, then run one authorized synthetic inquiry through the protected site and verify its sheet row and both inboxes. Check that a receipt with the same reference adds no row or email. No changes to Deployment Protection or native WAF are needed. [Vercel environment variable deployment scope](https://vercel.com/docs/environment-variables)

## Environment variables

| Server variable | Value |
|---|---|
| `INQUIRY_MODE` | `demo` for local work. `production` for the approved Production target |
| `INQUIRY_ORIGIN` | Exact HTTPS website origin without a trailing slash or path |
| `INQUIRY_APPS_SCRIPT_URL` | Google Web App URL with the form `https://script.google.com/macros/s/<deployment-id>/exec` |
| `INQUIRY_APPS_SCRIPT_SECRET` | Shared secret. Keep it server-only |
| `INQUIRY_TURNSTILE_SITE_KEY`, `INQUIRY_TURNSTILE_SECRET` | Hostname-restricted widget key and server-only Siteverify secret |

The website sends a JSON envelope with a timestamp, serialized operation and HMAC-SHA256 signature. The signature covers the operation, timestamp and inquiry fields. Apps Script rejects expired or invalid requests before opening the sheet. Exact signed replays are safe because writes are reserved by inquiry ID and receipts are read-only. Google Content Service returns a one-time redirect. The server follows the Google content redirect with a bodyless GET. [Content Service redirects](https://developers.google.com/apps-script/guides/content#redirects)

Malformed or expired envelopes are rejected before accessing Script Properties. The verification secret is cached in the script-scoped cache for up to 60 seconds. A cache miss or failure falls back to Script Properties. During rotation, allow up to 60 seconds for the previous secret to expire before relying on its revocation. Keep the Web App URL server-side. The anonymous Google endpoint can still consume Apps Script execution quota before HMAC authentication, and valid-looking requests can consume property reads on cache misses. Vercel Firewall and Turnstile protect the website endpoint. Monitor Apps Script execution errors and quota usage separately. [Apps Script quotas](https://developers.google.com/apps-script/guides/services/quotas)

## Deployment modes

- The committed `studio.mode: 'demo'` simulates submission in the browser. The API returns `404 disabled`, and the local preview stays non-indexable.
- Studio mode displays the live form only with a verified studio phone, completed privacy copy, valid server configuration, `INQUIRY_MODE=production` and the existing Vercel Production checks. An incomplete studio configuration returns `503 unavailable`. Rebuild after changing site configuration or environment variables.
- Keep the private review site protected and `studio.seo.index: false`. Production inquiry activation and search indexing are independent settings.

## Turnstile and rate limiting

Create a client-owned widget restricted to the canonical production hostname. Configure the public site key and the private Siteverify secret separately. The backend checks the returned hostname and the `studio_inquiry` action. A retry or receipt check requires a fresh challenge. Verify that the client’s browser policy permits the Cloudflare script and frames if a stricter security policy is added. Only the intentionally public widget key is passed to the browser. [Cloudflare setup and Siteverify](https://developers.cloudflare.com/turnstile/get-started/server-side-validation/)

Publish the replacement rule before deploying the revision that removes the in-app limiter. In **DocDetail → Firewall → Configure**, edit the existing rate-limit rule on Hobby, which has one rate-limit rule per project:

- Match **Request Path → Equals → `/api/inquiries`**. Keep the path free of query parameters so submissions and read-only receipts share the same limit.
- Set **Rate Limit** with **IP** as the counting key. Keep the approved window and request count, or use five requests per minute per IP as a starting point if there is no approved limit.
- Set **Then → Default (429)**. Save the rule, select **Review Changes**, and **Publish**. Keep Deployment Protection active.

The rule executes at Vercel’s edge. In a protected smoke test, verify that both the form and receipt path hit the same per-IP bucket, over-limit requests return HTTP 429, and signed-out requests remain protected. The browser handles the status before reading the body and keeps the original inquiry reference for a retry with a fresh Turnstile challenge. [WAF rate limiting](https://vercel.com/docs/vercel-firewall/vercel-waf/rate-limiting) · [Rule conditions](https://vercel.com/docs/vercel-firewall/vercel-waf/rule-configuration)

## Request and response

`POST /api/inquiries` accepts same-origin UTF-8 JSON up to 4 KiB. It accepts a UUID v4 `id`, `name` up to 100 characters, `phone` up to 28 characters, `serviceId` up to 80 characters, `vehicleSize` for packages only (`small`, `medium`, `large`), a single `email` up to 254 characters, a Turnstile `token` up to 2,048 characters and the optional empty `website` honeypot. New submissions require the Boolean field `privacyAcknowledged: true`. Read-only receipt checks can omit it. Extra properties are rejected. The server validates current selections and derives category, price, service labels and timestamps. The endpoint stores no challenge token or IP in Sheets.

Include the saved email when checking receipts for new records. Legacy records can still be checked without an email. Send the same inquiry fields with a fresh token to `POST /api/inquiries?receipt=1` for a read-only check. The response is uncached JSON with a stable `code` and a Bulgarian `message`. It may include validation `errors` or the already-known `id`. It returns no contacts or stored lead details.

| HTTP | Code | Meaning |
|---|---|---|
| 201 | `accepted` | The follow-up lookup confirmed the newly stored, matching row. |
| 200 | `accepted` | An existing matching row was found on replay or receipt check. |
| 202 | `pending` | Storage is unresolved. Use the read-only receipt path with the original ID and details. |
| 400 | `invalid`, `malformed` | Invalid fields, query or body. |
| 403 | `forbidden`, `challenge` | Origin, honeypot or challenge check failed. |
| 404 | `disabled` | Demo mode, before request processing. |
| 409 | `conflict` | The reference matches different recorded contact or selection fields. Contact the studio. |
| 413, 415 | `too_large`, `unsupported` | Body too large or unsupported encoding/content type. |
| 429 | Vercel WAF response | Try again after the rate window. The body may be HTML or empty. |
| 503 | `unavailable` | The endpoint could establish that this attempt did not start or complete a write. If retrying a previous uncertain attempt, keep using receipt checks. |

## Failure and retry

When a submit cannot acquire the script lock, the form can retry the same draft and inquiry ID with a fresh Turnstile challenge. A read-only receipt check under lock contention stays pending.

The Google call has a 12-second timeout inside the existing handler deadline. A lost or unexpected reply can mean Apps Script is still processing. The app returns `pending` and offers a read-only receipt check with the same reference and a fresh Turnstile challenge. A matching receipt confirms the stored row and never sends mail. The receipt check does not claim that email arrived.

Apps Script uses one project lock for the ID check, write, flush and read-back. If a sheet write stays unresolved, a Script Property reservation blocks another write for the same ID and prevents other inquiries from reusing its row. A later receipt can still confirm the row. If the row remains absent, the operator reconciles the reference in [the private sheet](./google-sheets-setup.md#duplicate-rows-and-review). A saved row stays accepted when MailApp fails, runs out of recipient quota, or cannot record its status. [Notification status and manual handling](./email-setup.md)

## Protected verification

1. Use synthetic data with a protected Production-scoped test target and an isolated Apps Script project, spreadsheet and authorized recipient list. Keep noindex set.
2. Submit one inquiry and check that A–P contain the expected contact data and quote, and that R/S contain the customer email and confirmation status. Check both the studio inbox and the synthetic customer inbox separately using the inquiry ID.
3. Verify that repeating the same reference with a fresh challenge and running a read-only receipt both return acceptance without a second row, studio notification, or customer confirmation. Check invalid challenges and the Firewall limit in the protected target.
4. Review the sheet and MailApp status with the operator. Record the deployment reference, test outcome and cleanup. See the [handover guide](./client-handover.md) for the owner's live cutover.

## Production activation and handover

Use the verified client-owned Apps Script deployment, private spreadsheet, inbox, Turnstile widget, and Firewall guard. Confirm the production domain, public contact details, privacy disclosures, and access and rollback plan before activating inquiries. Rotate the shared secret in both Script Properties and the matching server configuration during the same controlled change.

## Phase 5 verification record

Phase 5 was implemented and tested locally with synthetic inquiries and mocked providers. Combined Codex execution time for Phase 5 was **18 minutes and 18 seconds**, excluding the usage-limit pause.

## Phase 6 verification record

This historical record covers the Master Template’s previous integration. The approved local run used synthetic inquiry data and the real test integrations. Google Sheets persisted the expected pricing and inquiry statuses. Resend accepted the notification and it arrived in the authorized inbox. The tested sequential replay and receipt scenarios produced no additional row or email. This verifies the provider adapters and duplicate behavior in the tested scenarios. The previous adapters documented a simultaneous first-write race.

In the closeout review, Google Cloud showed the exact workload identity binding and no temporary Token Creator grant on the test service account. No matching synthetic row was found in the working test tab. A matching test email remained in the authorized inbox. Provider logs, versions and backups follow their own retention.

The owner completed the protected Vercel Pro test on 12 December 2026. The medium **Чист салон** and **Корекция и защита** packages produced one aligned A–P record each, at **от 109 €** and **от 369 €**. Both showed **Ново** and **Приет от доставчика** with distinct Resend acceptance IDs. The owner confirmed exactly one corresponding Gmail notification for each inquiry. Separate read-only hosted checks observed invalid-challenge rejection and the configured Firewall rule returning HTTP 429. Sequential replay and receipt behavior passed automated checks and the authorized local run. The two hosted submissions used separate references.

- The protected Firewall SDK call initially redirected to Vercel login. The historical adapter forwarded the existing Vercel session cookie to the same configured origin. Normal signed-out protection remains active.
- Google STS initially rejected the Production identity because the WIF condition and service-account binding contained the digit one where the actual Vercel Project ID had a lowercase L. Both exact references were corrected. The team, Production restriction, issuer, default audience and role stayed the same. Retrieve or copy the actual ID directly for each client.
- The first Sheets insertion detected a table starting in B and inserted a row with header formatting. Lookup missed the shifted ID and skipped email. The adapter now appends values by worksheet ID from column A, preserves preformatted rows, and requires a matching read-back before notification or confirmation. Legacy shifted records remain detectable during replay.

All three synthetic test records were cleared from the live worksheet after verification. The first data row’s formats, dropdowns and alternating color were restored. The header, hidden columns, widths and filter views were preserved.

Vercel Pro is the permanent platform. The Cloudflare Workers experiment used mocked integrations and did not meet its CPU acceptance criteria. The protected master demo remains disabled for live submissions. Client launch still requires verified business and privacy details, a client-owned private sheet, sender, inbox and widget, and explicit release approval. Phase 6 issue · Cloudflare decision
