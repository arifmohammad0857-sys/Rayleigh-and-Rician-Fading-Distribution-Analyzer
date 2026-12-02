import { Download, FileCheck2 } from 'lucide-react';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import type Plotly from 'plotly.js';
import { useMemo, useRef, useState } from 'react';
import { PlotlyChart, type PlotlyChartHandle } from '../components/PlotlyChart';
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

interface ReportViewProps {
  sigma: number;
  kLinear: number;
  thresholdR: number;
}

export function ReportView({ sigma, kLinear, thresholdR }: ReportViewProps) {
  const pdfChartRef = useRef<PlotlyChartHandle | null>(null);
  const cdfChartRef = useRef<PlotlyChartHandle | null>(null);

  const [experimentTitle, setExperimentTitle] = useState(
    'Analysis of Rayleigh and Rician Small-Scale Fading Distributions'
  );
  const [authorName, setAuthorName] = useState('Wireless Communications Lab');
  const [rollNumber, setRollNumber] = useState('EXP-WC-04');
  const [institution, setInstitution] = useState('Department of Electronics & Communication Engineering');
  const [customObservations, setCustomObservations] = useState('');
  const [generating, setGenerating] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const curve = useMemo(() => generateDistributionCurve(sigma, kLinear, undefined, 240), [sigma, kLinear]);
  const rayStats = useMemo(() => rayleighStats(sigma, thresholdR), [sigma, thresholdR]);
  const ricStats = useMemo(() => ricianStats(sigma, kLinear, thresholdR), [sigma, kLinear, thresholdR]);

  const sampleRows = useMemo(() => {
    const rPoints = [0.25, 0.5, 0.75, 1.0, 1.25, 1.5, 2.0, 2.5, 3.0, 3.5, 4.0];
    return rPoints.map((r) => ({
      r,
      rayPdf: rayleighPDF(r, sigma),
      rayCdf: rayleighCDF(r, sigma),
      ricPdf: ricianPDF(r, sigma, kLinear),
      ricCdf: ricianCDF(r, sigma, kLinear),
    }));
  }, [sigma, kLinear]);

  const defaultObservations = useMemo(() => {
    const kDbStr = kLinear === 0 ? '-Infinity dB' : `${kLinearToDb(kLinear).toFixed(2)} dB`;
    return [
      `1. At multipath scale parameter sigma = ${sigma.toFixed(2)} V and Rician K = ${kLinear.toFixed(2)} (${kDbStr}), the specular LOS amplitude is A = ${ricStats.losAmplitude.toFixed(4)} V.`,
      `2. Rayleigh (NLOS) exhibits mean envelope ${rayStats.mean.toFixed(4)} V and RMS ${rayStats.rms.toFixed(4)} V, whereas Rician (LOS+NLOS) achieves mean ${ricStats.mean.toFixed(4)} V and RMS ${ricStats.rms.toFixed(4)} V.`,
      `3. At fade threshold r_th = ${thresholdR.toFixed(2)} V, the Rayleigh outage probability P(R <= r_th) is ${(rayStats.outageProbability * 100).toFixed(3)}%, compared to ${(ricStats.outageProbability * 100).toFixed(3)}% for Rician fading.`,
      `4. Increasing the Rician K-factor shifts the PDF peak rightward toward A, narrows the relative spread (std/mean = ${(ricStats.stdDev / ricStats.mean).toFixed(4)} vs Rayleigh 0.5227), and significantly mitigates deep fades.`,
    ].join('\n');
  }, [sigma, kLinear, thresholdR, rayStats, ricStats]);

  const pdfData: Plotly.Data[] = useMemo(
    () => [
      {
        x: curve.rValues,
        y: curve.rayleighPdf,
        type: 'scatter',
        mode: 'lines',
        name: `Rayleigh PDF (σ=${sigma.toFixed(2)})`,
        line: { color: '#2563EB', width: 2.5 },
      },
      {
        x: curve.rValues,
        y: curve.ricianPdf,
        type: 'scatter',
        mode: 'lines',
        name: `Rician PDF (K=${kLinear.toFixed(2)}, σ=${sigma.toFixed(2)})`,
        line: { color: '#EA580C', width: 2.5 },
      },
    ],
    [curve, sigma, kLinear]
  );

  const cdfData: Plotly.Data[] = useMemo(
    () => [
      {
        x: curve.rValues,
        y: curve.rayleighCdf,
        type: 'scatter',
        mode: 'lines',
        name: `Rayleigh CDF`,
        line: { color: '#2563EB', width: 2.5 },
      },
      {
        x: curve.rValues,
        y: curve.ricianCdf,
        type: 'scatter',
        mode: 'lines',
        name: `Rician CDF (K=${kLinear.toFixed(2)})`,
        line: { color: '#EA580C', width: 2.5 },
      },
    ],
    [curve, kLinear]
  );

  const handleDownloadPdf = async () => {
    setGenerating(true);
    setStatusMessage(null);

    try {
      const pdfChartImg = pdfChartRef.current ? await pdfChartRef.current.toPngDataUrl(1000, 520) : '';
      const cdfChartImg = cdfChartRef.current ? await cdfChartRef.current.toPngDataUrl(1000, 520) : '';

      const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      const pageWidth = doc.internal.pageSize.getWidth();
      const margin = 16;
      const contentWidth = pageWidth - margin * 2;
      let y = 18;

      const ensureSpace = (needed: number) => {
        if (y + needed > 276) {
          doc.addPage();
          y = 18;
        }
      };

      // Title Header
      doc.setFillColor(15, 23, 42);
      doc.rect(0, 0, pageWidth, 34, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(14);
      doc.text('PRACTICAL ENGINEERING REPORT', margin, 13);
      doc.setFontSize(11);
      doc.setFont('helvetica', 'normal');
      doc.text(experimentTitle, margin, 21);
      doc.setFontSize(9);
      doc.setTextColor(203, 213, 225);
      doc.text(
        `${institution}  |  Author: ${authorName}  |  ID: ${rollNumber}  |  Date: ${new Date().toLocaleDateString()}`,
        margin,
        29
      );

      y = 43;
      doc.setTextColor(15, 23, 42);

      // 1. Objective
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.text('1. OBJECTIVE', margin, y);
      y += 5;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.5);
      const objText = doc.splitTextToSize(
        `To model, simulate, and compare Rayleigh (Non-Line-of-Sight) and Rician (Line-of-Sight + Multipath) small-scale fading envelope distributions by evaluating their Probability Density Functions (PDF), Cumulative Distribution Functions (CDF), K-factor effects, and outage probabilities at sigma = ${sigma.toFixed(2)} V, K = ${kLinear.toFixed(2)}, and threshold r_th = ${thresholdR.toFixed(2)} V.`,
        contentWidth
      );
      doc.text(objText, margin, y);
      y += objText.length * 4.5 + 5;

      // 2. Theory
      ensureSpace(32);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.text('2. THEORY', margin, y);
      y += 5;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.5);
      const theoryText = doc.splitTextToSize(
        'Small-scale fading describes rapid fluctuations in the amplitude and phase of a radio signal over short travel distances or brief time intervals caused by constructive and destructive interference of multipath waves. When no dominant Line-of-Sight (LOS) path exists (NLOS urban environments), the quadrature components are zero-mean Gaussian random variables and the signal envelope follows a Rayleigh distribution. When a steady specular LOS wave of amplitude A is present alongside scattered multipath waves, the envelope follows a Rician distribution parameterized by the K-factor (ratio of LOS power to scattered power). At K = 0, the Rician distribution reduces identically to the Rayleigh distribution.',
        contentWidth
      );
      doc.text(theoryText, margin, y);
      y += theoryText.length * 4.5 + 5;

      // 3. Mathematical Formulas
      ensureSpace(40);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.text('3. MATHEMATICAL FORMULAS', margin, y);
      y += 5;
      doc.setFont('courier', 'normal');
      doc.setFontSize(9);
      const formulas = [
        'Rayleigh PDF : f_Ray(r)  = (r / sigma^2) * exp(-r^2 / (2 * sigma^2)),   r >= 0',
        'Rayleigh CDF : F_Ray(r)  = 1 - exp(-r^2 / (2 * sigma^2)),               r >= 0',
        'Rician PDF   : f_Rice(r) = (r / sigma^2) * exp(-(r^2+A^2)/(2*sigma^2)) * I0(r*A/sigma^2)',
        'K-Factor     : K = A^2 / (2 * sigma^2)  =>  A = sigma * sqrt(2*K),  K_dB = 10*log10(K)',
        'Rayleigh RMS : r_rms = sqrt(2) * sigma  |  Rician RMS : r_rms = sigma * sqrt(2*(1+K))',
        'Outage Prob  : P_fade(r_th) = P(R <= r_th) = F_R(r_th)',
      ];
      formulas.forEach((line) => {
        doc.text(line, margin + 2, y);
        y += 4.8;
      });
      y += 4;

      // 4. Statistical Summary & Calculation Table
      ensureSpace(65);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.text('4. STATISTICAL SUMMARY & CALCULATION TABLE', margin, y);
      y += 3;

      autoTable(doc, {
        startY: y,
        margin: { left: margin, right: margin },
        head: [['Parameter / Metric', 'Rayleigh (NLOS)', `Rician (K = ${kLinear.toFixed(2)})`]],
        body: [
          ['Scale Parameter sigma (V)', sigma.toFixed(4), sigma.toFixed(4)],
          ['LOS Specular Amplitude A (V)', '0.0000', ricStats.losAmplitude.toFixed(4)],
          ['Mean Envelope E[r] (V)', rayStats.mean.toFixed(4), ricStats.mean.toFixed(4)],
          ['Variance Var(r) (V^2)', rayStats.variance.toFixed(4), ricStats.variance.toFixed(4)],
          ['RMS Amplitude r_rms (V)', rayStats.rms.toFixed(4), ricStats.rms.toFixed(4)],
          ['Average Power Omega (V^2)', rayStats.meanSquarePower.toFixed(4), ricStats.meanSquarePower.toFixed(4)],
          [
            `Outage P(R <= ${thresholdR.toFixed(2)} V)`,
            `${(rayStats.outageProbability * 100).toFixed(3)}%`,
            `${(ricStats.outageProbability * 100).toFixed(3)}%`,
          ],
        ],
        styles: { fontSize: 8.5, cellPadding: 2 },
        headStyles: { fillColor: [15, 23, 42] },
      });

      y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 6;

      ensureSpace(65);
      autoTable(doc, {
        startY: y,
        margin: { left: margin, right: margin },
        head: [['Amplitude r (V)', 'Rayleigh PDF', 'Rayleigh CDF', 'Rician PDF', 'Rician CDF']],
        body: sampleRows.map((row) => [
          row.r.toFixed(2),
          formatSci(row.rayPdf, 5),
          formatSci(row.rayCdf, 5),
          formatSci(row.ricPdf, 5),
          formatSci(row.ricCdf, 5),
        ]),
        styles: { fontSize: 8, font: 'courier', cellPadding: 1.8 },
        headStyles: { fillColor: [37, 99, 235], font: 'helvetica' },
      });

      // 5. Distribution Graphs (New page for clean layout)
      doc.addPage();
      y = 18;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.setTextColor(15, 23, 42);
      doc.text('5. DISTRIBUTION GRAPHS (PDF & CDF)', margin, y);
      y += 5;

      if (pdfChartImg) {
        doc.addImage(pdfChartImg, 'PNG', margin, y, contentWidth, 88);
        y += 93;
      }
      if (cdfChartImg) {
        doc.addImage(cdfChartImg, 'PNG', margin, y, contentWidth, 88);
        y += 94;
      }

      // 6. Observations, Result & Conclusion
      ensureSpace(65);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.text('6. OBSERVATIONS', margin, y);
      y += 5;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.5);
      const obsBody = (customObservations.trim() || defaultObservations).split('\n');
      obsBody.forEach((line) => {
        const wrapped = doc.splitTextToSize(line, contentWidth);
        ensureSpace(wrapped.length * 4.5 + 2);
        doc.text(wrapped, margin, y);
        y += wrapped.length * 4.5 + 1.5;
      });
      y += 3;

      ensureSpace(24);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.text('7. RESULT', margin, y);
      y += 5;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.5);
      const resultText = doc.splitTextToSize(
        `The Rayleigh and Rician fading PDFs, CDFs, and outage statistics were successfully evaluated for sigma = ${sigma.toFixed(2)} V and K = ${kLinear.toFixed(2)}. At r_th = ${thresholdR.toFixed(2)} V, Rician fading achieved ${(ricStats.outageProbability * 100).toFixed(3)}% outage probability compared to ${(rayStats.outageProbability * 100).toFixed(3)}% under Rayleigh NLOS conditions.`,
        contentWidth
      );
      doc.text(resultText, margin, y);
      y += resultText.length * 4.5 + 5;

      ensureSpace(24);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.text('8. CONCLUSION', margin, y);
      y += 5;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.5);
      const conclusionText = doc.splitTextToSize(
        'Rayleigh fading serves as the worst-case small-scale fading baseline for dense NLOS environments, whereas Rician fading accurately characterizes channels with a dominant LOS path. Increasing the Rician K-factor markedly suppresses deep signal fades, raises the mean envelope amplitude, and improves wireless link reliability.',
        contentWidth
      );
      doc.text(conclusionText, margin, y);

      doc.save(`Practical_Report_Rayleigh_Rician_K${kLinear.toFixed(1)}.pdf`);
      setStatusMessage('Practical PDF report generated and downloaded successfully.');
    } catch (err) {
      setStatusMessage(
        `Failed to generate PDF: ${err instanceof Error ? err.message : 'Unknown error'}`
      );
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Practical Lab Report Generator (PDF Export)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Generates a structured engineering PDF with title, objective, theory, formulas, calculation tables, live graphs, observations, result, and conclusion.
            </p>
          </div>
          <button
            type="button"
            disabled={generating}
            onClick={handleDownloadPdf}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 rounded-md transition-colors cursor-pointer whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            {generating ? 'Building PDF...' : 'Download Practical Report PDF'}
          </button>
        </div>

        {statusMessage && (
          <div className="flex items-center gap-2 px-3 py-2 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-md">
            <FileCheck2 className="w-4 h-4 shrink-0" />
            <span>{statusMessage}</span>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label htmlFor="rep-title" className="block text-xs font-medium text-slate-700 mb-1">
              Experiment Title
            </label>
            <input
              id="rep-title"
              type="text"
              value={experimentTitle}
              onChange={(e) => setExperimentTitle(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md"
            />
          </div>
          <div>
            <label htmlFor="rep-inst" className="block text-xs font-medium text-slate-700 mb-1">
              Department / Institution
            </label>
            <input
              id="rep-inst"
              type="text"
              value={institution}
              onChange={(e) => setInstitution(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md"
            />
          </div>
          <div>
            <label htmlFor="rep-author" className="block text-xs font-medium text-slate-700 mb-1">
              Student / Researcher Name
            </label>
            <input
              id="rep-author"
              type="text"
              value={authorName}
              onChange={(e) => setAuthorName(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md"
            />
          </div>
          <div>
            <label htmlFor="rep-roll" className="block text-xs font-medium text-slate-700 mb-1">
              Experiment / Roll ID
            </label>
            <input
              id="rep-roll"
              type="text"
              value={rollNumber}
              onChange={(e) => setRollNumber(e.target.value)}
              className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-md"
            />
          </div>
        </div>

        <div>
          <label htmlFor="rep-obs" className="block text-xs font-medium text-slate-700 mb-1">
            Observations (leave blank to auto-include computed observations)
          </label>
          <textarea
            id="rep-obs"
            rows={4}
            value={customObservations}
            onChange={(e) => setCustomObservations(e.target.value)}
            placeholder={defaultObservations}
            className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md font-sans leading-relaxed"
          />
        </div>
      </div>

      {/* Live Preview of Report Graphs & Table */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-5">
        <div className="border-b border-slate-100 pb-3">
          <h3 className="text-sm font-semibold text-slate-900">Report Embedded Figures & Calculation Preview</h3>
          <p className="text-xs text-slate-500">
            These exact plots and tables will be embedded into your downloaded PDF.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="border border-slate-200 rounded p-2">
            <PlotlyChart
              ref={pdfChartRef}
              data={pdfData}
              layout={{
                title: { text: `PDF Comparison (σ=${sigma.toFixed(2)} V, K=${kLinear.toFixed(2)})`, font: { size: 13 }, x: 0.02 },
                margin: { l: 52, r: 16, t: 38, b: 44 },
                xaxis: { title: { text: 'Amplitude r (V)', font: { size: 11 } }, gridcolor: '#E2E8F0' },
                yaxis: { title: { text: 'f_R(r) (V⁻¹)', font: { size: 11 } }, gridcolor: '#E2E8F0', rangemode: 'tozero' },
                legend: { orientation: 'h', y: -0.22, x: 0, font: { size: 10 } },
              }}
              className="w-full h-[300px]"
            />
          </div>
          <div className="border border-slate-200 rounded p-2">
            <PlotlyChart
              ref={cdfChartRef}
              data={cdfData}
              layout={{
                title: { text: `CDF Comparison (σ=${sigma.toFixed(2)} V, K=${kLinear.toFixed(2)})`, font: { size: 13 }, x: 0.02 },
                margin: { l: 52, r: 16, t: 38, b: 44 },
                xaxis: { title: { text: 'Threshold r (V)', font: { size: 11 } }, gridcolor: '#E2E8F0' },
                yaxis: { title: { text: 'F_R(r)', font: { size: 11 } }, gridcolor: '#E2E8F0', range: [0, 1.04] },
                legend: { orientation: 'h', y: -0.22, x: 0, font: { size: 10 } },
              }}
              className="w-full h-[300px]"
            />
          </div>
        </div>

        <div className="overflow-x-auto border border-slate-200 rounded">
          <table className="w-full text-right text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-700">
              <tr>
                <th className="py-2 px-3 text-left font-semibold">r (V)</th>
                <th className="py-2 px-3 font-semibold text-blue-700">Rayleigh PDF</th>
                <th className="py-2 px-3 font-semibold text-blue-700">Rayleigh CDF</th>
                <th className="py-2 px-3 font-semibold text-orange-700">Rician PDF</th>
                <th className="py-2 px-3 font-semibold text-orange-700">Rician CDF</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
              {sampleRows.map((row) => (
                <tr key={row.r}>
                  <td className="py-1.5 px-3 text-left font-semibold">{row.r.toFixed(2)}</td>
                  <td className="py-1.5 px-3">{formatSci(row.rayPdf, 5)}</td>
                  <td className="py-1.5 px-3">{formatSci(row.rayCdf, 5)}</td>
                  <td className="py-1.5 px-3">{formatSci(row.ricPdf, 5)}</td>
                  <td className="py-1.5 px-3">{formatSci(row.ricCdf, 5)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
