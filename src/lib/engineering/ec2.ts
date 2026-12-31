/** Eurocode 2:2004 helpers used for preliminary concrete checks. Units: mm, N, MPa. */

export type ExposureClass = "X0" | "XC1" | "XC2" | "XC3" | "XC4" | "XD1" | "XD2" | "XS1";

export interface ConcreteProps {
  fck: number;
  fcm: number;
  fctm: number;
  ecm: number;
  fcd: number;
}

export interface CrackWidthInput {
  bMm: number;
  hMm: number;
  coverMm: number;
  barMm: number;
  spacingMm: number;
  momentKNm: number;
  fck: number;
  creep?: number;
  exposure?: ExposureClass;
}

export interface CrackWidthResult {
  dMm: number;
  asMm2: number;
  xMm: number;
  sigmaS: number;
  hcEff: number;
  rhoEff: number;
  eps: number;
  srMax: number;
  wk: number;
  wMax: number;
  utilization: number;
  ok: boolean;
  asMin: number;
  asMinOk: boolean;
}

const ES = 200_000;
const GAMMA_C = 1.5;

export function concreteProps(fck: number): ConcreteProps {
  const fcm = fck + 8;
  const fctm = fck <= 50 ? 0.3 * fck ** (2 / 3) : 2.12 * Math.log(1 + fcm / 10);
  const ecm = 22_000 * (fcm / 10) ** 0.3;
  return { fck, fcm, fctm, ecm, fcd: fck / GAMMA_C };
}

export function crackWidthLimit(exposure: ExposureClass = "XC3"): number {
  if (exposure === "X0" || exposure === "XC1") return 0.4;
  return 0.3;
}

export function asMinMm2(fck: number, fyk: number, btMm: number, dMm: number): number {
  const { fctm } = concreteProps(fck);
  return Math.max(0.26 * (fctm / fyk) * btMm * dMm, 0.0013 * btMm * dMm);
}

export function crackWidth(input: CrackWidthInput): CrackWidthResult {
  const creep = input.creep ?? 2;
  const props = concreteProps(input.fck);
  const ecEff = props.ecm / (1 + creep);
  const alphaE = ES / props.ecm;
  const n = ES / ecEff;
  const dMm = input.hMm - input.coverMm - input.barMm / 2;
  const asMm2 = (input.bMm / input.spacingMm) * (Math.PI * input.barMm ** 2) / 4;
  const nAs = n * asMm2;
  const xMm = (-nAs + Math.sqrt(nAs ** 2 + 2 * input.bMm * nAs * dMm)) / input.bMm;
  const iCr = (input.bMm * xMm ** 3) / 3 + nAs * (dMm - xMm) ** 2;
  const momentNmm = input.momentKNm * 1e6;
  const sigmaS = (n * momentNmm * (dMm - xMm)) / iCr;
  const hcEff = Math.min(2.5 * (input.hMm - dMm), (input.hMm - xMm) / 3, input.hMm / 2);
  const rhoEff = asMm2 / (input.bMm * hcEff);
  const kt = 0.4;
  const rawEps = (sigmaS - kt * (props.fctm / rhoEff) * (1 + alphaE * rhoEff)) / ES;
  const eps = Math.max(rawEps, 0.6 * (sigmaS / ES));
  const closeSpacing = input.spacingMm <= 5 * (input.coverMm + input.barMm / 2);
  const srMax = closeSpacing
    ? 3.4 * input.coverMm + (0.8 * 0.5 * 0.425 * input.barMm) / rhoEff
    : 1.3 * (input.hMm - xMm);
  const wk = srMax * eps;
  const wMax = crackWidthLimit(input.exposure ?? "XC3");
  const asMin = asMinMm2(input.fck, 500, input.bMm, dMm);
  return {
    dMm,
    asMm2,
    xMm,
    sigmaS,
    hcEff,
    rhoEff,
    eps,
    srMax,
    wk,
    wMax,
    utilization: wk / wMax,
    ok: wk <= wMax + 1e-9,
    asMin,
    asMinOk: asMm2 + 1e-6 >= asMin,
  };
}
