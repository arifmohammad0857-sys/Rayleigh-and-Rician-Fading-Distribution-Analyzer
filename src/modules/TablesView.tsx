import { CheckCircle2, Copy, Download } from 'lucide-react';
import { useMemo, useState } from 'react';
import { formatSci, rayleighCDF, rayleighPDF, ricianCDF, ricianPDF } from '../utils/fadingMath';

interface TablesViewProps {
  sigma: number;
  onSigmaChange: (sigma: number) => void;
  kLinear: number;
  onKLinearChange: (k: number) => void;
}

type TableType = 'pdf' | 'cdf' | 'combined';

export function TablesView({ sigma, onSigmaChange, kLinear, onKLinearChange }: TablesViewProps) {
  const [tableType, setTableType] = useState<TableType>('combined');
  const [rMin, setRMin] = useState(0);
  const [rMax, setRMax] = useState(5);
  const [step, setStep] = useState(0.25);
  const [copiedMsg, setCopiedMsg] = useState<string | null>(null);

  const kColumns = useMemo(() => {
    const base = [1, 3, 6, 10];
    if (kLinear > 0 && !base.some((k) => Math.abs(k - kLinear) < 0.01)) {
      return [Number(kLinear.toFixed(2)), ...base].sort((a, b) => a - b);
    }
    return base;
  }, [kLinear]);

  const rows = useMemo(() => {
    const safeMin = Math.max(0, Number.isFinite(rMin) ? rMin : 0);
    const safeMax = Math.max(safeMin + 0.25, Math.min(30, Number.isFinite(rMax) ? rMax : 5));
    const safeStep = Math.max(0.05, Math.min(2, Number.isFinite(step) ? step : 0.25));

    const data: {
      r: number;
      rayPdf: number;
      rayCdf: number;
      ricPdfActive: number;
      ricCdfActive: number;
      kPdfs: number[];
      kCdfs: number[];
    }[] = [];

    const maxRows = 120;
    for (let r = safeMin, count = 0; r <= safeMax + 1e-9 && count < maxRows; r += safeStep, count++) {
      const cleanR = Number(r.toFixed(4));
      data.push({
        r: cleanR,
        rayPdf: rayleighPDF(cleanR, sigma),
        rayCdf: rayleighCDF(cleanR, sigma),
        ricPdfActive: ricianPDF(cleanR, sigma, kLinear),
        ricCdfActive: ricianCDF(cleanR, sigma, kLinear),
        kPdfs: kColumns.map((k) => ricianPDF(cleanR, sigma, k)),
        kCdfs: kColumns.map((k) => ricianCDF(cleanR, sigma, k)),
      });
    }
    return data;
  }, [rMin, rMax, step, sigma, kLinear, kColumns]);

  const exportCsv = () => {
    let headers: string[] = [];
    let csvRows: string[][] = [];

    if (tableType === 'combined') {
      headers = [
        'Amplitude_r_V',
        `Rayleigh_PDF_sigma_${sigma.toFixed(2)}`,
        `Rayleigh_CDF_sigma_${sigma.toFixed(2)}`,
        `Rician_PDF_K_${kLinear.toFixed(2)}`,
        `Rician_CDF_K_${kLinear.toFixed(2)}`,
      ];
      csvRows = rows.map((row) => [
        row.r.toFixed(3),
        row.rayPdf.toFixed(6),
        row.rayCdf.toFixed(6),
        row.ricPdfActive.toFixed(6),
        row.ricCdfActive.toFixed(6),
      ]);
    } else {
      const fnLabel = tableType === 'pdf' ? 'PDF' : 'CDF';
      headers = [
        'Amplitude_r_V',
        `Rayleigh_${fnLabel}_K0`,
        ...kColumns.map((k) => `Rician_${fnLabel}_K${k}`),
      ];
      csvRows = rows.map((row) => [
        row.r.toFixed(3),
        (tableType === 'pdf' ? row.rayPdf : row.rayCdf).toFixed(6),
        ...(tableType === 'pdf' ? row.kPdfs : row.kCdfs).map((v) => v.toFixed(6)),
      ]);
    }

    const csvContent = [headers.join(','), ...csvRows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `fading_table_${tableType}_sigma${sigma.toFixed(2)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const copyMarkdownTable = async () => {
    const header =
      tableType === 'combined'
        ? `| r (V) | Rayleigh PDF | Rayleigh CDF | Rician PDF (K=${kLinear.toFixed(2)}) | Rician CDF (K=${kLinear.toFixed(2)}) |`
        : `| r (V) | Rayleigh (K=0) | ${kColumns.map((k) => `Rician (K=${k})`).join(' | ')} |`;
    const sep =
      tableType === 'combined'
        ? '|---:|---:|---:|---:|---:|'
        : `|---:|---:|${kColumns.map(() => '---:|').join('')}`;
    const body = rows.slice(0, 30).map((row) =>
      tableType === 'combined'
        ? `| ${row.r.toFixed(2)} | ${row.rayPdf.toFixed(5)} | ${row.rayCdf.toFixed(5)} | ${row.ricPdfActive.toFixed(5)} | ${row.ricCdfActive.toFixed(5)} |`
        : `| ${row.r.toFixed(2)} | ${(tableType === 'pdf' ? row.rayPdf : row.rayCdf).toFixed(5)} | ${(tableType === 'pdf' ? row.kPdfs : row.kCdfs).map((v) => v.toFixed(5)).join(' | ')} |`
    );

    await navigator.clipboard.writeText([header, sep, ...body].join('\n'));
    setCopiedMsg('Markdown table copied');
    setTimeout(() => setCopiedMsg(null), 2500);
  };

  return (
    <div className="space-y-5">
      {/* Table Configuration Bar */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-wrap items-end justify-between gap-4">
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          <div>
            <label htmlFor="tbl-sigma" className="block text-xs font-medium text-slate-600 mb-1">
              Scale σ (V)
            </label>
            <input
              id="tbl-sigma"
              type="number"
              min={0.1}
              max={20}
              step={0.1}
              value={sigma}
              onChange={(e) => {
                const v = parseFloat(e.target.value);
                if (Number.isFinite(v) && v > 0) onSigmaChange(v);
              }}
              className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded"
            />
          </div>
          <div>
            <label htmlFor="tbl-k" className="block text-xs font-medium text-slate-600 mb-1">
              Active K
            </label>
            <input
              id="tbl-k"
              type="number"
              min={0}
              max={100}
              step={0.5}
              value={kLinear}
              onChange={(e) => {
                const v = parseFloat(e.target.value);
                if (Number.isFinite(v) && v >= 0) onKLinearChange(v);
              }}
              className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded"
            />
          </div>
          <div>
            <label htmlFor="tbl-rmin" className="block text-xs font-medium text-slate-600 mb-1">
              r_min (V)
            </label>
            <input
              id="tbl-rmin"
              type="number"
              min={0}
              max={20}
              step={0.25}
              value={rMin}
              onChange={(e) => setRMin(parseFloat(e.target.value) || 0)}
              className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded"
            />
          </div>
          <div>
            <label htmlFor="tbl-rmax" className="block text-xs font-medium text-slate-600 mb-1">
              r_max (V)
            </label>
            <input
              id="tbl-rmax"
              type="number"
              min={0.5}
              max={30}
              step={0.5}
              value={rMax}
              onChange={(e) => setRMax(parseFloat(e.target.value) || 5)}
              className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded"
            />
          </div>
          <div>
            <label htmlFor="tbl-step" className="block text-xs font-medium text-slate-600 mb-1">
              Step Δr (V)
            </label>
            <select
              id="tbl-step"
              value={step}
              onChange={(e) => setStep(parseFloat(e.target.value))}
              className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded bg-white"
            >
              <option value={0.1}>0.10 V</option>
              <option value={0.2}>0.20 V</option>
              <option value={0.25}>0.25 V</option>
              <option value={0.5}>0.50 V</option>
              <option value={1.0}>1.00 V</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex bg-slate-100 p-1 rounded-lg">
            {[
              { id: 'combined', label: 'Combined (Active K)' },
              { id: 'pdf', label: 'Multi-K PDF' },
              { id: 'cdf', label: 'Multi-K CDF' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTableType(t.id as TableType)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md cursor-pointer ${
                  tableType === t.id ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={copyMarkdownTable}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md cursor-pointer"
          >
            {copiedMsg ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
            {copiedMsg ?? 'Copy Table'}
          </button>

          <button
            type="button"
            onClick={exportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-md cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      {/* Data Table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold text-slate-900">
            Computed Numerical Reference Table ({rows.length} rows · σ = {sigma.toFixed(2)} V)
          </span>
          <span className="text-xs text-slate-500">
            6-decimal scientific precision · K = 0 column represents Rayleigh NLOS limit
          </span>
        </div>

        <div className="overflow-x-auto max-h-[560px] overflow-y-auto">
          <table className="w-full text-right text-xs border-collapse">
            <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-slate-700 z-10">
              {tableType === 'combined' ? (
                <tr>
                  <th className="py-2.5 px-4 text-left font-semibold">Amplitude r (V)</th>
                  <th className="py-2.5 px-4 font-semibold text-blue-700">Rayleigh PDF f(r)</th>
                  <th className="py-2.5 px-4 font-semibold text-blue-700">Rayleigh CDF F(r)</th>
                  <th className="py-2.5 px-4 font-semibold text-orange-700">
                    Rician PDF (K={kLinear.toFixed(2)})
                  </th>
                  <th className="py-2.5 px-4 font-semibold text-orange-700">
                    Rician CDF (K={kLinear.toFixed(2)})
                  </th>
                </tr>
              ) : (
                <tr>
                  <th className="py-2.5 px-4 text-left font-semibold">Amplitude r (V)</th>
                  <th className="py-2.5 px-4 font-semibold text-blue-700">
                    Rayleigh {tableType.toUpperCase()} (K=0)
                  </th>
                  {kColumns.map((k) => (
                    <th key={k} className="py-2.5 px-4 font-semibold text-orange-700">
                      Rician {tableType.toUpperCase()} (K={k})
                    </th>
                  ))}
                </tr>
              )}
            </thead>
            <tbody className="divide-y divide-slate-100 font-mono tabular-nums text-slate-800">
              {rows.map((row) => (
                <tr key={row.r} className="hover:bg-slate-50/90 transition-colors">
                  <td className="py-2 px-4 text-left font-semibold text-slate-900">{row.r.toFixed(2)}</td>
                  {tableType === 'combined' ? (
                    <>
                      <td className="py-2 px-4 text-blue-800">{formatSci(row.rayPdf, 6)}</td>
                      <td className="py-2 px-4 text-blue-700">{formatSci(row.rayCdf, 6)}</td>
                      <td className="py-2 px-4 text-orange-800">{formatSci(row.ricPdfActive, 6)}</td>
                      <td className="py-2 px-4 text-orange-700">{formatSci(row.ricCdfActive, 6)}</td>
                    </>
                  ) : (
                    <>
                      <td className="py-2 px-4 text-blue-800">
                        {formatSci(tableType === 'pdf' ? row.rayPdf : row.rayCdf, 6)}
                      </td>
                      {(tableType === 'pdf' ? row.kPdfs : row.kCdfs).map((val, idx) => (
                        <td key={kColumns[idx]} className="py-2 px-4">
                          {formatSci(val, 6)}
                        </td>
                      ))}
                    </>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
