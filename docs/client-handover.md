# Basic client deployment and handover

For DocDetail, the owner manages repository ownership, hosting and provider setup. Any previously completed verification in this guide concerns the Master Template.

## Master template preparation

The Aithefuture master stays under Aithefuture control, with Vercel Authentication set to **All Deployments**, `studio.mode: 'demo'`, `INQUIRY_MODE=demo` and `studio.seo.index: false`. Use a separate client repository and separate client-owned services for every installation. The existing Gloss project and its infrastructure stay outside the handover.

| Completed preparation | Evidence or deliverable |
| --- | --- |
| Local setup, adaptation and deployment instructions | [README](../README.md) · [Typed configuration guide](./client-configuration.md) · [Client fact and SEO worksheet](./client-seo-worksheet.md) · [Environment variable reference](../.env.example) |
| Protected provider integration tested | Phase 6 recorded keyless Google authentication, confirmed Sheets persistence, Resend acceptance and inbox arrival, Turnstile rejection and Firewall throttling. [Verification record](./inquiry-deployment.md#phase-6-verification-record) |
| Protected demo release candidate approved | Phase 7 and 8 evidence covers the recorded build, UI, SEO, privacy, performance and accessibility scenarios. Outstanding checks retain their recorded status. [Phase 7 baseline](./phase7-baseline.md#task-7a-final-candidate-verification) · [Phase 8 QA](./qa-checklist.md) |
| Configuration-only adaptation checked | [Fictional client dry run](#configuration-only-dry-run) |

## Client adaptation prompt

Complete the [client worksheet](./client-seo-worksheet.md) and give the implementer only approved public values, authorized local assets and private record references that they are allowed to access. First export the approved revision’s tracked tree into an empty client directory, for example with `git archive <approved-revision>`. Initialize fresh Git history there and use only the new client-owned remote. Exclude the master’s `.git` metadata and remotes, hosting links such as `.vercel/`, local environment files, installed dependencies and build output. Keep the sanitized `.env.example`. Record the source revision in the client handover record, then use the following prompt in the new checkout.

> Adapt the Basic car detailing template from **[approved master revision]** in **[client repository / checkout]** for **[trade name, city, country and target audience]**, using **[approved worksheet, asset inventory and references]**. Preserve the Bulgarian Basic design, responsive layout, stable anchors, inquiry flow and provider contracts.
>
> Apply the approved identity, theme, content, contacts, hours, location or service area, defaults, FAQs, privacy wording and SEO metadata in `config/site.ts`. Set section visibility and navigation in `config/sections.ts`. Apply the approved package and vehicle-size prices, standalone service qualifiers, durations and inclusions in `data/studio.ts`. Keep stable IDs where practical. Add approved assets under `public/` and reference their supplied paths, alt text and dimensions. Remove fictional claims and omit optional content without evidence. Report missing or conflicting approvals in the worksheet.
>
> Build locally in demo mode with `seo.index: false` and provider credentials absent. Check the adapted identity, catalog and prices in the page and form, optional sections and links, and the metadata. Report the changed files, results and open launch gates. Handle protected provider activation and public release through separately approved steps. Refer to environment variables by name and enter secret values only through the approved provider workflow.

## Configuration-only dry run

**PASS · 13 December 2026.** Applied the [fictional client example](./client-configuration.md#historical-example-for-a-fictional-client) for «СЕВЕРЕН БЛЯСЪК» in Русе in a temporary export of `3e1a8a2` (the Phase 8-approved tree). Only `config/site.ts`, `config/sections.ts` and `data/studio.ts` differed from that revision. The offline frozen-lockfile install, Turbopack production build and build-time TypeScript check passed with Node.js 26.14.0 and pnpm 12.3.4. The build ran locally in demo mode with provider credentials absent.

- The loopback render showed the new name, location, accent, email and page title. The hero showed two photos. Disabling materials and results left five numbered sections in order and the expected footer links to services, FAQ and privacy.
- The package card, default inquiry selection and generated FAQ used «Градски салон». The card and form both showed «от 95 €» for the default Small size. Catalog quote resolution returned €95, €115 and €135 for Small, Medium and Large.
- The homepage and privacy page returned `noindex, follow`. The homepage had no canonical and the sitemap listed no URLs.

Reproduce with the fictional settings above, the [README local commands](../README.md#run-locally) and the expected results here. This exercise used local rendering and catalog checks. The protected provider and release-candidate results are recorded in Phase 6 and Phase 8.

## Pending for every real client launch

Record an owner, evidence reference and completion date for each gate in the client's private handover record. Mark an optional item inapplicable only with a reason.

### 1. Collect inputs and authorize the release

- Obtain the client's approved business facts, service and price matrix, authorized assets and claims, privacy copy, provider and data-handling decisions, canonical host and crawler preferences. Verify contact destinations and the published phone and hours. [Client worksheet](./client-seo-worksheet.md) · [Client privacy decisions](./client-configuration.md#client-privacy-decisions-before-activation)
- Confirm current Vercel Pro and related service availability, plan terms and costs. Have the client approve billing and control the repository, Vercel team/project, registrar and DNS, Google Cloud project and private Sheet, Resend sender/project, authorized inbox and Turnstile widget. Confirm MFA and named access.
- Record written approval for the protected test scope, and separate written approval before public release. Include the release revision, who may deploy or roll back, authorized testers, what a merge or push may trigger and the agreed window. Record the known-good deployment or pre-launch destination before moving the domain.

### 2. Verify a protected client candidate

- Start from the approved master revision in the client's independent repository. Apply approved content, authorized assets and the client configuration. Use an isolated protected test project with All Deployments protection, `seo.index: false`, separate test identities, a private test Sheet and an authorized inbox. Use Production-scoped settings on that protected test target, as required by the app and OIDC trust. Confirm the test cannot write to the real client lead sheet or send to its live recipients. [Protected provider procedure](./inquiry-deployment.md#required-phase-6-configuration-and-verification)
- Configure exact-origin checks, the hostname-restricted Turnstile widget, published distributed Firewall rule, keyless Google federation and the verified sender. Set environment-scoped values from the sanitized reference and rebuild. Verify signed-out access is denied, challenge and rate-limit behavior are correct, and one authorized synthetic inquiry reaches the private Sheet with the correct quote and statuses and arrives in the authorized inbox. Verify a matching read-only receipt creates no extra row or email. [Deployment settings](./inquiry-deployment.md#environment-variables) · [Sheets](./google-sheets-setup.md) · [Email](./email-setup.md)
- **Live VoiceOver in Safari is required and remains NOT TESTED.** On the client release candidate, use synthetic contacts. Verify landmark navigation, package and vehicle-size selection, spoken price changes, validation and error recovery, and confirmation after submission. Record actual announcements and resolve blocking findings before launch. [VoiceOver test procedure](./qa-checklist.md#manual-verification-and-approval)
- Review the client candidate against applicable remaining Phase 7 and 8 checks. Verify actual map and social destinations where configured, requests and browser storage after activation, authenticated access and log settings, Turnstile behavior, effective retention and approved privacy disclosures. Record applicable accessibility, responsive and performance evidence for the client configuration. [Release checklist](./qa-checklist.md#release-checklist) · [Phase 7 evidence](./phase7-baseline.md)

### 3. Verify production readiness while protected

- After isolated testing passes, obtain written approval for a protected verification of the **actual client Production target**. Keep All Deployments protection active and `seo.index: false`. Use the intended client domain and exact `INQUIRY_ORIGIN`, actual hostname-restricted Turnstile widget, published Firewall rule, exact keyless Google trust, client-owned private lead Sheet, verified Resend sender and live authorized inbox. Confirm signed-out users cannot load the site or submit directly. With an authorized tester, verify the live challenge and limiter, one synthetic inquiry with the expected quote and statuses, Resend acceptance and inbox arrival. Record the outcome and clean up the synthetic row and notification after the client access walkthrough, as approved. If the intended hostname cannot be verified under protection, keep public cutover pending. [Production activation](./inquiry-deployment.md#production-activation-and-handover)
- Before approving public cutover, have the client sign in on desktop and mobile, open the private production Sheet, use its filter views, update status and notes on the authorized synthetic row, and find its notification by reference. Assign a named reviewer to check the sheet each business day and handle the «За проверка» queue. [Sheet operations](./google-sheets-setup.md#column-order) · [Daily review](./email-setup.md#business-day-review)
- Have the named client rollback operator demonstrate access to the saved deployment or prior site and the restoration controls. Validate the target before cutover, including its intended access and inquiry state. If it accepts inquiries, verify its credentials and provider dependencies. If it is a holding state, verify that it cannot accept live inquiries. Record the target, operator and evidence.

### 4. Deploy and verify on the approved client domain

1. Save the current website DNS records, domain assignments and known-good deployment reference. Complete the protected production and rollback readiness gates before cutover. For a first launch, pre-agree the prior site or safe holding state. Track website DNS separately from Resend SPF/DKIM and any mail records. Leave unrelated mail DNS intact.
2. With written public-release authorization, publish the reviewed client revision from the verified client Production target with approved privacy copy. Use `studio.mode: 'studio'` and `INQUIRY_MODE=production` for the live client form. Scope any access changes to the authorized public client host and keep private test deployments protected. Activate `seo.index` only with the recorded owner decision and eligible canonical host. Rebuild whenever the environment or static configuration changes. [Indexing policy](./client-configuration.md#search-indexing-and-crawler-preferences)
3. Check HTTPS, alternate-host redirects, page and asset reachability, actual robots directives and headers, canonical, sitemap and privacy-page noindex. Where eligible, check the share preview and externally validate rendered structured data against visible content. Verify genuine crawler access and submit the approved sitemap using the client's verified search property where applicable. Record field performance when data becomes available.
4. Run an authorized synthetic inquiry on the actual client domain. Confirm the on-screen response, one correctly populated private Sheet row, Resend acceptance and actual arrival in the authorized inbox. Verify any applicable public call, email and directions path on mobile. Keep the known-good target available until checks pass. Record the accepted revision and deployment, test outcomes and approved synthetic data cleanup.

### 5. Roll back if launch checks fail

1. Pause the rollout and tell the client release owner. Capture the deployment reference, symptom and sanitized evidence. Keep inquiry references for reconciliation. Restore the recorded known-good deployment on the client production alias, or restore the prepared prior site or holding state. Use the saved website DNS records if cutover changed them. Confirm the restored target's credentials and provider dependencies are still valid.
2. If the inquiry path is unsafe or unverified, use the prepared safe target with inquiries disabled. If a corrective deploy is authorized, set `INQUIRY_MODE=demo` and `seo.index: false` in the client target and rebuild before relying on the change. Verify the served target, TLS, redirects, privacy link, intended access and crawl policy, and the expected inquiry state on the actual domain. Keep test URLs protected.
3. Review any in-flight reference in Sheets, Resend history and the inbox before retrying or sending again. Preserve real leads and record the affected window, restored deployment, verification and follow-up owner. Repeat the affected launch checks before a newly approved cutover. [Receipt and retry handling](./inquiry-deployment.md#failure-and-retry) · [Notification reconciliation](./email-setup.md#business-day-review)

### 6. Transfer operations and record acceptance

- Deliver the approved revision, deployment and rollback references, configuration and setup guides, sanitized environment reference and QA results. Record account ownership, administrative roles, who handles access and privacy requests, and retention and deletion across the Sheet, inbox and applicable providers. Hand over the integration inventory without secret values.
- Assign an owner to rotate and revoke credentials and access. On an authorized change, replace the affected Resend key or Turnstile secret in the client environment, or update the exact keyless OIDC trust and spreadsheet grants, rebuild where required, verify against the appropriate isolated target, then revoke obsolete access. Remove temporary developer permissions after the client confirms control. Retire temporary deployments and clean up approved test records per the agreed provider retention process.
- Record client acceptance and publication date, the two included pre-approval revision rounds, and the end date of the 14-day technical bug-fix window after publication. Hosting, domain and paid services are separate. Ongoing content changes and maintenance are separate terms with no mandatory subscription. [Scope and handover terms](../IMPLEMENTATION_PLAN.md#7-handover-and-definition-of-done)
