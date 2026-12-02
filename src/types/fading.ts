export type ModuleId =
  | 'dashboard'
  | 'rayleigh'
  | 'rician'
  | 'comparison'
  | 'graph-paper'
  | 'calculator'
  | 'tables'
  | 'formulas'
  | 'report'
  | 'learning';

export type KInputMode = 'linear' | 'db';

export interface DistributionStats {
  mean: number;
  variance: number;
  stdDev: number;
  rms: number;
  meanSquarePower: number;
  mode: number;
  peakPdf: number;
  losAmplitude: number;
  outageProbability: number;
  fadeMarginDb: number;
}

export interface PointEvaluation {
  r: number;
  sigma: number;
  kLinear: number;
  kDb: number;
  rayleighPdf: number;
  rayleighCdf: number;
  ricianPdf: number;
  ricianCdf: number;
  rayleighStats: DistributionStats;
  ricianStats: DistributionStats;
}

export interface ManualGraphPoint {
  id: string;
  r: number;
  y: number;
  series: 'rayleigh-pdf' | 'rayleigh-cdf' | 'rician-pdf' | 'rician-cdf' | 'measured';
  label: string;
}

export interface CurveDataset {
  rValues: number[];
  rayleighPdf: number[];
  rayleighCdf: number[];
  ricianPdf: number[];
  ricianCdf: number[];
}

export interface ValidationResult {
  valid: boolean;
  errors: {
    r?: string;
    sigma?: string;
    k?: string;
    threshold?: string;
  };
}
