import { readFile } from 'node:fs/promises';
import fontkit from '@pdf-lib/fontkit';
import {
  decodePDFRawStream, PDFArray, PDFDict, PDFDocument, PDFName, PDFRawStream, StandardFonts, TextAlignment,
} from 'pdf-lib';
import { signedSmoobuRead } from '../services/smoobu/src/signed-read.mjs';

const parisClock = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const RESERVATION_ID = /^[1-9]\d{0,14}$/;
const PIN = /^\d{4,10}$/;
const FRENCH_FIELD_STYLES = {
  igloohomeCode: { font: 'NotoSans-Regular', fallback: StandardFonts.Helvetica, size: 10.5 },
  propertyAddress: { font: 'NotoSans-Bold', fallback: StandardFonts.HelveticaBold, size: 10.99 },
  skiLockerCode: { font: 'NotoSans-Bold', fallback: StandardFonts.HelveticaBold, size: 10.8 },
  wifiPassword: { font: 'NotoSans-Bold', fallback: StandardFonts.HelveticaBold, size: 10.8 },
};
const GEORGIA_STYLE = { font: 'Georgia', fallback: StandardFonts.TimesRoman, size: 10.7 };

export async function readSmoobuGuidePin(credentials, id) {
  if (!RESERVATION_ID.test(id)) return undefined;
  const response = await signedSmoobuRead({
    ...credentials, path: `/api/reservations/${id}/placeholders`,
  });
  if (!response.ok) {
    await response.body?.cancel();
    return undefined;
  }
  const { placeholders } = await response.json();
  if (!Array.isArray(placeholders)) return undefined;
  const codes = placeholders.filter(entry => entry?.key === 'igloohomeLockCode');
  if (codes.length === 1 && typeof codes[0].value === 'string') return codes[0].value.trim();
}

export async function readGuideCredentials(filename, stay, { readPin, now = new Date() } = {}) {
  if (!filename || !RESERVATION_ID.test(stay?.id) || !DATE.test(stay.arrival)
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
  const booking = settings?.reservations?.[stay.id];
  if (booking?.arrival !== stay.arrival || booking.departure !== stay.departure) return {};

  const fields = {};
  // The download remains available if Smoobu cannot supply a PIN.
  const providerPin = readPin ? await readPin(stay.id).catch(() => undefined) : undefined;
  const pin = typeof providerPin === 'string' && PIN.test(providerPin) ? providerPin : booking.igloohomeCode;
  if (typeof pin === 'string' && PIN.test(pin)) {
    fields.igloohomeCode = pin;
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

function embeddedFontBytes(pdf, fontName) {
  const [, font] = pdf.context.enumerateIndirectObjects().find(([, object]) =>
    object instanceof PDFDict
      && object.get(PDFName.of('BaseFont'))?.decodeText?.().replace(/^[A-Z]{6}\+/, '') === fontName
      && object.has(PDFName.of('DescendantFonts'))) ?? [];
  if (!font) throw new Error('GUIDE_TEMPLATE_FONT_NOT_FOUND');
  const descendant = font.lookup(PDFName.of('DescendantFonts'), PDFArray).lookup(0, PDFDict);
  const descriptor = descendant.lookup(PDFName.of('FontDescriptor'), PDFDict);
  return decodePDFRawStream(descriptor.lookup(PDFName.of('FontFile2'), PDFRawStream)).decode();
}

export async function fillGuidePdf(template, locale, fields) {
  const pdf = await PDFDocument.load(template, { updateMetadata: false });
  pdf.registerFontkit(fontkit);
  const form = pdf.getForm();
  const fonts = new Map();
  for (const field of form.getFields()) {
    const name = field.getName();
    const style = locale === 'fr' ? FRENCH_FIELD_STYLES[name] : GEORGIA_STYLE;
    if (!fonts.has(style.font)) {
      const exact = await pdf.embedFont(embeddedFontBytes(pdf, style.font), { customName: style.font });
      fonts.set(style.font, { exact, characters: new Set(exact.getCharacterSet()) });
    }
    const { exact, characters } = fonts.get(style.font);
    const runs = [];
    for (const character of fields[name] ?? field.getText() ?? '') {
      // The booklets embed font subsets. Use a matching-weight fallback only
      // for characters the source booklet did not embed.
      const fontKey = characters.has(character.codePointAt(0)) ? style.font : style.fallback;
      if (runs.at(-1)?.fontKey === fontKey) runs.at(-1).text += character;
      else runs.push({ fontKey, text: character });
    }
    for (const run of runs) {
      if (run.fontKey === style.font) run.font = exact;
      else {
        if (!fonts.has(run.fontKey)) fonts.set(run.fontKey, await pdf.embedFont(run.fontKey));
        run.font = fonts.get(run.fontKey);
      }
    }
    for (const widget of field.acroField.getWidgets()) {
      const page = pdf.getPages().find(candidate => candidate.ref === widget.P());
      const { x, y, width } = widget.getRectangle();
      const naturalWidth = runs.reduce((total, run) => total + run.font.widthOfTextAtSize(run.text, style.size), 0);
      const size = naturalWidth > width - 2 ? style.size * (width - 2) / naturalWidth : style.size;
      const textWidth = naturalWidth * size / style.size;
      let left = x + (field.getAlignment() === TextAlignment.Center ? (width - textWidth) / 2 : 1);
      // Template widgets reserve five points below the original text baseline.
      for (const run of runs) {
        page.drawText(run.text, { x: left, y: y + 5, size, font: run.font });
        left += run.font.widthOfTextAtSize(run.text, size);
      }
    }
    form.removeField(field);
  }
  return pdf.save();
}
