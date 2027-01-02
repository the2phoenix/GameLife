import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CategoryScale,
  Chart,
  LinearScale,
  LineController,
  LineElement,
  PointElement,
  Tooltip,
  type ChartConfiguration,
} from 'chart.js';
import { computeNumberLineSeries } from '../../core/progress';
import type { LogEventRow, TrackableRow } from '../../data/types';

Chart.register(LineController, CategoryScale, LinearScale, PointElement, LineElement, Tooltip);

interface LineGraphViewProps {
  trackables: TrackableRow[];
  events: LogEventRow[];
  todayLocal: string;
  timeZone: string;
}

export function LineGraphView({ trackables, events, todayLocal, timeZone }: LineGraphViewProps) {
  const numberTrackables = useMemo(
    () => trackables.filter((t) => !t.archived && t.kind === 'number'),
    [trackables],
  );

  const [selectedId, setSelectedId] = useState<string>(numberTrackables[0]?.id ?? '');
  const [rangeDays, setRangeDays] = useState<7 | 30 | 90>(30);
  const [showTable, setShowTable] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartRef = useRef<Chart<'line'> | null>(null);

  const activeTrackable =
    numberTrackables.find((t) => t.id === selectedId) ?? numberTrackables[0] ?? null;

  const series = useMemo(() => {
    if (!activeTrackable) return [];
    return computeNumberLineSeries(activeTrackable, events, todayLocal, rangeDays, timeZone);
  }, [activeTrackable, events, rangeDays, timeZone, todayLocal]);

  useEffect(() => {
    if (showTable || !activeTrackable || !canvasRef.current) {
      return;
    }

    const reducedMotion =
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

    const datasets: ChartConfiguration<'line'>['data']['datasets'] = [
      {
        label: activeTrackable.unit ? `${activeTrackable.name} (${activeTrackable.unit})` : activeTrackable.name,
        data: series.map((p) => p.value),
        borderColor: '#3DA9FF',
        backgroundColor: '#3DA9FF',
        borderWidth: 2,
        pointRadius: 3,
        spanGaps: true,
        tension: 0.2,
      },
    ];

    if (activeTrackable.mode === 'threshold') {
      datasets.push({
        label: `Target (${activeTrackable.targetValue})`,
        data: series.map(() => activeTrackable.targetValue),
        borderColor: '#22D3A6',
        borderWidth: 1.5,
        borderDash: [6, 4],
        pointRadius: 0,
      });
    }

    const config: ChartConfiguration<'line'> = {
      type: 'line',
      data: {
        labels: series.map((p) => p.date.slice(5)),
        datasets,
      },
      options: {
        responsive: true,
        animation: reducedMotion ? false : { duration: 350 },
        scales: {
          x: {
            ticks: { color: '#8FA0C8', maxTicksLimit: 7, font: { size: 11 } },
            grid: { color: 'rgba(27, 42, 74, 0.5)' },
          },
          y: {
            ticks: { color: '#8FA0C8', font: { size: 11, family: 'JetBrains Mono, monospace' } },
            grid: { color: '#1B2A4A' },
          },
        },
        plugins: {
          tooltip: {
            backgroundColor: '#111A33',
            borderColor: '#1B2A4A',
            borderWidth: 1,
            titleColor: '#E6ECFF',
            bodyColor: '#8FA0C8',
          },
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
  }, [activeTrackable, series, showTable]);

  if (numberTrackables.length === 0) {
    return (
      <div className="system-panel p-5 text-center text-sm text-text-muted">
        Line graphs track <strong>number</strong> items (like weight or deep work). Counters appear
        in the <strong>Hexagon</strong> and Axis Detail.
      </div>
    );
  }

  const loggedPoints = series.filter((p) => p.value !== null);

  return (
    <div className="system-panel anim-fade-in space-y-4 p-4">
      <div className="space-y-2">
        <label htmlFor="line-trackable" className="block text-xs font-medium text-text-muted">
          Trackable
        </label>
        <select
          id="line-trackable"
          value={activeTrackable?.id ?? ''}
          onChange={(e) => setSelectedId(e.target.value)}
          className="min-h-[44px] w-full rounded-[8px] border border-border bg-surface-2 px-3 text-sm text-text"
        >
          {numberTrackables.map((tk) => (
            <option key={tk.id} value={tk.id}>
              {tk.name}
              {tk.unit ? ` (${tk.unit})` : ''}
            </option>
          ))}
        </select>
      </div>

      <div className="flex items-center justify-between gap-2">
        <div className="flex gap-1.5">
          {([7, 30, 90] as const).map((days) => (
            <button
              key={days}
              type="button"
              aria-pressed={rangeDays === days}
              onClick={() => setRangeDays(days)}
              className={`numerals min-h-[40px] rounded-[8px] border px-3 text-xs font-medium ${
                rangeDays === days
                  ? 'border-primary bg-surface-2 text-primary'
                  : 'border-border bg-surface-2 text-text-muted'
              }`}
            >
              {days}d
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setShowTable((prev) => !prev)}
          className="min-h-[40px] rounded-[8px] border border-border bg-surface-2 px-3 text-xs font-medium text-text"
        >
          {showTable ? 'Show chart' : 'Show as table'}
        </button>
      </div>

      {showTable ? (
        loggedPoints.length === 0 ? (
          <p className="m-0 py-3 text-center text-sm text-text-muted">
            No entries in the last {rangeDays} days.
          </p>
        ) : (
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-border text-xs text-text-muted">
                <th className="py-2 font-medium">Date</th>
                <th className="py-2 text-right font-medium">Value</th>
              </tr>
            </thead>
            <tbody>
              {loggedPoints.map((pt) => (
                <tr key={pt.date} className="border-b border-border/60 last:border-b-0">
                  <td className="numerals py-2 text-text-muted">{pt.date}</td>
                  <td className="numerals py-2 text-right font-semibold text-primary">
                    {pt.value}
                    {activeTrackable?.unit ? ` ${activeTrackable.unit}` : ''}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )
      ) : (
        <div>
          <canvas
            ref={canvasRef}
            aria-label={`${activeTrackable?.name ?? 'Trackable'} line chart over ${rangeDays} days`}
            role="img"
          />
        </div>
      )}
    </div>
  );
}
