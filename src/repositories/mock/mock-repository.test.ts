import { describe, expect, it } from "vitest";
import { DEMO_PASSWORD, DEMO_PROJECT_ID } from "@/data/seed";
import { memoryStore, MockRepository } from "@/repositories/mock/mock-repository";
import { RepositoryError } from "@/repositories/repository";

function repo() {
  return new MockRepository(memoryStore());
}

describe("mock repository CRUD", () => {
  it("logs in the demo user and rejects a bad password", async () => {
    const data = repo();
    const session = await data.login({ email: "u@test.com", password: DEMO_PASSWORD });
    expect(session.user.role).toBe("user");
    await expect(data.login({ email: "u@test.com", password: "nope" })).rejects.toBeInstanceOf(RepositoryError);
  });

  it("creates, searches, sorts, renames and soft-deletes projects", async () => {
    const data = repo();
    await data.login({ email: "u@test.com", password: DEMO_PASSWORD });
    const created = await data.createProject({ title: "מגדל בדיקה", language: "he", address: "תל אביב" });
    const found = await data.listProjects({ search: "מגדל", sort: "title", dir: "asc" });
    expect(found.some((project) => project.id === created.project.id)).toBe(true);
    await data.updateProject(created.project.id, { title: "מגדל מעודכן" });
    await data.deleteProject(created.project.id);
    const after = await data.listProjects({ search: "מגדל" });
    expect(after).toHaveLength(0);
    const kept = await data.listProjects();
    expect(kept.some((project) => project.id === DEMO_PROJECT_ID)).toBe(true);
  });

  it("renames a room, confirms an element, recalculates and edits a price", async () => {
    const data = repo();
    await data.login({ email: "u@test.com", password: DEMO_PASSWORD });
    await data.updateRoom(DEMO_PROJECT_ID, "44444444-4444-4444-8444-444444444444", "room-salon", {
      name: "סלון גדול",
    });
    const rooms = await data.listRooms(DEMO_PROJECT_ID, "44444444-4444-4444-8444-444444444444");
    expect(rooms.find((room) => room.id === "room-salon")?.name).toBe("סלון גדול");

    await data.confirmElement(DEMO_PROJECT_ID, "44444444-4444-4444-8444-444444444444", "el-column", {
      action: "edit",
      corrected_dimensions: { width_m: 0.4, height_m: 2.8 },
    });
    const elements = await data.listElements(DEMO_PROJECT_ID, "44444444-4444-4444-8444-444444444444");
    expect(elements.find((element) => element.id === "el-column")?.status).toBe("confirm");

    const before = await data.getBoq(DEMO_PROJECT_ID, { lang: "he" });
    const beforeQty = before.boq.find((line) => line.itemKey === "concrete_columns")?.quantity;
    const started = await data.runCalc(DEMO_PROJECT_ID);
    data.completePendingJobs();
    const job = await data.getJob(started.jobId);
    expect(job.status).toBe("done");
    const afterEdit = await data.getBoq(DEMO_PROJECT_ID, { lang: "he" });
    expect(afterEdit.boq.find((line) => line.itemKey === "concrete_columns")?.quantity).not.toBe(beforeQty);
    const boq = await data.getBoq(DEMO_PROJECT_ID, { lang: "he", category: "concrete", sort: "quantity", dir: "desc" });
    expect(boq.boq.length).toBeGreaterThan(0);
    expect(boq.boq.every((line) => line.description.includes("בטון"))).toBe(true);
    const first = boq.boq[0];
    if (!first) throw new Error("missing line");
    await data.updateBoqPrices(DEMO_PROJECT_ID, [{ id: first.id, unitPrice: 100 }]);
    const priced = await data.getBoq(DEMO_PROJECT_ID, { lang: "en", search: "concrete" });
    const updated = priced.boq.find((line) => line.id === first.id);
    expect(updated?.unitPrice).toBe(100);
    await data.runCalc(DEMO_PROJECT_ID);
    data.completePendingJobs();
    const afterCalc = await data.getBoq(DEMO_PROJECT_ID, { lang: "he" });
    expect(afterCalc.boq.find((line) => line.id === first.id)?.unitPrice).toBe(100);

    const other = await data.createProject({ title: "פרויקט אחר", language: "he" });
    await data.runCalc(other.project.id);
    data.completePendingJobs();
    const otherBoq = await data.getBoq(other.project.id, { lang: "he" });
    expect(otherBoq.boq.every((line) => line.unitPrice == null)).toBe(true);
    const still = await data.getBoq(DEMO_PROJECT_ID, { lang: "he" });
    expect(still.boq.find((line) => line.id === first.id)?.unitPrice).toBe(100);
    expect(updated?.total).toBe(Math.round(first.quantity * 100 * 100) / 100);
  });

  it("simulates upload analysis and blocks non-admins from the admin API", async () => {
    const data = repo();
    await data.login({ email: "u@test.com", password: DEMO_PASSWORD });
    await expect(data.listUsers()).rejects.toMatchObject({ status: 403 });
    const uploaded = await data.uploadFiles(DEMO_PROJECT_ID, [{ name: "level-1.pdf", type: "application/pdf", size: 1200 }]);
    data.completePendingJobs();
    const job = await data.getJob(uploaded[0]?.jobId ?? "");
    expect(job.status).toBe("done");
    const project = await data.getProject(DEMO_PROJECT_ID);
    expect(project.plans.length).toBeGreaterThan(1);

    const failed = await data.uploadFiles(DEMO_PROJECT_ID, [{ name: "fail-plan.pdf", type: "application/pdf", size: 10 }]);
    data.completePendingJobs();
    expect((await data.getJob(failed[0]?.jobId ?? "")).error).toBe("VISION_JSON_PARSE");

    await data.logout();
    await data.login({ email: "admin@test.com", password: DEMO_PASSWORD });
    const users = await data.listUsers();
    const target = users.find((user) => user.email === "u@test.com");
    if (!target) throw new Error("missing user");
    const updated = await data.updateUser(target.id, { role: "admin" });
    expect(updated.role).toBe("admin");
    await data.uploadEngineeringRules("SI", JSON.stringify({ ... (await data.getEngineeringRules("SI")), code: "SI" }));
    expect((await data.listEngineeringRules()).some((rule) => rule.code === "SI")).toBe(true);
  });

  it("builds a pdf and an xlsx the browser can download", async () => {
    const data = repo();
    await data.login({ email: "u@test.com", password: DEMO_PASSWORD });
    const pdf = await data.downloadExport(DEMO_PROJECT_ID, "pdf", "he");
    const excel = await data.downloadExport(DEMO_PROJECT_ID, "excel", "en");
    expect(pdf.filename.endsWith(".pdf")).toBe(true);
    expect(String.fromCharCode(pdf.bytes[0] ?? 0, pdf.bytes[1] ?? 0, pdf.bytes[2] ?? 0, pdf.bytes[3] ?? 0)).toBe("%PDF");
    expect(excel.bytes[0]).toBe(0x50);
    expect(excel.bytes[1]).toBe(0x4b);
  });
});
