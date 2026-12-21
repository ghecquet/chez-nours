import { readFile } from 'node:fs/promises';
import { PDFDocument, StandardFonts } from 'pdf-lib';

const parisClock = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});
const DATE = /^\d{4}-\d{2}-\d{2}$/;

export async function readGuideCredentials(filename, stay, now = new Date()) {
  if (!filename || !/^[1-9]\d{0,14}$/.test(stay?.id) || !DATE.test(stay.arrival)
      || !DATE.test(stay.departure) || stay.arrival >= stay.departure) return {};
  const localTime = parisClock.format(now);
  if (localTime < `${stay.arrival} 16:00` || localTime >= `${stay.departure} 10:00`) return {};

  let settings;
  try {
    settings = JSON.parse(await readFile(filename, 'utf8'));
  } catch {
    // Keep the printable guide available when private configuration is missing.
    return {};
  }
  const pin = settings?.reservations?.[stay.id];
  if (pin?.arrival !== stay.arrival || pin.departure !== stay.departure) return {};

  const fields = {};
  if (typeof pin.igloohomeCode === 'string' && /^\d{4,10}$/.test(pin.igloohomeCode)) {
    fields.igloohomeCode = pin.igloohomeCode;
  }
  if (typeof settings.wifiPassword === 'string' && /^[!-~]{1,63}$/.test(settings.wifiPassword)) {
    fields.wifiPassword = settings.wifiPassword;
  }
  if (typeof settings.skiLockerCode === 'string' && /^[\d*#]{1,16}$/.test(settings.skiLockerCode)) {
    fields.skiLockerCode = settings.skiLockerCode;
  }
  if (typeof settings.propertyAddress === 'string' && /^[\x20-\x7eÀ-ÖØ-öø-ÿœŒ’–—]{1,150}$/.test(settings.propertyAddress)) {
    fields.propertyAddress = settings.propertyAddress;
  }
  return fields;
}

export async function fillGuidePdf(template, locale, fields) {
  const pdf = await PDFDocument.load(template, { updateMetadata: false });
  const form = pdf.getForm();
  for (const [name, value] of Object.entries(fields)) {
    const field = form.getTextField(name);
    field.setText(value);
    field.setFontSize(0);
  }
  if (Object.keys(fields).length) {
    const font = await pdf.embedFont(locale === 'fr' ? StandardFonts.Helvetica : StandardFonts.TimesRoman);
    form.updateFieldAppearances(font);
  }
  form.flatten({ updateFieldAppearances: false });
  return pdf.save();
}
