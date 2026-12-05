declare module 'procedural-animals/species/crow' {
  const crowSpecies: {
    id: string;
    name: string;
    latin: string;
    group: string;
    plan: string;
    covering: string;
    variants: Array<{ id: string; name: string; latin?: string }>;
    variation: (R: () => number, opts: Record<string, any>) => Record<string, any>;
    rig: () => any;
    sculpt: (model: any, rig: any, params?: Record<string, any>) => any;
    regions: any;
    coat: (ctx: any) => {
      comb: Float32Array;
      tint: Float32Array;
      pattern: Float32Array;
      mark: Float32Array;
      furLen: Float32Array;
      surf: Float32Array;
      patternColor: Float32Array;
    };
    surfaces: (ctx: any) => {
      nV: number;
      pos: number[] | Float32Array;
      nrm: number[] | Float32Array;
      index: number[] | Uint32Array | Uint16Array;
      skinIndex: number[] | Uint16Array;
      skinWeight: number[] | Float32Array;
      comb: number[] | Float32Array;
      tint: number[] | Float32Array;
      pattern: number[] | Float32Array;
      mark: number[] | Float32Array;
      furLen: number[] | Float32Array;
      patternColor: number[] | Float32Array;
      surf: number[] | Float32Array;
    };
    eyeSpecs: (params: Record<string, any>) => Array<any>;
    motion: Record<string, any>;
    render: Record<string, any>;
  };
  export const EYE_LOOK: Record<string, any>;
  export const EYE_JUV: Record<string, any>;
  export default crowSpecies;
}

declare module 'procedural-animals/worker' {}
