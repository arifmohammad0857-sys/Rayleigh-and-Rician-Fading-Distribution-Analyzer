import type Plotly from 'plotly.js';
import { useMemo, useState } from 'react';
import { ParameterDeck } from '../components/ParameterDeck';
import { PlotlyChart } from '../components/PlotlyChart';
import { StatMetricCard } from '../components/StatMetricCard';
import {
  formatSci,
  generateDistributionCurve,
  kLinearToDb,
  rayleighStats,
  ricianStats,
} from '../utils/fadingMath';

interface ComparisonViewProps {
  sigma: number;
  onSigmaChange: (sigma: number) => void;
  kLinear: number;
  onKLinearChange: (k: number) => void;
  thresholdR: number;
  onThresholdRChange: (r: number) => void;
  onReset: () => void;
}

type ViewMode = 'split' | 'pdf' | 'cdf';

export function ComparisonView({
  sigma,
  onSigmaChange,
  kLinear,
  onKLinearChange,
  thresholdR,
  onThresholdRChange,
  onReset,
}: ComparisonViewProps) {
  const [viewMode, setViewMode] = useState<ViewMode>('split');
  const curve = useMemo(() => generateDistributionCurve(sigma, kLinear, undefined, 280), [sigma, kLinear]);
  const rayStats = useMemo(() => rayleighStats(sigma, thresholdR), [sigma, thresholdR]);
  const ricStats = useMemo(() => ricianStats(sigma, kLinear, thresholdR), [sigma, kLinear, thresholdR]);

  const pdfTraces: Plotly.Data[] = useMemo(
    () => [
      {
        x: curve.rValues,
        y: curve.rayleighPdf,
        type: 'scatter',
        mode: 'lines',
        name: `Rayleigh PDF (K = 0, σ = ${sigma.toFixed(2)})`,
        line: { color: '#2563EB', width: 3 },
        hovertemplate: 'r = %{x:.3f} V<br>Rayleigh f(r) = %{y:.5f}<extra></extra>',
      },
      {
        x: curve.rValues,
        y: curve.ricianPdf,
        type: 'scatter',
        mode: 'lines',
        name: `Rician PDF (K = ${kLinear.toFixed(2)}, σ = ${sigma.toFixed(2)})`,
        line: { color: '#EA580C', width: 3, dash: kLinear === 0 ? 'dot' : 'solid' },
        hovertemplate: 'r = %{x:.3f} V<br>Rician f(r) = %{y:.5f}<extra></extra>',
      },
      {
        x: [thresholdR, thresholdR],
        y: [0, Math.max(rayStats.peakPdf, ricStats.peakPdf) * 1.08],
        type: 'scatter',
        mode: 'lines',
        name: `r_th = ${thresholdR.toFixed(2)} V`,
        line: { color: '#64748B', width: 1.5, dash: 'dash' },
        hoverinfo: 'skip',
      },
    ],
    [curve, sigma, kLinear, thresholdR, rayStats.peakPdf, ricStats.peakPdf]
  );

  const cdfTraces: Plotly.Data[] = useMemo(
    () => [
      {
        x: curve.rValues,
        y: curve.rayleighCdf,
        type: 'scatter',
        mode: 'lines',
        name: `Rayleigh CDF (NLOS)`,
        line: { color: '#2563EB', width: 3 },
        hovertemplate: 'r = %{x:.3f} V<br>Rayleigh F(r) = %{y:.5f}<extra></extra>',
      },
      {
        x: curve.rValues,
        y: curve.ricianCdf,
        type: 'scatter',
        mode: 'lines',
        name: `Rician CDF (K = ${kLinear.toFixed(2)})`,
        line: { color: '#EA580C', width: 3, dash: kLinear === 0 ? 'dot' : 'solid' },
        hovertemplate: 'r = %{x:.3f} V<br>Rician F(r) = %{y:.5f}<extra></extra>',
      },
      {
        x: [thresholdR, thresholdR],
        y: [rayStats.outageProbability, ricStats.outageProbability],
        type: 'scatter',
        mode: 'markers',
        name: 'Outage at r_th',
        marker: { color: ['#2563EB', '#EA580C'], size: 9, line: { color: '#FFFFFF', width: 1.5 } },
      },
    ],
    [curve, kLinear, thresholdR, rayStats.outageProbability, ricStats.outageProbability]
  );

  const outageReductionFactor =
    ricStats.outageProbability > 1e-12 ? rayStats.outageProbability / ricStats.outageProbability : Infinity;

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

      <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 rounded-lg px-4 py-3">
        <div className="text-xs text-slate-600">
          <span className="font-semibold text-slate-900">View Mode:</span> Separate or synchronized overlay of{' '}
          <span className="font-medium text-blue-700">Rayleigh (Blue)</span> and{' '}
          <span className="font-medium text-orange-700">Rician (Orange)</span>
        </div>
        <div className="inline-flex bg-slate-100 p-1 rounded-lg">
          {[
            { id: 'split', label: 'PDF & CDF Side-by-Side' },
            { id: 'pdf', label: 'PDF Only' },
            { id: 'cdf', label: 'CDF Only' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setViewMode(tab.id as ViewMode)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                viewMode === tab.id ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatMetricCard
          label="Mean Shift (Δμ)"
          value={`+${formatSci(ricStats.mean - rayStats.mean, 4)}`}
          unit="V"
          accent="rician"
          detail={`Rayleigh ${formatSci(rayStats.mean, 3)} V → Rician ${formatSci(ricStats.mean, 3)} V`}
        />
        <StatMetricCard
          label="RMS Gain (Rician / Rayleigh)"
          value={`${(ricStats.rms / rayStats.rms).toFixed(3)}×`}
          unit={`(${(20 * Math.log10(ricStats.rms / rayStats.rms)).toFixed(2)} dB)`}
          accent="neutral"
          detail={`√(1 + K) = √(1 + ${kLinear.toFixed(2)})`}
        />
        <StatMetricCard
          label={`Outage at r_th = ${thresholdR.toFixed(2)} V`}
          value={`${(rayStats.outageProbability * 100).toFixed(2)}% → ${(ricStats.outageProbability * 100).toFixed(2)}%`}
          accent="rayleigh"
          detail={
            kLinear === 0
              ? 'Identical outage (K = 0)'
              : Number.isFinite(outageReductionFactor)
                ? `Rician lowers outage by ${outageReductionFactor.toFixed(2)}×`
                : 'Rician deep-fade probability near 0%'
          }
        />
        <StatMetricCard
          label="Dispersion Ratio (σ_ric / μ_ric)"
          value={(ricStats.stdDev / ricStats.mean).toFixed(4)}
          accent="neutral"
          detail={`Rayleigh CoV = ${(rayStats.stdDev / rayStats.mean).toFixed(4)} (constant 0.5227)`}
        />
      </div>

      <div className={`grid gap-5 ${viewMode === 'split' ? 'grid-cols-1 lg:grid-cols-2' : 'grid-cols-1'}`}>
        {(viewMode === 'split' || viewMode === 'pdf') && (
          <div className="bg-white border border-slate-200 rounded-lg p-3">
            <PlotlyChart
              data={pdfTraces}
              layout={{
                title: { text: 'PDF Comparison: Rayleigh vs Rician', font: { size: 14, color: '#0F172A' }, x: 0.02 },
                margin: { l: 58, r: 20, t: 42, b: 56 },
                xaxis: { title: { text: 'Signal Amplitude r (V)', font: { size: 12 } }, gridcolor: '#E2E8F0' },
                yaxis: { title: { text: 'Probability Density f_R(r) (V⁻¹)', font: { size: 12 } }, gridcolor: '#E2E8F0', rangemode: 'tozero' },
                legend: { orientation: 'h', y: -0.24, x: 0, font: { size: 11 } },
              }}
              className={viewMode === 'split' ? 'w-full h-[400px]' : 'w-full h-[480px]'}
            />
          </div>
        )}

        {(viewMode === 'split' || viewMode === 'cdf') && (
          <div className="bg-white border border-slate-200 rounded-lg p-3">
            <PlotlyChart
              data={cdfTraces}
              layout={{
                title: { text: 'CDF Comparison: Outage Probability P(R ≤ r)', font: { size: 14, color: '#0F172A' }, x: 0.02 },
                margin: { l: 58, r: 20, t: 42, b: 56 },
                xaxis: { title: { text: 'Fade Threshold r (V)', font: { size: 12 } }, gridcolor: '#E2E8F0' },
                yaxis: { title: { text: 'Cumulative Probability F_R(r)', font: { size: 12 } }, gridcolor: '#E2E8F0', range: [0, 1.04] },
                legend: { orientation: 'h', y: -0.24, x: 0, font: { size: 11 } },
              }}
              className={viewMode === 'split' ? 'w-full h-[400px]' : 'w-full h-[480px]'}
            />
          </div>
        )}
      </div>

      {/* Clear engineering explanation of differences */}
      <div className="bg-white border border-slate-200 rounded-lg p-5">
        <h3 className="text-sm font-semibold text-slate-900 mb-3">
          Analytical Differences (Active Regime: K = {kLinear.toFixed(2)} /{' '}
          {kLinear === 0 ? '-∞ dB' : `${kLinearToDb(kLinear).toFixed(2)} dB`})
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 text-sm text-slate-600">
          <div>
            <div className="font-semibold text-blue-700 mb-1">1. Deep-Fade Behavior (Left Tail)</div>
            <p className="leading-relaxed">
              Rayleigh fading exhibits a much heavier left tail near <span className="font-mono">r → 0</span> because
              destructive interference of NLOS paths frequently cancels the signal. In Rician channels with{' '}
              <span className="font-mono">K &gt; 0</span>, the steady LOS component prevents complete cancellation.
            </p>
          </div>
          <div>
            <div className="font-semibold text-orange-700 mb-1">2. Distribution Shape & Symmetry</div>
            <p className="leading-relaxed">
              Rayleigh is always positively skewed with fixed Coefficient of Variation{' '}
              <span className="font-mono">0.5227</span>. Rician narrows around <span className="font-mono">A = {ricStats.losAmplitude.toFixed(2)} V</span> as{' '}
              <span className="font-mono">K</span> grows, reducing relative signal fluctuation to{' '}
              <span className="font-mono">{(ricStats.stdDev / ricStats.mean).toFixed(4)}</span>.
            </p>
          </div>
          <div>
            <div className="font-semibold text-slate-800 mb-1">3. Link Budget & Reliability</div>
            <p className="leading-relaxed">
              At threshold <span className="font-mono">r_th = {thresholdR.toFixed(2)} V</span>, Rayleigh outage probability is{' '}
              <span className="font-mono">{(rayStats.outageProbability * 100).toFixed(2)}%</span> compared to Rician{' '}
              <span className="font-mono">{(ricStats.outageProbability * 100).toFixed(2)}%</span>—requiring less fade margin for the same BER target.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
