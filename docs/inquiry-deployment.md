# Inquiry deployment and API

For DocDetail, the owner manages repository ownership, hosting and provider setup. Any previously completed verification in this guide concerns the Master Template.

## Backend architecture

Vercel Pro hosts the Next.js site and its same-origin inquiry API. The server validates the request and resolves the price from the catalog. Vercel Firewall limits attempts and Cloudflare Turnstile validates the challenge. A short-lived Vercel OIDC token exchanges through Google STS and impersonates the dedicated service account with the Sheets scope. Sheets is the authoritative record. The API reads back the matching row before sending a Resend notification and records the provider acceptance ID. Receipts only read the existing record. Configuration and provider credentials belong to the client’s project.

## Deployment modes

| Mode | Behavior |
|---|---|
| `studio.mode: 'demo'` | The default Gloss checkout validates and simulates in the browser. The form loads no challenge script and makes no submission requests. A direct POST returns `404 disabled`. |
| `studio.mode: 'studio'` with incomplete setup | The form is unavailable. A direct POST returns `503 unavailable`. |
| `studio.mode: 'studio'` with complete production configuration | The form renders the public Turnstile widget. Each request still requires a functional distributed limiter, a valid challenge and confirmed Sheets persistence. |

Keep both `studio.mode: 'demo'` and Vercel `INQUIRY_MODE=demo` for the published master demo. Demo startup requires no provider credentials. Keep client content in the client’s checkout and provider credentials in the client’s independent hosting project. Use a protected, isolated configuration for tests and keep test contacts and credentials out of the master repository.

## Environment variables

Scope client integration variables to Vercel Production and enable Vercel system environment variables. Use [.env.example](../.env.example) as the blank reference. The homepage is prerendered. Rebuild for any change to inquiry mode, the public widget key, privacy copy or other client configuration. The API checks its settings on each request. Environment edits apply to new deployments. [Vercel environment variables](https://vercel.com/docs/environment-variables)

| Variables | Value |
|---|---|
| `INQUIRY_MODE` | `demo` for the master demo. `production` for the authorized client or protected test target after setup. |
| `INQUIRY_ORIGIN` | The exact canonical HTTPS origin with no trailing slash. |
| `INQUIRY_GOOGLE_PROJECT_NUMBER`, `INQUIRY_GOOGLE_WIF_POOL_ID`, `INQUIRY_GOOGLE_WIF_PROVIDER_ID`, `INQUIRY_GOOGLE_CLIENT_EMAIL` | Numeric Google project number, workload pool and provider IDs, and the dedicated service account email. The app derives the Google audience. [Keyless Google setup](./google-sheets-setup.md#keyless-google-access) |
| `INQUIRY_SHEET_ID`, `INQUIRY_SHEET_TAB` | Private spreadsheet ID and exact worksheet name. [Column order and formatting](./google-sheets-setup.md#column-order) |
| `INQUIRY_RESEND_KEY`, `INQUIRY_EMAIL_FROM`, `INQUIRY_EMAIL_TO` | Server-only sending key, verified sender and authorized notification inbox. [Email setup](./email-setup.md) |
| `INQUIRY_TURNSTILE_SITE_KEY`, `INQUIRY_TURNSTILE_SECRET`, `INQUIRY_RATE_LIMIT_ID` | Public widget key, server-only Siteverify secret and published Firewall SDK rule ID. |

The published privacy page reads `studio.privacy.production`. Complete the [client privacy decisions](./client-configuration.md#client-privacy-decisions-before-activation), including approval of the provider setup, retention and any additional applicable disclosures. Configure the verified business phone so a visitor can follow up on an uncertain receipt.

## Client setup order

1. Link the client checkout to its client-owned Vercel Pro project. Set the canonical origin and enable system variables, the team OIDC issuer, and All Deployments protection for integration testing.
2. Set up the private lead sheet, Google provider, and exact impersonation subject. Configure the verified Resend sender and authorized notification inbox. [Google setup](./google-sheets-setup.md) · [Resend setup](./email-setup.md)
3. Configure the hostname-restricted Turnstile widget and publish the Firewall SDK rule. Set the Production variables from the table above and rebuild the protected test with approved studio and privacy details.
4. Verify one synthetic inquiry and a read-only receipt, distinguish Resend acceptance from inbox delivery, and clear the test data. After isolated verification, obtain approval to verify the actual client Production configuration under protection before public release.

## Turnstile and rate limiting

Create a client-owned widget restricted to the canonical production hostname. Configure the public site key and the private Siteverify secret separately. The backend checks the returned hostname and the `studio_inquiry` action. A retry or receipt check requires a fresh challenge. Verify that the client’s browser policy permits the Cloudflare script and frames if a stricter security policy is added. Only the intentionally public widget key is passed to the browser. [Cloudflare setup and Siteverify](https://developers.cloudflare.com/turnstile/get-started/server-side-validation/)

In the same Vercel project, create a Firewall custom rule with an `@vercel/firewall` condition, choose a rate-limit ID, publish the rule, and set that ID as `INQUIRY_RATE_LIMIT_ID`. Reserve the ID for this application handler. Both submit and receipt share the same per-IP bucket. Start conservatively, for example five attempts per minute per IP, then verify the window, quota, shared-network impact, and that over-limit traffic gets `429`. Vercel tracks counters per region. A client reaching multiple regions can exceed the nominal single-region limit. Confirm that Vercel supplies the managed `x-real-ip` value and the SDK works on the canonical hostname. The code forwards the managed IP and configured host to the SDK. With Deployment Protection, it also forwards the existing Vercel session cookie only to the same configured origin. It returns unavailable if the rule or valid proxy IP is missing or the limiter fails. Avoid putting a proxy in front of this setup without verifying the trusted IP boundary and SDK behavior. Never substitute a process-local rate counter. [Vercel Firewall SDK](https://vercel.com/docs/vercel-firewall/vercel-waf/rate-limiting-sdk)

## Request and response

`POST /api/inquiries` accepts same-origin UTF-8 JSON up to 4 KiB. It accepts a UUID v4 `id`, `name` up to 100 characters, `phone` up to 28 characters, `serviceId` up to 80 characters, `vehicleSize` for packages only (`small`, `medium`, `large`), a Turnstile `token` up to 2,048 characters and the optional empty `website` honeypot. Extra properties are rejected. The server validates current selections and derives category, price, service labels and timestamps. The endpoint stores no challenge token or IP in Sheets.

Send the same inquiry fields with a fresh token to `POST /api/inquiries?receipt=1` for a read-only check. The response is uncached JSON with a stable `code` and a Bulgarian `message`. It may include validation `errors` or the already-known `id`. It returns no contacts or stored lead details.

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
| 429 | `rate_limited` | Try again after the rate window. |
| 503 | `unavailable` | The endpoint could establish that this attempt did not start or complete a write. If retrying a previous uncertain attempt, keep using receipt checks. |

## Failure and retry

The browser keeps a UUID with the normalized draft in memory and blocks simultaneous submit clicks. An explicit no-write failure allows an unchanged draft to retry with the same UUID and a new challenge. A timeout, unrecognized reply or unresolved Sheets write switches the UI to receipt checks. A missed receipt lookup cannot prove that the original request failed. The reference stays visible while the page is open. If uncertain, contact the studio with the reference before submitting again. Reloading clears local state.

The app reads the body for up to 2 seconds and budgets up to 2 seconds for the limiter, 2.5 seconds for Siteverify, 3 seconds per Sheets or Google credential HTTP request, 5 seconds for the complete credential exchange and 2.5 seconds per Resend attempt. The handler uses a 19-second internal deadline and requests a 25-second Vercel function limit. Confirm the selected host honors these settings. Sheets append is attempted once. Logs use fixed technical events and omit contact data, request payloads, secrets, IPs, challenge tokens and provider replies. See [Sheets setup](./google-sheets-setup.md) for the residual duplicate race and [email setup](./email-setup.md) for the review procedure.

## Phase 5 verification record

Phase 5 was implemented and tested locally with synthetic inquiries and mocked providers. Combined Codex execution time for Phase 5 was **18 minutes and 18 seconds**, excluding the usage-limit pause.

## Required Phase 6 configuration and verification

Use a protected test project with **Vercel Authentication → All Deployments**, a dedicated private test sheet, a hostname-restricted test Turnstile widget and an authorized inbox. Confirm the hosting plan permits the intended use and that the applicable privacy terms and retention for participant metadata are covered. Keep the master demo off this test target. Set the test target's own studio configuration to `studio` and scope `INQUIRY_MODE=production` and the integrations to the test project’s Production environment. The OIDC trust and app gate both require Production. [Vercel plan terms](https://vercel.com/legal/terms) · [Vercel data processing terms](https://vercel.com/legal/dpa)

1. Confirm signed-out users cannot load the protected test site or submit directly. Sign in as an authorized tester and open the form on the configured origin. The form uses a same-origin POST so the browser sends the Vercel Authentication cookie. Server-side Origin checks remain in force.
2. Submit one synthetic inquiry with a fresh Turnstile challenge. Verify the Vercel workload can use the configured Google trust and that one row contains the correct quote, lead status, notification status and Resend message ID. Confirm exactly one test email arrived. Use the same inquiry reference with a fresh challenge to verify that the read-only receipt and sequential replay create no additional row or email.
3. Use a well-formed read-only receipt request with a deliberately invalid challenge to verify `403 challenge`. In a separate window, use bounded read-only requests from one network until the configured limiter returns `429 rate_limited`. Confirm neither check creates a row or sends an email. Record outcomes without copying request data or tokens.
4. Remove the matching synthetic row and mailbox copy after verification. Revoke any temporary operator impersonation grant and verify that the exact workload binding remains. Restore `INQUIRY_MODE=demo`, rebuild the protected demo configuration, and retire any test deployment URLs while protection is active. Verify demo simulation and a direct `404 disabled` response before exposing the demo.

### Troubleshooting

| Symptom | Check |
|---|---|
| Demo or unavailable form | Confirm the intended studio mode, Production environment selection, environment variables, verified phone and complete privacy copy. Check that the deployment was rebuilt after a settings change. |
| Sheets authentication or read failure | Verify the team issuer, project and environment condition, default audience, exact service-account binding and worksheet access. Confirm the runtime receives Vercel OIDC. Keep permanent keys and broader bindings out of the setup. |
| Challenge rejected | Review the widget hostname, canonical origin, site key and secret pair, and `studio_inquiry` action. Use a fresh challenge for each attempt. |
| Limiter unavailable or blocking immediately | Check the published SDK rule ID, managed client IP and protected origin. If the SDK’s internal request redirects to Vercel Authentication, verify the browser is authenticated on the canonical origin and the server forwards only the Vercel session cookie to that same host. Leave Deployment Protection enabled. |
| Lead saved and email missing | Check the Resend event history, authorized inbox and spam folder by inquiry reference. Use the [reconciliation procedure](./email-setup.md#business-day-review) before any manual resend. |

### Production activation and handover

Use the [client handover guide](./client-handover.md) to record approvals, verify the release on the client domain, and prepare the rollback target before activation.

After the isolated checks pass and the client approves protected production verification, apply the approved privacy notice and `studio.mode: 'studio'` in the client checkout. Set `INQUIRY_MODE=production` in the actual client project, rebuild under All Deployments protection with `seo.index: false`, and verify the intended client hostname and production providers. Complete the [production readiness gates](./client-handover.md#3-verify-production-readiness-while-protected), including client access and rollback readiness, before seeking written public-release approval. After cutover, repeat the live smoke test on the approved client domain.

The protected master demo uses `main` as its Production branch. On 13 December 2026 the read-only Vercel project API reported Git-provider deployment creation as `disabled`. The earlier Ready deployment was Git-sourced at `8253769`. The pre-merge Phase 9 check found a newer Ready Git-sourced Production deployment at `3e1a8a2` while the project API still reported Git-provider deployment creation as `disabled`. Treat a merge or push as potentially deployment-triggering and confirm the intended behavior before an authorized merge. Keep the master under All Deployments protection with `studio.mode: 'demo'`, `INQUIRY_MODE=demo` and `studio.seo.index: false`. Apply client-specific production settings in the client’s project. [Deferred Vercel verification](../IMPLEMENTATION_PLAN.md#deferred-vercel-verification) · [Vercel Git deployment control](https://vercel.com/docs/project-configuration/git-configuration#gitdeploymentenabled)

The client owns the Vercel and Google projects, private spreadsheet, sender domain and Resend project, Turnstile widget and inbox. Give the client administrator control and hand over the integration inventory without credentials. Assign owners for lead review, notification reconciliation, access reviews, credential rotation and retention. Remove temporary developer permissions when the handover is complete.

## Phase 6 verification record

The approved local run used synthetic inquiry data and the real test integrations. Google Sheets persisted the expected pricing and inquiry statuses. Resend accepted the notification and it arrived in the authorized inbox. The tested sequential replay and receipt scenarios produced no additional row or email. This verifies the provider adapters and duplicate behavior in the tested scenarios. The documented simultaneous first-write race remains possible.

In the closeout review, Google Cloud showed the exact workload identity binding and no temporary Token Creator grant on the test service account. No matching synthetic row was found in the working test tab. A matching test email remained in the authorized inbox. Provider logs, versions and backups follow their own retention.

The owner completed the protected Vercel Pro test on 12 December 2026. The medium **Чист салон** and **Корекция и защита** packages produced one aligned A–P record each, at **от 109 €** and **от 369 €**. Both showed **Ново** and **Приет от доставчика** with distinct Resend acceptance IDs. The owner confirmed exactly one corresponding Gmail notification for each inquiry. Separate read-only hosted checks observed invalid-challenge rejection and the configured Firewall rule returning HTTP 429. Sequential replay and receipt behavior passed automated checks and the authorized local run. The two hosted submissions used separate references.

- The protected Firewall SDK call initially redirected to Vercel login. The backend now forwards only the existing Vercel session cookie to the same configured origin. Normal signed-out protection remains active.
- Google STS initially rejected the Production identity because the WIF condition and service-account binding contained the digit one where the actual Vercel Project ID had a lowercase L. Both exact references were corrected. The team, Production restriction, issuer, default audience and role stayed the same. Retrieve or copy the actual ID directly for each client.
- The first Sheets insertion detected a table starting in B and inserted a row with header formatting. Lookup missed the shifted ID and skipped email. The adapter now appends values by worksheet ID from column A, preserves preformatted rows, and requires a matching read-back before notification or confirmation. Legacy shifted records remain detectable during replay.

All three synthetic test records were cleared from the live worksheet after verification. The first data row’s formats, dropdowns and alternating color were restored. The header, hidden columns, widths and filter views were preserved.

Vercel Pro is the permanent platform. The Cloudflare Workers experiment used mocked integrations and did not meet its CPU acceptance criteria. The protected master demo remains disabled for live submissions. Client launch still requires verified business and privacy details, a client-owned private sheet, sender, inbox and widget, and explicit release approval. Phase 6 issue · Cloudflare decision
