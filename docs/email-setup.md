# Inquiry email and reconciliation

Set the fixed inboxes in the Apps Script property `INQUIRY_NOTIFICATION_RECIPIENTS`. Use comma-separated addresses that the operator has authorized to receive inquiry details. The Google account that deploys the Web App authorizes MailApp. The visitor cannot choose a recipient or supply mail headers. [MailApp](https://developers.google.com/apps-script/reference/mail/mail-app)

The script attempts one plain-text Bulgarian notification after storage is confirmed. The subject includes the inquiry reference. The body includes the saved contact details, selection, and quote. The script checks the remaining recipient quota before attempting mail. It never retries automatically. A receipt or a repeat submission using the same reference only checks the existing row.

| Column K | Meaning |
|---|---|
| «Прието за изпращане» | The MailApp call returned normally. The inbox must be checked to confirm delivery |
| «Лимит на MailApp» | The reported remaining quota was insufficient for the configured recipients |
| «Грешка в MailApp · за проверка» | The quota check or mail call threw an error. Review the inbox before sending manually |
| «Получатели · за проверка» | The fixed recipient setting was empty or invalid |
| «За проверка» | The initial status. It remains if the script stops early or cannot update the status |
| «Обработено ръчно» | The operator followed up directly or reconciled the record |

Column L stays blank for new inquiries. MailApp's send method returns no email ID or delivery result. Quota and notification failures leave the inquiry available in the private sheet. [MailApp return values and quota](https://developers.google.com/apps-script/reference/mail/mail-app)

## Business-day review

1. Review the private sheet for new leads and rows with quota, configuration, or review statuses. Follow up from the sheet even if no email is visible.
2. Search the inbox by inquiry ID. If the mail result is uncertain, check for the original before sending anything manually.
3. Record business follow-up in I and J. Use K to mark manual handling. Preserve column L on historical rows.
