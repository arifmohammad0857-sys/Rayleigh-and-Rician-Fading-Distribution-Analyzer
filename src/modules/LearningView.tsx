import { ChevronDown, ChevronUp, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { MathFormula } from '../components/MathFormula';

interface VivaItem {
  id: number;
  topic: string;
  question: string;
  answer: string;
}

const VIVA_QUESTIONS: VivaItem[] = [
  {
    id: 1,
    topic: 'Fundamentals',
    question: 'What is small-scale fading and what causes it physically?',
    answer:
      'Small-scale fading refers to rapid fluctuations in received signal amplitude, phase, and multipath delay over travel distances on the order of half a wavelength (λ/2) or short time intervals. It is caused by constructive and destructive interference among multiple reflected, diffracted, and scattered propagation paths arriving with different phases and delays.',
  },
  {
    id: 2,
    topic: 'Rayleigh',
    question: 'Why does the signal envelope follow a Rayleigh distribution in NLOS channels?',
    answer:
      'By the Central Limit Theorem, when a large number of independently scattered NLOS multipath waves arrive with uniform random phases in [0, 2π), the complex baseband signal decomposes into two independent, identically distributed zero-mean Gaussian components (in-phase X and quadrature Y, each with variance σ²). The magnitude R = √(X² + Y²) of two orthogonal zero-mean Gaussians is mathematically Rayleigh-distributed.',
  },
  {
    id: 3,
    topic: 'Rician',
    question: 'When should a wireless link be modeled using Rician fading instead of Rayleigh fading?',
    answer:
      'Rician fading is used whenever there is a stationary, non-fading dominant Line-of-Sight (LOS) or strong specular reflection path alongside scattered multipath components—such as suburban macrocells, indoor Wi-Fi with visible APs, drone/UAV air-to-ground links, and satellite or microwave backhaul channels.',
  },
  {
    id: 4,
    topic: 'K-Factor',
    question: 'Define the Rician K-factor and state its limiting cases.',
    answer:
      'The Rician K-factor is the ratio of power in the specular LOS component (A²/2) to the total diffuse scattered multipath power (σ² per quadrature branch, or 2σ² total power so K = A² / (2σ²)). When K = 0 (-∞ dB), A = 0 and Rician reduces identically to Rayleigh fading. As K → ∞, the channel approaches an unfaded AWGN link with constant envelope A.',
  },
  {
    id: 5,
    topic: 'PDF vs CDF',
    question: 'What is the physical difference between the PDF f_R(r) and the CDF F_R(r)?',
    answer:
      'The PDF f_R(r) represents probability density per unit amplitude (and can exceed 1 for narrow distributions with small σ). The CDF F_R(r) = ∫₀ʳ f_R(u) du is dimensionless in [0, 1] and directly gives the outage or fading probability P(R ≤ r) that the signal drops below threshold r.',
  },
  {
    id: 6,
    topic: 'Statistics',
    question: 'How does increasing K affect the mean, variance, and deep-fade probability?',
    answer:
      'For fixed scatter scale σ, increasing K raises the LOS amplitude A = σ√(2K), increasing both the mean and RMS envelope. More importantly, relative dispersion (std/mean) shrinks rapidly and the probability of deep fades near r → 0 drops dramatically, lowering outage probability.',
  },
  {
    id: 7,
    topic: 'Bessel Function',
    question: 'Why does the Rician PDF contain the modified Bessel function I₀(·), and why use scaled Bessel in computation?',
    answer:
      'I₀(rA/σ²) arises naturally when integrating the joint Gaussian distribution of (X − A, Y) over all angles θ ∈ [0, 2π). Numerically, for large arguments x = rA/σ², I₀(x) grows exponentially like eˣ/√(2πx) and overflows IEEE-754 floating-point (>1.8×10³⁰⁸ at x > 709). Using the exponentially scaled form e⁻ˣI₀(x) combined with exp(-(r−A)²/(2σ²)) keeps all terms bounded in [0, 1].',
  },
  {
    id: 8,
    topic: 'Rayleigh Stats',
    question: 'What are the mode, mean, and RMS values of a Rayleigh distribution in terms of σ?',
    answer:
      'Mode (peak of PDF) = σ; Median = σ√(2 ln 2) ≈ 1.1774σ; Mean = σ√(π/2) ≈ 1.2533σ; RMS amplitude = √2·σ ≈ 1.4142σ; and Variance = (2 − π/2)σ² ≈ 0.4292σ².',
  },
  {
    id: 9,
    topic: 'Power Distribution',
    question: 'If the envelope r is Rayleigh distributed, what distribution does the instantaneous received power P = r² follow?',
    answer:
      'If envelope r is Rayleigh(σ), then instantaneous power P = r² follows an exponential distribution with mean Ω = 2σ²: f_P(p) = (1/Ω) exp(−p/Ω) for p ≥ 0. For Rician envelopes, P = r² follows a non-central chi-square distribution with 2 degrees of freedom.',
  },
  {
    id: 10,
    topic: 'Link Design',
    question: 'Why does Rayleigh fading require a larger fade margin than Rician fading for the same outage target?',
    answer:
      'At low outage probabilities (e.g., 1% or 0.1%), the Rayleigh CDF decays linearly with power (F(p) ≈ p/Ω), demanding roughly 20 dB fade margin for 1% outage and 30 dB for 0.1% outage. A Rician channel with K ≥ 6 dB concentrates energy around the LOS path, cutting the required fade margin substantially.',
  },
];

export function LearningView() {
  const [activeTab, setActiveTab] = useState<'theory' | 'phasor' | 'viva'>('theory');
  const [openIds, setOpenIds] = useState<number[]>([1, 2, 4]);
  const [search, setSearch] = useState('');
  const [phasorK, setPhasorK] = useState(3);

  const toggleViva = (id: number) => {
    setOpenIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const filteredViva = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return VIVA_QUESTIONS;
    return VIVA_QUESTIONS.filter(
      (item) =>
        item.question.toLowerCase().includes(q) ||
        item.answer.toLowerCase().includes(q) ||
        item.topic.toLowerCase().includes(q)
    );
  }, [search]);

  // Deterministic illustration phasors for LOS + scattered NLOS diagram
  const scatterVectors = [
    { dx: 24, dy: -16 },
    { dx: -14, dy: -22 },
    { dx: 18, dy: 20 },
    { dx: -22, dy: 12 },
    { dx: 12, dy: -18 },
  ];
  const losLength = Math.min(130, Math.sqrt(2 * phasorK) * 32);

  return (
    <div className="space-y-6">
      {/* Sub-navigation */}
      <div className="bg-white border border-slate-200 rounded-lg p-3 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">
            Wireless Fading Theory & Viva Preparation
          </h2>
          <p className="text-xs text-slate-500">
            Conceptual foundations, LOS vs NLOS geometry, K-factor interpretation, and exam questions.
          </p>
        </div>
        <div className="inline-flex bg-slate-100 p-1 rounded-lg">
          {[
            { id: 'theory', label: '01. Core Theory & K-Factor' },
            { id: 'phasor', label: '02. LOS / NLOS Phasor Model' },
            { id: 'viva', label: '03. Viva Q&A (10)' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id as typeof activeTab)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === t.id ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {activeTab === 'theory' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
              <h3 className="text-sm font-semibold text-slate-900">Small-Scale Multipath Fading</h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                In wireless propagation, the transmitted radio wave encounters buildings, terrain, vehicles, and foliage,
                generating multiple copies (multipath components) that arrive at the receiver antenna with distinct
                attenuations, time delays, and carrier phase shifts:
              </p>
              <div className="bg-slate-50 border border-slate-200 rounded p-3 overflow-x-auto">
                <MathFormula tex="s_{\text{rx}}(t) = \text{Re}\left\{ \left[ A e^{j\theta_0} + \sum_{i=1}^{N} \alpha_i(t) e^{j\phi_i(t)} \right] e^{j 2\pi f_c t} \right\}" displayMode />
              </div>
              <p className="text-sm text-slate-600 leading-relaxed">
                Small-scale fading occurs over movements on the order of one carrier wavelength (e.g., ~12.5 cm at 2.4 GHz)
                as these phasors rotate and alternate between constructive reinforcement and deep destructive nulls.
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
              <h3 className="text-sm font-semibold text-slate-900">Rayleigh vs Rician Comparison</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border border-slate-200">
                  <thead className="bg-slate-50 border-b border-slate-200">
                    <tr>
                      <th className="py-2 px-3 font-semibold">Property</th>
                      <th className="py-2 px-3 font-semibold text-blue-700">Rayleigh</th>
                      <th className="py-2 px-3 font-semibold text-orange-700">Rician</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700">
                    <tr>
                      <td className="py-2 px-3 font-medium">Propagation Path</td>
                      <td className="py-2 px-3">Pure NLOS scattered paths</td>
                      <td className="py-2 px-3">Dominant LOS + scattered NLOS</td>
                    </tr>
                    <tr>
                      <td className="py-2 px-3 font-medium">K-Factor</td>
                      <td className="py-2 px-3 font-mono">K = 0 (-∞ dB)</td>
                      <td className="py-2 px-3 font-mono">K &gt; 0 (typically 1 to 20 dB)</td>
                    </tr>
                    <tr>
                      <td className="py-2 px-3 font-medium">Baseband I/Q Mean</td>
                      <td className="py-2 px-3">Zero mean (0, 0)</td>
                      <td className="py-2 px-3">Non-zero mean (A, 0)</td>
                    </tr>
                    <tr>
                      <td className="py-2 px-3 font-medium">Deep Fade Severity</td>
                      <td className="py-2 px-3">Severe (worst-case baseline)</td>
                      <td className="py-2 px-3">Reduced as K increases</td>
                    </tr>
                    <tr>
                      <td className="py-2 px-3 font-medium">Real Environments</td>
                      <td className="py-2 px-3">Dense urban, indoor NLOS</td>
                      <td className="py-2 px-3">Suburban, satellite, UAV, microcells</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* K-Factor Interpretation Guide */}
          <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
            <h3 className="text-sm font-semibold text-slate-900">Practical K-Factor Interpretation Table</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              {[
                {
                  range: 'K = 0 (-∞ dB)',
                  title: 'Pure NLOS (Rayleigh)',
                  desc: 'Zero LOS power. Severe multipath nulls; requires maximum diversity or fade margin.',
                },
                {
                  range: 'K = 0.5 – 2 (-3 to +3 dB)',
                  title: 'Weak / Obstructed LOS',
                  desc: 'Scattered power is comparable to LOS; moderate fading common in urban streets.',
                },
                {
                  range: 'K = 3 – 10 (+5 to +10 dB)',
                  title: 'Clear Microcell / Indoor LOS',
                  desc: 'Strong direct path stabilizes envelope; steep reduction in deep-fade probability.',
                },
                {
                  range: 'K > 15 (> +12 dB)',
                  title: 'Dominant LOS / Satellite',
                  desc: 'Envelope closely approximates Gaussian N(A, σ²); nearly constant link amplitude.',
                },
              ].map((card) => (
                <div key={card.range} className="border border-slate-200 rounded-md p-3.5 bg-slate-50/50">
                  <div className="font-mono font-semibold text-orange-700">{card.range}</div>
                  <div className="font-semibold text-slate-900 mt-1">{card.title}</div>
                  <p className="text-slate-600 mt-1 leading-relaxed">{card.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'phasor' && (
        <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Interactive LOS vs NLOS Complex Phasor Addition
              </h3>
              <p className="text-xs text-slate-500">
                Adjust K to observe how the specular LOS vector A anchors the scattered multipath walk away from the origin (deep fade null).
              </p>
            </div>
            <div className="flex items-center gap-3">
              <label htmlFor="learn-k" className="text-xs font-medium text-slate-700">
                K-Factor: <span className="font-mono font-semibold">{phasorK}</span>
              </label>
              <input
                id="learn-k"
                type="range"
                min={0}
                max={12}
                step={0.5}
                value={phasorK}
                onChange={(e) => setPhasorK(parseFloat(e.target.value))}
                className="w-44 accent-orange-600 cursor-pointer"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-center">
            <div className="border border-slate-200 rounded-lg bg-slate-50 p-3">
              <svg viewBox="0 0 420 260" className="w-full h-auto" role="img" aria-label="Complex Phasor Diagram for Rayleigh and Rician Fading">
                {/* Coordinate Axes */}
                <line x1="20" y1="130" x2="400" y2="130" stroke="#CBD5E1" strokeWidth="1" />
                <line x1="120" y1="20" x2="120" y2="240" stroke="#CBD5E1" strokeWidth="1" />
                <text x="372" y="122" fontSize="11" fill="#64748B">I (Re)</text>
                <text x="126" y="32" fontSize="11" fill="#64748B">Q (Im)</text>

                {/* Origin deep-fade zone */}
                <circle cx="120" cy="130" r="22" fill="rgba(225,29,72,0.08)" stroke="#FDA4AF" strokeDasharray="3 3" />
                <text x="86" y="168" fontSize="10" fill="#BE123C">Deep Fade Zone</text>

                {/* LOS Vector A */}
                {phasorK > 0 && (
                  <>
                    <line
                      x1="120"
                      y1="130"
                      x2={120 + losLength}
                      y2="130"
                      stroke="#EA580C"
                      strokeWidth="3"
                    />
                    <circle cx={120 + losLength} cy="130" r="3.5" fill="#EA580C" />
                    <text x={120 + losLength * 0.4} y="120" fontSize="11" fontWeight="600" fill="#C2410C">
                      LOS A
                    </text>
                  </>
                )}

                {/* Scattered Multipath Walk */}
                {(() => {
                  let cx = 120 + losLength;
                  let cy = 130;
                  const segments = scatterVectors.map((v, idx) => {
                    const nx = cx + v.dx;
                    const ny = cy + v.dy;
                    const el = (
                      <g key={idx}>
                        <line x1={cx} y1={cy} x2={nx} y2={ny} stroke="#2563EB" strokeWidth="1.8" strokeDasharray="4 2" />
                        <circle cx={nx} cy={ny} r="2.5" fill="#2563EB" />
                      </g>
                    );
                    cx = nx;
                    cy = ny;
                    return el;
                  });
                  return (
                    <>
                      {segments}
                      {/* Resultant Envelope R */}
                      <line x1="120" y1="130" x2={cx} y2={cy} stroke="#0F172A" strokeWidth="2.5" />
                      <circle cx={cx} cy={cy} r="4.5" fill="#0F172A" />
                      <text x={cx + 8} y={cy + 4} fontSize="11" fontWeight="600" fill="#0F172A">
                        Resultant r
                      </text>
                    </>
                  );
                })()}
              </svg>
            </div>

            <div className="space-y-3 text-sm text-slate-600 leading-relaxed">
              <p>
                <strong className="text-blue-700">NLOS Scattered Walk (Blue dashed):</strong> Represents the random
                phasor sum of reflected and diffracted paths. When <span className="font-mono">K = 0</span>, the walk
                starts at the origin <span className="font-mono">(0, 0)</span> and frequently enters the shaded deep-fade
                zone near zero amplitude.
              </p>
              <p>
                <strong className="text-orange-700">LOS Specular Anchor (Orange solid):</strong> When{' '}
                <span className="font-mono">K &gt; 0</span>, the deterministic LOS vector{' '}
                <span className="font-mono">A = σ√(2K)</span> shifts the center of the random walk rightward away from
                the origin, stabilizing the resultant envelope <span className="font-mono">r</span>.
              </p>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'viva' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[240px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter viva questions by keyword (e.g., Bessel, K-factor, outage, NLOS)..."
                className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setOpenIds(VIVA_QUESTIONS.map((q) => q.id))}
                className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md cursor-pointer"
              >
                Expand All
              </button>
              <button
                type="button"
                onClick={() => setOpenIds([])}
                className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md cursor-pointer"
              >
                Collapse All
              </button>
            </div>
          </div>

          <div className="space-y-2.5">
            {filteredViva.map((item) => {
              const isOpen = openIds.includes(item.id);
              return (
                <div key={item.id} className="bg-white border border-slate-200 rounded-lg overflow-hidden">
                  <button
                    type="button"
                    onClick={() => toggleViva(item.id)}
                    className="w-full px-4 py-3.5 text-left flex items-center justify-between gap-4 hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    <div className="space-y-0.5">
                      <span className="text-[11px] font-medium text-slate-500">
                        Q{item.id.toString().padStart(2, '0')} · {item.topic}
                      </span>
                      <div className="text-sm font-semibold text-slate-900">{item.question}</div>
                    </div>
                    {isOpen ? (
                      <ChevronUp className="w-4 h-4 text-slate-500 shrink-0" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" />
                    )}
                  </button>
                  {isOpen && (
                    <div className="px-4 pb-4 pt-1 text-sm text-slate-600 leading-relaxed border-t border-slate-100 bg-slate-50/40">
                      {item.answer}
                    </div>
                  )}
                </div>
              );
            })}
            {filteredViva.length === 0 && (
              <div className="bg-white border border-slate-200 rounded-lg p-6 text-center text-xs text-slate-500">
                No viva questions matched "{search}".
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
