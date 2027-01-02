import { useEffect, useRef, useState } from 'react';
import {
  Chart,
  Filler,
  LineElement,
  PointElement,
  RadarController,
  RadialLinearScale,
  Tooltip,
  type ChartConfiguration,
} from 'chart.js';
import { CATEGORY_COLORS } from '../../core/constants';
import type { CategoryScore } from '../../core/progress';
import { CategoryIcon } from '../../ui/components/CategoryIcons';

Chart.register(RadarController, RadialLinearScale, PointElement, LineElement, Filler, Tooltip);

interface HexagonChartProps {
  axes: CategoryScore[];
  calibrating: boolean;
  onSelectAxis: (axis: CategoryScore) => void;
}

export function HexagonChart({ axes, calibrating, onSelectAxis }: HexagonChartProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartRef = useRef<Chart<'radar'> | null>(null);
  const [showTable, setShowTable] = useState(false);

  const strongest =
    axes.length > 0 ? [...axes].sort((a, b) => b.score - a.score)[0] : null;
  const weakest =
    axes.length > 0 ? [...axes].sort((a, b) => a.score - b.score)[0] : null;

  const summaryText =
    strongest && weakest && axes.length >= 2
      ? `${strongest.name} is strongest at ${strongest.score}%, ${weakest.name} weakest at ${weakest.score}%.`
      : axes[0]
        ? `${axes[0].name} is at ${axes[0].score}%.`
        : 'No categories yet.';

  useEffect(() => {
    if (showTable || axes.length < 3 || !canvasRef.current) {
      return;
    }

    const reducedMotion =
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

    const config: ChartConfiguration<'radar'> = {
      type: 'radar',
      data: {
        labels: axes.map((a) => `${a.name} ${Math.round(a.score)}`),
        datasets: [
          {
            label: '30-day consistency %',
            data: axes.map((a) => (calibrating ? Math.max(a.score, 20) : a.score)),
            fill: !calibrating,
            backgroundColor: 'rgba(61, 169, 255, 0.22)',
            borderColor: calibrating ? 'rgba(61, 169, 255, 0.7)' : '#3DA9FF',
            borderDash: calibrating ? [6, 4] : [],
            borderWidth: 2,
            pointBackgroundColor: axes.map((a) => CATEGORY_COLORS[a.color] ?? '#3DA9FF'),
            pointBorderColor: '#05070D',
            pointBorderWidth: 1.5,
            pointRadius: 5,
            pointHoverRadius: 7,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: true,
        animation: reducedMotion ? false : { duration: 400 },
        scales: {
          r: {
            min: 0,
            max: 100,
            ticks: {
              stepSize: 50,
              color: '#8FA0C8',
              backdropColor: 'transparent',
              font: { size: 11, family: 'JetBrains Mono, monospace' },
            },
            grid: { color: '#1B2A4A' },
            angleLines: { color: '#1B2A4A' },
            pointLabels: {
              color: '#E6ECFF',
              font: { size: 12, family: 'Inter, system-ui, sans-serif', weight: 600 },
            },
          },
        },
        plugins: {
          tooltip: {
            backgroundColor: '#111A33',
            borderColor: '#1B2A4A',
            borderWidth: 1,
            titleColor: '#E6ECFF',
            bodyColor: '#8FA0C8',
            callbacks: {
              label: (ctx) => ` ${ctx.parsed.r}% consistency`,
            },
          },
        },
        onClick: (_event, elements) => {
          const hit = elements[0];
          if (hit && axes[hit.index]) {
            onSelectAxis(axes[hit.index]!);
          }
        },
      },
    };

    if (chartRef.current) {
      chartRef.current.destroy();
    }
    chartRef.current = new Chart(canvasRef.current, config);

    return () => {
      chartRef.current?.destroy();
      chartRef.current = null;
    };
  }, [axes, calibrating, onSelectAxis, showTable]);

  if (axes.length === 0) {
    return (
      <div className="system-panel p-5 text-center text-sm text-text-muted">
        Add categories in Goals to see your consistency hexagon.
      </div>
    );
  }

  return (
    <div className="system-panel anim-fade-in space-y-4 p-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="m-0 text-xs font-medium text-text-muted">Last 30 days · consistency</p>
          {calibrating ? (
            <span className="numerals mt-1 inline-block rounded bg-warning/20 px-2 py-0.5 text-[11px] font-semibold text-warning">
              Calibrating (log 3+ days)
            </span>
          ) : null}
        </div>
        <button
          type="button"
          onClick={() => setShowTable((prev) => !prev)}
          className="min-h-[40px] shrink-0 rounded-[8px] border border-border bg-surface-2 px-3 text-xs font-medium text-text"
        >
          {showTable ? 'Show chart' : 'Show as table'}
        </button>
      </div>

      {axes.length < 3 || showTable ? (
        <div className="space-y-2.5">
          {axes.length < 3 && !showTable ? (
            <p className="m-0 text-xs text-text-muted">
              Showing bars until you have at least 3 categories ({axes.length}/3).
            </p>
          ) : null}
          {showTable ? (
            <table className="w-full border-collapse text-left text-sm">
              <caption className="sr-only">{summaryText}</caption>
              <thead>
                <tr className="border-b border-border text-xs text-text-muted">
                  <th className="py-2 font-medium">Category</th>
                  <th className="py-2 text-right font-medium">Level</th>
                  <th className="py-2 text-right font-medium">Consistency</th>
                </tr>
              </thead>
              <tbody>
                {axes.map((axis) => (
                  <tr
                    key={axis.categoryId}
                    onClick={() => onSelectAxis(axis)}
                    className="cursor-pointer border-b border-border/60 last:border-b-0"
                  >
                    <td className="py-2.5 font-medium text-text">{axis.name}</td>
                    <td className="numerals py-2.5 text-right text-text-muted">Lv {axis.level}</td>
                    <td className="numerals py-2.5 text-right font-semibold text-primary">
                      {axis.score}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            axes.map((axis) => {
              const color = CATEGORY_COLORS[axis.color] ?? CATEGORY_COLORS[0];
              return (
                <button
                  key={axis.categoryId}
                  type="button"
                  onClick={() => onSelectAxis(axis)}
                  className="w-full space-y-1.5 rounded-[8px] border border-border bg-surface-2 p-3 text-left"
                >
                  <div className="flex items-center justify-between gap-2 text-sm">
                    <span className="flex items-center gap-2 font-medium text-text">
                      <span style={{ color }}>
                        <CategoryIcon name={axis.icon} className="h-4 w-4" />
                      </span>
                      <span>{axis.name}</span>
                    </span>
                    <span className="numerals text-xs font-bold text-primary">{axis.score}%</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-surface">
                    <div
                      className="h-full rounded-full transition-[width] duration-300"
                      style={{ width: `${axis.score}%`, backgroundColor: color }}
                    />
                  </div>
                </button>
              );
            })
          )}
        </div>
      ) : (
        <div className="space-y-3">
          <div className="mx-auto max-w-[320px]">
            <canvas ref={canvasRef} aria-label={summaryText} role="img" />
          </div>
          <div className="flex flex-wrap justify-center gap-2">
            {axes.map((axis) => {
              const color = CATEGORY_COLORS[axis.color] ?? CATEGORY_COLORS[0];
              return (
                <button
                  key={axis.categoryId}
                  type="button"
                  onClick={() => onSelectAxis(axis)}
                  className="numerals inline-flex min-h-[36px] items-center gap-1.5 rounded-[8px] border border-border bg-surface-2 px-2.5 text-xs text-text hover:border-primary/50"
                >
                  <span style={{ color }}>
                    <CategoryIcon name={axis.icon} className="h-3.5 w-3.5" />
                  </span>
                  <span>{axis.name}</span>
                  <span className="font-bold text-primary">{Math.round(axis.score)}%</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <p className="m-0 text-center text-xs text-text-muted">{summaryText}</p>
    </div>
  );
}
