import type {
  CurveDataset,
  DistributionStats,
  PointEvaluation,
  ValidationResult,
} from '../types/fading';

// 16-point Gauss-Legendre quadrature nodes and weights on [-1, 1]
const GL16_NODES = [
  -0.9894009349916499, -0.9445750230732326, -0.8656312023878318, -0.755404408355003,
  -0.6178762444026438, -0.4580167776572274, -0.2816035507792589, -0.09501250983763744,
  0.09501250983763744, 0.2816035507792589, 0.4580167776572274, 0.6178762444026438,
  0.755404408355003, 0.8656312023878318, 0.9445750230732326, 0.9894009349916499,
];

const GL16_WEIGHTS = [
  0.027152459411754095, 0.06225352393864789, 0.09515851168249278, 0.12462897125553387,
  0.14959598881657673, 0.16915651939500254, 0.18260341504492358, 0.1894506104550685,
  0.1894506104550685, 0.18260341504492358, 0.16915651939500254, 0.14959598881657673,
  0.12462897125553387, 0.09515851168249278, 0.06225352393864789, 0.027152459411754095,
];

/**
 * Exponentially scaled modified Bessel function of the first kind, order 0:
 *   I0_scaled(x) = exp(-|x|) * I0(x)
 * Numerically stable for all x >= 0 (never overflows to Infinity).
 */
export function besselI0Scaled(xInput: number): number {
  const x = Math.abs(xInput);
  if (x === 0) return 1;

  if (x <= 18) {
    const halfX = 0.5 * x;
    const z = halfX * halfX;
    let sum = 1;
    let term = 1;
    for (let k = 1; k <= 34; k++) {
      term *= z / (k * k);
      sum += term;
      if (term < sum * 1e-16) break;
    }
    return Math.exp(-x) * sum;
  }

  // Hankel asymptotic expansion for exp(-x) * I0(x)
  const invEightX = 1 / (8 * x);
  let sum = 1;
  let term = 1;
  for (let k = 1; k <= 14; k++) {
    const m = 2 * k - 1;
    term *= (m * m * invEightX) / k;
    sum += term;
    if (Math.abs(term) < Math.abs(sum) * 1e-16) break;
  }
  return sum / Math.sqrt(2 * Math.PI * x);
}

/**
 * Exponentially scaled modified Bessel function of the first kind, order 1:
 *   I1_scaled(x) = exp(-|x|) * I1(x)
 */
export function besselI1Scaled(xInput: number): number {
  const x = Math.abs(xInput);
  if (x === 0) return 0;

  let res: number;
  if (x <= 18) {
    const halfX = 0.5 * x;
    const z = halfX * halfX;
    let sum = 1;
    let term = 1;
    for (let k = 1; k <= 34; k++) {
      term *= z / (k * (k + 1));
      sum += term;
      if (term < sum * 1e-16) break;
    }
    res = Math.exp(-x) * halfX * sum;
  } else {
    const invEightX = 1 / (8 * x);
    let sum = 1;
    let term = 1;
    for (let k = 1; k <= 14; k++) {
      const m = 2 * k - 1;
      term *= ((m * m - 4) * invEightX) / k;
      sum += term;
      if (Math.abs(term) < Math.abs(sum) * 1e-16) break;
    }
    res = sum / Math.sqrt(2 * Math.PI * x);
  }

  return xInput < 0 ? -res : res;
}

/**
 * Standard unscaled I0(x) clamped cleanly for display if needed.
 */
export function besselI0(x: number): number {
  const absX = Math.abs(x);
  if (absX > 700) return Infinity;
  return Math.exp(absX) * besselI0Scaled(absX);
}

export function kDbToLinear(kDb: number): number {
  if (!Number.isFinite(kDb)) return 0;
  return Math.pow(10, kDb / 10);
}

export function kLinearToDb(kLinear: number): number {
  if (kLinear <= 0) return -Infinity;
  return 10 * Math.log10(kLinear);
}

/**
 * Rayleigh PDF: f(r) = (r / sigma^2) * exp(-r^2 / (2 * sigma^2)), r >= 0
 */
export function rayleighPDF(r: number, sigma: number): number {
  if (r < 0 || sigma <= 0 || !Number.isFinite(r) || !Number.isFinite(sigma)) return 0;
  const s2 = sigma * sigma;
  return (r / s2) * Math.exp(-(r * r) / (2 * s2));
}

/**
 * Rayleigh CDF: F(r) = 1 - exp(-r^2 / (2 * sigma^2)), r >= 0
 */
export function rayleighCDF(r: number, sigma: number): number {
  if (r <= 0 || sigma <= 0 || !Number.isFinite(r) || !Number.isFinite(sigma)) return 0;
  const s2 = sigma * sigma;
  return -Math.expm1(-(r * r) / (2 * s2));
}

/**
 * Rician PDF using exponentially scaled Bessel I0:
 *   A = sigma * sqrt(2 * K)
 *   f(r) = (r / sigma^2) * exp(-(r - A)^2 / (2 * sigma^2)) * [exp(-rA/sigma^2) * I0(rA/sigma^2)]
 * At K = 0, A = 0 and this reduces identically to Rayleigh PDF.
 */
export function ricianPDF(r: number, sigma: number, kLinear: number): number {
  if (r < 0 || sigma <= 0 || kLinear < 0 || !Number.isFinite(r) || !Number.isFinite(sigma) || !Number.isFinite(kLinear)) {
    return 0;
  }
  if (kLinear === 0) {
    return rayleighPDF(r, sigma);
  }
  const s2 = sigma * sigma;
  const A = sigma * Math.sqrt(2 * kLinear);
  const diff = r - A;
  const quadTerm = Math.exp(-(diff * diff) / (2 * s2));
  const besselArg = (r * A) / s2;
  return (r / s2) * quadTerm * besselI0Scaled(besselArg);
}

function integrateGauss16(fn: (x: number) => number, a: number, b: number, panels: number): number {
  if (b <= a) return 0;
  const step = (b - a) / panels;
  let total = 0;
  for (let p = 0; p < panels; p++) {
    const x0 = a + p * step;
    const x1 = x0 + step;
    const mid = 0.5 * (x0 + x1);
    const half = 0.5 * (x1 - x0);
    let panelSum = 0;
    for (let i = 0; i < 16; i++) {
      panelSum += GL16_WEIGHTS[i] * fn(mid + half * GL16_NODES[i]);
    }
    total += half * panelSum;
  }
  return total;
}

/**
 * Rician CDF: F(r) = P(R <= r) = 1 - Q_1(sqrt(2K), r / sigma)
 * Computed via high-precision composite Gauss-Legendre integration of the
 * numerically stable scaled Rician PDF, with exact Rayleigh limit at K = 0.
 */
export function ricianCDF(r: number, sigma: number, kLinear: number): number {
  if (r <= 0 || sigma <= 0 || kLinear < 0 || !Number.isFinite(r) || !Number.isFinite(sigma) || !Number.isFinite(kLinear)) {
    return 0;
  }
  if (kLinear === 0) {
    return rayleighCDF(r, sigma);
  }

  const A = sigma * Math.sqrt(2 * kLinear);
  const supportLow = Math.max(0, A - 10 * sigma);
  const supportHigh = A + 10 * sigma;

  if (r >= supportHigh + 2 * sigma) {
    return 1;
  }

  const pdfFn = (u: number) => ricianPDF(u, sigma, kLinear);

  if (r <= supportLow) {
    const val = integrateGauss16(pdfFn, 0, r, 2);
    return Math.min(1, Math.max(0, val));
  }

  // Integrate from active lower bound to r, splitting at A if r > A for peak resolution
  let integral = 0;
  if (supportLow > 0) {
    integral += integrateGauss16(pdfFn, 0, supportLow, 1);
  }

  if (r <= A) {
    integral += integrateGauss16(pdfFn, supportLow, r, 4);
  } else {
    if (A > supportLow) {
      integral += integrateGauss16(pdfFn, supportLow, A, 4);
    }
    integral += integrateGauss16(pdfFn, A, r, 4);
  }

  return Math.min(1, Math.max(0, integral));
}

export function rayleighStats(sigma: number, thresholdR = 1.0): DistributionStats {
  const mean = sigma * Math.sqrt(Math.PI / 2);
  const meanSquarePower = 2 * sigma * sigma;
  const variance = (2 - Math.PI / 2) * sigma * sigma;
  const stdDev = Math.sqrt(Math.max(0, variance));
  const rms = Math.sqrt(meanSquarePower);
  const mode = sigma;
  const peakPdf = rayleighPDF(mode, sigma);
  const outageProbability = rayleighCDF(thresholdR, sigma);
  const fadeMarginDb = thresholdR > 0 && rms > 0 ? 20 * Math.log10(rms / thresholdR) : Infinity;

  return {
    mean,
    variance,
    stdDev,
    rms,
    meanSquarePower,
    mode,
    peakPdf,
    losAmplitude: 0,
    outageProbability,
    fadeMarginDb,
  };
}

export function ricianStats(sigma: number, kLinear: number, thresholdR = 1.0): DistributionStats {
  if (kLinear <= 0) {
    return rayleighStats(sigma, thresholdR);
  }

  const A = sigma * Math.sqrt(2 * kLinear);
  const halfK = 0.5 * kLinear;
  const mean =
    sigma *
    Math.sqrt(Math.PI / 2) *
    ((1 + kLinear) * besselI0Scaled(halfK) + kLinear * besselI1Scaled(halfK));
  const meanSquarePower = 2 * sigma * sigma * (1 + kLinear);
  const variance = Math.max(0, meanSquarePower - mean * mean);
  const stdDev = Math.sqrt(variance);
  const rms = Math.sqrt(meanSquarePower);

  // Numerical mode search near max(sigma, A) using golden section around [max(0, A - sigma), A + 2*sigma]
  let lo = Math.max(0, A - sigma);
  let hi = Math.max(sigma * 1.5, A + 1.5 * sigma);
  const phi = (Math.sqrt(5) - 1) / 2;
  let c = hi - phi * (hi - lo);
  let d = lo + phi * (hi - lo);
  for (let i = 0; i < 45; i++) {
    if (ricianPDF(c, sigma, kLinear) > ricianPDF(d, sigma, kLinear)) {
      hi = d;
      d = c;
      c = hi - phi * (hi - lo);
    } else {
      lo = c;
      c = d;
      d = lo + phi * (hi - lo);
    }
  }
  const mode = 0.5 * (lo + hi);
  const peakPdf = ricianPDF(mode, sigma, kLinear);
  const outageProbability = ricianCDF(thresholdR, sigma, kLinear);
  const fadeMarginDb = thresholdR > 0 && rms > 0 ? 20 * Math.log10(rms / thresholdR) : Infinity;

  return {
    mean,
    variance,
    stdDev,
    rms,
    meanSquarePower,
    mode,
    peakPdf,
    losAmplitude: A,
    outageProbability,
    fadeMarginDb,
  };
}

export function evaluatePoint(r: number, sigma: number, kLinear: number): PointEvaluation {
  return {
    r,
    sigma,
    kLinear,
    kDb: kLinearToDb(kLinear),
    rayleighPdf: rayleighPDF(r, sigma),
    rayleighCdf: rayleighCDF(r, sigma),
    ricianPdf: ricianPDF(r, sigma, kLinear),
    ricianCdf: ricianCDF(r, sigma, kLinear),
    rayleighStats: rayleighStats(sigma, r),
    ricianStats: ricianStats(sigma, kLinear, r),
  };
}

export function computeRecommendedRMax(sigma: number, kLinear: number): number {
  const A = sigma * Math.sqrt(2 * Math.max(0, kLinear));
  const rayleighExtent = 4.2 * sigma;
  const ricianExtent = A + 4.2 * sigma;
  return Math.max(3, Math.ceil(Math.max(rayleighExtent, ricianExtent) * 2) / 2);
}

export function generateDistributionCurve(
  sigma: number,
  kLinear: number,
  rMax?: number,
  points = 260
): CurveDataset {
  const maxR = rMax ?? computeRecommendedRMax(sigma, kLinear);
  const rValues: number[] = [];
  const rayleighPdf: number[] = [];
  const rayleighCdf: number[] = [];
  const ricianPdf: number[] = [];
  const ricianCdf: number[] = [];

  const step = maxR / (points - 1);
  for (let i = 0; i < points; i++) {
    const r = i * step;
    rValues.push(r);
    rayleighPdf.push(rayleighPDF(r, sigma));
    rayleighCdf.push(rayleighCDF(r, sigma));
    ricianPdf.push(ricianPDF(r, sigma, kLinear));
    ricianCdf.push(ricianCDF(r, sigma, kLinear));
  }

  return {
    rValues,
    rayleighPdf,
    rayleighCdf,
    ricianPdf,
    ricianCdf,
  };
}

export function validateParameters(params: {
  r?: number;
  sigma?: number;
  kLinear?: number;
  threshold?: number;
}): ValidationResult {
  const errors: ValidationResult['errors'] = {};

  if (params.r !== undefined) {
    if (!Number.isFinite(params.r) || params.r < 0) {
      errors.r = 'Signal amplitude r must be a non-negative number (r ≥ 0).';
    } else if (params.r > 1000) {
      errors.r = 'Signal amplitude r must be ≤ 1000.';
    }
  }

  if (params.sigma !== undefined) {
    if (!Number.isFinite(params.sigma) || params.sigma <= 0) {
      errors.sigma = 'Scale parameter σ must be strictly positive (σ > 0).';
    } else if (params.sigma > 100) {
      errors.sigma = 'Scale parameter σ must be ≤ 100.';
    }
  }

  if (params.kLinear !== undefined) {
    if (!Number.isFinite(params.kLinear) || params.kLinear < 0) {
      errors.k = 'Rician K-factor must be non-negative (K ≥ 0).';
    } else if (params.kLinear > 10000) {
      errors.k = 'Rician K-factor must be ≤ 10000.';
    }
  }

  if (params.threshold !== undefined) {
    if (!Number.isFinite(params.threshold) || params.threshold < 0) {
      errors.threshold = 'Threshold amplitude must be ≥ 0.';
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function formatSci(val: number, decimals = 4): string {
  if (!Number.isFinite(val)) return val === Infinity ? '∞' : val === -Infinity ? '-∞' : '—';
  if (val === 0) return (0).toFixed(decimals);
  const abs = Math.abs(val);
  if (abs < 1e-4 && abs > 0) {
    return val.toExponential(decimals > 2 ? decimals - 1 : 2);
  }
  return val.toFixed(decimals);
}
