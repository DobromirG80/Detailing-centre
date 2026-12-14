# Private lead sheet

## Keyless Google access

Use a dedicated Google service account for each client and environment. Share only its designated private spreadsheet with that account as Editor. Keep its permitted edits to the data rows and the notification fields required by the app. Follow Google’s Workload Identity Federation billing prerequisite. Enable the Sheets, IAM, Cloud Resource Manager, IAM Service Account Credentials and Security Token Service APIs. [Google federation setup](https://cloud.google.com/iam/docs/workload-identity-federation-with-other-providers)

1. In Vercel, enable Secure Backend Access with OIDC Federation and the team issuer. Enable system environment variables. Retrieve the exact case-sensitive platform IDs with the authenticated Vercel API (for example, `vercel api '/v9/projects/<project-name>?teamId=<team-id>' | jq '{id,accountId}'`) or copy the IDs directly from the dashboard. Use the returned `id` and `accountId` consistently in the provider condition and impersonation subject. Check lookalike characters such as lowercase L and digit one. [Vercel project lookup](https://vercel.com/docs/rest-api/projects/find-a-project-by-id-or-name)
2. In Google Cloud, create one pool and an OIDC provider. Set the issuer to `https://oidc.vercel.com/<vercel-owner-slug>`, leave the JWK upload blank, and select Google’s Default audience. Map `google.subject` to `assertion.owner_id + ':' + assertion.project_id + ':' + assertion.environment`. Require the exact intended `assertion.owner_id`, `assertion.project_id` and `assertion.environment == 'production'` in the provider condition.
3. Grant `roles/iam.workloadIdentityUser` on the service account to `principal://iam.googleapis.com/projects/<project-number>/locations/global/workloadIdentityPools/<pool-id>/subject/<vercel-team-id>:<vercel-project-id>:production`. The service account needs spreadsheet Editor access, with permission to append complete rows and update protected K–L cells. Project-wide Editor, Drive access and domain-wide delegation are unnecessary.
4. Set `INQUIRY_GOOGLE_PROJECT_NUMBER`, `INQUIRY_GOOGLE_WIF_POOL_ID`, `INQUIRY_GOOGLE_WIF_PROVIDER_ID`, `INQUIRY_GOOGLE_CLIENT_EMAIL`, `INQUIRY_SHEET_ID` and `INQUIRY_SHEET_TAB` in the intended environment. Remove any legacy private-key variable. The app derives the HTTPS OIDC audience and the canonical Google STS resource from the same IDs. Vercel supplies the runtime token, which is exchanged for a short-lived access token scoped to Sheets. Keep the key-creation organization policy enforced and use separate trust, identity and sheet settings for test and live environments. [Vercel custom audience](https://vercel.com/docs/oidc/gcp#custom-audience) · [Sheets OAuth scopes](https://developers.google.com/workspace/sheets/api/scopes)

## Column order

Use the worksheet `Запитвания` by default, or set `INQUIRY_SHEET_TAB` to the exact name of the client’s worksheet. Put the following headers in row 1 and keep column order fixed. Set the spreadsheet timezone to Europe/Sofia. Freeze row 1, set readable widths, and use plain-text formatting for B and D so dates can be read consistently and phone prefixes and leading zeroes are retained. The app appends text values in A–P using the worksheet ID and updates notification status in K–L with `RAW`. Apply banding and dropdowns to the blank data rows in advance. The append preserves those properties. Keep values and formulas for side tables on a separate worksheet, since the append follows the last row with data on this worksheet. Check export behavior before importing CSV into other spreadsheet tools, which may reinterpret strings as formulas or numbers. [Sheets append cells](https://developers.google.com/workspace/sheets/api/reference/rest/v4/spreadsheets/request#appendcellsrequest)

| Column | Header | Purpose |
|---|---|---|
| A | ID на запитването | Browser UUID, validated by the server |
| B | Дата и час | Europe/Sofia local time |
| C | Име и фамилия | Normalized full name |
| D | Телефонен номер | Normalized text phone |
| E | Категория | Authoritative category |
| F | Избрана услуга или пакет | Authoritative service or package |
| G | Размер на автомобила | Size label when applicable |
| H | Примерна начална цена | Formatted starting price and qualifier; blank for inspection or optional quotes |
| I | Статус | Defaults to «Ново» |
| J | Бележки | Owner’s notes |
| K | Имейл статус | «За проверка», «Приет от доставчика», «Обработено ръчно» |
| L | Имейл ID | Resend acceptance reference |
| M | UTC запис | ISO timestamp |
| N | Услуга ID | Stable service/package identifier |
| O | Размер ID | Stable size identifier when applicable |
| P | Текст за цената | Full quote, including «След оглед» when applicable |

Add a dropdown for I with «Ново», «Свързан», «Потвърдено» and «Отказано». Give the four values distinct conditional formatting. Create a filter view for outstanding leads and a separate one for K = «За проверка». Keep I and J editable by the owner. Protect the original data and internal K–P fields from accidental edits, while allowing both the service account and designated reconciliation owner to update notification fields. Use filter views in daily work so sorting does not move the underlying rows during writes. Keep row order, IDs and original snapshots stable.

## Duplicate rows and review

Sheets is the authoritative record. The app searches column A before appending and also recognizes an older record shifted to B when A is blank and the full record validates. A read failure stops a write. After appending, the app confirms the stored row before sending the notification. If the row cannot be confirmed, the form offers a read-only receipt check. Independent concurrent requests can both miss the same ID before it becomes visible and then each append. The mock concurrency test produces two rows and uses the first stored snapshot and a single logical email key.

If a duplicate occurs, inspect the reference and timestamps, retain one canonical row, and preserve owner notes and any delivery reference before resolving the duplicate outside live processing. Different IDs may represent independent inquiries. Review stronger atomic deduplication if duplicates become frequent or a client needs stricter uniqueness. The ID scan is linear and depends on a reasonably sized private lead tab. Plan retention and any archiving with the client so open receipt and reconciliation references stay available. See [notification reconciliation](./email-setup.md).
