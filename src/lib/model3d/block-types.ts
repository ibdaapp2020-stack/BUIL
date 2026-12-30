export type BlockKind = "gypsum" | "aac" | "concrete" | "pumice";

export interface BlockTypeSpec {
  kind: BlockKind;
  lengthM: number;
  heightM: number;
  hollow: boolean;
  holes: number;
  color: string;
  mortar: string;
  roughness: number;
}

export interface BlockPalette {
  internal: BlockKind;
  external: BlockKind;
}

export const DEFAULT_BLOCK_PALETTE: BlockPalette = {
  internal: "concrete",
  external: "pumice",
};

export const BLOCK_TYPES: Record<BlockKind, BlockTypeSpec> = {
  gypsum: {
    kind: "gypsum",
    lengthM: 0.5,
    heightM: 0.25,
    hollow: false,
    holes: 0,
    color: "#F4F1EA",
    mortar: "#E7E2D8",
    roughness: 0.92,
  },
  aac: {
    kind: "aac",
    lengthM: 0.6,
    heightM: 0.2,
    hollow: false,
    holes: 0,
    color: "#D5D8DC",
    mortar: "#C5C9CE",
    roughness: 0.88,
  },
  concrete: {
    kind: "concrete",
    lengthM: 0.4,
    heightM: 0.2,
    hollow: true,
    holes: 3,
    color: "#5C6168",
    mortar: "#8A847A",
    roughness: 0.95,
  },
  pumice: {
    kind: "pumice",
    lengthM: 0.4,
    heightM: 0.2,
    hollow: true,
    holes: 3,
    color: "#8B8680",
    mortar: "#9A9388",
    roughness: 0.97,
  },
};

export const BLOCK_KIND_ORDER: BlockKind[] = ["gypsum", "aac", "concrete", "pumice"];
