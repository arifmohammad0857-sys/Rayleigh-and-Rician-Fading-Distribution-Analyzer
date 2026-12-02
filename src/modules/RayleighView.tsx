import type Plotly from 'plotly.js';
import { useMemo, useState } from 'react';
import { MathFormula } from '../components/MathFormula';
import { ParameterDeck } from '../components/ParameterDeck';
import { PlotlyChart } from '../components/PlotlyChart';
import { StatMetricCard } from '../components/StatMetricCard';
import {
  computeRecommendedRMax,
  formatSci,
  generateDistributionCurve,
  rayleighCDF,
  rayleighPDF,
  rayleighStats,
} from '../utils/fadingMath';

interface RayleighViewProps {
  sigma: number;
  onSigmaChange: (sigma: number) => void;
  thresholdR: number;
  onThresholdRChange: (r: number) => void;
  onReset: () => void;
}

export function RayleighView({
  sigma,
  onSigmaChange,
  thresholdR,
  onThresholdRChange,
  onReset,
}: RayleighViewProps) {
  const [showFamily, setShowFamily] = useState(true);
  const rMax = useMemo(() => computeRecommendedRMax(sigma, 0), [sigma]);
  const curve = useMemo(() => generateDistributionCurve(sigma, 0, rMax, 280), [sigma, rMax]);
  const stats = useMemo(() => rayleighStats(sigma, thresholdR), [sigma, thresholdR]);

  // Shaded outage region r in [0, min(thresholdR, rMax)]
  const outageRegion = useMemo(() => {
    const limit = Math.min(thresholdR, rMax);
    const xs: number[] = [];
    const ys: number[] = [];
    const steps = 80;
    for (let i = 0; i <= steps; i++) {
      const r = (limit * i) / steps;
      xs.push(r);
      ys.push(rayleighPDF(r, sigma));
    }
    return { xs, ys };
  }, [thresholdR, rMax, sigma]);

  const pdfData: Plotly.Data[] = useMemo(() => {
    const traces: Plotly.Data[] = [
      {
        x: outageRegion.xs,
        y: outageRegion.ys,
        type: 'scatter',
        mode: 'lines',
        name: `Outage P(R ≤ ${thresholdR.toFixed(2)}) = ${(stats.outageProbability * 100).toFixed(2)}%`,
        line: { color: 'rgba(37, 99, 235, 0)', width: 0 },
        fill: 'tozeroy',
        fillcolor: 'rgba(37, 99, 235, 0.22)',
        hoverinfo: 'skip',
      },
      {
        x: curve.rValues,
        y: curve.rayleighPdf,
        type: 'scatter',
        mode: 'lines',
        name: `Rayleigh PDF (σ = ${sigma.toFixed(2)} V)`,
        line: { color: '#2563EB', width: 3 },
        hovertemplate: 'r = %{x:.3f} V<br>f_R(r) = %{y:.5f} V⁻¹<extra></extra>',
      },
      {
        x: [stats.mode, stats.mean, stats.rms],
        y: [
          rayleighPDF(stats.mode, sigma),
          rayleighPDF(stats.mean, sigma),
          rayleighPDF(stats.rms, sigma),
        ],
        type: 'scatter',
        mode: 'text+markers',
        name: 'Key Landmarks',
        text: ['Mode (σ)', 'Mean', 'RMS'],
        textposition: 'top center',
        marker: { color: ['#1D4ED8', '#0284C7', '#0F172A'], size: 8 },
        hovertemplate: '%{text}: r = %{x:.3f} V, f(r) = %{y:.4f}<extra></extra>',
      },
    ];

    if (showFamily) {
      const refSigmas = [0.5, 1.0, 1.5].filter((s) => Math.abs(s - sigma) > 0.08);
      refSigmas.forEach((s) => {
        const refY = curve.rValues.map((r) => rayleighPDF(r, s));
        traces.push({
          x: curve.rValues,
          y: refY,
          type: 'scatter',
          mode: 'lines',
          name: `Ref σ = ${s.toFixed(1)} V`,
          line: { color: '#93C5FD', width: 1.5, dash: 'dash' },
          hovertemplate: `σ=${s.toFixed(1)}: f(%{x:.2f}) = %{y:.4f}<extra></extra>`,
        });
      });
    }
    return traces;
  }, [curve, outageRegion, thresholdR, stats, sigma, showFamily]);

  const cdfData: Plotly.Data[] = useMemo(() => {
    const traces: Plotly.Data[] = [
      {
        x: curve.rValues,
        y: curve.rayleighCdf,
        type: 'scatter',
        mode: 'lines',
        name: `Rayleigh CDF (σ = ${sigma.toFixed(2)} V)`,
        line: { color: '#2563EB', width: 3 },
        hovertemplate: 'r = %{x:.3f} V<br>F_R(r) = %{y:.5f}<extra></extra>',
      },
      {
        x: [thresholdR],
        y: [rayleighCDF(thresholdR, sigma)],
        type: 'scatter',
        mode: 'markers',
        name: `F(${thresholdR.toFixed(2)}) = ${stats.outageProbability.toFixed(4)}`,
        marker: { color: '#1E40AF', size: 10, line: { color: '#FFFFFF', width: 2 } },
      },
    ];

    if (showFamily) {
      const refSigmas = [0.5, 1.0, 1.5].filter((s) => Math.abs(s - sigma) > 0.08);
      refSigmas.forEach((s) => {
        traces.push({
          x: curve.rValues,
          y: curve.rValues.map((r) => rayleighCDF(r, s)),
          type: 'scatter',
          mode: 'lines',
          name: `Ref σ = ${s.toFixed(1)} V`,
          line: { color: '#93C5FD', width: 1.5, dash: 'dash' },
          hovertemplate: `σ=${s.toFixed(1)}: F(%{x:.2f}) = %{y:.4f}<extra></extra>`,
        });
      });
    }
    return traces;
  }, [curve, sigma, thresholdR, stats.outageProbability, showFamily]);

  return (
    <div className="space-y-6">
      <ParameterDeck
        sigma={sigma}
        onSigmaChange={onSigmaChange}
        kLinear={0}
        onKLinearChange={() => {}}
        thresholdR={thresholdR}
        onThresholdRChange={onThresholdRChange}
        showKControl={false}
        onReset={onReset}
      />

      <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 rounded-lg px-4 py-3">
        <div className="flex flex-wrap items-center gap-6 text-sm text-slate-700">
          <div>
            <span className="text-xs text-slate-500 block">Rayleigh PDF Formula</span>
            <MathFormula tex="f_R(r) = \frac{r}{\sigma^2}\exp\!\left(-\frac{r^2}{2\sigma^2}\right)" />
          </div>
          <div>
            <span className="text-xs text-slate-500 block">Rayleigh CDF Formula</span>
            <MathFormula tex="F_R(r) = 1 - \exp\!\left(-\frac{r^2}{2\sigma^2}\right)" />
          </div>
        </div>
        <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={showFamily}
            onChange={(e) => setShowFamily(e.target.checked)}
            className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
          />
          Overlay reference σ curves (0.5, 1.0, 1.5 V)
        </label>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatMetricCard
          label="Mean Envelope E[r]"
          value={formatSci(stats.mean, 4)}
          unit="V"
          accent="rayleigh"
          detail="σ · √(π / 2) ≈ 1.2533 σ"
        />
        <StatMetricCard
          label="RMS Amplitude r_rms"
          value={formatSci(stats.rms, 4)}
          unit="V"
          accent="rayleigh"
          detail={`Mean Square Power Ω = ${formatSci(stats.meanSquarePower, 4)} V²`}
        />
        <StatMetricCard
          label="Variance Var(r)"
          value={formatSci(stats.variance, 4)}
          unit="V²"
          accent="rayleigh"
          detail={`Std Dev = ${formatSci(stats.stdDev, 4)} V · Mode = ${formatSci(stats.mode, 3)} V`}
        />
        <StatMetricCard
          label={`Outage P(R ≤ ${thresholdR.toFixed(2)} V)`}
          value={`${(stats.outageProbability * 100).toFixed(3)}%`}
          accent="rayleigh"
          detail={`Fade margin: ${Number.isFinite(stats.fadeMarginDb) ? stats.fadeMarginDb.toFixed(2) : '∞'} dB`}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white border border-slate-200 rounded-lg p-3">
          <PlotlyChart
            data={pdfData}
            layout={{
              title: { text: 'Rayleigh Probability Density Function (PDF)', font: { size: 14, color: '#0F172A' }, x: 0.02 },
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
              title: { text: 'Rayleigh Cumulative Distribution Function (CDF)', font: { size: 14, color: '#0F172A' }, x: 0.02 },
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
        <h3 className="text-sm font-semibold text-slate-900 mb-2">Physical Interpretation — NLOS Multipath Channel</h3>
        <p className="text-sm text-slate-600 leading-relaxed">
          In a Rayleigh fading channel, no direct Line-of-Sight (LOS) signal reaches the receiver. Instead, the received
          wave is the vector sum of numerous independently scattered multipath waves, making the in-phase and quadrature
          components zero-mean Gaussian random variables with equal variance <span className="font-mono">σ² = {(sigma * sigma).toFixed(4)} V²</span>.
          Increasing <span className="font-mono">σ</span> spreads the envelope across higher amplitudes and lowers the peak density
          (<span className="font-mono">{formatSci(stats.peakPdf, 4)} V⁻¹</span> at <span className="font-mono">r = σ = {sigma.toFixed(2)} V</span>).
        </p>
      </div>
    </div>
  );
}
