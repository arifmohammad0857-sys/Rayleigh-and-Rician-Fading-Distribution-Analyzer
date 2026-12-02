import { MathFormula } from '../components/MathFormula';

interface VariableDef {
  symbol: string;
  meaning: string;
  unit: string;
}

interface FormulaItem {
  id: string;
  title: string;
  category: 'Rayleigh' | 'Rician' | 'Statistics';
  tex: string;
  notes: string;
  variables: VariableDef[];
}

const FORMULAS: FormulaItem[] = [
  {
    id: 'rayleigh-pdf',
    title: '01. Rayleigh Probability Density Function (PDF)',
    category: 'Rayleigh',
    tex: 'f_R(r) = \\frac{r}{\\sigma^2} \\exp\\!\\left(-\\frac{r^2}{2\\sigma^2}\\right), \\qquad r \\ge 0',
    notes:
      'Models the envelope amplitude r of a signal formed by many independent Non-Line-of-Sight (NLOS) multipath components with zero-mean I/Q Gaussian components.',
    variables: [
      { symbol: 'r', meaning: 'Received signal envelope amplitude', unit: 'V (or linear)' },
      { symbol: 'σ', meaning: 'Scale parameter (RMS of each I/Q quadrature component)', unit: 'V' },
      { symbol: 'σ²', meaning: 'Mean scattered power per quadrature branch', unit: 'V²' },
    ],
  },
  {
    id: 'rayleigh-cdf',
    title: '02. Rayleigh Cumulative Distribution Function (CDF)',
    category: 'Rayleigh',
    tex: 'F_R(r) = P(R \\le r) = \\int_0^r f_R(u)\\,du = 1 - \\exp\\!\\left(-\\frac{r^2}{2\\sigma^2}\\right), \\qquad r \\ge 0',
    notes:
      'Gives the exact probability that the instantaneous envelope falls below a threshold amplitude r (fade or outage probability).',
    variables: [
      { symbol: 'F_R(r)', meaning: 'Cumulative probability P(R ≤ r)', unit: 'Dimensionless [0, 1]' },
      { symbol: 'r', meaning: 'Threshold envelope amplitude', unit: 'V' },
    ],
  },
  {
    id: 'rician-pdf',
    title: '03. Rician Probability Density Function (PDF)',
    category: 'Rician',
    tex: 'f_R(r) = \\frac{r}{\\sigma^2} \\exp\\!\\left(-\\frac{r^2 + A^2}{2\\sigma^2}\\right) I_0\\!\\left(\\frac{rA}{\\sigma^2}\\right), \\qquad r \\ge 0',
    notes:
      'Models multipath fading when a stationary Line-of-Sight (LOS) specular component of amplitude A is superimposed on diffuse Rayleigh-scattered waves. Setting A = 0 reduces to Rayleigh.',
    variables: [
      { symbol: 'A', meaning: 'Peak amplitude of the dominant LOS component', unit: 'V' },
      { symbol: 'I₀(x)', meaning: 'Zero-order modified Bessel function of the first kind', unit: 'Dimensionless' },
      { symbol: 'σ²', meaning: 'Scattered multipath variance per quadrature component', unit: 'V²' },
    ],
  },
  {
    id: 'rician-k',
    title: '04. Rician K-Factor (Linear & Decibel Forms)',
    category: 'Rician',
    tex: 'K = \\frac{A^2}{2\\sigma^2} \\iff A = \\sigma\\sqrt{2K}, \\qquad K_{\\text{dB}} = 10\\log_{10}(K)',
    notes:
      'Quantifies the ratio of specular LOS power (A²/2) to diffuse scattered multipath power (σ²). K = 0 (-∞ dB) yields Rayleigh fading; K → ∞ approaches an unfaded constant channel.',
    variables: [
      { symbol: 'K', meaning: 'Linear Rician K-factor (LOS-to-scatter power ratio)', unit: 'Ratio ≥ 0' },
      { symbol: 'K_dB', meaning: 'Rician factor expressed in decibels', unit: 'dB' },
      { symbol: 'A²', meaning: 'Specular LOS component power (2 × time-average power)', unit: 'V²' },
    ],
  },
  {
    id: 'mean-variance',
    title: '05. Mean and Variance (Rayleigh & Rician)',
    category: 'Statistics',
    tex: '\\begin{aligned} \\mu_{\\text{Ray}} &= \\sigma\\sqrt{\\frac{\\pi}{2}} \\approx 1.2533\\,\\sigma, \\qquad \\text{Var}_{\\text{Ray}}(r) = \\left(2 - \\frac{\\pi}{2}\\right)\\sigma^2 \\approx 0.4292\\,\\sigma^2 \\\\[6pt] \\mu_{\\text{Rice}} &= \\sigma\\sqrt{\\frac{\\pi}{2}}\\, e^{-K/2}\\!\\left[(1+K)I_0\\!\\left(\\frac{K}{2}\\right) + K I_1\\!\\left(\\frac{K}{2}\\right)\\right], \\qquad \\text{Var}_{\\text{Rice}}(r) = 2\\sigma^2(1+K) - \\mu_{\\text{Rice}}^2 \\end{aligned}',
    notes:
      'As K increases, the mean rises roughly as σ√(2K) = A while the variance approaches σ², indicating tighter concentration around the LOS level.',
    variables: [
      { symbol: 'μ', meaning: 'Expected (mean) signal envelope E[r]', unit: 'V' },
      { symbol: 'Var(r)', meaning: 'Envelope variance E[(r − μ)²]', unit: 'V²' },
      { symbol: 'I₁(x)', meaning: 'First-order modified Bessel function of the first kind', unit: 'Dimensionless' },
    ],
  },
  {
    id: 'rms-amplitude',
    title: '06. RMS Amplitude and Total Average Power (Ω)',
    category: 'Statistics',
    tex: '\\Omega_{\\text{Ray}} = E[r^2] = 2\\sigma^2 \\implies r_{\\text{rms,Ray}} = \\sqrt{2}\\,\\sigma, \\qquad \\Omega_{\\text{Rice}} = A^2 + 2\\sigma^2 = 2\\sigma^2(1+K) \\implies r_{\\text{rms,Rice}} = \\sigma\\sqrt{2(1+K)}',
    notes:
      'Total average received envelope power Ω sums the diffuse power 2σ² and specular LOS power A². The RMS amplitude governs average SNR.',
    variables: [
      { symbol: 'Ω', meaning: 'Second moment / total mean-square envelope power E[r²]', unit: 'V²' },
      { symbol: 'r_rms', meaning: 'Root-Mean-Square envelope amplitude √Ω', unit: 'V' },
    ],
  },
  {
    id: 'fading-probability',
    title: '07. Fading / Outage Probability & Fade Margin',
    category: 'Statistics',
    tex: 'P_{\\text{fade}}(r_{\\text{th}}) = P(R \\le r_{\\text{th}}) = F_R(r_{\\text{th}}) = 1 - Q_1\\!\\left(\\sqrt{2K},\\, \\frac{r_{\\text{th}}}{\\sigma}\\right), \\qquad \\text{FM}_{\\text{dB}} = 20\\log_{10}\\!\\left(\\frac{r_{\\text{rms}}}{r_{\\text{th}}}\\right)',
    notes:
      'Outage occurs whenever the faded envelope drops below receiver sensitivity threshold r_th. Q₁(a, b) is the first-order Marcum Q-function.',
    variables: [
      { symbol: 'r_th', meaning: 'Minimum required envelope threshold for reliable detection', unit: 'V' },
      { symbol: 'Q₁(a,b)', meaning: 'First-order Marcum Q-function', unit: 'Dimensionless [0, 1]' },
      { symbol: 'FM_dB', meaning: 'Fade margin between RMS envelope and threshold', unit: 'dB' },
    ],
  },
];

export function FormulasView() {
  return (
    <div className="space-y-5">
      <div className="bg-white border border-slate-200 rounded-lg p-5">
        <h2 className="text-base font-semibold text-slate-900">
          Mathematical Equations & Variable Reference
        </h2>
        <p className="text-xs text-slate-500 mt-1">
          Standard wireless communications formulations for small-scale envelope fading (Rappaport / Goldsmith / Proakis conventions).
        </p>
      </div>

      <div className="space-y-4">
        {FORMULAS.map((item) => {
          const catColor =
            item.category === 'Rayleigh'
              ? 'text-blue-700'
              : item.category === 'Rician'
                ? 'text-orange-700'
                : 'text-slate-600';
          return (
            <section
              key={item.id}
              className="bg-white border border-slate-200 rounded-lg p-5 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-900">{item.title}</h3>
                <span className={`text-xs font-medium ${catColor}`}>{item.category} Formulation</span>
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-md px-4 py-3 overflow-x-auto text-slate-900">
                <MathFormula tex={item.tex} displayMode />
              </div>

              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{item.notes}</p>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border border-slate-200 rounded">
                  <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                    <tr>
                      <th className="py-2 px-3 font-semibold w-28">Symbol</th>
                      <th className="py-2 px-3 font-semibold">Definition</th>
                      <th className="py-2 px-3 font-semibold w-36">Physical Unit</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {item.variables.map((v) => (
                      <tr key={v.symbol}>
                        <td className="py-2 px-3 font-mono font-semibold text-slate-900">{v.symbol}</td>
                        <td className="py-2 px-3 text-slate-700">{v.meaning}</td>
                        <td className="py-2 px-3 font-mono text-slate-500">{v.unit}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
