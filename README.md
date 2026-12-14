# DocDetail

The Bulgarian marketing frontend defaults to an inline demo inquiry form. It validates sample contact fields and simulates submission in the browser without sending or storing the contacts. A configured client deployment can record real inquiries in Sheets and notify the studio through Resend. The approved roadmap is in [IMPLEMENTATION_PLAN.md](./IMPLEMENTATION_PLAN.md).

## Run locally

The template requires Node.js 22 or later. Use a release supported by the host and the pinned pnpm `12.3.4`. The protected demo release candidate was checked with Node.js `26.14.0`.

```sh
pnpm install --frozen-lockfile
INQUIRY_MODE=demo pnpm build
INQUIRY_MODE=demo pnpm start --hostname 127.0.0.1
```

Open [the local homepage](http://127.0.0.1:3000). The default demo needs no environment file or provider credentials.

## Configure DocDetail

The local preview keeps the Basic scope. The catalog contains two packages and three service categories: polishing, interior detailing, and exterior detailing. Prices and package durations come from the template and are displayed as examples. Confirm DocDetail's rates, durations, public contact and location details, and privacy copy before activating studio mode.

- Set business copy, monochrome theme, image paths, FAQs, and metadata in [config/site.ts](./config/site.ts).
- Set package inclusions and vehicle-size prices, individual services, and quotes in [data/studio.ts](./data/studio.ts). Pages, the inquiry selector, and the server use this shared catalog.
- Keep `studio.mode: 'demo'`, `studio.seo.index: false`, and `INQUIRY_MODE=demo` during local review. Use the [configuration guide](./docs/client-configuration.md), [SEO and business worksheet](./docs/client-seo-worksheet.md), and [handover guide](./docs/client-handover.md) for the owner's eventual setup.

## Inquiry backend

Run `pnpm test:inquiries` for the mocked inquiry tests and `pnpm exec tsc --noEmit` for the TypeScript check. Use the [deployment and API guide](./docs/inquiry-deployment.md). It covers [environment variables](./.env.example), the [private sheet](./docs/google-sheets-setup.md), [email setup and reconciliation](./docs/email-setup.md), and handover. The [Phase 6 verification record](./docs/inquiry-deployment.md#phase-6-verification-record) documents the successful protected Vercel Pro test, Sheets persistence, provider acceptance and confirmed inbox delivery. The [Phase 8 release checklist](./docs/qa-checklist.md) records master QA and outstanding client checks, including live VoiceOver in Safari before any real launch.

## Source and images

DocDetail was exported from the completed Basic Master Template at local revision `8da2b44`. The workspace contains a standalone copy of the source and retained documentation. The sample material, hero, package and results images are inherited template assets for the private preview. The materials cards use `compounds.webp`, `polishing.webp`, `brushes.webp`, and `exterior.webp`.

Supply DocDetail's authorized logo and favicon, material and equipment photos, hero and studio photos, real before/after pairs, and a social share image, or confirm permission to publish the corresponding preview assets. The demo gallery is labeled and only appears in demo mode.

The following verification records describe the Master Template baseline.

## Phase 1 verification

Compared the live source and local production build in Brave at 1440 × 1000 and 390 × 844. Captured the full homepage and package popup at both sizes. Both renders matched in page dimensions, typography, palette, section headings and rendered image inventory. The header differs where account controls were removed. The visual comparison verified the marketing sections and popup at those two widths without requiring identical screenshot pixels.

- Frozen install, production build and `pnpm exec tsc --noEmit` passed. The root page is statically prerendered.
- Browser smoke tests covered hero next/previous, all nine package prices, service and FAQ accordions, gallery keyboard movement, mobile menu, and popup pricing and focus restoration. The local popup also passed service search, vehicle size and fragrance selection checks. It rejected empty input and accepted synthetic input without a POST or third-party request.
- The production server returned the existing site-wide security headers. Former account routes and the future inquiry endpoint returned 404. Credential-pattern scans found no matches in the imported files or browser build output. WebP metadata checks found no EXIF or XMP chunks.

## Dependency security review

The Phase 1 `pnpm audit` on 9 December 2026 reported **33 advisories**: 1 critical, 4 high, 24 moderate and 4 low. The five highest-severity findings all trace to dependencies of the retained `shadcn` package:

| Severity | Installed package | Advisory IDs |
|---|---|---|
| Critical | `cross-spawn@7.0.6` | `GHSA-ghv9-86vm-4v8m` |
| High | `cross-spawn@7.0.6` | `GHSA-m6qr-m48x-3xhh`, `GHSA-w3gc-668g-rf8f` |
| High | `body-parser@2.2.2` | `GHSA-27r3-jxmh-p828` |
| High | `zod@3.25.76` | `GHSA-mrhx-c7xc-m3w5` |

Phase 2 traced all 33 findings to the same direct dependency, `shadcn`. The table groups findings by affected package and records how each reached the Phase 1 dependency tree.

| Affected package | Advisory count | Phase 1 dependency path and applicability |
|---|---:|---|
| `cross-spawn@7.0.6` | 1 critical, 2 high | CLI subprocess handling via its SDK, `execa` and `dotenvx`. |
| `body-parser@2.2.2` and `qs@6.15.2` | 1 high, 3 moderate, 1 low | HTTP parsing through the CLI's Express stack. |
| `zod@3.25.76` | 1 high | CLI/SDK schema tooling. The app's separate direct `zod@4.6.7` did not appear in the findings and had no callers. |
| `hono@4.12.25` and `@hono/node-server@1.19.14` | 18 moderate, 2 low | The CLI's SDK HTTP server and adapter. |
| `postcss-selector-parser@7.1.1` | 1 moderate, 1 low | CLI selector tooling. Phase 1 loaded the packaged CSS directly through Tailwind. |
| `minimatch@10.2.5` | 2 moderate | CLI file matching via `ts-morph`. |

Phase 1 used only the package's static stylesheet. The listed JavaScript paths were installed tooling and were not invoked by the site's build commands or request handling. Phase 2 removed the CLI and kept the needed state variants and accordion keyframes in [app/ui-variants.css](./app/ui-variants.css), with the original MIT notice. It also removed unused Sonner and the direct Zod dependency. The retained package resolutions stayed at their Phase 1 versions. [shadcn CSS ejection guidance](https://ui.shadcn.com/docs/cli#eject)

After cleanup, both `pnpm audit` and `pnpm audit --prod` reported **zero advisories** on 9 December 2026. No findings from the Phase 1 audit remain in the lockfile. The production build and TypeScript check passed. The Phase 1 and Phase 2 homepage and popup screenshots matched pixel for pixel in the tested desktop and mobile states. Sanitized server error logging records only a fixed event and Next.js route type. The original security headers and the local-only popup behavior passed regression checks.

The exact Vercel production alias-to-commit mapping remains unverified. Phase 1 references the pinned Git commit and the observed live frontend.
