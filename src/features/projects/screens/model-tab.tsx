"use client";

import dynamic from "next/dynamic";
import { useMemo, useState } from "react";
import { MockNotice } from "@/components/shared/chrome";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/hooks/use-i18n";
import { WORK_TRADES, type WorkTrade } from "@/lib/trades/work-trades";
import { repositoryMode } from "@/repositories";
import type { Room } from "@/types/domain";
import { extractBbox } from "@/utils/floor-plan";
import type { ViewerTrade } from "./house-viewer";

const HouseViewer = dynamic(() => import("./house-viewer").then((mod) => mod.HouseViewer), {
  ssr: false,
  loading: () => <p className="text-sm text-muted">…</p>,
});

const TRADE_LABEL: Record<WorkTrade | "all", "tradeAll" | "tradeGypsum" | "tradePaint" | "tradeSteel" | "tradeConcrete" | "tradeBlocks" | "tradeAluminum" | "tradeDoors"> = {
  all: "tradeAll",
  gypsum: "tradeGypsum",
  paint: "tradePaint",
  steel: "tradeSteel",
  concrete: "tradeConcrete",
  blocks: "tradeBlocks",
  aluminum: "tradeAluminum",
  doors: "tradeDoors",
};

export function ModelTab({
  rooms,
  initialTrade = "all",
  showNotice = true,
}: {
  rooms: Room[];
  initialTrade?: ViewerTrade;
  showNotice?: boolean;
}) {
  const { t } = useI18n();
  const [trade, setTrade] = useState<ViewerTrade>(initialTrade);
  const withBbox = useMemo(
    () => rooms.filter((room) => extractBbox(room) && !room.name.includes("יתרת")),
    [rooms],
  );

  if (withBbox.length === 0) {
    return <p className="text-sm text-muted">{t("noModelYet")}</p>;
  }

  return (
    <div className="space-y-4">
      {showNotice && repositoryMode() !== "live" && <MockNotice />}
      <p className="rounded-lg border border-border bg-slate-50 px-3 py-2 text-sm text-muted">
        {trade === "all" ? t("modelHintAll") : t("modelHintTrade")}
      </p>
      <div className="flex flex-wrap gap-2">
        {(["all", ...WORK_TRADES] as ViewerTrade[]).map((item) => (
          <Button key={item} size="sm" variant={trade === item ? "primary" : "outline"} onClick={() => setTrade(item)}>
            {t(TRADE_LABEL[item])}
          </Button>
        ))}
      </div>
      <HouseViewer
        rooms={withBbox}
        trade={trade}
        orbitLabel={t("modelOrbit")}
        walkLabel={t("modelWalk")}
        ceilingLabel={t("modelCeiling")}
        walkHint={t("modelWalkHint")}
        emptyLabel={t("noModelYet")}
        internalLabel={t("modelInternalBlocks")}
        externalLabel={t("modelExternalBlocks")}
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
    </div>
  );
}
