import { useMemo, memo } from "react"
import { TrendingUp, TrendingDown, Users, TriangleAlert as AlertTriangle, Banknote, Clock } from "lucide-react"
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
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { useFinanceStore } from "@/store/financeStore"
import {
  generateSchedule,
  calcTotalPayable,
  formatCurrency,
} from "@/lib/calculations"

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

export function Dashboard() {
  const { clients, payments } = useFinanceStore()

  const summary = useMemo(() => {
    let totalExpected = 0
    let totalReceived = 0
    let totalPenalty = 0
    let overdueCount = 0

    for (const client of clients) {
      const clientPayments = payments[client.id] ?? []
      const schedule = generateSchedule(client, clientPayments)
      const expected = calcTotalPayable(
        client.installment_amount,
        client.num_installments
      )
      totalExpected += expected

      for (const row of schedule) {
        totalReceived += row.received_amount
        totalPenalty += row.afc_recv
        if (row.days_delay > 0) overdueCount++
      }
    }

    return {
      totalExpected,
      totalReceived,
      totalPending: totalExpected - totalReceived,
      totalClients: clients.length,
      overdueCount,
      totalPenalty,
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
    { name: "Received", value: summary.totalReceived, color: "var(--chart-2)" },
    { name: "Pending", value: Math.max(0, summary.totalPending), color: "var(--chart-5)" },
  ], [summary.totalReceived, summary.totalPending])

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
    <div className="flex flex-col gap-6 p-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
        <p className="text-muted-foreground text-sm">
          Financial overview across all clients
        </p>
      </div>

      {/* Stats Grid */}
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
            description={`${summary.totalExpected > 0 ? ((summary.totalReceived / summary.totalExpected) * 100).toFixed(1) : 0}% collected`}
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
            title="Total Clients"
            value={String(summary.totalClients)}
            icon={Users}
            description="Active agreements"
          />
        </div>
        <div className="xl:col-span-2">
          <StatCard
            title="Overdue Payments"
            value={String(summary.overdueCount)}
            icon={Clock}
            variant="destructive"
            description="Delayed installments"
          />
        </div>
        <div className="xl:col-span-2">
          <StatCard
            title="Total Penalty (Afc)"
            value={formatCurrency(summary.totalPenalty)}
            icon={AlertTriangle}
            variant="warning"
            description="0.1% × delay × amount"
          />
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Company Comparison</CardTitle>
            <CardDescription>Expected vs Received by company</CardDescription>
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
                      ? `₹${(v / 100000).toFixed(1)}L`
                      : `₹${(v / 1000).toFixed(0)}K`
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

      {/* Recent Clients */}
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
                const pct = expected > 0 ? (received / expected) * 100 : 0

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
                          {client.agreement_code} · {client.vehicle_no}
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
