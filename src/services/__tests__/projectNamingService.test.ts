import {
  deriveTitleFromRooms,
  isFilenameLikeTitle,
  resolveProjectTitle,
} from '@/services/projectNamingService';
import type { VisionRoom } from "@/types/server";

const sampleRooms: VisionRoom[] = [
  { name: 'סלון', floor: 1, area_m2: 24.5, roomType: 'living' },
  { name: 'חדר הורים', floor: 1, area_m2: 17.4, roomType: 'bedroom' },
  { name: 'ח. שינה 1', floor: 1, area_m2: 11.47, roomType: 'bedroom' },
  { name: 'ח. שינה 2', floor: 1, area_m2: 10.2, roomType: 'bedroom' },
  { name: 'ממ"ד', floor: 1, area_m2: 10.18, roomType: 'mamad' },
];

describe('projectNamingService', () => {
  it('rejects long filename-like titles', () => {
    const longName =
      'final_scan_whatsapp_image_2024_very_long_apartment_plan_v3_copy.pdf';
    expect(isFilenameLikeTitle(longName, longName)).toBe(true);
    expect(isFilenameLikeTitle('IMG_20240315_184522', 'IMG_20240315_184522.jpg')).toBe(true);
  });

  it('derives Israeli room-count title from bedrooms + living', () => {
    expect(deriveTitleFromRooms(sampleRooms)).toMatch(/דירת 4 חדרים/);
    expect(deriveTitleFromRooms(sampleRooms)).toMatch(/ממ"ד/);
  });

  it('prefers inferred rooms title over filename', () => {
    const resolved = resolveProjectTitle(
      { projectTitle: null, address: 'רחוב הרצל 5', titleConfidence: 0 },
      sampleRooms,
      'IMG_20240315_184522_whatsapp_scan_final_version.pdf'
    );
    expect(resolved?.title).toContain('דירת 4 חדרים');
    expect(resolved?.title).not.toMatch(/IMG_/i);
    expect(resolved?.title).toContain('רחוב הרצל');
  });

  it('uses plan title when confidence is high and not filename-like', () => {
    const resolved = resolveProjectTitle(
      {
        projectTitle: 'משפ\' כהן – דירה 12',
        address: null,
        titleConfidence: 90,
      },
      sampleRooms,
      'random_upload.pdf'
    );
    expect(resolved?.title).toBe("משפ' כהן – דירה 12");
  });
});
