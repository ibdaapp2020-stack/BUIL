ALTER TABLE "boq_items" ADD COLUMN IF NOT EXISTS "item_key" varchar(100);

UPDATE "boq_items" SET "item_key" = CASE "description_he"
  WHEN 'בלוק 15 ס"מ פנימי' THEN 'block15'
  WHEN 'בלוק 20 ס"מ חיצוני' THEN 'block20'
  WHEN 'בטון תקרה' THEN 'concrete_slab'
  WHEN 'בטון עמודים' THEN 'concrete_columns'
  WHEN 'בטון קורות' THEN 'concrete_beams'
  WHEN 'רשת פלדה לגג' THEN 'steel_roof'
  WHEN 'פלדת קורות' THEN 'steel_beams'
  WHEN 'פלדת עמודים' THEN 'steel_columns'
  WHEN 'ריצוף' THEN 'floor_tiles'
  WHEN 'חיפוי קירות (אמבטיה)' THEN 'wall_tiles'
  WHEN 'צבע (2 שכבות)' THEN 'paint'
  WHEN 'טיח / גבס' THEN 'plaster'
  WHEN 'איטום ביטומני' THEN 'waterproofing'
  WHEN 'חפירה' THEN 'excavation'
  WHEN 'מילוי חוזר' THEN 'backfill'
  WHEN 'פלדת ממ"ד (קירות ממ"ד)' THEN 'mamad_steel'
  WHEN 'חיפוי קירות מטבח' THEN 'kitchen_tiles'
  WHEN 'דלתות פנים' THEN 'doors'
  WHEN 'חלונות' THEN 'windows'
  ELSE 'legacy-' || "id"::text
END
WHERE "item_key" IS NULL;

ALTER TABLE "boq_items" ALTER COLUMN "item_key" SET NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS "boq_items_project_item_key_idx" ON "boq_items" ("project_id", "item_key");
