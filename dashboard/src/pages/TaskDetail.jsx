import React, { useState, useEffect, useCallback } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import { Skeleton } from 'boneyard-js/react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { useAuth } from '@/context/AuthContext'
import { api } from '@/api/client'
import { useTaskStream } from '@/hooks/useTaskStream'
import TaskExecutionProgress, { SourceFavicon } from '@/components/tasks/TaskExecutionProgress'
import { Skeleton as UiSkeleton } from '@/components/ui/skeleton'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { StatusBadge } from '@/components/StatusBadge'
import { Separator } from '@/components/ui/separator'
import {
  ChevronLeft,
  Clock,
  Coins,
  Cpu,
  Layers,
  ExternalLink,
  Copy,
  Check,
  RotateCcw,
  FileText,
  GitBranch,
  Terminal,
  Code2,
  CheckCircle2,
  AlertCircle,
  Loader2,
  XCircle,
} from 'lucide-react'

function TaskDetailFallback() {
  return (
    <div className="w-full space-y-5 p-1">
      <div className="flex items-center gap-2">
        <UiSkeleton className="h-4 w-28 rounded" />
      </div>
      <div className="p-6 rounded-2xl border border-border/80 bg-card space-y-4">
        <div className="flex justify-between items-start">
          <div className="space-y-2">
            <UiSkeleton className="h-6 w-36 rounded" />
            <UiSkeleton className="h-4 w-96 rounded" />
          </div>
          <UiSkeleton className="h-6 w-24 rounded-full" />
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4 border-t border-border/50">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="space-y-1">
              <UiSkeleton className="h-3 w-16 rounded" />
              <UiSkeleton className="h-5 w-24 rounded" />
            </div>
          ))}
        </div>
      </div>
      <UiSkeleton className="h-10 w-80 rounded-lg" />
      <UiSkeleton className="h-80 w-full rounded-2xl" />
    </div>
  )
}

export default function TaskDetail() {
  const { isSyncing } = useAuth()
  const { id } = useParams()
  const navigate = useNavigate()

  const [task, setTask] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [activeTab, setActiveTab] = useState('report')
  const [copiedReport, setCopiedReport] = useState(false)

  const fetchTask = useCallback(async () => {
    if (!id) return
    try {
      const res = await api.getTaskStatus(id)
      if (res.data) {
        setTask(res.data)
        const st = res.data.status || res.data.run?.status
        if (st && !['COMPLETED', 'FAILED', 'CANCELED'].includes(st)) {
          setActiveTab('trace')
        }
      }
      setError(null)
    } catch (err) {
      console.error('Failed to load task:', err)
      setError(err.response?.data?.error || 'Failed to load task details')
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    if (!isSyncing && id) {
      setLoading(true)
      fetchTask()
    }
  }, [isSyncing, id, fetchTask])

  const { streamState } = useTaskStream(id, {
    enabled: !isSyncing && Boolean(id),
    onComplete: () => {
      fetchTask()
      setActiveTab('report')
    },
  })

  const status = task?.status || task?.run?.status || (streamState.status === 'completed' ? 'COMPLETED' : streamState.status === 'failed' ? 'FAILED' : 'RUNNING')
  const isTerminal = ['COMPLETED', 'FAILED', 'CANCELED'].includes(status)
  const isRunning = !isTerminal
  const isFailed = status === 'FAILED' || status === 'CANCELED' || streamState.status === 'failed'
  const failedError = task?.error || task?.run?.error || streamState.error || 'Task execution failed.'

  const queryText = task?.query || streamState.mainQuery || `Task ${id}`
  const modeLabel = task?.mode || streamState.mode || 'STANDARD'
  const reportContent = task?.output?.content || ''
  const sources = (task?.sources && task.sources.length > 0) ? task.sources : streamState.sources

  const durationMs = task?.usage?.duration_ms ?? streamState.durationMs
  const durationLabel = durationMs != null ? `${(durationMs / 1000).toFixed(2)}s` : (isRunning ? 'Running...' : '—')
  const totalTokens = task?.usage?.tokens?.total ?? streamState.metrics?.tokens ?? 0
  const totalCost = task?.usage?.cost ?? streamState.metrics?.cost ?? 0

  const handleCopyReport = () => {
    navigator.clipboard.writeText(reportContent || JSON.stringify(task, null, 2))
    setCopiedReport(true)
    setTimeout(() => setCopiedReport(false), 2000)
  }

  return (
    <Skeleton
      name="task-detail-page"
      loading={isSyncing || loading}
      fallback={<TaskDetailFallback />}
      className="w-full min-w-0"
    >
      {error && !task ? (
        <div className="space-y-4">
          <Button asChild variant="ghost" size="xs" className="rounded-md -ml-2 text-xs text-muted-foreground hover:text-foreground">
            <Link to="/dashboard/tasks">
              <ChevronLeft className="h-3.5 w-3.5 mr-1" /> Back to Tasks
            </Link>
          </Button>
          <Card className="rounded-xl border-rose-500/30 bg-rose-500/5">
            <CardContent className="p-6 flex items-center gap-3 text-sm text-rose-500">
              <AlertCircle className="h-5 w-5 shrink-0" />
              <span>{error}</span>
            </CardContent>
          </Card>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Header with Breadcrumb & Actions */}
          <div className="space-y-3">
            <Button asChild variant="ghost" size="xs" className="rounded-md -ml-2 text-xs text-muted-foreground hover:text-foreground">
              <Link to="/dashboard/tasks">
                <ChevronLeft className="h-3.5 w-3.5 mr-1" /> Back to Tasks
              </Link>
            </Button>

            <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-3">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-mono text-[11px] px-2 py-0.5 rounded-md bg-muted text-muted-foreground border border-border">
                    {id}
                  </span>
                  <StatusBadge status={status} />
                  <Badge variant="outline" className="text-[10px] font-normal capitalize">
                    {String(modeLabel).toLowerCase()} Research
                  </Badge>
                </div>
                <h1 className="text-lg md:text-xl font-bold tracking-tight text-foreground">
                  {queryText}
                </h1>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <Button
                  variant="outline"
                  size="xs"
                  onClick={handleCopyReport}
                  disabled={!reportContent}
                  className="rounded text-xs h-8 gap-1.5 cursor-pointer"
                >
                  {copiedReport ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                  {copiedReport ? 'Copied' : 'Copy Report'}
                </Button>
                <Button
                  size="xs"
                  onClick={() => navigate(`/dashboard/playground/task/${id}`)}
                  className="rounded text-xs h-8 font-semibold text-white cursor-pointer shadow-xs"
                  style={{ background: 'var(--seq-btn-grad)' }}
                >
                  <RotateCcw className="h-3 w-3 mr-1" /> Open in Playground
                </Button>
              </div>
            </div>
          </div>

          {/* Telemetry Summary Bar */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3.5 rounded-xl bg-card border border-border shadow-xs">
            <div className="space-y-0.5">
              <span className="text-[11px] text-muted-foreground flex items-center gap-1">
                <Clock className="h-3 w-3 text-primary" /> Total Latency
              </span>
              <p className="text-base font-bold font-mono">{durationLabel}</p>
            </div>

            <div className="space-y-0.5">
              <span className="text-[11px] text-muted-foreground flex items-center gap-1">
                <Coins className="h-3 w-3 text-amber-400" /> Total Cost
              </span>
              <p className="text-base font-bold font-mono text-emerald-400">${Number(totalCost).toFixed(4)}</p>
            </div>

            <div className="space-y-0.5">
              <span className="text-[11px] text-muted-foreground flex items-center gap-1">
                <Cpu className="h-3 w-3 text-violet-400" /> Token Volume
              </span>
              <p className="text-base font-bold font-mono">{Number(totalTokens).toLocaleString()}</p>
            </div>

            <div className="space-y-0.5">
              <span className="text-[11px] text-muted-foreground flex items-center gap-1">
                <Layers className="h-3 w-3 text-fuchsia-400" /> Sources & Facts
              </span>
              <p className="text-base font-bold font-mono">
                {sources.length} src • {Math.max(streamState.facts?.length || 0, streamState.metrics?.factsFound || 0, task?.evidence?.length || 0)} facts
              </p>
            </div>
          </div>

          {/* Main Tabs */}
          <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
            <TabsList className="rounded-lg bg-muted/40 p-0.5 mb-4 h-8">
              <TabsTrigger value="report" className="rounded-md text-xs h-7">
                Synthesized Report
              </TabsTrigger>
              <TabsTrigger value="trace" className="rounded-md text-xs h-7 gap-1.5">
                Live Progress & Trace
                {isRunning && <Loader2 className="h-3 w-3 animate-spin text-primary" />}
              </TabsTrigger>
              <TabsTrigger value="logs" className="rounded-md text-xs h-7">
                Pipeline Logs ({streamState.events?.length || 0})
              </TabsTrigger>
              <TabsTrigger value="raw" className="rounded-md text-xs h-7">
                JSON Output
              </TabsTrigger>
            </TabsList>

            {/* Tab 1: Synthesized Report */}
            <TabsContent value="report" className="space-y-4">
              {isRunning ? (
                <TaskExecutionProgress
                  streamState={streamState}
                  isRunning={true}
                  fallbackQuery={queryText}
                />
              ) : isFailed && !reportContent ? (
                <Card className="rounded-xl border-rose-500/40 bg-rose-500/[0.04] dark:bg-rose-950/20 shadow-xs">
                  <CardContent className="p-5 space-y-4">
                    <div className="flex items-start gap-3">
                      <div className="p-2 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-500 shrink-0">
                        <XCircle className="h-5 w-5" />
                      </div>
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <h3 className="text-sm font-bold text-foreground">Task Execution Failed</h3>
                          <Badge variant="outline" className="text-[10px] font-mono border-rose-500/40 text-rose-500 bg-rose-500/10">
                            {status}
                          </Badge>
                        </div>
                        <p className="text-xs text-muted-foreground font-mono break-words">
                          {failedError}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        size="xs"
                        variant="outline"
                        onClick={() => setActiveTab('trace')}
                        className="rounded text-xs h-8 font-mono cursor-pointer"
                      >
                        Inspect Failure in Trace
                      </Button>
                      <Button
                        size="xs"
                        onClick={() => navigate(`/dashboard/playground/task/${id}`)}
                        className="rounded text-xs h-8 font-mono cursor-pointer"
                      >
                        <RotateCcw className="h-3 w-3 mr-1" /> Open in Playground
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ) : (
                <Card className="rounded-xl border-border bg-card shadow-xs">
                  <CardContent className="p-5 prose dark:prose-invert prose-sm max-w-none leading-relaxed">
                    {reportContent ? (
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>
                        {reportContent}
                      </ReactMarkdown>
                    ) : (
                      <p className="text-xs text-muted-foreground font-mono">
                        No synthesized output available for this task.
                      </p>
                    )}

                    {sources.length > 0 && (
                      <>
                        <Separator className="my-5" />
                        <div className="space-y-2 not-prose">
                          <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                            Verified Citations ({sources.length})
                          </h4>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                            {sources.map((c, i) => (
                              <a
                                key={c.url || i}
                                href={c.url}
                                target="_blank"
                                rel="noreferrer"
                                className="p-2.5 rounded-lg border border-border bg-muted/20 hover:bg-muted/40 transition-colors flex items-center justify-between group text-xs"
                              >
                                <div className="flex items-center gap-2.5 min-w-0 mr-2">
                                  <SourceFavicon url={c.url} domain={c.domain} className="w-4 h-4" />
                                  <div className="space-y-0.5 min-w-0">
                                    <p className="font-medium text-foreground truncate group-hover:text-primary transition-colors text-[11px]">
                                      {c.title || c.url}
                                    </p>
                                    <span className="text-[10px] text-muted-foreground font-mono truncate block">
                                      {c.domain || c.url}
                                    </span>
                                  </div>
                                </div>
                                <ExternalLink className="h-3 w-3 text-muted-foreground shrink-0 group-hover:text-primary" />
                              </a>
                            ))}
                          </div>
                        </div>
                      </>
                    )}
                  </CardContent>
                </Card>
              )}
            </TabsContent>

            {/* Tab 2: Live Progress & Trace */}
            <TabsContent value="trace" className="space-y-3">
              <TaskExecutionProgress
                streamState={streamState}
                isRunning={isRunning}
                isFailed={isFailed}
                errorMessage={failedError}
                fallbackQuery={queryText}
              />
            </TabsContent>

            {/* Tab 3: Pipeline Logs */}
            <TabsContent value="logs">
              <Card className="rounded-xl border-border bg-card shadow-xs">
                <CardHeader className="flex flex-row items-center justify-between py-3 px-4">
                  <div>
                    <CardTitle className="text-sm font-bold">Live Execution Stream</CardTitle>
                    <CardDescription className="text-xs">Server-sent events emitted during pipeline lifecycle</CardDescription>
                  </div>
                  <Badge variant="outline" className="text-emerald-400 border-emerald-500/30 text-[10px] font-mono">
                    {isRunning ? (
                      <>
                        <Loader2 className="h-2.5 w-2.5 mr-1 animate-spin" /> Streaming
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="h-2.5 w-2.5 mr-1" /> Closed ({durationLabel})
                      </>
                    )}
                  </Badge>
                </CardHeader>
                <CardContent className="p-4 pt-0">
                  <pre className="p-3.5 rounded-lg bg-zinc-950 text-zinc-200 font-mono text-[11px] overflow-x-auto max-h-[500px] leading-relaxed border border-zinc-800">
                    <code>
                      {streamState.events && streamState.events.length > 0
                        ? streamState.events
                            .map((ev) => {
                              const ts = ev.timestamp ? new Date(ev.timestamp).toLocaleTimeString() : ''
                              return `[${ts}] #${ev.sequence ?? '-'} [${ev.workerId || 'system'}] ${ev.type} ${JSON.stringify(ev.payload)}`
                            })
                            .join('\n')
                        : 'No streamed events recorded yet.'}
                    </code>
                  </pre>
                </CardContent>
              </Card>
            </TabsContent>

            {/* Tab 4: Raw JSON Output */}
            <TabsContent value="raw">
              <Card className="rounded-xl border-border bg-card shadow-xs">
                <CardHeader className="py-3 px-4">
                  <CardTitle className="text-sm font-bold">Standard TaskSpec JSON</CardTitle>
                  <CardDescription className="text-xs">Structured response schema returned to API clients</CardDescription>
                </CardHeader>
                <CardContent className="p-4 pt-0">
                  <pre className="p-3.5 rounded-lg bg-zinc-950 text-emerald-400 font-mono text-[11px] overflow-x-auto max-h-[500px] leading-relaxed border border-zinc-800">
                    <code>{JSON.stringify(task, null, 2)}</code>
                  </pre>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </div>
      )}
    </Skeleton>
  )
}
