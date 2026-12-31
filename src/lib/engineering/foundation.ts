export interface PadFoundationInput {
  axialPermanentKN: number;
  axialImposedKN: number;
  columnMm: number;
  soilBearingKPa: number;
  fck?: number;
  fyk?: number;
  coverMm?: number;
  thicknessMm?: number;
}

export interface PadFoundationResult {
  sideMm: number;
  thicknessMm: number;
  areaM2: number;
  servicePressureKPa: number;
  bearingOk: boolean;
  asMm2PerM: number;
  barMm: number;
  spacingMm: number;
  punchingOk: boolean;
  concreteM3: number;
  steelKg: number;
}

const GAMMA_G = 1.35;
const GAMMA_Q = 1.5;
const CONCRETE_UNIT = 25;
const STEEL_DENSITY = 7850;

export function designPadFoundation(input: PadFoundationInput): PadFoundationResult {
  const fck = input.fck ?? 30;
  const fyk = input.fyk ?? 500;
  const coverMm = input.coverMm ?? 50;
  const thicknessMm = input.thicknessMm ?? 500;
  const serviceKN = input.axialPermanentKN + input.axialImposedKN;
  const selfWeightGuess = 0.12 * serviceKN;
  const areaM2 = Math.max(0.8, (serviceKN + selfWeightGuess) / input.soilBearingKPa);
  const sideM = Math.ceil(Math.sqrt(areaM2) * 20) / 20;
  const sideMm = sideM * 1000;
  const footingWeight = sideM * sideM * (thicknessMm / 1000) * CONCRETE_UNIT;
  const servicePressureKPa = (serviceKN + footingWeight) / (sideM * sideM);
  const nEd = GAMMA_G * input.axialPermanentKN + GAMMA_Q * input.axialImposedKN + GAMMA_G * footingWeight;
  const pressureEd = nEd / (sideM * sideM);
  const cantileverM = Math.max(0.15, (sideM - input.columnMm / 1000) / 2);
  const momentKNm = (pressureEd * cantileverM ** 2) / 2;
  const dMm = thicknessMm - coverMm - 8;
  const zMm = 0.9 * dMm;
  const asMm2PerM = (momentKNm * 1e6) / (0.87 * fyk * zMm);
  const barMm = asMm2PerM > 900 ? 16 : 12;
  const barArea = (Math.PI * barMm ** 2) / 4;
  const spacingMm = Math.max(100, Math.min(200, Math.floor((barArea * 1000) / asMm2PerM / 10) * 10));
  const provided = (barArea * 1000) / spacingMm;
  const rho = Math.min(0.02, provided / (1000 * dMm));
  const k = Math.min(2, 1 + Math.sqrt(200 / dMm));
  const vRdc = Math.max(0.12 * k * (100 * rho * fck) ** (1 / 3), 0.035 * k ** 1.5 * Math.sqrt(fck));
  const u1 = 4 * input.columnMm + 2 * Math.PI * 2 * dMm;
  const areaInside = ((input.columnMm + 4 * dMm) / 1000) ** 2;
  const vEd = (nEd * (1 - areaInside / (sideM * sideM))) / ((u1 * dMm) / 1000);
  const punchingOk = vEd <= vRdc;
  const barsEachWay = Math.ceil(sideMm / spacingMm) + 1;
  const steelKg = (2 * barsEachWay * sideM * barArea * STEEL_DENSITY) / 1e6;
  return {
    sideMm,
    thicknessMm,
    areaM2: sideM * sideM,
    servicePressureKPa,
    bearingOk: servicePressureKPa <= input.soilBearingKPa + 1e-6,
    asMm2PerM: provided,
    barMm,
    spacingMm,
    punchingOk,
    concreteM3: sideM * sideM * (thicknessMm / 1000),
    steelKg,
  };
}
