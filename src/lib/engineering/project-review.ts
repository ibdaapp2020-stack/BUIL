import { crackWidth, concreteProps, type CrackWidthResult } from "@/lib/engineering/ec2";
import { designPadFoundation, type PadFoundationResult } from "@/lib/engineering/foundation";
import type { Room } from "@/types/domain";

export interface EngineeringReview {
  concrete: ReturnType<typeof concreteProps>;
  floorAreaM2: number;
  columnCount: number;
  mamad: {
    present: boolean;
    wallAreaM2: number;
    crack: CrackWidthResult;
  } | null;
  foundation: PadFoundationResult;
  foundationConcreteM3: number;
  foundationSteelKg: number;
}

const SERVICE_LOAD_KPA = 12;
const DEFAULT_BEARING_KPA = 150;

function isMamad(room: Room): boolean {
  return Boolean(room.isMamad) || /ממ"ד|ממד|mamad/i.test(room.name);
}

export function reviewProjectEngineering(
  rooms: Room[],
  opts?: { fck?: number; soilBearingKPa?: number },
): EngineeringReview {
  const usable = rooms.filter((room) => !room.name.includes("יתרת") && room.areaM2 > 0);
  const floorAreaM2 = usable.filter((room) => !room.isExternal).reduce((sum, room) => sum + room.areaM2, 0);
  const countedColumns = usable.reduce((sum, room) => sum + (room.numColumns ?? 0), 0);
  const columnCount = Math.max(4, countedColumns || Math.ceil(floorAreaM2 / 16));
  const fck = opts?.fck ?? 30;
  const soilBearingKPa = opts?.soilBearingKPa ?? DEFAULT_BEARING_KPA;
  const totalService = floorAreaM2 * SERVICE_LOAD_KPA;
  const perColumn = totalService / columnCount;
  const foundation = designPadFoundation({
    axialPermanentKN: perColumn * 0.7,
    axialImposedKN: perColumn * 0.3,
    columnMm: 300,
    soilBearingKPa,
    fck,
  });
  const mamadRooms = usable.filter(isMamad);
  const mamadWallArea = mamadRooms.reduce((sum, room) => sum + room.wallAreaM2, 0);
  return {
    concrete: concreteProps(fck),
    floorAreaM2,
    columnCount,
    mamad:
      mamadRooms.length === 0
        ? null
        : {
            present: true,
            wallAreaM2: mamadWallArea,
            crack: crackWidth({
              bMm: 1000,
              hMm: 250,
              coverMm: 40,
              barMm: 12,
              spacingMm: 150,
              momentKNm: 18,
              fck,
              exposure: "XC3",
            }),
          },
    foundation,
    foundationConcreteM3: foundation.concreteM3 * columnCount,
    foundationSteelKg: foundation.steelKg * columnCount,
  };
}
