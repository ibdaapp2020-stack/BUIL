"use client";

import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/hooks/use-i18n";
import { BUILD_STAGES, projectStages, stageFromTrade, type BuildStage } from "@/lib/plans/buildStages";
import type { Plan, PlanFile, Room } from "@/types/domain";
import type { RebarLayout } from "@/lib/plans/rebarParse";
import { extractBbox } from "@/utils/floor-plan";
import { floorLabel } from "@/lib/plans/floorDetect";
import { floorsOf } from "@/lib/plans/projectRooms";
import type { ViewerTrade } from "./house-viewer";

const HouseViewer = dynamic(() => import("./house-viewer").then((mod) => mod.HouseViewer), {
  ssr: false,
  loading: () => <p className="text-sm text-muted">…</p>,
});

const STAGE_LABEL: Record<BuildStage, "stageSite" | "stageStructure" | "stageMasonry" | "stageOpenings" | "stageFinishes" | "stageComplete"> = {
  site: "stageSite",
  structure: "stageStructure",
  masonry: "stageMasonry",
  openings: "stageOpenings",
  finishes: "stageFinishes",
  complete: "stageComplete",
};

const STAGE_HINT: Record<BuildStage, "stageSiteHint" | "stageStructureHint" | "stageMasonryHint" | "stageOpeningsHint" | "stageFinishesHint" | "stageCompleteHint"> = {
  site: "stageSiteHint",
  structure: "stageStructureHint",
  masonry: "stageMasonryHint",
  openings: "stageOpeningsHint",
  finishes: "stageFinishesHint",
  complete: "stageCompleteHint",
};

export function ModelTab({
  rooms,
  plans = [],
  files = [],
  rebar = null,
  initialTrade = "all",
}: {
  rooms: Room[];
  plans?: Plan[];
  files?: PlanFile[];
  rebar?: RebarLayout | null;
  initialTrade?: ViewerTrade;
}) {
  const { t } = useI18n();
  const searchParams = useSearchParams();
  const requestedStage = searchParams.get("stage");
  const withBbox = useMemo(
    () => rooms.filter((room) => extractBbox(room) && !room.name.includes("יתרת")),
    [rooms],
  );
  const stageState = useMemo(() => projectStages(plans, files, withBbox), [files, plans, withBbox]);
  const [pickedStage, setPickedStage] = useState<BuildStage | null>(
    initialTrade === "all"
      ? BUILD_STAGES.includes(requestedStage as BuildStage)
        ? (requestedStage as BuildStage)
        : null
      : stageFromTrade(initialTrade),
  );
  const stage =
    pickedStage && stageState.stages.find((item) => item.id === pickedStage)?.canVisualize
      ? pickedStage
      : (stageState.defaultStage ?? "structure");
  const [floor, setFloor] = useState<number | "all">("all");
  const floors = useMemo(() => floorsOf(withBbox), [withBbox]);
  const visibleRooms = useMemo(
    () => (floor === "all" ? withBbox : withBbox.filter((room) => room.floorNo === floor)),
    [floor, withBbox],
  );
  const current = stageState.stages.find((item) => item.id === stage);
  const canShow = Boolean(current?.canVisualize && withBbox.length > 0);

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-border bg-white px-4 py-3">
        <p className="font-semibold">{t("modelStageTitle")}</p>
        <p className="mt-1 text-sm text-muted">{t("modelNeedNotAllPlans")}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        {BUILD_STAGES.map((item, index) => {
          const info = stageState.stages.find((entry) => entry.id === item);
          const enabled = Boolean(info?.canVisualize);
          return (
            <Button
              key={item}
              size="sm"
              variant={stage === item ? "primary" : "outline"}
              disabled={!enabled}
              onClick={() => setPickedStage(item)}
            >
              {index + 1}. {t(STAGE_LABEL[item])}
            </Button>
          );
        })}
      </div>
      <p className="rounded-lg border border-border bg-slate-50 px-3 py-2 text-sm text-muted">
        {canShow ? t(STAGE_HINT[stage]) : t("stageMissingHint")}
        {current?.readiness === "estimate" ? ` ${t("stageEstimateNote")}` : ""}
      </p>
      {floors.length > 1 && canShow && (
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant={floor === "all" ? "primary" : "outline"} onClick={() => setFloor("all")}>
            {t("allFloors")}
          </Button>
          {floors.map((item) => (
            <Button key={item} size="sm" variant={floor === item ? "primary" : "outline"} onClick={() => setFloor(item)}>
              {floorLabel(item)}
            </Button>
          ))}
        </div>
      )}
      {canShow ? (
        <HouseViewer
          rooms={visibleRooms}
          rebar={rebar}
          stage={stage}
          trade={initialTrade}
          orbitLabel={t("modelOrbit")}
          walkLabel={t("modelWalk")}
          ceilingLabel={t("modelCeiling")}
          walkHint={t("modelWalkHint")}
          emptyLabel={t("noModelYet")}
          blockLabels={{
            gypsum: t("blockGypsum"),
            aac: t("blockAac"),
            concrete: t("blockConcrete"),
            pumice: t("blockPumice"),
          }}
          doorLabel={t("modelDoor")}
          windowLabel={t("modelWindow")}
          wallExternalLabel={t("modelWallExternal")}
          wallInternalLabel={t("modelWallInternal")}
          wallMamadLabel={t("modelWallMamad")}
          wallConcreteLabel={t("wallConcrete")}
          widthLabel={t("openingWidth")}
          heightLabel={t("openingHeight")}
          lengthLabel={t("wallLength")}
          thicknessLabel={t("wallThickness")}
          areaLabel={t("wallArea")}
          netAreaLabel={t("wallNetArea")}
          blockTypeLabel={t("wallBlockType")}
          openingsLabel={t("wallOpenings")}
          roomsLabel={t("wallRooms")}
          sillLabel={t("openingSill")}
          unitLabel={t("openingCm")}
          areaUnitLabel={t("wallAreaUnit")}
        />
      ) : (
        <p className="text-sm text-muted">{t("noModelYet")}</p>
      )}
    </div>
  );
}
