import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import jwt from 'jsonwebtoken';
import pg from 'pg';
import { buildProjectTakeoff } from "@/lib/calculations";

const enabled = process.env.KAMMUT_LOCAL_INTEGRATION === '1';
const describeLocal = enabled ? describe : describe.skip;

describeLocal('local PostgreSQL and API', () => {
  const envPath = path.join(process.cwd(), '.env.local');
  dotenv.config({ path: envPath, override: true });
  const databaseUrl = process.env.DATABASE_URL ?? '';
  const parsed = new URL(databaseUrl);
  const origin = process.env.KAMMUT_API_ORIGIN ?? 'http://127.0.0.1:3010';
  const api = `${origin}/api`;
  const passwordA = 'Local-Test-User-A-96';
  const passwordB = 'Local-Test-User-B-96';
  const emailA = `local-a-${Date.now()}@example.test`;
  const emailB = `local-b-${Date.now()}@example.test`;

  function assertLocalDatabase(): void {
    if (!['127.0.0.1', 'localhost'].includes(parsed.hostname) || parsed.port !== '5469') {
      throw new Error('Integration test refused a non-local database');
    }
  }

  async function json(pathName: string, init: RequestInit = {}, token?: string) {
    const headers = new Headers(init.headers);
    if (init.body && !(init.body instanceof FormData) && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }
    if (token) headers.set('Authorization', `Bearer ${token}`);
    const response = await fetch(`${api}${pathName}`, { ...init, headers });
    const text = await response.text();
    const body = text ? JSON.parse(text) : {};
    return { status: response.status, body };
  }

  test('schema, prices, authorization, vision test mode, and shared totals', async () => {
    assertLocalDatabase();
    const client = new pg.Client({ connectionString: databaseUrl });
    await client.connect();

    const tables = await client.query(
      `SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY table_name`,
    );
    const names = tables.rows.map((row: { table_name: string }) => row.table_name);
    const domain = [
      'boq_items',
      'calculations',
      'corrections',
      'elements',
      'engineering_rules',
      'files',
      'jobs',
      'plans',
      'projects',
      'revoked_tokens',
      'rooms',
      'subscriptions',
      'users',
    ];
    for (const table of domain) expect(names).toContain(table);
    expect(names).toContain('schema_migrations');

    const columns = await client.query(
      `SELECT column_name FROM information_schema.columns WHERE table_name = 'boq_items'`,
    );
    const columnNames = columns.rows.map((row: { column_name: string }) => row.column_name);
    expect(columnNames).toEqual(expect.arrayContaining(['item_key', 'unit_price', 'project_id']));

    const unique = await client.query(
      `SELECT indexname FROM pg_indexes WHERE tablename = 'boq_items' AND indexdef ILIKE '%UNIQUE%'`,
    );
    expect(unique.rows.some((row: { indexname: string }) => row.indexname.includes('item_key'))).toBe(true);

    const migrationSql = fs.readFileSync(path.join(process.cwd(), 'migrations/0002_boq_item_key.sql'), 'utf8');
    expect(migrationSql.toLowerCase()).not.toContain('unit_price =');

    const health = await fetch(`${origin}/health`);
    expect(health.status).toBe(200);
    const uploads = await fetch(`${origin}/uploads/plans/secret.pdf`);
    expect(uploads.status).toBe(404);

    const open = await json('/projects');
    expect(open.status).toBe(401);
    const bad = await json('/projects', {}, 'not-a-token');
    expect(bad.status).toBe(401);

    const registered = await json('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name: 'Local A', email: emailA, password: passwordA }),
    });
    expect(registered.status).toBe(201);
    const tokenA = registered.body.token as string;
    const expired = jwt.sign(
      { sub: registered.body.user.id, email: emailA, role: 'user', jti: 'expired-local', exp: Math.floor(Date.now() / 1000) - 60 },
      process.env.JWT_SECRET as string,
    );
    expect((await json('/projects', {}, expired)).status).toBe(401);

    const created = await json('/projects', {
      method: 'POST',
      body: JSON.stringify({ title: 'פרויקט מקומי', address: 'רחוב בדיקה 1', language: 'he' }),
    }, tokenA);
    expect(created.status).toBe(201);
    const projectId = created.body.project.id as string;
    const renamed = await json(`/projects/${projectId}`, {
      method: 'PUT',
      body: JSON.stringify({ title: 'פרויקט מקומי מעודכן', address: 'רחוב בדיקה 2' }),
    }, tokenA);
    expect(renamed.status).toBe(200);

    const pdf = Buffer.from('%PDF-1.1\n1 0 obj<</Type/Catalog>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n');
    const form = new FormData();
    form.append('file', new Blob([pdf], { type: 'application/pdf' }), 'level-local.pdf');
    const upload = await fetch(`${api}/projects/${projectId}/upload`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenA}` },
      body: form,
    });
    expect(upload.status).toBe(202);
    const uploaded = await upload.json();
    let jobStatus = 'queued';
    let planSource = '';
    for (let attempt = 0; attempt < 40 && jobStatus !== 'done' && jobStatus !== 'failed'; attempt += 1) {
      await new Promise((resolve) => setTimeout(resolve, 500));
      const job = await json(`/jobs/${uploaded.jobId}`, {}, tokenA);
      jobStatus = job.body.status;
    }
    expect(jobStatus).toBe('done');

    const project = await json(`/projects/${projectId}`, {}, tokenA);
    expect(project.body.files).toHaveLength(1);
    expect(project.body.files[0].path).toBeUndefined();
    expect(project.body.plans[0].rawMeta.source).toBe('test_mode');
    planSource = project.body.plans[0].id;
    const rooms = await json(`/projects/${projectId}/plan/${planSource}/rooms`, {}, tokenA);
    expect(rooms.body.rooms.some((room: { name: string }) => room.name === 'סלון')).toBe(true);
    const salon = rooms.body.rooms.find((room: { name: string }) => room.name === 'סלון');
    const roomRename = await json(`/projects/${projectId}/plan/${planSource}/rooms/${salon.id}`, {
      method: 'PUT',
      body: JSON.stringify({ name: 'סלון מקומי' }),
    }, tokenA);
    expect(roomRename.status).toBe(200);

    const elements = await json(`/projects/${projectId}/plan/${planSource}/elements`, {}, tokenA);
    const column = elements.body.elements.find((element: { type: string }) => element.type === 'column');
    const edited = await json(`/projects/${projectId}/plan/${planSource}/elements/${column.id}/confirm`, {
      method: 'POST',
      body: JSON.stringify({ action: 'edit', corrected_dimensions: { width_m: 0.4, depth_m: 0.4, height_m: 3 } }),
    }, tokenA);
    expect(edited.status).toBe(200);

    const calc = await json(`/projects/${projectId}/calc/run`, { method: 'POST', body: '{}' }, tokenA);
    expect(calc.status).toBe(202);
    let calcStatus = 'queued';
    for (let attempt = 0; attempt < 40 && calcStatus !== 'done' && calcStatus !== 'failed'; attempt += 1) {
      await new Promise((resolve) => setTimeout(resolve, 500));
      calcStatus = (await json(`/jobs/${calc.body.jobId}`, {}, tokenA)).body.status;
    }
    expect(calcStatus).toBe('done');

    const boq = await json(`/projects/${projectId}/boq?lang=he`, {}, tokenA);
    expect(boq.body.boq.length).toBeGreaterThan(3);
    const doors = boq.body.boq.find((line: { itemKey: string }) => line.itemKey === 'doors');
    const slab = boq.body.boq.find((line: { itemKey: string }) => line.itemKey === 'concrete_slab');
    const paint = boq.body.boq.find((line: { itemKey: string }) => line.itemKey === 'paint');
    expect(doors.unit).toBe("יח'");
    expect(slab.quantity).toBeGreaterThan(0);
    expect(paint.quantity).toBeGreaterThan(0);

    const priced = await json(`/projects/${projectId}/boq/prices`, {
      method: 'PUT',
      body: JSON.stringify({
        items: [
          { id: doors.id, unitPrice: 400 },
          { id: slab.id, unitPrice: 0 },
        ],
      }),
    }, tokenA);
    expect(priced.status).toBe(200);
    const rolled = await json(`/projects/${projectId}/boq/prices`, {
      method: 'PUT',
      body: JSON.stringify({
        items: [
          { id: doors.id, unitPrice: 999 },
          { id: '00000000-0000-4000-8000-000000000000', unitPrice: 5 },
        ],
      }),
    }, tokenA);
    expect(rolled.status).toBe(404);

    const afterPrice = await json(`/projects/${projectId}/boq?lang=he`, {}, tokenA);
    const pricedDoors = afterPrice.body.boq.find((line: { itemKey: string }) => line.itemKey === 'doors');
    const pricedSlab = afterPrice.body.boq.find((line: { itemKey: string }) => line.itemKey === 'concrete_slab');
    const unpriced = afterPrice.body.boq.find((line: { itemKey: string }) => line.itemKey === 'paint');
    expect(pricedDoors.unitPrice).toBe(400);
    expect(pricedDoors.total).toBe(Math.round(pricedDoors.quantity * 400 * 100) / 100);
    expect(pricedSlab.unitPrice).toBe(0);
    expect(unpriced.unitPrice == null).toBe(true);

    const recalc = await json(`/projects/${projectId}/calc/run`, { method: 'POST', body: '{}' }, tokenA);
    let recalcStatus = 'queued';
    for (let attempt = 0; attempt < 40 && recalcStatus !== 'done' && recalcStatus !== 'failed'; attempt += 1) {
      await new Promise((resolve) => setTimeout(resolve, 500));
      recalcStatus = (await json(`/jobs/${recalc.body.jobId}`, {}, tokenA)).body.status;
    }
    expect(recalcStatus).toBe('done');
    const kept = await json(`/projects/${projectId}/boq?lang=he`, {}, tokenA);
    const keptDoors = kept.body.boq.find((line: { itemKey: string }) => line.itemKey === 'doors');
    const keptSlab = kept.body.boq.find((line: { itemKey: string }) => line.itemKey === 'concrete_slab');
    expect(keptDoors.unitPrice).toBe(400);
    expect(keptSlab.unitPrice).toBe(0);
    expect(kept.body.boq.find((line: { itemKey: string }) => line.itemKey === 'paint').unitPrice == null).toBe(true);
    const renamedRoom = await client.query(`SELECT name FROM rooms WHERE id = $1`, [salon.id]);
    expect(renamedRoom.rows[0].name).toBe('סלון מקומי');
    const correction = await client.query(`SELECT corrected_dimensions FROM corrections WHERE element_id = $1`, [column.id]);
    expect(correction.rowCount).toBeGreaterThan(0);

    const dbRooms = await client.query(
      `SELECT id, floor_no, name, area_m2, dimensions FROM rooms WHERE plan_id = $1`,
      [planSource],
    );
    const dbElements = await client.query(
      `SELECT id, room_id, type, dimensions FROM elements WHERE plan_id = $1`,
      [planSource],
    );
    const rules = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'src/constants/SI.json'), 'utf8'));
    const takeoff = buildProjectTakeoff(
      dbRooms.rows.map((room) => ({
        id: room.id,
        floorNo: room.floor_no,
        name: room.name,
        areaM2: Number(room.area_m2),
        dimensions: room.dimensions,
      })),
      dbElements.rows.map((element) => ({
        id: element.id,
        roomId: element.room_id,
        type: element.type,
        dimensions: element.dimensions,
      })),
      rules,
    );
    for (const item of takeoff.items) {
      const line = kept.body.boq.find((row: { itemKey: string }) => row.itemKey === item.itemKey);
      expect(line).toBeTruthy();
      expect(line.quantity).toBeCloseTo(item.quantity, 3);
      expect(line.unit).toBe(item.unit);
    }

    const other = await json('/projects', {
      method: 'POST',
      body: JSON.stringify({ title: 'פרויקט אחר', language: 'he' }),
    }, tokenA);
    const otherCalc = await json(`/projects/${other.body.project.id}/calc/run`, { method: 'POST', body: '{}' }, tokenA);
    let otherStatus = 'queued';
    for (let attempt = 0; attempt < 40 && otherStatus !== 'done' && otherStatus !== 'failed'; attempt += 1) {
      await new Promise((resolve) => setTimeout(resolve, 500));
      otherStatus = (await json(`/jobs/${otherCalc.body.jobId}`, {}, tokenA)).body.status;
    }
    const otherBoq = await json(`/projects/${other.body.project.id}/boq?lang=he`, {}, tokenA);
    expect(otherBoq.body.boq.every((line: { unitPrice?: number }) => line.unitPrice == null)).toBe(true);
    expect((await json(`/projects/${projectId}/boq?lang=he`, {}, tokenA)).body.boq.find((line: { itemKey: string }) => line.itemKey === 'doors').unitPrice).toBe(400);

    const registeredB = await json('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name: 'Local B', email: emailB, password: passwordB }),
    });
    const tokenB = registeredB.body.token as string;
    expect((await json(`/projects/${projectId}`, {}, tokenB)).status).toBe(404);
    expect((await json(`/projects/${projectId}/plan/${planSource}/rooms`, {}, tokenB)).status).toBe(404);
    expect((await json(`/projects/${projectId}/plan/${planSource}/elements/${column.id}/confirm`, {
      method: 'POST',
      body: JSON.stringify({ action: 'accept' }),
    }, tokenB)).status).toBe(404);
    expect((await json(`/projects/${projectId}/boq?lang=he`, {}, tokenB)).status).toBe(404);
    expect((await json(`/projects/${projectId}/boq/prices`, {
      method: 'PUT',
      body: JSON.stringify({ items: [{ id: doors.id, unitPrice: 1 }] }),
    }, tokenB)).status).toBe(404);
    const fileId = project.body.files[0].id as string;
    expect((await fetch(`${api}/projects/${projectId}/files/${fileId}/content`, {
      headers: { Authorization: `Bearer ${tokenB}` },
    })).status).toBe(404);
    expect((await json(`/projects/${projectId}`, { method: 'DELETE' }, tokenB)).status).toBe(404);

    const stored = await client.query(
      `SELECT unit_price FROM boq_items WHERE project_id = $1 AND item_key = 'doors'`,
      [projectId],
    );
    expect(Number(stored.rows[0].unit_price)).toBe(400);
    await client.end();
  }, 120000);
});
