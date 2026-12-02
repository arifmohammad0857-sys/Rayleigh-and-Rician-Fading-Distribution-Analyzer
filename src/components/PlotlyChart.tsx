import Plotly from 'plotly.js-dist-min';
import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';

export interface PlotlyChartHandle {
  toPngDataUrl: (width?: number, height?: number) => Promise<string>;
  downloadPng: (filename: string, width?: number, height?: number) => Promise<void>;
  relayout: (update: Partial<Plotly.Layout>) => void;
  getElement: () => HTMLDivElement | null;
}

interface PlotlyChartProps {
  data: Plotly.Data[];
  layout: Partial<Plotly.Layout>;
  config?: Partial<Plotly.Config>;
  className?: string;
  style?: React.CSSProperties;
  onPlotClick?: (event: Plotly.PlotMouseEvent) => void;
}

export const PlotlyChart = forwardRef<PlotlyChartHandle, PlotlyChartProps>(function PlotlyChart(
  { data, layout, config, className = '', style, onPlotClick },
  ref
) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const clickHandlerRef = useRef(onPlotClick);
  clickHandlerRef.current = onPlotClick;

  useImperativeHandle(ref, () => ({
    async toPngDataUrl(width = 1100, height = 620) {
      if (!containerRef.current) return '';
      return Plotly.toImage(containerRef.current, {
        format: 'png',
        width,
        height,
      });
    },
    async downloadPng(filename: string, width = 1600, height = 1000) {
      if (!containerRef.current) return;
      const dataUrl = await Plotly.toImage(containerRef.current, {
        format: 'png',
        width,
        height,
      });
      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = filename.endsWith('.png') ? filename : `${filename}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    },
    relayout(update: Partial<Plotly.Layout>) {
      if (containerRef.current) {
        void Plotly.relayout(containerRef.current, update);
      }
    },
    getElement() {
      return containerRef.current;
    },
  }));

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const mergedLayout: Partial<Plotly.Layout> = {
      font: {
        family: '"IBM Plex Sans", system-ui, sans-serif',
        color: '#1E293B',
        size: 12,
      },
      paper_bgcolor: '#FFFFFF',
      plot_bgcolor: '#FFFFFF',
      hovermode: 'x unified',
      ...layout,
    };

    const mergedConfig: Partial<Plotly.Config> = {
      responsive: true,
      displaylogo: false,
      modeBarButtonsToRemove: ['lasso2d', 'select2d', 'sendDataToCloud'],
      ...config,
    };

    void Plotly.react(el, data, mergedLayout, mergedConfig);
  }, [data, layout, config]);

  useEffect(() => {
    const el = containerRef.current as (HTMLDivElement & {
      on?: (ev: string, cb: (e: Plotly.PlotMouseEvent) => void) => void;
      removeAllListeners?: (ev: string) => void;
    }) | null;
    if (!el) return;

    const handler = (ev: Plotly.PlotMouseEvent) => {
      clickHandlerRef.current?.(ev);
    };

    if (typeof el.on === 'function') {
      el.on('plotly_click', handler);
    }

    return () => {
      if (typeof el.removeAllListeners === 'function') {
        el.removeAllListeners('plotly_click');
      }
    };
  }, [data]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const observer = new ResizeObserver(() => {
      if (containerRef.current) {
        void Plotly.Plots.resize(containerRef.current);
      }
    });
    observer.observe(el);

    return () => {
      observer.disconnect();
      if (containerRef.current) {
        Plotly.purge(containerRef.current);
      }
    };
  }, []);

  return <div ref={containerRef} className={className} style={style} />;
});
