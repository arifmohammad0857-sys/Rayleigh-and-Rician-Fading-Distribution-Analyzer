import type Plotly from 'plotly.js';
import { useMemo, useState } from 'react';
import { MathFormula } from '../components/MathFormula';
import { ParameterDeck } from '../components/ParameterDeck';
import { PlotlyChart } from '../components/PlotlyChart';
import { StatMetricCard } from '../components/StatMetricCard';
import {
  besselI0Scaled,
  computeRecommendedRMax,
  formatSci,
  generateDistributionCurve,
  kLinearToDb,
  rayleighPDF,
  ricianCDF,
  ricianPDF,
  ricianStats,
} from '../utils/fadingMath';

interface RicianViewProps {
  sigma: number;
  onSigmaChange: (sigma: number) => void;
  kLinear: number;
  onKLinearChange: (k: number) => void;
  thresholdR: number;
  onThresholdRChange: (r: number) => void;
  onReset: () => void;
}

export function RicianView({
  sigma,
  onSigmaChange,
  kLinear,
  onKLinearChange,
  thresholdR,
  onThresholdRChange,
  onReset,
}: RicianViewProps) {
  const [showKFamily, setShowKFamily] = useState(true);
  const rMax = useMemo(() => computeRecommendedRMax(sigma, Math.max(kLinear, showKFamily ? 12 : 0)), [sigma, kLinear, showKFamily]);
  const curve = useMemo(() => generateDistributionCurve(sigma, kLinear, rMax, 300), [sigma, kLinear, rMax]);
  const stats = useMemo(() => ricianStats(sigma, kLinear, thresholdR), [sigma, kLinear, thresholdR]);

  const besselArgAtMode = (stats.mode * stats.losAmplitude) / (sigma * sigma);
  const scaledI0AtMode = besselI0Scaled(besselArgAtMode);

  const familyKs = [
    { k: 0, label: 'K = 0 (Rayleigh)', color: '#2563EB', dash: 'dot' as const },
    { k: 2, label: 'K = 2', color: '#FDBA74', dash: 'dash' as const },
    { k: 6, label: 'K = 6', color: '#FB923C', dash: 'dash' as const },
    { k: 12, label: 'K = 12', color: '#C2410C', dash: 'dashdot' as const },
  ];

  const pdfData: Plotly.Data[] = useMemo(() => {
    const traces: Plotly.Data[] = [
      {
        x: curve.rValues,
        y: curve.ricianPdf,
        type: 'scatter',
        mode: 'lines',
        name: `Active Rician (K=${kLinear.toFixed(2)}, σ=${sigma.toFixed(2)})`,
        line: { color: '#EA580C', width: 3 },
        fill: 'tozeroy',
        fillcolor: 'rgba(234, 88, 12, 0.14)',
        hovertemplate: 'r = %{x:.3f} V<br>f_Rice(r) = %{y:.5f} V⁻¹<extra></extra>',
      },
      {
        x: [stats.losAmplitude, stats.losAmplitude],
        y: [0, stats.peakPdf * 1.05],
        type: 'scatter',
        mode: 'lines',
        name: `LOS Amplitude A = ${stats.losAmplitude.toFixed(3)} V`,
        line: { color: '#9A3412', width: 1.5, dash: 'dash' },
        hoverinfo: 'skip',
      },
    ];

    if (showKFamily) {
      familyKs.forEach((item) => {
        if (Math.abs(item.k - kLinear) < 0.05) return;
        traces.push({
          x: curve.rValues,
          y: curve.rValues.map((r) => (item.k === 0 ? rayleighPDF(r, sigma) : ricianPDF(r, sigma, item.k))),
          type: 'scatter',
          mode: 'lines',
          name: item.label,
          line: { color: item.color, width: 1.6, dash: item.dash },
          hovertemplate: `${item.label}: f(%{x:.2f}) = %{y:.4f}<extra></extra>`,
        });
      });
    }

    return traces;
  }, [curve, kLinear, sigma, stats.losAmplitude, stats.peakPdf, showKFamily]);

  const cdfData: Plotly.Data[] = useMemo(() => {
    const traces: Plotly.Data[] = [
      {
        x: curve.rValues,
        y: curve.ricianCdf,
        type: 'scatter',
        mode: 'lines',
        name: `Active Rician CDF (K=${kLinear.toFixed(2)})`,
        line: { color: '#EA580C', width: 3 },
        hovertemplate: 'r = %{x:.3f} V<br>F_Rice(r) = %{y:.5f}<extra></extra>',
      },
      {
        x: [thresholdR],
        y: [ricianCDF(thresholdR, sigma, kLinear)],
        type: 'scatter',
        mode: 'markers',
        name: `Outage F(${thresholdR.toFixed(2)}) = ${stats.outageProbability.toFixed(4)}`,
        marker: { color: '#C2410C', size: 10, line: { color: '#FFFFFF', width: 2 } },
      },
    ];

    if (showKFamily) {
      familyKs.forEach((item) => {
        if (Math.abs(item.k - kLinear) < 0.05) return;
        traces.push({
          x: curve.rValues,
          y: curve.rValues.map((r) => ricianCDF(r, sigma, item.k)),
          type: 'scatter',
          mode: 'lines',
          name: item.label,
          line: { color: item.color, width: 1.6, dash: item.dash },
          hovertemplate: `${item.label}: F(%{x:.2f}) = %{y:.4f}<extra></extra>`,
        });
      });
    }

    return traces;
  }, [curve, kLinear, sigma, thresholdR, stats.outageProbability, showKFamily]);

  return (
    <div className="space-y-6">
      <ParameterDeck
        sigma={sigma}
        onSigmaChange={onSigmaChange}
        kLinear={kLinear}
        onKLinearChange={onKLinearChange}
        thresholdR={thresholdR}
        onThresholdRChange={onThresholdRChange}
        onReset={onReset}
      />

      <div className="flex flex-wrap items-center justify-between gap-4 bg-white border border-slate-200 rounded-lg px-4 py-3">
        <div className="flex flex-wrap items-center gap-6 text-sm text-slate-700">
          <div>
            <span className="text-xs text-slate-500 block">Rician PDF (with Modified Bessel I₀)</span>
            <MathFormula tex="f_R(r) = \frac{r}{\sigma^2}\exp\!\left(-\frac{r^2+A^2}{2\sigma^2}\right) I_0\!\left(\frac{rA}{\sigma^2}\right), \quad A=\sigma\sqrt{2K}" />
          </div>
          <div>
            <span className="text-xs text-slate-500 block">Scaled Bessel Stability at Mode</span>
            <span className="font-mono text-xs text-slate-800">
              x = {besselArgAtMode.toFixed(3)} · e⁻ˣI₀(x) = {scaledI0AtMode.toFixed(6)}
            </span>
          </div>
        </div>
        <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={showKFamily}
            onChange={(e) => setShowKFamily(e.target.checked)}
            className="rounded border-slate-300 text-orange-600 focus:ring-orange-500"
          />
          Compare K-factor family (K = 0, 2, 6, 12)
        </label>
      </div>

      {kLinear === 0 && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg px-4 py-2.5 text-xs text-blue-900">
          <strong>Limiting Case Active (K = 0):</strong> The Line-of-Sight amplitude A = 0 V and I₀(0) = 1. The Rician distribution reduces identically to the Rayleigh NLOS distribution.
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatMetricCard
          label="LOS Amplitude A"
          value={formatSci(stats.losAmplitude, 4)}
          unit="V"
          accent="rician"
          detail={`K = ${kLinear.toFixed(2)} (${kLinear === 0 ? '-∞' : kLinearToDb(kLinear).toFixed(2)} dB)`}
        />
        <StatMetricCard
          label="Mean / RMS Envelope"
          value={`${formatSci(stats.mean, 3)} / ${formatSci(stats.rms, 3)}`}
          unit="V"
          accent="rician"
          detail={`Total Power Ω = ${formatSci(stats.meanSquarePower, 4)} V²`}
        />
        <StatMetricCard
          label="Variance Var(r)"
          value={formatSci(stats.variance, 4)}
          unit="V²"
          accent="rician"
          detail={`Mode = ${formatSci(stats.mode, 3)} V · Peak = ${formatSci(stats.peakPdf, 3)}`}
        />
        <StatMetricCard
          label={`Outage P(R ≤ ${thresholdR.toFixed(2)} V)`}
          value={`${(stats.outageProbability * 100).toFixed(3)}%`}
          accent="rician"
          detail={`Reliability P(R > r_th) = ${((1 - stats.outageProbability) * 100).toFixed(3)}%`}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white border border-slate-200 rounded-lg p-3">
          <PlotlyChart
            data={pdfData}
            layout={{
              title: { text: 'Rician PDF — Effect of LOS Strength (K-Factor)', font: { size: 14, color: '#0F172A' }, x: 0.02 },
              margin: { l: 58, r: 20, t: 42, b: 56 },
              xaxis: { title: { text: 'Envelope Amplitude r (V)', font: { size: 12 } }, gridcolor: '#E2E8F0' },
              yaxis: { title: { text: 'Density f_R(r) (V⁻¹)', font: { size: 12 } }, gridcolor: '#E2E8F0', rangemode: 'tozero' },
              legend: { orientation: 'h', y: -0.24, x: 0, font: { size: 11 } },
            }}
            className="w-full h-[400px]"
          />
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-3">
          <PlotlyChart
            data={cdfData}
            layout={{
              title: { text: 'Rician CDF — Outage Probability Reduction', font: { size: 14, color: '#0F172A' }, x: 0.02 },
              margin: { l: 58, r: 20, t: 42, b: 56 },
              xaxis: { title: { text: 'Threshold Amplitude r (V)', font: { size: 12 } }, gridcolor: '#E2E8F0' },
              yaxis: { title: { text: 'Cumulative Probability F_R(r)', font: { size: 12 } }, gridcolor: '#E2E8F0', range: [0, 1.04] },
              legend: { orientation: 'h', y: -0.24, x: 0, font: { size: 11 } },
            }}
            className="w-full h-[400px]"
          />
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-lg p-5">
        <h3 className="text-sm font-semibold text-slate-900 mb-2">Effect of LOS Strength on Envelope Distribution</h3>
        <p className="text-sm text-slate-600 leading-relaxed">
          As the Rician factor <span className="font-mono">K = A² / (2σ²)</span> increases, the specular LOS phasor{' '}
          <span className="font-mono">A = {stats.losAmplitude.toFixed(3)} V</span> anchors the received signal above deep multipath nulls.
          Consequently, the PDF peak shifts rightward toward <span className="font-mono">r ≈ √(A² + σ²)</span>, the lower tail near{' '}
          <span className="font-mono">r = 0</span> collapses rapidly, and for large <span className="font-mono">K ≫ 1</span> the envelope
          approaches a Gaussian distribution <span className="font-mono">𝒩(A, σ²)</span>.
        </p>
      </div>
    </div>
  );
}
