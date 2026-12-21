import fs from 'fs';
import os from 'os';
import path from 'path';
import { resolveUploadFile } from '@/services/uploadAccess';

describe('upload file access', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kammut-upload-'));
  const file = path.join(dir, 'plan.pdf');
  fs.writeFileSync(file, Buffer.from('%PDF-1.1'));

  test('allows a file inside the uploads directory', () => {
    const result = resolveUploadFile({ uploadsDir: dir, storedPath: file, maxBytes: 1024 });
    expect(result).toEqual({ absolutePath: path.resolve(file) });
  });

  test('rejects traversal, files outside the directory, wrong types, and oversized files', () => {
    const traversal = `${dir}${path.sep}..${path.sep}plan.pdf`;
    expect(resolveUploadFile({ uploadsDir: dir, storedPath: traversal, maxBytes: 1024 })).toEqual({
      error: 'TRAVERSAL',
    });
    const outside = path.join(os.tmpdir(), `outside-${Date.now()}.pdf`);
    fs.writeFileSync(outside, Buffer.from('%PDF'));
    expect(resolveUploadFile({ uploadsDir: dir, storedPath: outside, maxBytes: 1024 })).toEqual({ error: 'OUTSIDE' });
    const text = path.join(dir, 'notes.txt');
    fs.writeFileSync(text, 'no');
    expect(resolveUploadFile({ uploadsDir: dir, storedPath: text, maxBytes: 1024 })).toEqual({ error: 'TYPE' });
    expect(resolveUploadFile({ uploadsDir: dir, storedPath: file, maxBytes: 2 })).toEqual({ error: 'SIZE' });
    fs.unlinkSync(outside);
  });
});
