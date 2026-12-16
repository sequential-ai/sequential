import React, { useState, useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '@/api/client'
import { useAuth } from '@/context/AuthContext'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import {
  Play,
  Copy,
  Check,
  Clock,
  X,
  ChevronRight,
} from 'lucide-react'

function formatFrequency(m) {
  if (m.cronExpression) return m.cronExpression
  const ms = m.intervalMs || 15_000
  if (ms < 60_000) return `${Math.round(ms / 1000)}s`
  if (ms < 3_600_000) return `${Math.round(ms / 60_000)}m`
  if (ms < 86_400_000) return `${Math.round(ms / 3_600_000)}h`
  return `${Math.round(ms / 86_400_000)}d`
}

function formatRelativeTime(dateStr) {
  if (!dateStr) return '-'
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(dateStr).getTime()) / 1000))
  if (diffSec < 60) return `${diffSec}s ago`
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`
  return `${Math.floor(diffSec / 86400)}d ago`
}

function formatProcessor(extractionMode) {
  if (extractionMode === 'LLM_SCHEMA') return 'Base'
  if (extractionMode === 'FULL_TEXT') return 'Lite'
  return extractionMode || 'Lite'
}

export default function MonitorHistory() {
  const navigate = useNavigate()
  const { isSyncing } = useAuth()

  const [monitors, setMonitors] = useState([])
  const [loading, setLoading] = useState(true)
  const [typeFilter, setTypeFilter] = useState('ALL') // ALL | STREAM | SNAPSHOT
  const [showActive, setShowActive] = useState(true)
  const [showCancelled, setShowCancelled] = useState(false)
  const [showAllOrg, setShowAllOrg] = useState(false)
  const [copiedId, setCopiedId] = useState(null)

  const fetchMonitors = async () => {
    setLoading(true)
    try {
      const res = await api.getMonitors({ includeDeleted: true })
      setMonitors(res.data?.data || [])
    } catch (err) {
      console.error('Failed to fetch monitor history:', err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (!isSyncing) {
      fetchMonitors()
    }
  }, [isSyncing])

  const filtered = useMemo(() => {
    return monitors.filter((m) => {
      const mType = m.mode === 'CONTINUOUS' ? 'STREAM' : 'SNAPSHOT'
      if (typeFilter !== 'ALL' && mType !== typeFilter) return false

      const isCancelled = m.status === 'DELETED' || m.status === 'PAUSED'
      const isActive = m.status === 'ACTIVE'

      if (!showActive && !showCancelled) return true
      if (isActive && !showActive) return false
      if (isCancelled && !showCancelled) return false
      return true
    })
  }, [monitors, typeFilter, showActive, showCancelled])

  const handleCancel = async (e, id) => {
    e.stopPropagation()
    try {
      await api.deleteMonitor(id)
      await fetchMonitors()
    } catch (err) {
      console.error('Failed to cancel monitor:', err)
    }
  }

  const handleCopy = (e, id, text) => {
    e.stopPropagation()
    navigator.clipboard.writeText(text)
    setCopiedId(id)
    setTimeout(() => setCopiedId(null), 1500)
  }

  return (
    <div className="min-h-[calc(100vh-4rem)] px-4 sm:px-8 py-6 max-w-6xl mx-auto space-y-6">
      {/* Top Breadcrumb + New Monitor */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 text-lg font-bold tracking-tight">
            <button
              type="button"
              onClick={() => navigate('/dashboard/monitor')}
              className="text-zinc-900 dark:text-white hover:opacity-80 cursor-pointer"
            >
              Monitor
            </button>
            <ChevronRight className="h-4 w-4 text-zinc-400" />
            <span className="text-zinc-500 dark:text-zinc-400 font-semibold">
              History
            </span>
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate('/dashboard/monitor')}
            className="h-8 px-3 text-xs font-mono uppercase tracking-wider gap-1.5 border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:bg-zinc-50 dark:hover:bg-zinc-800 cursor-pointer"
          >
            <Play className="h-3 w-3" />
            New Monitor
          </Button>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="flex flex-wrap items-center gap-6 text-xs">
        <div className="flex items-center gap-2">
          <span className="text-zinc-500 font-medium">Type</span>
          <div className="inline-flex rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-100 dark:bg-zinc-900 p-0.5">
            {[
              { id: 'ALL', label: 'All' },
              { id: 'STREAM', label: 'Stream' },
              { id: 'SNAPSHOT', label: 'Snapshot' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTypeFilter(t.id)}
                className={`px-3 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                  typeFilter === t.id
                    ? 'bg-white dark:bg-zinc-100 text-zinc-900 shadow-xs font-semibold'
                    : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-4">
          <span className="text-zinc-500 font-medium">Status</span>
          <label className="inline-flex items-center gap-1.5 cursor-pointer text-zinc-700 dark:text-zinc-300">
            <input
              type="checkbox"
              checked={showActive}
              onChange={(e) => setShowActive(e.target.checked)}
              className="rounded border-zinc-300 dark:border-zinc-700 accent-zinc-900 dark:accent-white"
            />
            <span>Active</span>
          </label>
          <label className="inline-flex items-center gap-1.5 cursor-pointer text-zinc-700 dark:text-zinc-300">
            <input
              type="checkbox"
              checked={showCancelled}
              onChange={(e) => setShowCancelled(e.target.checked)}
              className="rounded border-zinc-300 dark:border-zinc-700 accent-zinc-900 dark:accent-white"
            />
            <span>Cancelled</span>
          </label>
        </div>

        <label className="inline-flex items-center gap-2 cursor-pointer text-zinc-500">
          <Switch checked={showAllOrg} onCheckedChange={setShowAllOrg} className="scale-90" />
          <span>Show all org monitors</span>
        </label>
      </div>

      {/* Monitor History Table */}
      <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#111113] overflow-hidden">
        <div className="px-5 py-3.5 border-b border-zinc-200 dark:border-zinc-800 flex items-center gap-2">
          <h2 className="text-sm font-bold text-zinc-900 dark:text-white">
            Monitor History
          </h2>
          <span className="text-xs font-mono text-zinc-500">({filtered.length})</span>
        </div>

        {loading ? (
          <div className="p-10 text-center text-xs font-mono text-zinc-500">
            Loading monitor history...
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center text-xs text-zinc-500">
            No monitors match the selected filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-zinc-200 dark:border-zinc-800 text-[11px] font-medium text-zinc-500">
                  <th className="py-3 px-5">Query</th>
                  <th className="py-3 px-4">Type</th>
                  <th className="py-3 px-4">Processor</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Frequency</th>
                  <th className="py-3 px-4">Updates</th>
                  <th className="py-3 px-4">Created</th>
                  <th className="py-3 px-4 text-right"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800/80 text-xs">
                {filtered.map((m) => {
                  const isCancelled = m.status === 'DELETED' || m.status === 'PAUSED'
                  return (
                    <tr
                      key={m.id}
                      onClick={() => navigate(`/dashboard/monitor/${m.id}`)}
                      className="hover:bg-zinc-50 dark:hover:bg-zinc-900/50 transition-colors cursor-pointer"
                    >
                      <td className="py-3.5 px-5 font-mono font-medium text-zinc-900 dark:text-zinc-100 max-w-md">
                        <div className="flex items-center gap-2">
                          <span className="truncate">{m.url}</span>
                          <button
                            type="button"
                            onClick={(e) => handleCopy(e, m.id, m.url)}
                            className="text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 shrink-0"
                            title="Copy URL"
                          >
                            {copiedId === m.id ? (
                              <Check className="h-3.5 w-3.5 text-emerald-500" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                          </button>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-zinc-600 dark:text-zinc-300">
                        {m.mode === 'CONTINUOUS' ? 'Stream' : 'Snapshot'}
                      </td>
                      <td className="py-3.5 px-4 text-zinc-600 dark:text-zinc-300">
                        {formatProcessor(m.extractionMode)}
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium ${
                            m.status === 'ACTIVE'
                              ? 'bg-blue-500/10 text-blue-400 border border-blue-500/20'
                              : m.status === 'ERROR'
                                ? 'bg-red-500/10 text-red-400 border border-red-500/20'
                                : 'bg-zinc-500/10 text-zinc-400 border border-zinc-500/20'
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              m.status === 'ACTIVE'
                                ? 'bg-blue-400'
                                : m.status === 'ERROR'
                                  ? 'bg-red-400'
                                  : 'bg-zinc-400'
                            }`}
                          />
                          {m.status === 'ACTIVE'
                            ? 'Active'
                            : m.status === 'DELETED'
                              ? 'Cancelled'
                              : m.status}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-zinc-600 dark:text-zinc-300 font-mono">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5 text-zinc-400" />
                          {formatFrequency(m)}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 font-mono text-zinc-700 dark:text-zinc-300">
                        {m._count?.events ?? 0}
                      </td>
                      <td className="py-3.5 px-4 text-zinc-500 font-mono whitespace-nowrap">
                        {formatRelativeTime(m.createdAt)}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        {!isCancelled && (
                          <button
                            type="button"
                            onClick={(e) => handleCancel(e, m.id)}
                            title="Cancel Monitor"
                            className="p-1 text-zinc-400 hover:text-red-500 transition-colors cursor-pointer"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
