import { RotateCcw } from 'lucide-react';
import { useState, useEffect } from 'react';
import type { KInputMode } from '../types/fading';
import { kDbToLinear, kLinearToDb } from '../utils/fadingMath';

interface ParameterDeckProps {
  sigma: number;
  onSigmaChange: (sigma: number) => void;
  kLinear: number;
  onKLinearChange: (k: number) => void;
  thresholdR: number;
  onThresholdRChange: (r: number) => void;
  showKControl?: boolean;
  showThresholdControl?: boolean;
  onReset?: () => void;
}

export function ParameterDeck({
  sigma,
  onSigmaChange,
  kLinear,
  onKLinearChange,
  thresholdR,
  onThresholdRChange,
  showKControl = true,
  showThresholdControl = true,
  onReset,
}: ParameterDeckProps) {
  const [kMode, setKMode] = useState<KInputMode>('linear');
  const [sigmaText, setSigmaText] = useState(sigma.toString());
  const [kText, setKText] = useState(kLinear.toString());
  const [threshText, setThreshText] = useState(thresholdR.toString());
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    setSigmaText(Number(sigma.toFixed(3)).toString());
  }, [sigma]);

  useEffect(() => {
    if (kMode === 'linear') {
      setKText(Number(kLinear.toFixed(3)).toString());
    } else {
      setKText(kLinear <= 0 ? '-Infinity' : kLinearToDb(kLinear).toFixed(2));
    }
  }, [kLinear, kMode]);

  useEffect(() => {
    setThreshText(Number(thresholdR.toFixed(3)).toString());
  }, [thresholdR]);

  const handleSigmaInput = (raw: string) => {
    setSigmaText(raw);
    const val = parseFloat(raw);
    if (!Number.isFinite(val) || val <= 0 || val > 20) {
      setErrorMsg('Scale parameter σ must be between 0.05 and 20.0 V.');
      return;
    }
    setErrorMsg(null);
    onSigmaChange(val);
  };

  const handleKInput = (raw: string) => {
    setKText(raw);
    if (kMode === 'linear') {
      const val = parseFloat(raw);
      if (!Number.isFinite(val) || val < 0 || val > 500) {
        setErrorMsg('Linear K-factor must be between 0 and 500.');
        return;
      }
      setErrorMsg(null);
      onKLinearChange(val);
    } else {
      if (raw.trim().toLowerCase() === '-inf' || raw.trim().toLowerCase() === '-infinity') {
        setErrorMsg(null);
        onKLinearChange(0);
        return;
      }
      const db = parseFloat(raw);
      if (!Number.isFinite(db) || db < -60 || db > 30) {
        setErrorMsg('K (dB) must be between -60 dB and +30 dB.');
        return;
      }
      setErrorMsg(null);
      onKLinearChange(kDbToLinear(db));
    }
  };

  const handleThreshInput = (raw: string) => {
    setThreshText(raw);
    const val = parseFloat(raw);
    if (!Number.isFinite(val) || val < 0 || val > 100) {
      setErrorMsg('Threshold amplitude r_th must be ≥ 0.');
      return;
    }
    setErrorMsg(null);
    onThresholdRChange(val);
  };

  const kDbSliderVal = kLinear <= 0 ? -30 : Math.max(-30, Math.min(20, kLinearToDb(kLinear)));

  return (
    <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-4">
      <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">Channel Parameters</h3>
          <p className="text-xs text-slate-500">Adjust multipath scale and LOS strength in real time</p>
        </div>
        {onReset && (
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Defaults
          </button>
        )}
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="px-3 py-2 text-xs font-medium text-rose-800 bg-rose-50 border border-rose-200 rounded-md"
        >
          Validation Error: {errorMsg}
        </div>
      )}

      <div className={`grid gap-5 ${showKControl && showThresholdControl ? 'grid-cols-1 md:grid-cols-3' : showKControl || showThresholdControl ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1'}`}>
        {/* Sigma control */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="param-sigma" className="text-xs font-medium text-slate-700">
              Multipath Scale (σ)
            </label>
            <div className="flex items-center gap-1">
              <input
                id="param-sigma"
                type="number"
                min={0.1}
                max={20}
                step={0.05}
                value={sigmaText}
                onChange={(e) => handleSigmaInput(e.target.value)}
                className="w-20 px-2 py-1 text-right text-xs font-mono tabular-nums border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <span className="text-xs font-mono text-slate-400">V</span>
            </div>
          </div>
          <input
            type="range"
            aria-label="Multipath Scale Sigma Slider"
            min={0.2}
            max={3.0}
            step={0.05}
            value={Math.min(3.0, Math.max(0.2, sigma))}
            onChange={(e) => handleSigmaInput(e.target.value)}
            className="w-full accent-blue-600 cursor-pointer"
          />
          <div className="flex justify-between text-[11px] font-mono text-slate-400">
            <span>0.2 V</span>
            <span>σ² = {(sigma * sigma).toFixed(3)} V²</span>
            <span>3.0 V</span>
          </div>
        </div>

        {/* K-factor control */}
        {showKControl && (
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <label htmlFor="param-k" className="text-xs font-medium text-slate-700">
                  Rician K-Factor
                </label>
                <div className="inline-flex bg-slate-100 p-0.5 rounded">
                  <button
                    type="button"
                    onClick={() => setKMode('linear')}
                    className={`px-1.5 py-0.5 text-[11px] font-medium rounded transition-colors cursor-pointer ${
                      kMode === 'linear' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    Linear
                  </button>
                  <button
                    type="button"
                    onClick={() => setKMode('db')}
                    className={`px-1.5 py-0.5 text-[11px] font-medium rounded transition-colors cursor-pointer ${
                      kMode === 'db' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    dB
                  </button>
                </div>
              </div>
              <div className="flex items-center gap-1">
                <input
                  id="param-k"
                  type="text"
                  value={kText}
                  onChange={(e) => handleKInput(e.target.value)}
                  className="w-20 px-2 py-1 text-right text-xs font-mono tabular-nums border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-orange-500"
                />
                <span className="text-xs font-mono text-slate-400">
                  {kMode === 'linear' ? 'ratio' : 'dB'}
                </span>
              </div>
            </div>
            {kMode === 'linear' ? (
              <input
                type="range"
                aria-label="Rician K-Factor Linear Slider"
                min={0}
                max={25}
                step={0.25}
                value={Math.min(25, Math.max(0, kLinear))}
                onChange={(e) => handleKInput(e.target.value)}
                className="w-full accent-orange-600 cursor-pointer"
              />
            ) : (
              <input
                type="range"
                aria-label="Rician K-Factor dB Slider"
                min={-30}
                max={20}
                step={0.5}
                value={kDbSliderVal}
                onChange={(e) => handleKInput(e.target.value)}
                className="w-full accent-orange-600 cursor-pointer"
              />
            )}
            <div className="flex justify-between text-[11px] font-mono text-slate-400">
              <span>K = 0 (Rayleigh)</span>
              <span>
                {kLinear === 0 ? '-∞ dB' : `${kLinearToDb(kLinear).toFixed(2)} dB`}
              </span>
              <span>{kMode === 'linear' ? '25' : '+20 dB'}</span>
            </div>
          </div>
        )}

        {/* Threshold amplitude control */}
        {showThresholdControl && (
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="param-thresh" className="text-xs font-medium text-slate-700">
                Fade Threshold (r_th)
              </label>
              <div className="flex items-center gap-1">
                <input
                  id="param-thresh"
                  type="number"
                  min={0}
                  max={50}
                  step={0.05}
                  value={threshText}
                  onChange={(e) => handleThreshInput(e.target.value)}
                  className="w-20 px-2 py-1 text-right text-xs font-mono tabular-nums border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-slate-500"
                />
                <span className="text-xs font-mono text-slate-400">V</span>
              </div>
            </div>
            <input
              type="range"
              aria-label="Fade Threshold Amplitude Slider"
              min={0.05}
              max={6.0}
              step={0.05}
              value={Math.min(6.0, Math.max(0.05, thresholdR))}
              onChange={(e) => handleThreshInput(e.target.value)}
              className="w-full accent-slate-700 cursor-pointer"
            />
            <div className="flex justify-between text-[11px] font-mono text-slate-400">
              <span>0.05 V</span>
              <span>Outage cut-off P(R ≤ r_th)</span>
              <span>6.0 V</span>
            </div>
          </div>
        )}
      </div>

      {showKControl && (
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
          <span className="text-xs text-slate-500 mr-1">K-Factor Presets:</span>
          {[
            { label: 'K = 0 (Rayleigh NLOS)', k: 0 },
            { label: 'K = 1 (0 dB)', k: 1 },
            { label: 'K = 3 (4.77 dB)', k: 3 },
            { label: 'K = 6 (7.78 dB)', k: 6 },
            { label: 'K = 12 (10.79 dB)', k: 12 },
            { label: 'K = 20 (13.01 dB)', k: 20 },
          ].map((preset) => (
            <button
              key={preset.k}
              type="button"
              onClick={() => onKLinearChange(preset.k)}
              className={`px-2.5 py-1 text-xs font-medium rounded-md border transition-colors whitespace-nowrap cursor-pointer ${
                Math.abs(kLinear - preset.k) < 1e-4
                  ? 'bg-orange-50 border-orange-300 text-orange-800'
                  : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300 hover:text-slate-900'
              }`}
            >
              {preset.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
