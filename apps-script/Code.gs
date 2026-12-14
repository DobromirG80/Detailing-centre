const LEAD_HEADERS = [
  'ID на запитването', 'Дата и час', 'Име и фамилия', 'Телефонен номер',
  'Категория', 'Избрана услуга или пакет', 'Размер на автомобила', 'Примерна начална цена',
  'Статус', 'Бележки', 'Имейл статус', 'Имейл ID', 'UTC запис',
  'Услуга ID', 'Размер ID', 'Текст за цената',
];

const REVIEW = 'За проверка';
const CUSTOMER_HEADERS = ['Имейл на клиента', 'Статус на потвърждението'];
const CUSTOMER_EMAIL_COLUMN = 18;
const CUSTOMER_STATUS_COLUMN = 19;
const STUDIO_QUOTA_RESERVE = 10;
const CUSTOMER_COOLDOWN_MS = 60 * 60 * 1000;
const CUSTOMER_THROTTLED = 'Пропуснато · скорошно потвърждение';
const UUID_V4 = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const SIGNATURE = /^[a-f0-9]{64}$/;
const TIMESTAMP_WINDOW_MS = 5 * 60 * 1000;
const LOCK_WAIT_MS = 3000;
const SECRET_CACHE_KEY = 'docdetail-inquiry-verification-secret-v1';
const SECRET_CACHE_TTL_SECONDS = 60;

function doPost(event) {
  const post = event && event.postData;
  if (!post || typeof post.contents !== 'string' || post.contents.length > 8192
    || typeof post.type !== 'string' || post.type.split(';', 1)[0].trim().toLowerCase() !== 'application/json') {
    return reply_('unauthorized');
  }

  const envelope = parseEnvelope_(post.contents);
  if (!envelope) return reply_('unauthorized');

  const props = PropertiesService.getScriptProperties();
  if (!authenticated_(envelope, verificationSecret_(props))) return reply_('unauthorized');

  const { operation, inquiry } = envelope.command;
  inquiry.id = inquiry.id.toLowerCase();
  const result = recordInquiry_(props, operation, inquiry);
  if (result.status === 'created') {
    notify_(result.sheet, inquiry, 11, () => sendNotification_(props, inquiry));
    if (result.confirmCustomer) {
      notify_(result.sheet, inquiry, CUSTOMER_STATUS_COLUMN, () => sendCustomerConfirmation_(inquiry));
    }
  }
  return reply_(result.status, inquiry.id);
}

function reply_(status, id) {
  return ContentService.createTextOutput(JSON.stringify({ status, id }))
    .setMimeType(ContentService.MimeType.JSON);
}

function parseEnvelope_(body) {
  try {
    const { issuedAt, payload, signature } = JSON.parse(body);
    if (!Number.isSafeInteger(issuedAt) || Math.abs(Date.now() - issuedAt) > TIMESTAMP_WINDOW_MS
      || typeof payload !== 'string' || typeof signature !== 'string' || !SIGNATURE.test(signature)) return;

    const command = JSON.parse(payload);
    if (validCommand_(command)) return { issuedAt, payload, signature, command };
  } catch {
    // Malformed requests stop before any properties or cache access.
  }
}

function verificationSecret_(props) {
  let cache;
  try {
    cache = CacheService.getScriptCache();
    const cached = cache.get(SECRET_CACHE_KEY);
    if (cached && SIGNATURE.test(cached)) return cached;
  } catch {
    // Cache access is optional. Script Properties remain authoritative on a miss.
  }

  const secret = props.getProperty('INQUIRY_APPS_SCRIPT_SECRET');
  if (secret && SIGNATURE.test(secret)) {
    try {
      if (cache) cache.put(SECRET_CACHE_KEY, secret, SECRET_CACHE_TTL_SECONDS);
    } catch {
      // A cache write failure must not block authentication.
    }
    return secret;
  }
}

function authenticated_(envelope, secret) {
  if (!secret) return false;
  const { issuedAt, payload, signature } = envelope;
  const expected = Utilities.computeHmacSha256Signature(
    'docdetail-inquiry-v1\n' + issuedAt + '\n' + payload, secret, Utilities.Charset.UTF_8,
  );
  let mismatch = 0;
  for (let i = 0; i < expected.length; i++) {
    mismatch |= (expected[i] & 255) ^ parseInt(signature.slice(i * 2, i * 2 + 2), 16);
  }
  return mismatch === 0;
}

function validCommand_(command) {
  if (!command || (command.operation !== 'submit' && command.operation !== 'receipt')) return false;
  const lead = command.inquiry;
  if (!lead || typeof lead.id !== 'string' || !UUID_V4.test(lead.id)
    || typeof lead.name !== 'string' || !lead.name.length || lead.name.length > 100
    || typeof lead.phone !== 'string' || !/^\+?[0-9]{7,15}$/.test(lead.phone)
    || typeof lead.serviceId !== 'string' || !/^[a-z0-9-]{1,80}$/.test(lead.serviceId)
    || (lead.vehicleSize !== undefined && !['small', 'medium', 'large'].includes(lead.vehicleSize))) return false;

  if (lead.email !== undefined && !validCustomerEmail_(lead.email)) return false;
  if (command.operation === 'receipt') return true;
  if (!lead.email) return false;
  return [lead.localTime, lead.category, lead.serviceName, lead.quote]
    .every(value => typeof value === 'string' && value.trim().length > 0 && value.length <= 500)
    && typeof lead.vehicleLabel === 'string' && lead.vehicleLabel.length <= 500
    && typeof lead.savedAt === 'string' && isUtc_(lead.savedAt) && typeof lead.priced === 'boolean';
}

// Keep this single-mailbox format aligned with normalizeInquiryEmail in the website.
function validCustomerEmail_(email) {
  if (typeof email !== 'string' || email.length > 254 || /[\p{Cc}\p{Cf}]/u.test(email)) return false;
  const [local, domain, extra] = email.split('@');
  return extra === undefined && local.length <= 64 && !!domain
    && /^[a-z0-9_+'%=-]+(?:\.[a-z0-9_+'%=-]+)*$/i.test(local)
    && /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(domain);
}

function isUtc_(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/.test(value)
    && Number.isFinite(Date.parse(value));
}

function recordInquiry_(props, operation, inquiry) {
  const lock = LockService.getScriptLock();
  // This execution has not attempted a write. Let a submit retry the same ID.
  if (!lock.tryLock(LOCK_WAIT_MS)) return { status: operation === 'submit' ? 'unavailable' : 'pending' };

  try {
    const sheetId = props.getProperty('INQUIRY_SHEET_ID');
    const tab = props.getProperty('INQUIRY_SHEET_TAB') || 'Запитвания';
    const sheet = sheetId && SpreadsheetApp.openById(sheetId).getSheetByName(tab);
    if (!sheet || !sheet.getRange(1, 1, 1, LEAD_HEADERS.length).getValues()[0]
      .every((value, index) => value === LEAD_HEADERS[index])) return { status: 'unavailable' };

    const lastRow = sheet.getLastRow();
    const previous = findInquiry_(sheet, inquiry.id, lastRow);
    if (previous) return { status: readReceipt_(previous.cells, inquiry) };
    if (operation === 'receipt') return { status: 'pending' };
    if (sheet.getMaxColumns() < CUSTOMER_STATUS_COLUMN
      || !sheet.getRange(1, CUSTOMER_EMAIL_COLUMN, 1, CUSTOMER_HEADERS.length).getValues()[0]
        .every((value, index) => value === CUSTOMER_HEADERS[index])) return { status: 'unavailable' };

    const reservation = 'pending-write:' + inquiry.id;
    const reservations = props.getProperties();
    if (reservations[reservation]) return { status: 'pending' };

    // Skip any row that might still receive an earlier, unconfirmed write.
    let lastReservedRow = lastRow;
    for (const [key, value] of Object.entries(reservations)) {
      if (key.startsWith('pending-write:') && /^[1-9][0-9]*$/.test(value)) {
        lastReservedRow = Math.max(lastReservedRow, Number(value));
      }
    }
    const rowIndex = lastReservedRow + 1;
    const maxRows = sheet.getMaxRows();
    if (rowIndex > maxRows) sheet.insertRowsAfter(maxRows, rowIndex - maxRows);
    let customerStatus = 'Проверка на лимита · за проверка';
    try {
      customerStatus = canConfirmCustomer_(sheet, inquiry.email, lastRow) ? REVIEW : CUSTOMER_THROTTLED;
    } catch {
      console.error('[inquiry] customer-mail-cooldown');
    }
    const values = leadRow_(inquiry, customerStatus);
    const text = values.map(value => SpreadsheetApp.newRichTextValue().setText(value).build());
    const range = sheet.getRange(rowIndex, 1, 1, values.length);

    // Keep an ambiguous write reserved across executions. Release successful reservations only after read-back.
    props.setProperty(reservation, String(rowIndex));
    range.setRichTextValues([text]);
    SpreadsheetApp.flush();
    const saved = range.getValues()[0];
    if (!saved.every((value, index) => value === values[index])) return { status: 'pending' };

    try {
      props.deleteProperty(reservation);
    } catch {
      console.error('[inquiry] reservation-cleanup');
    }
    return { status: 'created', sheet, confirmCustomer: customerStatus === REVIEW };
  } catch {
    console.error('[inquiry] sheet-unconfirmed');
    return { status: 'pending' };
  } finally {
    lock.releaseLock();
  }
}

function findInquiry_(sheet, id, lastRow) {
  if (lastRow < 2) return;
  const aligned = sheet.getRange(2, 1, lastRow - 1, 1).createTextFinder(id)
    .matchEntireCell(true).matchCase(false).findNext();
  if (aligned) {
    const row = aligned.getRow();
    const width = sheet.getMaxColumns() >= CUSTOMER_EMAIL_COLUMN ? CUSTOMER_EMAIL_COLUMN : LEAD_HEADERS.length;
    return { row, cells: sheet.getRange(row, 1, 1, width).getValues()[0], shifted: false };
  }

  // Keep old B–Q records readable without modifying them.
  const shifted = sheet.getRange(2, 2, lastRow - 1, 1).createTextFinder(id)
    .matchEntireCell(true).matchCase(false).findAll()
    .find(cell => sheet.getRange(cell.getRow(), 1).getValue() === '');
  if (shifted) {
    const row = shifted.getRow();
    return { row, cells: sheet.getRange(row, 2, 1, LEAD_HEADERS.length).getValues()[0], shifted: true };
  }
}

function readReceipt_(cells, inquiry) {
  const [id, localTime, name, phone, category, serviceName, , , , , , , savedAt, serviceId, size, quote] = cells;
  if (typeof id !== 'string' || id.toLowerCase() !== inquiry.id || ![localTime, name, phone, category, serviceName, serviceId, quote]
    .every(value => typeof value === 'string' && value.length > 0)
    || !isUtc_(savedAt) || !['', 'small', 'medium', 'large'].includes(size)) return 'pending';
  const storedEmail = cells[CUSTOMER_EMAIL_COLUMN - 1];
  if (storedEmail && !validCustomerEmail_(storedEmail)) return 'pending';
  // Older rows had no customer email and can still be checked with their original identity.
  return name === inquiry.name && phone === inquiry.phone && serviceId === inquiry.serviceId
    && (!storedEmail || storedEmail === inquiry.email) && size === (inquiry.vehicleSize || '') ? 'accepted' : 'conflict';
}

function canConfirmCustomer_(sheet, email, lastRow) {
  if (lastRow < 2) return true;
  const cutoff = Date.now() - CUSTOMER_COOLDOWN_MS;
  const matches = sheet.getRange(2, CUSTOMER_EMAIL_COLUMN, lastRow - 1, 1).createTextFinder(email)
    .matchEntireCell(true).matchCase(false).findAll();
  return !matches.some(cell => {
    const values = sheet.getRange(cell.getRow(), 13, 1, 7).getValues()[0];
    return isUtc_(values[0]) && Date.parse(values[0]) >= cutoff && values[6] !== CUSTOMER_THROTTLED;
  });
}

function leadRow_(lead, customerStatus) {
  return [
    lead.id, lead.localTime, lead.name, lead.phone, lead.category, lead.serviceName,
    lead.vehicleLabel, lead.priced ? lead.quote : '', 'Ново', '', REVIEW, '',
    lead.savedAt, lead.serviceId, lead.vehicleSize || '', lead.quote,
    '', lead.email, customerStatus,
  ];
}

function notify_(sheet, lead, column, send) {
  let status = 'Грешка в MailApp · за проверка';
  try {
    status = send();
  } catch {
    console.error('[inquiry] notification-unconfirmed');
  }

  try {
    updateNotification_(sheet, lead, column, status);
  } catch {
    console.error('[inquiry] notification-status');
  }
}

function sendNotification_(props, lead) {
  const recipients = [...new Set((props.getProperty('INQUIRY_NOTIFICATION_RECIPIENTS') || '')
    .split(',').map(value => value.trim()))];
  if (!recipients.every(value => /^[^@\s,;<>]+@[^@\s,;<>]+\.[^@\s,;<>]+$/.test(value))) {
    return 'Получатели · за проверка';
  }
  if (MailApp.getRemainingDailyQuota() < recipients.length) return 'Лимит на MailApp';

  MailApp.sendEmail({
    to: recipients.join(','),
    subject: 'Ново запитване до DocDetail · ' + lead.id,
    body: [
      'Запитването е записано в таблицата на DocDetail.',
      'Номер: ' + lead.id,
      'Дата и час (Europe/Sofia): ' + lead.localTime,
      'Име: ' + lead.name,
      'Телефон: ' + lead.phone,
      'Категория: ' + lead.category,
      'Услуга или пакет: ' + lead.serviceName,
      ...(lead.vehicleLabel ? ['Размер на автомобила: ' + lead.vehicleLabel] : []),
      'Начална цена: ' + lead.quote,
    ].join('\n'),
  });
  return 'Прието за изпращане';
}

function sendCustomerConfirmation_(lead) {
  if (MailApp.getRemainingDailyQuota() <= STUDIO_QUOTA_RESERVE) return 'Лимит на MailApp';
  MailApp.sendEmail({
    to: lead.email,
    subject: 'Получихме запитването ти · DocDetail',
    body: [
      'Здравейте, ' + lead.name + ',',
      '',
      'Благодарим за запитването до DocDetail. Получихме го и ще се свържем с Вас, за да уточним подробностите.',
      '',
      'Избрана услуга или пакет: ' + lead.serviceName,
      'Номер на запитването: ' + lead.id,
      '',
      'Това съобщение потвърждава получаването на запитването. Час ще бъде уговорен отделно.',
      '',
      'Поздрави,',
      'Екипът на DocDetail',
    ].join('\n'),
  });
  return 'Прието за изпращане';
}

function updateNotification_(sheet, lead, column, status) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(LOCK_WAIT_MS)) return;
  try {
    const saved = findInquiry_(sheet, lead.id, sheet.getLastRow());
    if (!saved || saved.shifted || saved.cells[12] !== lead.savedAt
      || readReceipt_(saved.cells, lead) !== 'accepted') return;
    const cell = sheet.getRange(saved.row, column);
    if (cell.getValue() !== REVIEW) return;
    cell.setValue(status);
    SpreadsheetApp.flush();
  } finally {
    lock.releaseLock();
  }
}
