import { CheckCircle2, Copy } from 'lucide-react';
import { useMemo, useState } from 'react';
import { StatMetricCard } from '../components/StatMetricCard';
import type { KInputMode } from '../types/fading';
import {
  besselI0Scaled,
  evaluatePoint,
  formatSci,
  kDbToLinear,
  kLinearToDb,
  validateParameters,
} from '../utils/fadingMath';

interface CalculatorViewProps {
  defaultSigma: number;
  defaultK: number;
  defaultR: number;
}

export function CalculatorView({ defaultSigma, defaultK, defaultR }: CalculatorViewProps) {
  const [rInput, setRInput] = useState(defaultR.toString());
  const [sigmaInput, setSigmaInput] = useState(defaultSigma.toString());
  const [kMode, setKMode] = useState<KInputMode>('linear');
  const [kInput, setKInput] = useState(defaultK.toString());
  const [copied, setCopied] = useState(false);

  const parsed = useMemo(() => {
    const r = parseFloat(rInput);
    const sigma = parseFloat(sigmaInput);
    let kLinear = NaN;

    if (kMode === 'linear') {
      kLinear = parseFloat(kInput);
    } else {
      const trimmed = kInput.trim().toLowerCase();
      if (trimmed === '-inf' || trimmed === '-infinity') {
        kLinear = 0;
      } else {
        const db = parseFloat(kInput);
        if (Number.isFinite(db)) {
          kLinear = db < -60 ? 0 : kDbToLinear(db);
        }
      }
    }

    const validation = validateParameters({ r, sigma, kLinear });
    return { r, sigma, kLinear, validation };
  }, [rInput, sigmaInput, kInput, kMode]);

  const evaluation = useMemo(() => {
    if (!parsed.validation.valid) return null;
    return evaluatePoint(parsed.r, parsed.sigma, parsed.kLinear);
  }, [parsed]);

  const handleModeSwitch = (nextMode: KInputMode) => {
    if (nextMode === kMode) return;
    if (Number.isFinite(parsed.kLinear)) {
      if (nextMode === 'db') {
        setKInput(parsed.kLinear <= 0 ? '-Infinity' : kLinearToDb(parsed.kLinear).toFixed(2));
      } else {
        setKInput(Number(parsed.kLinear.toFixed(4)).toString());
      }
    }
    setKMode(nextMode);
  };

  const applyPreset = (r: number, sigma: number, k: number) => {
    setRInput(r.toString());
    setSigmaInput(sigma.toString());
    setKMode('linear');
    setKInput(k.toString());
  };

  const handleCopySummary = async () => {
    if (!evaluation) return;
    const text = [
      `Rayleigh & Rician Fading Calculation`,
      `Inputs: r = ${evaluation.r} V, sigma = ${evaluation.sigma} V, K = ${evaluation.kLinear.toFixed(4)} (${evaluation.kLinear === 0 ? '-Infinity' : evaluation.kDb.toFixed(2)} dB)`,
      `Rayleigh PDF f(r) = ${evaluation.rayleighPdf.toFixed(6)} | CDF F(r) = ${evaluation.rayleighCdf.toFixed(6)}`,
      `Rician PDF f(r) = ${evaluation.ricianPdf.toFixed(6)} | CDF F(r) = ${evaluation.ricianCdf.toFixed(6)}`,
      `LOS Amplitude A = ${evaluation.ricianStats.losAmplitude.toFixed(4)} V | Rician RMS = ${evaluation.ricianStats.rms.toFixed(4)} V`,
    ].join('\n');
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const besselArg =
    evaluation && evaluation.sigma > 0
      ? (evaluation.r * evaluation.ricianStats.losAmplitude) / (evaluation.sigma * evaluation.sigma)
      : 0;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Input Form */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-5 space-y-5">
          <div>
            <h3 className="text-base font-semibold text-slate-900">Point Fading Input Parameters</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Enter exact channel parameters to compute PDF, CDF, and statistical moments.
            </p>
          </div>

          <div className="space-y-4">
            <div>
              <label htmlFor="calc-r" className="block text-xs font-medium text-slate-700 mb-1">
                Signal Envelope Amplitude r (V)
              </label>
              <input
                id="calc-r"
                type="number"
                step="any"
                value={rInput}
                onChange={(e) => setRInput(e.target.value)}
                className={`w-full px-3 py-2 text-sm font-mono tabular-nums border rounded-md focus:outline-none focus:ring-2 ${
                  parsed.validation.errors.r
                    ? 'border-rose-400 focus:ring-rose-500 bg-rose-50/40'
                    : 'border-slate-300 focus:ring-blue-500'
                }`}
              />
              {parsed.validation.errors.r && (
                <p className="mt-1 text-xs text-rose-600">{parsed.validation.errors.r}</p>
              )}
            </div>

            <div>
              <label htmlFor="calc-sigma" className="block text-xs font-medium text-slate-700 mb-1">
                Scale Parameter σ (V)
              </label>
              <input
                id="calc-sigma"
                type="number"
                step="any"
                value={sigmaInput}
                onChange={(e) => setSigmaInput(e.target.value)}
                className={`w-full px-3 py-2 text-sm font-mono tabular-nums border rounded-md focus:outline-none focus:ring-2 ${
                  parsed.validation.errors.sigma
                    ? 'border-rose-400 focus:ring-rose-500 bg-rose-50/40'
                    : 'border-slate-300 focus:ring-blue-500'
                }`}
              />
              {parsed.validation.errors.sigma && (
                <p className="mt-1 text-xs text-rose-600">{parsed.validation.errors.sigma}</p>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label htmlFor="calc-k" className="block text-xs font-medium text-slate-700">
                  Rician K-Factor ({kMode === 'linear' ? 'Linear Ratio' : 'Decibels dB'})
                </label>
                <div className="inline-flex bg-slate-100 p-0.5 rounded">
                  <button
                    type="button"
                    onClick={() => handleModeSwitch('linear')}
                    className={`px-2 py-0.5 text-[11px] font-medium rounded cursor-pointer ${
                      kMode === 'linear' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
                    }`}
                  >
                    Linear
                  </button>
                  <button
                    type="button"
                    onClick={() => handleModeSwitch('db')}
                    className={`px-2 py-0.5 text-[11px] font-medium rounded cursor-pointer ${
                      kMode === 'db' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
                    }`}
                  >
                    dB
                  </button>
                </div>
              </div>
              <input
                id="calc-k"
                type="text"
                value={kInput}
                onChange={(e) => setKInput(e.target.value)}
                className={`w-full px-3 py-2 text-sm font-mono tabular-nums border rounded-md focus:outline-none focus:ring-2 ${
                  parsed.validation.errors.k
                    ? 'border-rose-400 focus:ring-rose-500 bg-rose-50/40'
                    : 'border-slate-300 focus:ring-orange-500'
                }`}
              />
              {parsed.validation.errors.k && (
                <p className="mt-1 text-xs text-rose-600">{parsed.validation.errors.k}</p>
              )}
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 space-y-2">
            <span className="block text-xs font-medium text-slate-500">Quick Verification Cases</span>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => applyPreset(1.0, 1.0, 0)}
                className="px-2.5 py-1.5 text-xs font-medium bg-blue-50 text-blue-800 border border-blue-200 rounded hover:bg-blue-100 cursor-pointer"
              >
                K = 0 Rayleigh Limit
              </button>
              <button
                type="button"
                onClick={() => applyPreset(1.5, 1.0, 3)}
                className="px-2.5 py-1.5 text-xs font-medium bg-slate-100 text-slate-800 border border-slate-200 rounded hover:bg-slate-200 cursor-pointer"
              >
                Urban Sub-LOS (K=3)
              </button>
              <button
                type="button"
                onClick={() => applyPreset(3.0, 0.8, 10)}
                className="px-2.5 py-1.5 text-xs font-medium bg-orange-50 text-orange-800 border border-orange-200 rounded hover:bg-orange-100 cursor-pointer"
              >
                Strong LOS (K=10)
              </button>
            </div>
          </div>
        </div>

        {/* Computed Output Panel */}
        <div className="lg:col-span-7 space-y-4">
          {!evaluation ? (
            <div className="bg-white border border-rose-200 rounded-lg p-8 text-center">
              <p className="text-sm font-semibold text-rose-800">Invalid Input Parameters</p>
              <p className="text-xs text-slate-600 mt-1">
                Correct the highlighted parameter fields on the left to compute exact distributions.
              </p>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 rounded-lg px-4 py-3">
                <div className="text-xs text-slate-600">
                  Evaluated at <span className="font-mono font-semibold text-slate-900">r = {evaluation.r} V</span>,{' '}
                  <span className="font-mono font-semibold text-slate-900">σ = {evaluation.sigma} V</span>,{' '}
                  <span className="font-mono font-semibold text-slate-900">
                    K = {evaluation.kLinear.toFixed(4)} ({evaluation.kLinear === 0 ? '-∞' : evaluation.kDb.toFixed(2)} dB)
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleCopySummary}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors cursor-pointer"
                >
                  {copied ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? 'Copied' : 'Copy Results'}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <StatMetricCard
                  label="Rayleigh PDF f_Ray(r)"
                  value={formatSci(evaluation.rayleighPdf, 6)}
                  unit="V⁻¹"
                  accent="rayleigh"
                  detail={`CDF Outage F_Ray(r) = ${(evaluation.rayleighCdf * 100).toFixed(4)}%`}
                />
                <StatMetricCard
                  label="Rician PDF f_Rice(r)"
                  value={formatSci(evaluation.ricianPdf, 6)}
                  unit="V⁻¹"
                  accent="rician"
                  detail={`CDF Outage F_Rice(r) = ${(evaluation.ricianCdf * 100).toFixed(4)}%`}
                />
              </div>

              <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                  <h4 className="text-xs font-semibold text-slate-900">Complete Fading Metrics Comparison</h4>
                  {evaluation.kLinear === 0 && (
                    <span className="text-xs font-medium text-blue-700">
                      K = 0: Exact Rayleigh Equivalence Verified
                    </span>
                  )}
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                      <tr>
                        <th className="py-2.5 px-4 font-semibold">Metric</th>
                        <th className="py-2.5 px-4 font-semibold text-blue-700">Rayleigh (NLOS)</th>
                        <th className="py-2.5 px-4 font-semibold text-orange-700">Rician (LOS + NLOS)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-mono tabular-nums text-slate-800">
                      <tr>
                        <td className="py-2.5 px-4 font-sans font-medium text-slate-700">PDF Value f_R(r)</td>
                        <td className="py-2.5 px-4">{formatSci(evaluation.rayleighPdf, 6)} V⁻¹</td>
                        <td className="py-2.5 px-4">{formatSci(evaluation.ricianPdf, 6)} V⁻¹</td>
                      </tr>
                      <tr>
                        <td className="py-2.5 px-4 font-sans font-medium text-slate-700">CDF / Outage P(R ≤ r)</td>
                        <td className="py-2.5 px-4">{formatSci(evaluation.rayleighCdf, 6)}</td>
                        <td className="py-2.5 px-4">{formatSci(evaluation.ricianCdf, 6)}</td>
                      </tr>
                      <tr>
                        <td className="py-2.5 px-4 font-sans font-medium text-slate-700">Reliability P(R &gt; r)</td>
                        <td className="py-2.5 px-4">{formatSci(1 - evaluation.rayleighCdf, 6)}</td>
                        <td className="py-2.5 px-4">{formatSci(1 - evaluation.ricianCdf, 6)}</td>
                      </tr>
                      <tr>
                        <td className="py-2.5 px-4 font-sans font-medium text-slate-700">Mean Envelope E[r]</td>
                        <td className="py-2.5 px-4">{formatSci(evaluation.rayleighStats.mean, 5)} V</td>
                        <td className="py-2.5 px-4">{formatSci(evaluation.ricianStats.mean, 5)} V</td>
                      </tr>
                      <tr>
                        <td className="py-2.5 px-4 font-sans font-medium text-slate-700">Variance Var(r)</td>
                        <td className="py-2.5 px-4">{formatSci(evaluation.rayleighStats.variance, 5)} V²</td>
                        <td className="py-2.5 px-4">{formatSci(evaluation.ricianStats.variance, 5)} V²</td>
                      </tr>
                      <tr>
                        <td className="py-2.5 px-4 font-sans font-medium text-slate-700">RMS Amplitude r_rms</td>
                        <td className="py-2.5 px-4">{formatSci(evaluation.rayleighStats.rms, 5)} V</td>
                        <td className="py-2.5 px-4">{formatSci(evaluation.ricianStats.rms, 5)} V</td>
                      </tr>
                      <tr>
                        <td className="py-2.5 px-4 font-sans font-medium text-slate-700">Average Power Ω = E[r²]</td>
                        <td className="py-2.5 px-4">{formatSci(evaluation.rayleighStats.meanSquarePower, 5)} V²</td>
                        <td className="py-2.5 px-4">{formatSci(evaluation.ricianStats.meanSquarePower, 5)} V²</td>
                      </tr>
                      <tr>
                        <td className="py-2.5 px-4 font-sans font-medium text-slate-700">LOS Amplitude A = σ√(2K)</td>
                        <td className="py-2.5 px-4">0.00000 V</td>
                        <td className="py-2.5 px-4">{formatSci(evaluation.ricianStats.losAmplitude, 5)} V</td>
                      </tr>
                      <tr>
                        <td className="py-2.5 px-4 font-sans font-medium text-slate-700">Fade Depth 20 log₁₀(r / r_rms)</td>
                        <td className="py-2.5 px-4">
                          {evaluation.r > 0
                            ? `${(20 * Math.log10(evaluation.r / evaluation.rayleighStats.rms)).toFixed(2)} dB`
                            : '-∞ dB'}
                        </td>
                        <td className="py-2.5 px-4">
                          {evaluation.r > 0
                            ? `${(20 * Math.log10(evaluation.r / evaluation.ricianStats.rms)).toFixed(2)} dB`
                            : '-∞ dB'}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-2.5 px-4 font-sans font-medium text-slate-700">Scaled Bessel e⁻ˣ I₀(x)</td>
                        <td className="py-2.5 px-4">1.000000 (x = 0)</td>
                        <td className="py-2.5 px-4">
                          {besselI0Scaled(besselArg).toFixed(6)} (x = {besselArg.toFixed(3)})
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
