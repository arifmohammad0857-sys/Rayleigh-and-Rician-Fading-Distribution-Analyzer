import { Download, Maximize2, Move, Plus, RotateCcw, Trash2, ZoomIn, ZoomOut } from 'lucide-react';
import type Plotly from 'plotly.js';
import { useMemo, useRef, useState } from 'react';
import { PlotlyChart, type PlotlyChartHandle } from '../components/PlotlyChart';
import type { ManualGraphPoint } from '../types/fading';
import {
  computeRecommendedRMax,
  formatSci,
  generateDistributionCurve,
  rayleighCDF,
  rayleighPDF,
  ricianCDF,
  ricianPDF,
} from '../utils/fadingMath';

interface GraphPaperViewProps {
  sigma: number;
  kLinear: number;
}

type PaperTheme = 'engineering-mint' | 'blueprint-slate';

export function GraphPaperView({ sigma, kLinear }: GraphPaperViewProps) {
  const chartRef = useRef<PlotlyChartHandle | null>(null);

  const [plotMode, setPlotMode] = useState<'pdf' | 'cdf' | 'both'>('pdf');
  const [showRayleigh, setShowRayleigh] = useState(true);
  const [showRician, setShowRician] = useState(true);
  const [showAutoMarkers, setShowAutoMarkers] = useState(true);
  const [markerStep, setMarkerStep] = useState(0.5);
  const [paperTheme, setPaperTheme] = useState<PaperTheme>('engineering-mint');
  const [dragMode, setDragMode] = useState<'zoom' | 'pan'>('zoom');
  const [clickToPlot, setClickToPlot] = useState(false);

  const [manualPoints, setManualPoints] = useState<ManualGraphPoint[]>([
    {
      id: 'sample-1',
      r: 1.0,
      y: Number(rayleighPDF(1.0, sigma).toFixed(4)),
      series: 'measured',
      label: 'Lab Sample P1',
    },
  ]);

  const [inputR, setInputR] = useState('1.5');
  const [inputY, setInputY] = useState('0.35');
  const [inputLabel, setInputLabel] = useState('Test Point');
  const [formError, setFormError] = useState<string | null>(null);
  const [exportStatus, setExportStatus] = useState<string | null>(null);

  const rMax = useMemo(() => computeRecommendedRMax(sigma, kLinear), [sigma, kLinear]);
  const [xRange, setXRange] = useState<[number, number] | null>(null);
  const [yRange, setYRange] = useState<[number, number] | null>(null);

  const curve = useMemo(() => generateDistributionCurve(sigma, kLinear, rMax, 280), [sigma, kLinear, rMax]);

  // Discrete sample points along curves at markerStep intervals
  const sampleGrid = useMemo(() => {
    const xs: number[] = [];
    const safeStep = Math.max(0.1, Math.min(2, markerStep));
    for (let r = 0; r <= rMax + 1e-9; r += safeStep) {
      xs.push(Number(r.toFixed(3)));
    }
    return {
      xs,
      rayPdf: xs.map((r) => rayleighPDF(r, sigma)),
      rayCdf: xs.map((r) => rayleighCDF(r, sigma)),
      ricPdf: xs.map((r) => ricianPDF(r, sigma, kLinear)),
      ricCdf: xs.map((r) => ricianCDF(r, sigma, kLinear)),
    };
  }, [rMax, markerStep, sigma, kLinear]);

  const traces: Plotly.Data[] = useMemo(() => {
    const list: Plotly.Data[] = [];

    if (showRayleigh && (plotMode === 'pdf' || plotMode === 'both')) {
      list.push({
        x: curve.rValues,
        y: curve.rayleighPdf,
        type: 'scatter',
        mode: 'lines',
        name: `Rayleigh PDF (σ=${sigma.toFixed(2)})`,
        line: { color: '#2563EB', width: 2.5 },
      });
      if (showAutoMarkers) {
        list.push({
          x: sampleGrid.xs,
          y: sampleGrid.rayPdf,
          type: 'scatter',
          mode: 'markers',
          name: 'Rayleigh PDF Grid Pts',
          marker: { color: '#2563EB', symbol: 'circle', size: 7, line: { color: '#FFFFFF', width: 1 } },
        });
      }
    }

    if (showRayleigh && (plotMode === 'cdf' || plotMode === 'both')) {
      list.push({
        x: curve.rValues,
        y: curve.rayleighCdf,
        type: 'scatter',
        mode: 'lines',
        name: 'Rayleigh CDF',
        line: { color: '#1D4ED8', width: 2.2, dash: plotMode === 'both' ? 'dash' : 'solid' },
      });
      if (showAutoMarkers && plotMode === 'cdf') {
        list.push({
          x: sampleGrid.xs,
          y: sampleGrid.rayCdf,
          type: 'scatter',
          mode: 'markers',
          name: 'Rayleigh CDF Grid Pts',
          marker: { color: '#1D4ED8', symbol: 'square', size: 6 },
        });
      }
    }

    if (showRician && (plotMode === 'pdf' || plotMode === 'both')) {
      list.push({
        x: curve.rValues,
        y: curve.ricianPdf,
        type: 'scatter',
        mode: 'lines',
        name: `Rician PDF (K=${kLinear.toFixed(2)})`,
        line: { color: '#EA580C', width: 2.5 },
      });
      if (showAutoMarkers) {
        list.push({
          x: sampleGrid.xs,
          y: sampleGrid.ricPdf,
          type: 'scatter',
          mode: 'markers',
          name: 'Rician PDF Grid Pts',
          marker: { color: '#EA580C', symbol: 'diamond', size: 7, line: { color: '#FFFFFF', width: 1 } },
        });
      }
    }

    if (showRician && (plotMode === 'cdf' || plotMode === 'both')) {
      list.push({
        x: curve.rValues,
        y: curve.ricianCdf,
        type: 'scatter',
        mode: 'lines',
        name: `Rician CDF (K=${kLinear.toFixed(2)})`,
        line: { color: '#C2410C', width: 2.2, dash: plotMode === 'both' ? 'dash' : 'solid' },
      });
      if (showAutoMarkers && plotMode === 'cdf') {
        list.push({
          x: sampleGrid.xs,
          y: sampleGrid.ricCdf,
          type: 'scatter',
          mode: 'markers',
          name: 'Rician CDF Grid Pts',
          marker: { color: '#C2410C', symbol: 'triangle-up', size: 7 },
        });
      }
    }

    if (manualPoints.length > 0) {
      list.push({
        x: manualPoints.map((p) => p.r),
        y: manualPoints.map((p) => p.y),
        text: manualPoints.map((p) => p.label),
        type: 'scatter',
        mode: 'text+markers',
        textposition: 'top right',
        textfont: { size: 11, color: '#0F172A', family: '"IBM Plex Mono", monospace' },
        name: 'Manual Plotted Points',
        marker: {
          color: '#0F172A',
          symbol: 'cross-thin',
          size: 12,
          line: { color: '#0F172A', width: 2.2 },
        },
        hovertemplate: '%{text}<br>(r=%{x:.4f}, y=%{y:.4f})<extra></extra>',
      });
    }

    return list;
  }, [curve, sampleGrid, showRayleigh, showRician, showAutoMarkers, plotMode, sigma, kLinear, manualPoints]);

  const maxPdfY = useMemo(() => {
    const m1 = Math.max(...curve.rayleighPdf, 0.1);
    const m2 = Math.max(...curve.ricianPdf, 0.1);
    return Math.max(m1, m2, plotMode === 'cdf' || plotMode === 'both' ? 1.05 : 0.5) * 1.15;
  }, [curve, plotMode]);

  const activeXRange = xRange ?? [0, rMax];
  const activeYRange = yRange ?? [0, plotMode === 'cdf' ? 1.05 : maxPdfY];

  const themeColors =
    paperTheme === 'engineering-mint'
      ? {
          bg: '#FCFDF9',
          majorGrid: '#86B89B',
          minorGrid: '#D9EDE1',
          axis: '#14532D',
        }
      : {
          bg: '#FFFFFF',
          majorGrid: '#94A3B8',
          minorGrid: '#E2E8F0',
          axis: '#0F172A',
        };

  const layout: Partial<Plotly.Layout> = useMemo(
    () => ({
      title: {
        text: `Engineering Graph Paper — ${plotMode.toUpperCase()} Plot (σ = ${sigma.toFixed(2)} V, K = ${kLinear.toFixed(2)})`,
        font: { size: 14, color: '#0F172A' },
        x: 0.02,
      },
      paper_bgcolor: '#FFFFFF',
      plot_bgcolor: themeColors.bg,
      dragmode: dragMode,
      margin: { l: 64, r: 28, t: 48, b: 64 },
      xaxis: {
        title: { text: 'Signal Envelope Amplitude r (V)', font: { size: 12, color: '#0F172A' } },
        range: activeXRange,
        showline: true,
        linecolor: themeColors.axis,
        linewidth: 1.5,
        mirror: true,
        zeroline: true,
        zerolinecolor: themeColors.axis,
        zerolinewidth: 2,
        showgrid: true,
        gridcolor: themeColors.majorGrid,
        gridwidth: 1.2,
        dtick: Math.max(0.5, Math.ceil((activeXRange[1] - activeXRange[0]) / 10 * 2) / 2),
        minor: {
          showgrid: true,
          gridcolor: themeColors.minorGrid,
          gridwidth: 0.7,
          nticks: 5,
          ticks: 'inside',
          ticklen: 3,
        },
        ticks: 'outside',
      },
      yaxis: {
        title: {
          text: plotMode === 'cdf' ? 'Cumulative Probability F_R(r)' : 'Density / Probability',
          font: { size: 12, color: '#0F172A' },
        },
        range: activeYRange,
        showline: true,
        linecolor: themeColors.axis,
        linewidth: 1.5,
        mirror: true,
        zeroline: true,
        zerolinecolor: themeColors.axis,
        zerolinewidth: 2,
        showgrid: true,
        gridcolor: themeColors.majorGrid,
        gridwidth: 1.2,
        minor: {
          showgrid: true,
          gridcolor: themeColors.minorGrid,
          gridwidth: 0.7,
          nticks: 5,
          ticks: 'inside',
          ticklen: 3,
        },
        ticks: 'outside',
      },
      legend: {
        orientation: 'h',
        y: -0.2,
        x: 0,
        bgcolor: 'rgba(255,255,255,0.9)',
        bordercolor: '#E2E8F0',
        borderwidth: 1,
        font: { size: 11 },
      },
    }),
    [plotMode, sigma, kLinear, themeColors, dragMode, activeXRange, activeYRange]
  );

  const handleZoom = (factor: number) => {
    const [x0, x1] = activeXRange;
    const [y0, y1] = activeYRange;
    const xCenter = (x0 + x1) / 2;
    const yCenter = (y0 + y1) / 2;
    const xHalf = ((x1 - x0) / 2) * factor;
    const yHalf = ((y1 - y0) / 2) * factor;
    setXRange([Math.max(0, xCenter - xHalf), xCenter + xHalf]);
    setYRange([Math.max(0, yCenter - yHalf), yCenter + yHalf]);
  };

  const handleResetAxes = () => {
    setXRange(null);
    setYRange(null);
  };

  const handleAddManualPoint = (e: React.FormEvent) => {
    e.preventDefault();
    const r = parseFloat(inputR);
    const y = parseFloat(inputY);
    if (!Number.isFinite(r) || r < 0) {
      setFormError('Coordinate r must be a non-negative number.');
      return;
    }
    if (!Number.isFinite(y) || y < 0) {
      setFormError('Coordinate y must be a non-negative number.');
      return;
    }
    setFormError(null);
    setManualPoints((prev) => [
      ...prev,
      {
        id: `pt-${Date.now()}`,
        r,
        y,
        series: 'measured',
        label: inputLabel.trim() || `P${prev.length + 1}`,
      },
    ]);
  };

  const handlePlotClick = (ev: Plotly.PlotMouseEvent) => {
    if (!clickToPlot || !ev.points || ev.points.length === 0) return;
    const pt = ev.points[0];
    const xVal = Number(pt.x);
    const yVal = Number(pt.y);
    if (Number.isFinite(xVal) && Number.isFinite(yVal)) {
      setManualPoints((prev) => [
        ...prev,
        {
          id: `clk-${Date.now()}`,
          r: Number(xVal.toFixed(4)),
          y: Number(yVal.toFixed(4)),
          series: 'measured',
          label: `M${prev.length + 1}`,
        },
      ]);
    }
  };

  const handleExportPng = async () => {
    if (!chartRef.current) return;
    setExportStatus('Rendering high-DPI PNG...');
    await chartRef.current.downloadPng(
      `fading_graph_paper_sigma${sigma.toFixed(2)}_K${kLinear.toFixed(2)}.png`,
      1600,
      1000
    );
    setExportStatus('Graph paper PNG downloaded.');
    setTimeout(() => setExportStatus(null), 3000);
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex bg-slate-100 p-1 rounded-lg">
            {(['pdf', 'cdf', 'both'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  setPlotMode(m);
                  setYRange(null);
                }}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  plotMode === m ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {m === 'pdf' ? 'PDF Curves' : m === 'cdf' ? 'CDF Curves' : 'PDF + CDF Overlay'}
              </button>
            ))}
          </div>

          <div className="inline-flex bg-slate-100 p-1 rounded-lg">
            <button
              type="button"
              onClick={() => setPaperTheme('engineering-mint')}
              className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                paperTheme === 'engineering-mint' ? 'bg-white text-emerald-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              Classic Green Grid
            </button>
            <button
              type="button"
              onClick={() => setPaperTheme('blueprint-slate')}
              className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                paperTheme === 'blueprint-slate' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              Slate Lab Grid
            </button>
          </div>
        </div>

        {/* Zoom & Export Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setDragMode('zoom')}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border cursor-pointer ${
              dragMode === 'zoom'
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            <Maximize2 className="w-3.5 h-3.5" />
            Box Zoom
          </button>
          <button
            type="button"
            onClick={() => setDragMode('pan')}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border cursor-pointer ${
              dragMode === 'pan'
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            <Move className="w-3.5 h-3.5" />
            Pan
          </button>
          <button
            type="button"
            onClick={() => handleZoom(0.75)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 cursor-pointer"
            title="Zoom In"
          >
            <ZoomIn className="w-3.5 h-3.5" />
            In
          </button>
          <button
            type="button"
            onClick={() => handleZoom(1.33)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 cursor-pointer"
            title="Zoom Out"
          >
            <ZoomOut className="w-3.5 h-3.5" />
            Out
          </button>
          <button
            type="button"
            onClick={handleResetAxes}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>
          <button
            type="button"
            onClick={handleExportPng}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-md transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export PNG
          </button>
        </div>
      </div>

      {exportStatus && (
        <div className="px-4 py-2 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-md">
          {exportStatus}
        </div>
      )}

      {/* Main Graph Paper + Manual Plotting Sidebar */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-8 bg-white border border-slate-200 rounded-lg p-3 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3 px-2 pt-1 text-xs text-slate-600">
            <div className="flex flex-wrap items-center gap-4">
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showRayleigh}
                  onChange={(e) => setShowRayleigh(e.target.checked)}
                  className="rounded border-slate-300 text-blue-600"
                />
                <span className="text-blue-700 font-medium">Rayleigh</span>
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showRician}
                  onChange={(e) => setShowRician(e.target.checked)}
                  className="rounded border-slate-300 text-orange-600"
                />
                <span className="text-orange-700 font-medium">Rician</span>
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showAutoMarkers}
                  onChange={(e) => setShowAutoMarkers(e.target.checked)}
                  className="rounded border-slate-300 text-slate-700"
                />
                Auto Grid Markers (Δr = {markerStep} V)
              </label>
            </div>
            <div className="flex items-center gap-3">
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={clickToPlot}
                  onChange={(e) => setClickToPlot(e.target.checked)}
                  className="rounded border-slate-300 text-slate-900"
                />
                Click curve to capture point
              </label>
              <select
                aria-label="Marker Step"
                value={markerStep}
                onChange={(e) => setMarkerStep(parseFloat(e.target.value))}
                className="px-2 py-1 text-xs font-mono border border-slate-300 rounded bg-white"
              >
                <option value={0.25}>Δr = 0.25 V</option>
                <option value={0.5}>Δr = 0.50 V</option>
                <option value={1.0}>Δr = 1.00 V</option>
              </select>
            </div>
          </div>

          <PlotlyChart
            ref={chartRef}
            data={traces}
            layout={layout}
            onPlotClick={handlePlotClick}
            className="w-full h-[540px]"
          />
        </div>

        {/* Manual Point Plotting Panel */}
        <div className="xl:col-span-4 bg-white border border-slate-200 rounded-lg p-4 flex flex-col justify-between gap-4">
          <div className="space-y-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Manual Point Plotting</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Plot measured or hand-calculated coordinates (r, y) onto the engineering grid and compare against theory.
              </p>
            </div>

            <form onSubmit={handleAddManualPoint} className="space-y-3">
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label htmlFor="gp-r" className="block text-xs font-medium text-slate-700 mb-1">
                    Amplitude r (V)
                  </label>
                  <input
                    id="gp-r"
                    type="number"
                    step="any"
                    min={0}
                    value={inputR}
                    onChange={(e) => setInputR(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label htmlFor="gp-y" className="block text-xs font-medium text-slate-700 mb-1">
                    Value y (PDF or CDF)
                  </label>
                  <input
                    id="gp-y"
                    type="number"
                    step="any"
                    min={0}
                    value={inputY}
                    onChange={(e) => setInputY(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="gp-lbl" className="block text-xs font-medium text-slate-700 mb-1">
                  Point Label
                </label>
                <input
                  id="gp-lbl"
                  type="text"
                  maxLength={24}
                  value={inputLabel}
                  onChange={(e) => setInputLabel(e.target.value)}
                  placeholder="e.g. Lab Sample 2"
                  className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              {formError && (
                <div className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded px-2.5 py-1.5">
                  {formError}
                </div>
              )}

              <div className="flex gap-2">
                <button
                  type="submit"
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Plot Point
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const r = parseFloat(inputR);
                    if (Number.isFinite(r) && r >= 0) {
                      const yVal = plotMode === 'cdf' ? ricianCDF(r, sigma, kLinear) : ricianPDF(r, sigma, kLinear);
                      setInputY(yVal.toFixed(4));
                    }
                  }}
                  className="px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors cursor-pointer whitespace-nowrap"
                >
                  Snap to Rician
                </button>
              </div>
            </form>

            {/* Plotted Points Table */}
            <div className="border-t border-slate-100 pt-3">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-slate-700">
                  Plotted Points ({manualPoints.length})
                </span>
                {manualPoints.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setManualPoints([])}
                    className="text-xs text-rose-600 hover:text-rose-800 font-medium cursor-pointer"
                  >
                    Clear All
                  </button>
                )}
              </div>

              {manualPoints.length === 0 ? (
                <p className="text-xs text-slate-400 py-4 text-center border border-dashed border-slate-200 rounded">
                  No manual points plotted yet. Add coordinates above or enable click capture.
                </p>
              ) : (
                <div className="max-h-64 overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded">
                  {manualPoints.map((pt) => {
                    const theoRay = plotMode === 'cdf' ? rayleighCDF(pt.r, sigma) : rayleighPDF(pt.r, sigma);
                    const theoRic = plotMode === 'cdf' ? ricianCDF(pt.r, sigma, kLinear) : ricianPDF(pt.r, sigma, kLinear);
                    return (
                      <div key={pt.id} className="p-2.5 flex items-start justify-between gap-2 text-xs">
                        <div className="space-y-0.5">
                          <div className="font-semibold text-slate-900">{pt.label}</div>
                          <div className="font-mono text-slate-700">
                            (r = {pt.r.toFixed(3)}, y = {pt.y.toFixed(4)})
                          </div>
                          <div className="font-mono text-[11px] text-slate-500">
                            Theory Ray: {formatSci(theoRay, 4)} · Ric: {formatSci(theoRic, 4)}
                          </div>
                        </div>
                        <button
                          type="button"
                          aria-label={`Remove ${pt.label}`}
                          onClick={() => setManualPoints((prev) => prev.filter((item) => item.id !== pt.id))}
                          className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
