import {
  localizeBoqLine,
  normalizeBoqLang,
  resolveBoqLang,
  resolveItemKey,
} from '@/lib/calculations/boqI18n';

describe('boqI18n', () => {
  test('normalizes language codes', () => {
    expect(normalizeBoqLang('en')).toBe('en');
    expect(normalizeBoqLang('en-US')).toBe('en');
    expect(normalizeBoqLang('he')).toBe('he');
    expect(normalizeBoqLang('he-IL')).toBe('he');
    expect(normalizeBoqLang(null)).toBe('he');
  });

  test('prefers query lang over project language', () => {
    expect(
      resolveBoqLang({
        queryLang: 'en',
        acceptLanguage: 'he',
        projectLang: 'he',
      })
    ).toBe('en');
  });

  test('localizes item by key and hebrew description fallback', () => {
    const byKey = localizeBoqLine('en', { itemKey: 'floor_tiles', descriptionHe: 'ריצוף', unit: 'מ"ר' });
    expect(byKey.description).toBe('Floor tiles');
    expect(byKey.unit).toBe('m²');

    const byHe = localizeBoqLine('en', { descriptionHe: 'בטון תקרה', unit: 'מ"ק' });
    expect(resolveItemKey({ descriptionHe: 'בטון תקרה' })).toBe('concrete_slab');
    expect(byHe.description).toBe('Concrete slab');
    expect(byHe.unit).toBe('m³');
  });
});
