"use client"

import type { BacktestLabGroupStats, BacktestLabSortDirection, BacktestLabSortKey } from "@/lib/backtestLabAnalytics"
import {
  formatBacktestLabAvgR,
  formatBacktestLabNetPnl,
  formatBacktestLabWinRate,
  pnlToneClass,
  type BacktestLabTableColumn,
} from "./backtestLabTableFormat"

type BacktestLabSortableTableProps = {
  rows: BacktestLabGroupStats[]
  columns: BacktestLabTableColumn[]
  sortKey: BacktestLabSortKey
  sortDirection: BacktestLabSortDirection
  onSort: (key: BacktestLabSortKey) => void
  emptyMessage: string
  getRowKey: (row: BacktestLabGroupStats) => string
  onRowClick?: (row: BacktestLabGroupStats) => void
  selectedRowKey?: string | null
  ariaLabel: string
}

function SortIndicator({
  active,
  direction,
}: {
  active: boolean
  direction: BacktestLabSortDirection
}) {
  if (!active) return <span className="tt-backtest-v2-table-sort-idle">↕</span>
  return (
    <span className="tt-backtest-v2-table-sort-active">
      {direction === "asc" ? "↑" : "↓"}
    </span>
  )
}

export default function BacktestLabSortableTable({
  rows,
  columns,
  sortKey,
  sortDirection,
  onSort,
  emptyMessage,
  getRowKey,
  onRowClick,
  selectedRowKey,
  ariaLabel,
}: BacktestLabSortableTableProps) {
  if (!rows.length) {
    return <p className="tt-backtest-v2-table-empty">{emptyMessage}</p>
  }

  return (
    <>
    <div className="grid grid-cols-2 gap-2 lg:hidden">
      {rows.map((row) => {
        const key = getRowKey(row)
        const selected = selectedRowKey != null && selectedRowKey === key
        const cardClass = `tt-backtest-v2-mobile-row-card ${
          selected ? "tt-backtest-v2-mobile-row-card--selected" : ""
        }`
        const body = (
          <>
            <p className="truncate text-[13px] font-semibold text-[color:var(--tt-text)]">
              {row.label}
            </p>
            <p className="tt-backtest-v2-muted mt-1 text-[11px]">
              Trades: {row.totalTrades}
            </p>
            <p className="tt-backtest-v2-muted text-[11px]">
              Win rate: {formatBacktestLabWinRate(row.winRate)}
            </p>
            <p className={`text-[11px] font-medium ${pnlToneClass(row.netPnl)}`}>
              PnL: {formatBacktestLabNetPnl(row.netPnl)}
            </p>
            <p className="tt-backtest-v2-muted text-[11px]">
              Avg RR: {formatBacktestLabAvgR(row.avgRR)}
            </p>
          </>
        )
        return onRowClick ? (
          <button
            key={key}
            type="button"
            onClick={() => onRowClick(row)}
            className={cardClass}
          >
            {body}
          </button>
        ) : (
          <div key={key} className={cardClass}>
            {body}
          </div>
        )
      })}
    </div>
    <div className="tt-backtest-v2-table-shell hidden lg:block">
      <table className="text-left text-sm" aria-label={ariaLabel}>
        <thead>
          <tr className="tt-backtest-v2-table-header-row">
            {columns.map((column) => {
              const sortable = column.id !== "actions"
              const isLabel = column.id === "label"
              const headerSortKey = isLabel ? "label" : (column.id as BacktestLabSortKey)
              return (
                <th
                  key={column.id}
                  className={`px-3 py-2.5 font-medium ${
                    column.align === "right" ? "text-right" : "text-left"
                  }`}
                >
                  {sortable ? (
                    <button
                      type="button"
                      onClick={() => onSort(headerSortKey)}
                      className="tt-backtest-v2-table-header-btn"
                    >
                      {column.label}
                      <SortIndicator
                        active={sortKey === headerSortKey}
                        direction={sortDirection}
                      />
                    </button>
                  ) : (
                    column.label
                  )}
                </th>
              )
            })}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const key = getRowKey(row)
            const selected = selectedRowKey != null && selectedRowKey === key
            return (
              <tr
                key={key}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                className={`tt-backtest-v2-table-row ${
                  onRowClick ? "tt-backtest-v2-table-row--interactive" : ""
                } ${selected ? "tt-backtest-v2-table-row--selected" : ""}`}
              >
                {columns.map((column) => (
                  <td
                    key={column.id}
                    className={`px-3 py-2.5 tabular-nums ${
                      column.align === "right" ? "text-right" : "text-left"
                    } ${column.cellClass?.(row) ?? ""}`}
                  >
                    {column.cell(row)}
                  </td>
                ))}
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
    </>
  )
}