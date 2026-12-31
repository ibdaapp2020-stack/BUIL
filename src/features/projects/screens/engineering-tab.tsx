"use client";

import { useMemo, useState } from "react";
import { MockNotice } from "@/components/shared/chrome";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useI18n } from "@/hooks/use-i18n";
import { reviewProjectEngineering } from "@/lib/engineering/project-review";
import { repositoryMode } from "@/repositories";
import type { Room } from "@/types/domain";
import { formatQty } from "@/utils/boq";

export function EngineeringTab({ rooms }: { rooms: Room[] }) {
  const { t } = useI18n();
  const [fck, setFck] = useState(30);
  const [bearing, setBearing] = useState(150);
  const review = useMemo(
    () => reviewProjectEngineering(rooms, { fck, soilBearingKPa: bearing }),
    [rooms, fck, bearing],
  );

  if (rooms.length === 0) {
    return <p className="text-sm text-muted">{t("noRoomsYet")}</p>;
  }

  return (
    <div className="space-y-4">
      {repositoryMode() !== "live" && <MockNotice />}
      <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-950">{t("engineeringDisclaimer")}</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-sm font-medium">
          {t("engineeringFck")}
          <Input className="mt-1" type="number" value={fck} onChange={(event) => setFck(Number(event.target.value) || 30)} />
        </label>
        <label className="text-sm font-medium">
          {t("engineeringBearing")}
          <Input className="mt-1" type="number" value={bearing} onChange={(event) => setBearing(Number(event.target.value) || 150)} />
        </label>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <Card className="p-4">
          <p className="text-sm text-muted">{t("engineeringFloorArea")}</p>
          <p className="text-2xl font-bold">{formatQty(review.floorAreaM2)} {t("wallAreaUnit")}</p>
        </Card>
        <Card className="p-4">
          <p className="text-sm text-muted">{t("engineeringColumns")}</p>
          <p className="text-2xl font-bold">{review.columnCount}</p>
        </Card>
        <Card className="p-4">
          <p className="text-sm text-muted">{t("engineeringConcreteGrade")}</p>
          <p className="text-2xl font-bold">C{review.concrete.fck}</p>
        </Card>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>{t("engineeringMaterials")}</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-2 text-sm sm:grid-cols-2">
          <p>fcm: {formatQty(review.concrete.fcm)} MPa</p>
          <p>fctm: {formatQty(review.concrete.fctm)} MPa</p>
          <p>Ecm: {formatQty(review.concrete.ecm / 1000)} GPa</p>
          <p>fcd: {formatQty(review.concrete.fcd)} MPa</p>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>{t("engineeringMamad")}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          {review.mamad ? (
            <>
              <p>{t("mamadConcreteNote")}</p>
              <p>
                {t("wallArea")}: {formatQty(review.mamad.wallAreaM2)} {t("wallAreaUnit")}
              </p>
              <p>
                {t("engineeringCrackWidth")}: {review.mamad.crack.wk.toFixed(3)} mm / {review.mamad.crack.wMax.toFixed(2)} mm
              </p>
              <p>
                {t("engineeringAsMin")}: {formatQty(review.mamad.crack.asMm2)} / {formatQty(review.mamad.crack.asMin)} mm²
              </p>
              <p className="font-semibold">{review.mamad.crack.ok && review.mamad.crack.asMinOk ? t("engineeringPass") : t("engineeringReview")}</p>
            </>
          ) : (
            <p className="text-muted">{t("engineeringNoMamad")}</p>
          )}
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>{t("engineeringFoundation")}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          <p>
            {t("engineeringPadSize")}: {Math.round(review.foundation.sideMm / 10)} × {Math.round(review.foundation.sideMm / 10)} ×{" "}
            {Math.round(review.foundation.thicknessMm / 10)} {t("openingCm")}
          </p>
          <p>
            {t("engineeringPressure")}: {formatQty(review.foundation.servicePressureKPa)} kPa
          </p>
          <p>
            {t("engineeringPadSteel")}: Φ{review.foundation.barMm} @ {review.foundation.spacingMm} mm
          </p>
          <p>
            {t("engineeringFoundationConcrete")}: {formatQty(review.foundationConcreteM3)} m³
          </p>
          <p>
            {t("engineeringFoundationSteel")}: {formatQty(review.foundationSteelKg)} kg
          </p>
          <p className="font-semibold">
            {review.foundation.bearingOk && review.foundation.punchingOk ? t("engineeringPass") : t("engineeringReview")}
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
