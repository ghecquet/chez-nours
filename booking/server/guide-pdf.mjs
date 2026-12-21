import { readFile } from 'node:fs/promises';
import fontkit from '@pdf-lib/fontkit';
import {
  decodePDFRawStream, PDFArray, PDFDict, PDFDocument, PDFName, PDFRawStream, StandardFonts, TextAlignment,
} from 'pdf-lib';
import { signedSmoobuRead } from '../services/smoobu/src/signed-read.mjs';

const RESERVATION_ID = /^[1-9]\d{0,14}$/;
const PIN = /^\d{4,10}$/;
const FRENCH_FIELD_STYLES = {
  buildingEntranceCode: { font: 'NotoSans-Regular', fallback: StandardFonts.Helvetica, size: 10.5 },
  igloohomeCode: { font: 'NotoSans-Bold', fallback: StandardFonts.HelveticaBold, size: 10.5 },
  propertyAddress: { font: 'NotoSans-Bold', fallback: StandardFonts.HelveticaBold, size: 10.99 },
  skiLockerCode: { font: 'NotoSans-Bold', fallback: StandardFonts.HelveticaBold, size: 10.8 },
  wifiPassword: { font: 'NotoSans-Bold', fallback: StandardFonts.HelveticaBold, size: 10.8 },
};
const GEORGIA_STYLE = { font: 'Georgia', fallback: StandardFonts.TimesRoman, size: 10.7 };
const GEORGIA_PIN_STYLE = { font: 'Georgia-Bold', fallback: StandardFonts.TimesRomanBold, size: 10.7 };
const UNAVAILABLE_PIN = { fr: 'Code indisponible', en: 'PIN unavailable', es: 'Código no disponible' };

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

export async function readGuideCredentials(filename, reservationId, readPin) {
  if (!RESERVATION_ID.test(reservationId)) return {};
  const [settings, pin] = await Promise.all([
    filename ? readFile(filename, 'utf8').then(JSON.parse).catch(() => null) : null,
    readPin ? readPin(reservationId).catch(() => undefined) : undefined,
  ]);
  const fields = {};
  if (typeof pin === 'string' && PIN.test(pin)) {
    fields.igloohomeCode = pin;
  }
  const entranceCode = typeof settings?.buildingEntranceCode === 'string' ? settings.buildingEntranceCode.trim() : '';
  if (/^[A-Za-z0-9*# -]{1,24}$/.test(entranceCode)) {
    fields.buildingEntranceCode = entranceCode;
  }
  if (typeof settings?.wifiPassword === 'string' && /^[!-~]{1,63}$/.test(settings.wifiPassword)) {
    fields.wifiPassword = settings.wifiPassword;
  }
  if (typeof settings?.skiLockerCode === 'string' && /^[\d*#]{1,16}$/.test(settings.skiLockerCode)) {
    fields.skiLockerCode = settings.skiLockerCode;
  }
  if (typeof settings?.propertyAddress === 'string' && /^[\x20-\x7eÀ-ÖØ-öø-ÿœŒ’–—]{1,150}$/.test(settings.propertyAddress)) {
    fields.propertyAddress = settings.propertyAddress;
  }
  return fields;
}

function embeddedFontBytes(pdf, fontName) {
  const fonts = pdf.context.enumerateIndirectObjects().map(([, object]) => object).filter(object =>
    object instanceof PDFDict && object.has(PDFName.of('DescendantFonts')));
  const baseFont = object => object.get(PDFName.of('BaseFont'))?.decodeText?.();
  // The Georgia Bold resource added for the PIN contains all digits. The
  // original Georgia Bold subset was embedded for headings and omits some.
  const font = fonts.find(object => baseFont(object) === fontName)
    ?? fonts.find(object => baseFont(object)?.replace(/^[A-Z]{6}\+/, '') === fontName);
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
    const style = locale === 'fr' ? FRENCH_FIELD_STYLES[name]
      : name === 'igloohomeCode' && fields[name] ? GEORGIA_PIN_STYLE : GEORGIA_STYLE;
    if (!fonts.has(style.font)) {
      const exact = await pdf.embedFont(embeddedFontBytes(pdf, style.font), { customName: style.font });
      fonts.set(style.font, { exact, characters: new Set(exact.getCharacterSet()) });
    }
    const { exact, characters } = fonts.get(style.font);
    const runs = [];
    const fallbackText = name === 'igloohomeCode' ? UNAVAILABLE_PIN[locale] : field.getText();
    for (const character of fields[name] ?? fallbackText ?? '') {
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
