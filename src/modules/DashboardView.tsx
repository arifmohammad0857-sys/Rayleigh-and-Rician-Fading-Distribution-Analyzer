import { ArrowRight, BookOpen, Calculator, FileText, Grid3X3, Table2 } from 'lucide-react';
import type Plotly from 'plotly.js';
import { useMemo } from 'react';
import { ParameterDeck } from '../components/ParameterDeck';
import { PlotlyChart } from '../components/PlotlyChart';
import { StatMetricCard } from '../components/StatMetricCard';
import type { ModuleId } from '../types/fading';
import {
  formatSci,
  generateDistributionCurve,
  kLinearToDb,
  rayleighCDF,
  rayleighPDF,
  rayleighStats,
  ricianCDF,
  ricianPDF,
  ricianStats,
} from '../utils/fadingMath';

interface DashboardViewProps {
  sigma: number;
  onSigmaChange: (sigma: number) => void;
  kLinear: number;
  onKLinearChange: (k: number) => void;
  thresholdR: number;
  onThresholdRChange: (r: number) => void;
  onReset: () => void;
  onNavigate: (moduleId: ModuleId) => void;
}

export function DashboardView({
  sigma,
  onSigmaChange,
  kLinear,
  onKLinearChange,
  thresholdR,
  onThresholdRChange,
  onReset,
  onNavigate,
}: DashboardViewProps) {
  const curve = useMemo(() => generateDistributionCurve(sigma, kLinear), [sigma, kLinear]);
  const rayStats = useMemo(() => rayleighStats(sigma, thresholdR), [sigma, thresholdR]);
  const ricStats = useMemo(() => ricianStats(sigma, kLinear, thresholdR), [sigma, kLinear, thresholdR]);

  const pdfData: Plotly.Data[] = useMemo(
    () => [
      {
        x: curve.rValues,
        y: curve.rayleighPdf,
        type: 'scatter',
        mode: 'lines',
        name: `Rayleigh (σ=${sigma.toFixed(2)})`,
        line: { color: '#2563EB', width: 2.5 },
        fill: 'tozeroy',
        fillcolor: 'rgba(37, 99, 235, 0.08)',
        hovertemplate: 'r = %{x:.3f} V<br>f_Ray(r) = %{y:.4f}<extra></extra>',
      },
      {
        x: curve.rValues,
        y: curve.ricianPdf,
        type: 'scatter',
        mode: 'lines',
        name: `Rician (K=${kLinear.toFixed(2)}, σ=${sigma.toFixed(2)})`,
        line: { color: '#EA580C', width: 2.5, dash: kLinear === 0 ? 'dot' : 'solid' },
        fill: 'tozeroy',
        fillcolor: 'rgba(234, 88, 12, 0.08)',
        hovertemplate: 'r = %{x:.3f} V<br>f_Rice(r) = %{y:.4f}<extra></extra>',
      },
      {
        x: [thresholdR, thresholdR],
        y: [0, Math.max(rayStats.peakPdf, ricStats.peakPdf) * 1.05],
        type: 'scatter',
        mode: 'lines',
        name: `Threshold r_th = ${thresholdR.toFixed(2)} V`,
        line: { color: '#475569', width: 1.5, dash: 'dash' },
        hoverinfo: 'skip',
      },
    ],
    [curve, sigma, kLinear, thresholdR, rayStats.peakPdf, ricStats.peakPdf]
  );

  const cdfData: Plotly.Data[] = useMemo(
    () => [
      {
        x: curve.rValues,
        y: curve.rayleighCdf,
        type: 'scatter',
        mode: 'lines',
        name: 'Rayleigh CDF F(r)',
        line: { color: '#2563EB', width: 2.5 },
        hovertemplate: 'r = %{x:.3f} V<br>F_Ray(r) = %{y:.4f}<extra></extra>',
      },
      {
        x: curve.rValues,
        y: curve.ricianCdf,
        type: 'scatter',
        mode: 'lines',
        name: `Rician CDF F(r) (K=${kLinear.toFixed(2)})`,
        line: { color: '#EA580C', width: 2.5, dash: kLinear === 0 ? 'dot' : 'solid' },
        hovertemplate: 'r = %{x:.3f} V<br>F_Rice(r) = %{y:.4f}<extra></extra>',
      },
      {
        x: [thresholdR, thresholdR],
        y: [rayleighCDF(thresholdR, sigma), ricianCDF(thresholdR, sigma, kLinear)],
        type: 'scatter',
        mode: 'markers',
        name: 'Threshold Outage',
        marker: { color: ['#2563EB', '#EA580C'], size: 9, line: { color: '#FFFFFF', width: 1.5 } },
        hovertemplate: 'P(R ≤ %{x:.2f} V) = %{y:.4f}<extra></extra>',
      },
    ],
    [curve, kLinear, thresholdR, sigma]
  );

  const pdfLayout: Partial<Plotly.Layout> = useMemo(
    () => ({
      title: { text: 'Probability Density Function (PDF)', font: { size: 14, color: '#0F172A' }, x: 0.02 },
      margin: { l: 58, r: 20, t: 42, b: 48 },
      xaxis: {
        title: { text: 'Signal Envelope Amplitude r (V)', font: { size: 12 } },
        gridcolor: '#E2E8F0',
        zerolinecolor: '#CBD5E1',
      },
      yaxis: {
        title: { text: 'Probability Density f_R(r) (V⁻¹)', font: { size: 12 } },
        gridcolor: '#E2E8F0',
        zerolinecolor: '#CBD5E1',
        rangemode: 'tozero',
      },
      legend: { orientation: 'h', y: -0.22, x: 0, font: { size: 11 } },
    }),
    []
  );

  const cdfLayout: Partial<Plotly.Layout> = useMemo(
    () => ({
      title: { text: 'Cumulative Distribution Function (CDF)', font: { size: 14, color: '#0F172A' }, x: 0.02 },
      margin: { l: 58, r: 20, t: 42, b: 48 },
      xaxis: {
        title: { text: 'Fade Threshold Amplitude r (V)', font: { size: 12 } },
        gridcolor: '#E2E8F0',
        zerolinecolor: '#CBD5E1',
      },
      yaxis: {
        title: { text: 'Outage Probability F_R(r) = P(R ≤ r)', font: { size: 12 } },
        gridcolor: '#E2E8F0',
        zerolinecolor: '#CBD5E1',
        range: [0, 1.04],
      },
      legend: { orientation: 'h', y: -0.22, x: 0, font: { size: 11 } },
    }),
    []
  );

  const quickModules: { id: ModuleId; title: string; desc: string; icon: typeof Grid3X3 }[] = [
    {
      id: 'graph-paper',
      title: 'Engineering Graph Paper',
      desc: 'Plot manual points on millimeter grid with zoom & PNG export.',
      icon: Grid3X3,
    },
    {
      id: 'calculator',
      title: 'Point Fading Calculator',
      desc: 'Evaluate exact PDF, CDF & fade depth for (r, σ, K).',
      icon: Calculator,
    },
    {
      id: 'tables',
      title: 'Numerical Tables',
      desc: 'Inspect multi-K reference tables and export CSV.',
      icon: Table2,
    },
    {
      id: 'report',
      title: 'Practical PDF Report',
      desc: 'Generate a lab report with formulas, tables & graphs.',
      icon: FileText,
    },
    {
      id: 'learning',
      title: 'Theory & Viva Prep',
      desc: 'LOS/NLOS physics, K-factor rules & 12 viva Q&As.',
      icon: BookOpen,
    },
  ];

  const atRRayPdf = rayleighPDF(thresholdR, sigma);
  const atRRicPdf = ricianPDF(thresholdR, sigma, kLinear);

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

      {/* 4-column Fading Statistics Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatMetricCard
          label="Rayleigh Mean / RMS"
          value={`${formatSci(rayStats.mean, 3)} / ${formatSci(rayStats.rms, 3)}`}
          unit="V"
          accent="rayleigh"
          detail={`Var = ${formatSci(rayStats.variance, 4)} V² · Mode = ${formatSci(rayStats.mode, 3)} V`}
        />
        <StatMetricCard
          label="Rician Mean / RMS"
          value={`${formatSci(ricStats.mean, 3)} / ${formatSci(ricStats.rms, 3)}`}
          unit="V"
          accent="rician"
          detail={`Var = ${formatSci(ricStats.variance, 4)} V² · LOS A = ${formatSci(ricStats.losAmplitude, 3)} V`}
        />
        <StatMetricCard
          label={`Outage P(R ≤ ${thresholdR.toFixed(2)} V)`}
          value={`${(rayStats.outageProbability * 100).toFixed(2)}% vs ${(ricStats.outageProbability * 100).toFixed(2)}%`}
          accent="neutral"
          detail={`PDF(r_th): ${formatSci(atRRayPdf, 4)} (Ray) · ${formatSci(atRRicPdf, 4)} (Ric)`}
        />
        <StatMetricCard
          label="Channel Regime (K-Factor)"
          value={kLinear === 0 ? '0.00' : formatSci(kLinear, 2)}
          unit={kLinear === 0 ? '(-∞ dB)' : `(${kLinearToDb(kLinear).toFixed(2)} dB)`}
          accent={kLinear === 0 ? 'rayleigh' : 'rician'}
          detail={
            kLinear === 0
              ? 'Pure NLOS multipath — Rician equals Rayleigh exactly'
              : kLinear < 3
                ? 'Weak/Moderate LOS — reduced deep fades vs Rayleigh'
                : 'Dominant LOS — narrow envelope distribution near A'
          }
        />
      </div>

      {/* Synchronized PDF & CDF Graphs */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white border border-slate-200 rounded-lg p-3">
          <PlotlyChart data={pdfData} layout={pdfLayout} className="w-full h-[380px]" />
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-3">
          <PlotlyChart data={cdfData} layout={cdfLayout} className="w-full h-[380px]" />
        </div>
      </div>

      {/* Quick Navigation Strip to Specialized Tools */}
      <div className="bg-white border border-slate-200 rounded-lg p-5">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Engineering Workbench Modules</h3>
            <p className="text-xs text-slate-500">
              All parameters (σ = {sigma.toFixed(2)} V, K = {kLinear.toFixed(2)}, r_th = {thresholdR.toFixed(2)} V) stay synchronized across tools.
            </p>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {quickModules.map((mod) => {
            const Icon = mod.icon;
            return (
              <button
                key={mod.id}
                type="button"
                onClick={() => onNavigate(mod.id)}
                className="group text-left p-3.5 rounded-lg border border-slate-200 hover:border-blue-300 hover:bg-slate-50/80 transition-colors flex flex-col justify-between gap-2 cursor-pointer"
              >
                <div className="flex items-center justify-between">
                  <Icon className="w-4 h-4 text-slate-600 group-hover:text-blue-600 transition-colors" />
                  <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-blue-600 group-hover:translate-x-0.5 transition-all" />
                </div>
                <div>
                  <div className="text-xs font-semibold text-slate-900">{mod.title}</div>
                  <div className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">{mod.desc}</div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
