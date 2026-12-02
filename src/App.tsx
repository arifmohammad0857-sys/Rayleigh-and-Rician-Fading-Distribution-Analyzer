import {
  Activity,
  BookOpen,
  Calculator,
  FileText,
  GitCompare,
  Grid3X3,
  LayoutDashboard,
  Menu,
  Radio,
  Sigma,
  Table2,
  Waves,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { CalculatorView } from './modules/CalculatorView';
import { ComparisonView } from './modules/ComparisonView';
import { DashboardView } from './modules/DashboardView';
import { FormulasView } from './modules/FormulasView';
import { GraphPaperView } from './modules/GraphPaperView';
import { LearningView } from './modules/LearningView';
import { RayleighView } from './modules/RayleighView';
import { ReportView } from './modules/ReportView';
import { RicianView } from './modules/RicianView';
import { TablesView } from './modules/TablesView';
import type { ModuleId } from './types/fading';
import { kLinearToDb } from './utils/fadingMath';

interface NavItem {
  id: ModuleId;
  label: string;
  subtitle: string;
  icon: typeof LayoutDashboard;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', subtitle: 'Overview & live PDF/CDF', icon: LayoutDashboard },
  { id: 'rayleigh', label: 'Rayleigh Fading', subtitle: 'NLOS multipath envelope', icon: Waves },
  { id: 'rician', label: 'Rician Fading', subtitle: 'LOS + K-factor simulator', icon: Radio },
  { id: 'comparison', label: 'Comparison', subtitle: 'PDF & CDF side-by-side', icon: GitCompare },
  { id: 'graph-paper', label: 'Graph Paper', subtitle: 'Grid plot & PNG export', icon: Grid3X3 },
  { id: 'calculator', label: 'Calculator', subtitle: 'Point PDF, CDF & stats', icon: Calculator },
  { id: 'tables', label: 'Numerical Tables', subtitle: 'Multi-K values & CSV', icon: Table2 },
  { id: 'formulas', label: 'Formula Reference', subtitle: 'Equations & variables', icon: Sigma },
  { id: 'report', label: 'Practical Report', subtitle: 'Downloadable PDF lab', icon: FileText },
  { id: 'learning', label: 'Learning Module', subtitle: 'Theory & viva Q&A', icon: BookOpen },
];

export default function App() {
  const [activeModule, setActiveModule] = useState<ModuleId>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Synchronized global simulation parameters
  const [sigma, setSigma] = useState(1.0);
  const [kLinear, setKLinear] = useState(3.0);
  const [thresholdR, setThresholdR] = useState(1.0);

  const handleReset = () => {
    setSigma(1.0);
    setKLinear(3.0);
    setThresholdR(1.0);
  };

  const handleSelectModule = (id: ModuleId) => {
    setActiveModule(id);
    setMobileMenuOpen(false);
  };

  const currentNav = NAV_ITEMS.find((item) => item.id === activeModule) ?? NAV_ITEMS[0];

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      {/* Mobile Sidebar Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 bg-slate-950/60 z-40 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Dark Scientific Navigation Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-68 bg-slate-950 text-slate-200 flex flex-col border-r border-slate-800 transition-transform duration-200 lg:static lg:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="px-5 py-5 border-b border-slate-800 flex items-start justify-between gap-2">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-blue-400">
              <Activity className="w-4 h-4 shrink-0" />
              <span className="text-[11px] font-semibold tracking-wider uppercase">
                RF Channel Lab
              </span>
            </div>
            <h1 className="text-sm font-bold tracking-tight text-white leading-snug">
              RAYLEIGH &amp; RICIAN FADING DISTRIBUTION ANALYZER
            </h1>
            <p className="text-[11px] text-slate-400 leading-snug">
              Small-Scale Fading Analysis in Wireless Communication.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="lg:hidden p-1.5 text-slate-400 hover:text-white rounded cursor-pointer"
            aria-label="Close navigation menu"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1" aria-label="Analyzer Modules">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = item.id === activeModule;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectModule(item.id)}
                className={`w-full text-left px-3 py-2.5 rounded-md flex items-center gap-3 transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-slate-800 text-white'
                    : 'text-slate-400 hover:text-slate-100 hover:bg-slate-900'
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    isActive
                      ? item.id === 'rician'
                        ? 'text-orange-400'
                        : 'text-blue-400'
                      : 'text-slate-500'
                  }`}
                />
                <div className="min-w-0">
                  <div className="text-xs font-semibold truncate">{item.label}</div>
                  <div className="text-[11px] text-slate-500 truncate">{item.subtitle}</div>
                </div>
              </button>
            );
          })}
        </nav>

        {/* Synchronized Channel State Summary in Sidebar Footer */}
        <div className="px-4 py-3.5 border-t border-slate-800 bg-slate-900/60 text-xs space-y-1.5">
          <div className="text-[11px] font-medium text-slate-400">Active Channel State</div>
          <div className="flex items-center justify-between font-mono tabular-nums text-slate-200">
            <span>σ = {sigma.toFixed(2)} V</span>
            <span>K = {kLinear.toFixed(2)}</span>
          </div>
          <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-400">
            <span>r_th = {thresholdR.toFixed(2)} V</span>
            <span>{kLinear === 0 ? '-∞ dB' : `${kLinearToDb(kLinear).toFixed(1)} dB`}</span>
          </div>
        </div>
      </aside>

      {/* Main Light Scientific Workspace */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="bg-white border-b border-slate-200 px-4 sm:px-6 py-3.5 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-1 text-slate-700 hover:bg-slate-100 rounded-md cursor-pointer"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-bold text-slate-900 truncate">
                {currentNav.label}
              </h2>
              <p className="text-xs text-slate-500 truncate hidden sm:block">
                {currentNav.subtitle} · Rayleigh (Blue) vs Rician (Orange)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="hidden md:flex items-center gap-3 text-xs font-mono tabular-nums text-slate-600 pr-2 border-r border-slate-200">
              <span className="text-blue-700 font-medium">Rayleigh: σ={sigma.toFixed(2)}</span>
              <span aria-hidden="true">·</span>
              <span className="text-orange-700 font-medium">Rician: K={kLinear.toFixed(2)}</span>
            </div>
            <button
              type="button"
              onClick={() => setActiveModule('report')}
              className="px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Practical Report PDF
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">
          {activeModule === 'dashboard' && (
            <DashboardView
              sigma={sigma}
              onSigmaChange={setSigma}
              kLinear={kLinear}
              onKLinearChange={setKLinear}
              thresholdR={thresholdR}
              onThresholdRChange={setThresholdR}
              onReset={handleReset}
              onNavigate={handleSelectModule}
            />
          )}
          {activeModule === 'rayleigh' && (
            <RayleighView
              sigma={sigma}
              onSigmaChange={setSigma}
              thresholdR={thresholdR}
              onThresholdRChange={setThresholdR}
              onReset={handleReset}
            />
          )}
          {activeModule === 'rician' && (
            <RicianView
              sigma={sigma}
              onSigmaChange={setSigma}
              kLinear={kLinear}
              onKLinearChange={setKLinear}
              thresholdR={thresholdR}
              onThresholdRChange={setThresholdR}
              onReset={handleReset}
            />
          )}
          {activeModule === 'comparison' && (
            <ComparisonView
              sigma={sigma}
              onSigmaChange={setSigma}
              kLinear={kLinear}
              onKLinearChange={setKLinear}
              thresholdR={thresholdR}
              onThresholdRChange={setThresholdR}
              onReset={handleReset}
            />
          )}
          {activeModule === 'graph-paper' && (
            <GraphPaperView sigma={sigma} kLinear={kLinear} />
          )}
          {activeModule === 'calculator' && (
            <CalculatorView defaultSigma={sigma} defaultK={kLinear} defaultR={thresholdR} />
          )}
          {activeModule === 'tables' && (
            <TablesView
              sigma={sigma}
              onSigmaChange={setSigma}
              kLinear={kLinear}
              onKLinearChange={setKLinear}
            />
          )}
          {activeModule === 'formulas' && <FormulasView />}
          {activeModule === 'report' && (
            <ReportView sigma={sigma} kLinear={kLinear} thresholdR={thresholdR} />
          )}
          {activeModule === 'learning' && <LearningView />}
        </main>
      </div>
    </div>
  );
}
