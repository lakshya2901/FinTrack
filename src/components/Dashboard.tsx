import { useMemo, useState, useEffect, memo } from "react"
import {
  TrendingUp,
  TrendingDown,
  TriangleAlert as AlertTriangle,
  Banknote,
  Clock,
  WalletCards,
} from "lucide-react"
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from "recharts"
import { format } from "date-fns"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Switch } from "@/components/ui/switch"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { useFinanceStore } from "@/store/financeStore"
import {
  generateSchedule,
  calcTotalPayable,
  formatCurrency,
  formatDate,
} from "@/lib/calculations"
import { getClientDisplayName } from "@/types/finance"
import type { Client } from "@/types/finance"

interface CollectionItem {
  id: string
  installmentNo: number
  name: string
  code: string
  vehicleNo: string
  company: Client["company"]
  remittanceDate: string
  amount: number
  received: number
  pending: number
  isPartial: boolean
  daysDelay: number
}

interface ClientCollectionItem {
  id: string
  name: string
  code: string
  vehicleNo: string
  company: Client["company"]
  pending: number
  installments: CollectionItem[]
  maxDaysDelay: number
  partialCount: number
}

const StatCard = memo(function StatCard({
  title,
  value,
  icon: Icon,
  description,
  variant = "default",
}: {
  title: string
  value: string
  icon: React.ElementType
  description?: string
  variant?: "default" | "success" | "warning" | "destructive"
}) {
  const iconColors: Record<string, string> = {
    default: "text-foreground",
    success: "text-emerald-500",
    warning: "text-amber-500",
    destructive: "text-destructive",
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">
          {title}
        </CardTitle>
        <Icon className={`size-4 ${iconColors[variant]}`} />
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold">{value}</div>
        {description && (
          <p className="text-xs text-muted-foreground mt-1">{description}</p>
        )}
      </CardContent>
    </Card>
  )
})

function CollectionList({
  title,
  description,
  items,
  emptyText,
}: {
  title: string
  description: string
  items: CollectionItem[]
  emptyText: string
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>
        {items.length === 0 ? (
          <p className="text-muted-foreground text-sm py-8 text-center">
            {emptyText}
          </p>
        ) : (
          <div className="divide-y divide-border">
            {items.map((item) => (
              <div
                key={`${item.id}-${item.installmentNo}`}
                className="py-3 first:pt-0 last:pb-0"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold truncate">{item.name}</p>
                    <p className="text-xs text-muted-foreground truncate">
                      Inst #{item.installmentNo} | {item.code} | {item.vehicleNo}
                    </p>
                  </div>
                  <Badge
                    variant={item.company === "Gandhar Investment" ? "default" : "secondary"}
                    className="text-[10px] shrink-0"
                  >
                    {item.company === "Gandhar Investment" ? "Gandhar" : "Mahalaxmi"}
                  </Badge>
                </div>

                <div className="mt-2 grid grid-cols-3 gap-2 text-xs">
                  <div>
                    <p className="text-muted-foreground">Due</p>
                    <p className="font-medium">{formatCurrency(item.amount)}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Paid</p>
                    <p className="font-medium text-emerald-600 dark:text-emerald-400">
                      {formatCurrency(item.received)}
                    </p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Take</p>
                    <p className="font-bold text-destructive">
                      {formatCurrency(item.pending)}
                    </p>
                  </div>
                </div>

                <div className="mt-2 flex items-center justify-between text-xs">
                  <span className="text-muted-foreground">
                    {formatDate(item.remittanceDate)}
                  </span>
                  {item.isPartial && (
                    <Badge variant="outline" className="h-5 text-[10px]">
                      Partial paid
                    </Badge>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  )
}

function NeedToCollectList({
  items,
}: {
  items: ClientCollectionItem[]
}) {
  const [expandedClientId, setExpandedClientId] = useState<string | null>(null)

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Need To Collect</CardTitle>
        <CardDescription>
          One row per client; click to see delay details
        </CardDescription>
      </CardHeader>
      <CardContent>
        {items.length === 0 ? (
          <p className="text-muted-foreground text-sm py-8 text-center">
            No pending collections right now.
          </p>
        ) : (
          <div className="divide-y divide-border">
            {items.map((item) => {
              const expanded = expandedClientId === item.id

              return (
                <div key={item.id} className="py-3 first:pt-0 last:pb-0">
                  <button
                    type="button"
                    className="w-full text-left"
                    onClick={() => setExpandedClientId(expanded ? null : item.id)}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold truncate">{item.name}</p>
                        <p className="text-xs text-muted-foreground truncate">
                          {item.code} | {item.vehicleNo}
                        </p>
                      </div>
                      <Badge
                        variant={item.company === "Gandhar Investment" ? "default" : "secondary"}
                        className="text-[10px] shrink-0"
                      >
                        {item.company === "Gandhar Investment" ? "Gandhar" : "Mahalaxmi"}
                      </Badge>
                    </div>

                    <div className="mt-2 grid grid-cols-3 gap-2 text-xs">
                      <div>
                        <p className="text-muted-foreground">Take</p>
                        <p className="font-bold text-destructive">
                          {formatCurrency(item.pending)}
                        </p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">Pending Inst</p>
                        <p className="font-medium">{item.installments.length}</p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">Max Delay</p>
                        <p className="font-medium">
                          {item.maxDaysDelay > 0 ? `${item.maxDaysDelay}d` : "Today"}
                        </p>
                      </div>
                    </div>
                  </button>

                  {expanded && (
                    <div className="mt-3 rounded-md border bg-muted/30 p-2">
                      <div className="grid gap-2">
                        {item.installments.map((inst) => (
                          <div
                            key={`${inst.id}-${inst.installmentNo}`}
                            className="flex items-center justify-between gap-3 text-xs"
                          >
                            <div>
                              <p className="font-medium">Inst #{inst.installmentNo}</p>
                              <p className="text-muted-foreground">
                                {formatDate(inst.remittanceDate)}
                                {inst.isPartial ? " | Partial paid" : ""}
                              </p>
                            </div>
                            <div className="text-right">
                              <p className="font-semibold text-destructive">
                                {formatCurrency(inst.pending)}
                              </p>
                              <p className="text-muted-foreground">
                                {inst.daysDelay > 0 ? `${inst.daysDelay} days delay` : "Due today"}
                              </p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </CardContent>
    </Card>
  )
}

export function Dashboard() {
  const { 
    clients, 
    payments, 
    dailyEmailsEnabled, 
    dailyEmailsTime,
    loadSettings, 
    toggleDailyEmails,
    setDailyEmailsTime
  } = useFinanceStore()

  useEffect(() => {
    loadSettings()
  }, [loadSettings])

  const summary = useMemo(() => {
    let totalExpected = 0
    let totalReceived = 0
    let totalPenalty = 0
    let overdueCount = 0

    const today = format(new Date(), "yyyy-MM-dd")
    const dueToday = new Map<string, CollectionItem>()
    const needToCollect = new Map<string, CollectionItem>()

    for (const client of clients) {
      const clientPayments = payments[client.id] ?? []
      const schedule = generateSchedule(client, clientPayments, today)
      const expected = calcTotalPayable(
        client.installment_amount,
        client.num_installments
      )
      totalExpected += expected
      totalReceived += clientPayments.reduce((sum, payment) => sum + payment.received_amount, 0)

      const installments = new Map<number, CollectionItem>()

      for (const row of schedule) {
        totalPenalty += row.afc_recv
        if (row.days_delay > 0 && row.received_amount === 0) overdueCount++

        const current = installments.get(row.installment_no) ?? {
          id: client.id,
          installmentNo: row.installment_no,
          name: getClientDisplayName(client),
          code: client.agreement_code,
          vehicleNo: client.vehicle_no,
          company: client.company,
          remittanceDate: row.remittance_date,
          amount: row.installment_amount,
          received: 0,
          pending: row.installment_amount,
          isPartial: false,
          daysDelay: 0,
        }

        current.received += row.received_amount
        current.pending = Math.max(0, current.amount - current.received)
        current.isPartial = current.received > 0 && current.pending > 0
        current.daysDelay = Math.max(current.daysDelay, row.days_delay)
        installments.set(row.installment_no, current)
      }

      for (const item of installments.values()) {
        if (item.pending <= 0) continue

        const key = `${item.id}-${item.installmentNo}`
        if (item.remittanceDate === today) dueToday.set(key, item)
        if (item.remittanceDate <= today) needToCollect.set(key, item)
      }
    }

    const dueTodayItems = [...dueToday.values()].sort(
      (a, b) => b.pending - a.pending
    )
    const needToCollectItems = [...needToCollect.values()].sort((a, b) => {
      const byDate = a.remittanceDate.localeCompare(b.remittanceDate)
      return byDate || b.pending - a.pending
    })
    const needToCollectByClient = [...needToCollectItems.reduce(
      (acc, item) => {
        const current = acc.get(item.id) ?? {
          id: item.id,
          name: item.name,
          code: item.code,
          vehicleNo: item.vehicleNo,
          company: item.company,
          pending: 0,
          installments: [],
          maxDaysDelay: 0,
          partialCount: 0,
        }

        current.pending += item.pending
        current.installments.push(item)
        current.maxDaysDelay = Math.max(current.maxDaysDelay, item.daysDelay)
        current.partialCount += item.isPartial ? 1 : 0
        acc.set(item.id, current)
        return acc
      },
      new Map<string, ClientCollectionItem>()
    ).values()].sort((a, b) => b.pending - a.pending)

    return {
      totalExpected,
      totalReceived,
      totalPending: totalExpected - totalReceived,
      totalClients: clients.length,
      overdueCount,
      totalPenalty,
      dueTodayItems,
      dueTodayAmount: dueTodayItems.reduce((sum, item) => sum + item.pending, 0),
      needToCollectItems,
      needToCollectAmount: needToCollectItems.reduce((sum, item) => sum + item.pending, 0),
      needToCollectByClient,
    }
  }, [clients, payments])

  const companyData = useMemo(() => {
    const gandhar = clients.filter((c) => c.company === "Gandhar Investment")
    const mahalaxmi = clients.filter((c) => c.company === "Mahalaxmi Finance")

    const calcReceived = (cs: typeof clients) => {
      let received = 0
      for (const c of cs) {
        const pmts = payments[c.id] ?? []
        received += pmts.reduce((s, p) => s + p.received_amount, 0)
      }
      return received
    }

    return [
      {
        name: "Gandhar",
        clients: gandhar.length,
        received: calcReceived(gandhar),
        expected: gandhar.reduce(
          (s, c) => s + calcTotalPayable(c.installment_amount, c.num_installments),
          0
        ),
      },
      {
        name: "Mahalaxmi",
        clients: mahalaxmi.length,
        received: calcReceived(mahalaxmi),
        expected: mahalaxmi.reduce(
          (s, c) => s + calcTotalPayable(c.installment_amount, c.num_installments),
          0
        ),
      },
    ]
  }, [clients, payments])

  const pieData = useMemo(() => [
    { name: "Received", value: Math.min(summary.totalReceived, summary.totalExpected), color: "var(--chart-2)" },
    { name: "Pending", value: Math.max(0, summary.totalPending), color: "var(--chart-5)" },
  ], [summary.totalExpected, summary.totalReceived, summary.totalPending])

  const collectionPercent = summary.totalExpected > 0
    ? Math.min(100, (summary.totalReceived / summary.totalExpected) * 100)
    : 0

  const recentClients = useMemo(
    () =>
      [...clients]
        .sort(
          (a, b) =>
            new Date(b.created_at ?? "").getTime() -
            new Date(a.created_at ?? "").getTime()
        )
        .slice(0, 5),
    [clients]
  )

  return (
    <div className="flex flex-col gap-4 md:gap-6 p-4 md:p-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl md:text-2xl font-bold tracking-tight">Dashboard</h1>
          <p className="text-muted-foreground text-xs md:text-sm">
            Financial overview across all clients
          </p>
        </div>

        <div className="flex items-center gap-4 px-4 py-2 rounded-lg bg-muted/50 border border-border w-full md:w-auto">
          <div className="flex items-center gap-3 pr-4 border-r border-border">
            <div className="flex flex-col text-right">
              <Label htmlFor="email-toggle" className="text-sm font-medium cursor-pointer">
                Automatic Emails
              </Label>
              <span className="text-[10px] text-muted-foreground">
                {dailyEmailsEnabled ? "Sending daily" : "Currently disabled"}
              </span>
            </div>
            <Switch
              id="email-toggle"
              checked={dailyEmailsEnabled}
              onCheckedChange={toggleDailyEmails}
            />
          </div>

          <div className="flex items-center gap-2">
            <Label className="text-sm font-medium shrink-0">Time (IST)</Label>
            <Select
              value={dailyEmailsTime.toString()}
              onValueChange={(v) => setDailyEmailsTime(parseInt(v))}
              disabled={!dailyEmailsEnabled}
            >
              <SelectTrigger className="h-8 w-[100px] text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Array.from({ length: 24 }).map((_, i) => (
                  <SelectItem key={i} value={i.toString()}>
                    {i === 0 ? "12 AM" : i < 12 ? `${i} AM` : i === 12 ? "12 PM" : `${i - 12} PM`}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <div className="xl:col-span-2">
          <StatCard
            title="Total Expected"
            value={formatCurrency(summary.totalExpected)}
            icon={Banknote}
            description="Total installment value"
          />
        </div>
        <div className="xl:col-span-2">
          <StatCard
            title="Total Received"
            value={formatCurrency(summary.totalReceived)}
            icon={TrendingUp}
            variant="success"
            description={`${collectionPercent.toFixed(1)}% collected`}
          />
        </div>
        <div className="xl:col-span-2">
          <StatCard
            title="Total Pending"
            value={formatCurrency(summary.totalPending)}
            icon={TrendingDown}
            variant="warning"
            description="Outstanding balance"
          />
        </div>
        <div className="xl:col-span-2">
          <StatCard
            title="Due Today"
            value={formatCurrency(summary.dueTodayAmount)}
            icon={Clock}
            variant="warning"
            description={`${summary.dueTodayItems.length} installments need collection today`}
          />
        </div>
        <div className="xl:col-span-2">
          <StatCard
            title="Need To Collect"
            value={formatCurrency(summary.needToCollectAmount)}
            icon={WalletCards}
            variant="destructive"
            description={`${summary.needToCollectByClient.length} clients with unpaid installments`}
          />
        </div>
        <div className="xl:col-span-2">
          <StatCard
            title="Total AFC"
            value={formatCurrency(summary.totalPenalty)}
            icon={AlertTriangle}
            variant="warning"
            description={`${summary.overdueCount} unpaid overdue rows`}
          />
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <CollectionList
          title="Due Today"
          description="Clients whose installment date is today"
          items={summary.dueTodayItems}
          emptyText="No installments due today."
        />
        <NeedToCollectList items={summary.needToCollectByClient.slice(0, 12)} />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Company Comparison</CardTitle>
            <CardDescription>Expected vs received by company</CardDescription>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={companyData} barGap={4}>
                <CartesianGrid vertical={false} strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis
                  dataKey="name"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
                  tickFormatter={(v) =>
                    v >= 100000
                      ? `Rs ${(v / 100000).toFixed(1)}L`
                      : `Rs ${(v / 1000).toFixed(0)}K`
                  }
                />
                <Tooltip
                  formatter={(value) => [formatCurrency(Number(value)), ""]}
                  contentStyle={{
                    background: "var(--popover)",
                    border: "1px solid var(--border)",
                    borderRadius: "var(--radius)",
                    color: "var(--popover-foreground)",
                  }}
                />
                <Bar
                  dataKey="expected"
                  name="Expected"
                  fill="var(--chart-1)"
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  dataKey="received"
                  name="Received"
                  fill="var(--chart-2)"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Collection Status</CardTitle>
            <CardDescription>Received vs pending overall</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col items-center justify-center">
            {summary.totalExpected > 0 ? (
              <>
                <ResponsiveContainer width="100%" height={160}>
                  <PieChart>
                    <Pie
                      data={pieData}
                      cx="50%"
                      cy="50%"
                      innerRadius={50}
                      outerRadius={70}
                      dataKey="value"
                      strokeWidth={2}
                      stroke="var(--background)"
                    >
                      {pieData.map((entry, index) => (
                        <Cell key={index} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(value) => [formatCurrency(Number(value)), ""]}
                      contentStyle={{
                        background: "var(--popover)",
                        border: "1px solid var(--border)",
                        borderRadius: "var(--radius)",
                        color: "var(--popover-foreground)",
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div className="flex gap-4 mt-2">
                  {pieData.map((d) => (
                    <div key={d.name} className="flex items-center gap-1.5">
                      <div
                        className="size-2.5 rounded-full"
                        style={{ background: d.color }}
                      />
                      <span className="text-xs text-muted-foreground">
                        {d.name}
                      </span>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <p className="text-muted-foreground text-sm">No data yet</p>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Recent Clients</CardTitle>
          <CardDescription>Latest agreements added</CardDescription>
        </CardHeader>
        <CardContent>
          {recentClients.length === 0 ? (
            <p className="text-muted-foreground text-sm py-4 text-center">
              No clients yet. Add your first client to get started.
            </p>
          ) : (
            <div className="divide-y divide-border">
              {recentClients.map((client) => {
                const clientPayments = payments[client.id] ?? []
                const received = clientPayments.reduce(
                  (s, p) => s + p.received_amount,
                  0
                )
                const expected = calcTotalPayable(
                  client.installment_amount,
                  client.num_installments
                )
                const pct = expected > 0
                  ? Math.min(100, (received / expected) * 100)
                  : 0

                return (
                  <div
                    key={client.id}
                    className="flex items-center justify-between py-3 gap-4"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="size-8 rounded-full bg-muted flex items-center justify-center text-xs font-semibold shrink-0">
                        {client.client_name.charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-medium truncate">
                          {client.client_name}
                        </p>
                        <p className="text-xs text-muted-foreground truncate">
                          {client.agreement_code} | {client.vehicle_no}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <Badge
                        variant={
                          client.company === "Gandhar Investment"
                            ? "default"
                            : "secondary"
                        }
                        className="text-xs"
                      >
                        {client.company === "Gandhar Investment"
                          ? "Gandhar"
                          : "Mahalaxmi"}
                      </Badge>
                      <div className="text-right">
                        <p className="text-sm font-semibold">
                          {pct.toFixed(0)}%
                        </p>
                        <p className="text-xs text-muted-foreground">
                          collected
                        </p>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
