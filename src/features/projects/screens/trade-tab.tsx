"use client";

import Link from "next/link";
import { OriginalFileViewer } from "@/components/plans/pdf-viewer";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, THead, Td, Th } from "@/components/ui/table";
import { routes } from "@/config/routes";
import { ModelTab } from "@/features/projects/screens/model-tab";
import { useI18n } from "@/hooks/use-i18n";
import { DOOR_HEIGHT_M, DOOR_WIDTH_M, WINDOW_HEIGHT_M, WINDOW_SILL_M, WINDOW_WIDTH_M } from "@/lib/model3d/house-model";
import { plansForTrade, tradeBoqLines, tradeTotal, type WorkTrade } from "@/lib/trades/work-trades";
import type { BoqResponse, Plan, PlanFile, Room } from "@/types/domain";
import type { RebarLayout } from "@/lib/plans/rebarParse";
import { formatQty } from "@/utils/boq";
import { floorLabel } from "@/lib/plans/floorDetect";

const TRADE_TITLE: Record<WorkTrade, "tradeGypsum" | "tradePaint" | "tradeSteel" | "tradeConcrete" | "tradeBlocks" | "tradeAluminum" | "tradeDoors"> = {
  gypsum: "tradeGypsum",
  paint: "tradePaint",
  steel: "tradeSteel",
  concrete: "tradeConcrete",
  blocks: "tradeBlocks",
  aluminum: "tradeAluminum",
  doors: "tradeDoors",
};

const TRADE_BLURB: Record<WorkTrade, "tradeGypsumBlurb" | "tradePaintBlurb" | "tradeSteelBlurb" | "tradeConcreteBlurb" | "tradeBlocksBlurb" | "tradeAluminumBlurb" | "tradeDoorsBlurb"> = {
  gypsum: "tradeGypsumBlurb",
  paint: "tradePaintBlurb",
  steel: "tradeSteelBlurb",
  concrete: "tradeConcreteBlurb",
  blocks: "tradeBlocksBlurb",
  aluminum: "tradeAluminumBlurb",
  doors: "tradeDoorsBlurb",
};

const TRADE_SPEC: Record<WorkTrade, "tradeGypsumSpec" | "tradePaintSpec" | "tradeSteelSpec" | "tradeConcreteSpec" | "tradeBlocksSpec" | "tradeAluminumSpec" | "tradeDoorsSpec"> = {
  gypsum: "tradeGypsumSpec",
  paint: "tradePaintSpec",
  steel: "tradeSteelSpec",
  concrete: "tradeConcreteSpec",
  blocks: "tradeBlocksSpec",
  aluminum: "tradeAluminumSpec",
  doors: "tradeDoorsSpec",
};

export function TradeTab({
  projectId,
  trade,
  plans,
  files,
  rooms,
  modelRooms,
  modelRebar = null,
  boq,
}: {
  projectId: string;
  trade: WorkTrade;
  plans: Plan[];
  files: PlanFile[];
  rooms: Room[];
  modelRooms: Room[];
  modelRebar?: RebarLayout | null;
  boq: BoqResponse | null;
}) {
  const { t } = useI18n();
  const tradePlans = plansForTrade(plans, files, trade);
  const lines = tradeBoqLines(boq?.boq ?? [], trade);
  const total = tradeTotal(lines);
  const workRooms = rooms.filter((room) => !room.name.includes("יתרת"));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-sm text-muted">
            <Link href={routes.project(projectId)} className="font-semibold text-primary">
              {t("stagesTab")}
            </Link>
          </p>
          <h2 className="text-xl font-bold">{t(TRADE_TITLE[trade])}</h2>
        </div>
        <Button variant="outline" asChild>
          <Link href={routes.project(projectId, "plans")}>{t("uploadPlan")}</Link>
        </Button>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>{t("residentExplain")}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          <p>{t(TRADE_BLURB[trade])}</p>
          <p className="font-semibold">{t(TRADE_SPEC[trade])}</p>
          {(trade === "doors" || trade === "aluminum") && (
            <p>
              {t("openingGuide", {
                doorW: Math.round(DOOR_WIDTH_M * 100),
                doorH: Math.round(DOOR_HEIGHT_M * 100),
                winW: Math.round(WINDOW_WIDTH_M * 100),
                winH: Math.round(WINDOW_HEIGHT_M * 100),
                sill: Math.round(WINDOW_SILL_M * 100),
              })}
            </p>
          )}
        </CardContent>
      </Card>
      <div className="grid gap-3 sm:grid-cols-3">
        <Card className="p-4">
          <p className="text-sm text-muted">{t("materialsToOrder")}</p>
          <p className="text-2xl font-bold">{lines.length}</p>
        </Card>
        <Card className="p-4">
          <p className="text-sm text-muted">{t("tradePlans")}</p>
          <p className="text-2xl font-bold">{tradePlans.length}</p>
        </Card>
        <Card className="p-4">
          <p className="text-sm text-muted">{t("tradeCost")}</p>
          <p className="text-2xl font-bold">{total == null ? t("noPrice") : `${formatQty(total)} ₪`}</p>
        </Card>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>{t("roomMeasures")}</CardTitle>
        </CardHeader>
        <CardContent>
          {workRooms.length === 0 ? (
            <p className="text-sm text-muted">{t("noRoomsYet")}</p>
          ) : (
            <Table>
              <THead>
                <tr>
                  <Th>{t("rooms")}</Th>
                  <Th>{t("floor")}</Th>
                  <Th>{t("area")}</Th>
                  <Th>{t("wallArea")}</Th>
                  <Th>{t("doors")}</Th>
                  <Th>{t("windows")}</Th>
                </tr>
              </THead>
              <tbody>
                {workRooms.map((room) => (
                  <tr key={room.id}>
                    <Td>
                      {room.name}
                      {(trade === "blocks" || trade === "concrete") &&
                        (room.isMamad || /ממ"ד|ממד|mamad/i.test(room.name)) && (
                          <span className="ms-2 text-xs font-semibold text-slate-500">{t("mamadConcreteNote")}</span>
                        )}
                    </Td>
                    <Td>{floorLabel(room.floorNo)}</Td>
                    <Td>{formatQty(room.areaM2)}</Td>
                    <Td>{formatQty(room.wallAreaM2)}</Td>
                    <Td>{room.doorCount ?? "—"}</Td>
                    <Td>{room.windowCount ?? "—"}</Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>{t("materialsToOrder")}</CardTitle>
        </CardHeader>
        <CardContent>
          {lines.length === 0 ? (
            <p className="text-sm text-muted">{t("noTradeQty")}</p>
          ) : (
            <Table>
              <THead>
                <tr>
                  <Th>{t("colDescription")}</Th>
                  <Th>{t("colQuantity")}</Th>
                  <Th>{t("unitPrice")}</Th>
                  <Th>{t("colTotal")}</Th>
                </tr>
              </THead>
              <tbody>
                {lines.map((line) => (
                  <tr key={line.id}>
                    <Td>{line.description}</Td>
                    <Td>
                      {formatQty(line.quantity)} {line.unit}
                    </Td>
                    <Td>{line.unitPrice == null ? t("noPrice") : formatQty(line.unitPrice)}</Td>
                    <Td>{line.total == null ? "—" : formatQty(line.total)}</Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>{t("tradePlans")}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {tradePlans.length === 0 ? (
            <p className="text-sm text-muted">{t("noTradePlan")}</p>
          ) : (
            tradePlans.map(({ plan, file }) =>
              file ? (
                <div key={plan.id} className="space-y-2">
                  <p className="font-semibold">{file.originalName}</p>
                  <OriginalFileViewer projectId={projectId} fileId={file.id} fileName={file.originalName} rooms={rooms.filter((room) => room.planId === plan.id)} />
                </div>
              ) : null,
            )
          )}
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>{t("tradeModel")}</CardTitle>
        </CardHeader>
        <CardContent>
          <ModelTab rooms={modelRooms} plans={plans} files={files} rebar={modelRebar} initialTrade={trade} />
        </CardContent>
      </Card>
    </div>
  );
}
