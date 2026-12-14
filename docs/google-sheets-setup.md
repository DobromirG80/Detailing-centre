# Private lead sheet

Use the spreadsheet owned by the account that deploys the [Apps Script Web App](./inquiry-deployment.md#manual-apps-script-setup), or give that account edit access to the designated private spreadsheet. Restrict access to the lead reviewers and the integration owner.

## Column order

Put these exact headers in row 1 and keep the order fixed. The default sheet tab is `Запитвания`. Set the spreadsheet time zone to Europe/Sofia. Freeze row 1, keep B and D as plain text, and apply banding, validation and dropdowns to the data rows. The script writes A–P as text, including phone numbers with leading zeroes, and updates only K after the initial write. Keep side tables and formulas in a separate tab because the script writes after the last row with content.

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
| K | Имейл статус | MailApp outcome or manual review status |
| L | Имейл ID | Reserved. Existing values are preserved. MailApp supplies no message ID |
| M | UTC запис | ISO timestamp |
| N | Услуга ID | Stable service/package identifier |
| O | Размер ID | Stable size identifier when applicable |
| P | Текст за цената | Full quote, including «След оглед» when applicable |

Add a dropdown for I with «Ново», «Свързан», «Потвърдено» and «Отказано». Keep I and J editable by lead reviewers and protect the original data and internal fields. Use filter views so rows do not move during live writes. Keep the spreadsheet private and review any exports that could reinterpret text as numbers or formulas.

## Customer confirmation columns

Before enabling the new Apps Script version, add the following exact headers in row 1. Keep A–P unchanged. Leave Q as-is because legacy rows shifted to B–Q may still use it. If R or S already contains unrelated data, move that data to a separate tab before assigning these columns.

| Column | Header | Purpose |
|---|---|---|
| R | Имейл на клиента | Customer email stored as text |
| S | Статус на потвърждението | Customer confirmation attempt status |

New rows include the email and customer status in the same write as the original inquiry fields. K still tracks studio mail, and L retains existing historical references. Legacy rows remain unchanged and can still be checked with their original identity. Protect R and S with the same access and retention rules as the other inquiry fields.

## Duplicate rows and review

Use one Apps Script project as the only automated writer for each lead tab. The script lock covers the ID lookup, append, flush and read-back. For old B–Q rows, the script can verify matching receipts when A is blank and the stored row validates. It never rewrites those rows. The same inquiry ID and normalized name, phone, service and size are required for an accepted receipt. A different ID is a separate submission.

If a write remains unresolved, a `pending-write:<UUID>` Script Property blocks another attempt using that ID. It holds the reserved row number and keeps the reference in its key. It contains no contacts. Search A and legacy B for the reference and check Apps Script execution status before any manual recovery. If a matching row exists, use it for follow-up and verify the receipt. If no row exists after the execution has ended, reconcile the inquiry with the visitor before arranging another submission. Remove a stale reservation only after the outcome is resolved and there is no in-flight writer. Review [notification status](./email-setup.md#business-day-review) separately.

During a migration, stop the former automated writer before enabling Apps Script on the same worksheet. For pre-existing duplicate rows, reconcile the original references, timestamps, notes, and notifications before modifying records.
