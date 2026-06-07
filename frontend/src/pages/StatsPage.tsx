import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ordersApi } from '../api/orders';
import { useEventLog } from '../hooks/useEventLog';
import StatusBadge from '../components/StatusBadge';
import type { Order } from '../types';
import axios from 'axios';

// ---------- Kafdrop API types ----------
interface KafdropPartition {
  id: number;
  firstOffset: number;
  size: number;
}
interface KafdropTopic {
  name: string;
  partitions: KafdropPartition[];
}
interface PartitionAssignment {
  partitionId: number;
  offset: number;
  logEndOffset: number;
  lag: number;
  assignedMemberId?: string;
}
interface TopicAssignment {
  topic: string;
  partitionAssignments: PartitionAssignment[];
}
interface KafdropGroup {
  groupId: string;
  state: string;
  topicAssignments: TopicAssignment[];
}

const CONSUMER_GROUPS = ['order-service', 'payment-service', 'delivery-service'];
const OUR_TOPICS = ['order.placed', 'payment.settled', 'payment.failed', 'driver.assigned'];

function fetchKafdropTopics(): Promise<KafdropTopic[]> {
  return axios.get<KafdropTopic[]>('/kafdrop/api/topic').then((r) => r.data);
}
function fetchKafdropGroup(groupId: string): Promise<KafdropGroup> {
  return axios.get<KafdropGroup>(`/kafdrop/api/consumer-group/${groupId}`).then((r) => r.data);
}

// ---------- Stat card ----------
function StatCard({ value, label, sub, color }: { value: string | number; label: string; sub?: string; color: string }) {
  return (
    <div className={`card p-5 border-l-4 ${color}`}>
      <p className="text-3xl font-bold text-gray-900">{value}</p>
      <p className="mt-1 font-medium text-gray-700">{label}</p>
      {sub && <p className="mt-0.5 text-xs text-gray-400">{sub}</p>}
    </div>
  );
}

// ---------- Tab button ----------
function Tab({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
        active ? 'bg-brand-500 text-white' : 'text-gray-600 hover:bg-gray-100'
      }`}
    >
      {children}
    </button>
  );
}

// ---------- Overview tab ----------
function OverviewTab({ orders }: { orders: Order[] }) {
  const { events, clear } = useEventLog(orders);

  const stats = useMemo(() => {
    const total = orders.length;
    const delivered = orders.filter((o) => o.status === 'OUT_FOR_DELIVERY').length;
    const cancelled = orders.filter((o) => o.status === 'CANCELLED').length;
    const inflight = orders.filter((o) => o.status === 'PENDING' || o.status === 'CONFIRMED').length;
    const terminal = delivered + cancelled;
    const successRate = terminal > 0 ? Math.round((delivered / terminal) * 100) : null;

    const completed = orders.filter(
      (o) => o.status === 'OUT_FOR_DELIVERY' && o.createdAt && o.updatedAt,
    );
    const avgMs =
      completed.length > 0
        ? completed.reduce(
            (sum, o) =>
              sum + (new Date(o.updatedAt).getTime() - new Date(o.createdAt).getTime()),
            0,
          ) / completed.length
        : null;

    const totalRevenue = orders
      .filter((o) => o.status !== 'CANCELLED')
      .reduce((sum, o) => sum + o.totalAmount, 0);

    return { total, delivered, cancelled, inflight, successRate, avgMs, totalRevenue };
  }, [orders]);

  return (
    <div className="space-y-6">
      {/* Metric cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard value={stats.total} label="Total Orders" color="border-gray-300" />
        <StatCard
          value={stats.delivered}
          label="Delivered"
          sub="status: OUT_FOR_DELIVERY"
          color="border-green-400"
        />
        <StatCard
          value={stats.cancelled}
          label="Cancelled"
          sub="payment > €200"
          color="border-red-400"
        />
        <StatCard
          value={stats.inflight}
          label="In-flight"
          sub="PENDING or CONFIRMED"
          color="border-yellow-400"
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          value={stats.successRate !== null ? `${stats.successRate}%` : '—'}
          label="Payment success rate"
          color="border-blue-400"
        />
        <StatCard
          value={stats.avgMs !== null ? `${(stats.avgMs / 1000).toFixed(1)}s` : '—'}
          label="Avg saga duration"
          sub="order placed → delivered"
          color="border-purple-400"
        />
        <StatCard
          value={`€${stats.totalRevenue.toFixed(2)}`}
          label="Total revenue"
          sub="non-cancelled orders"
          color="border-brand-500"
        />
      </div>

      {/* Live saga event log */}
      <div className="card overflow-hidden">
        <div className="flex items-center justify-between border-b border-gray-100 px-5 py-4">
          <div>
            <h2 className="font-semibold text-gray-900">Live Saga Event Log</h2>
            <p className="mt-0.5 text-xs text-gray-500">
              State transitions detected from polling — place an order to see events appear here
            </p>
          </div>
          <button onClick={clear} className="btn-secondary py-1 px-3 text-xs">
            Clear
          </button>
        </div>

        {events.length === 0 ? (
          <div className="px-5 py-10 text-center text-sm text-gray-400">
            No events yet — place an order and watch the saga unfold
          </div>
        ) : (
          <div className="divide-y divide-gray-50 max-h-96 overflow-y-auto">
            {events.map((e) => (
              <div key={e.id} className="flex items-start gap-3 px-5 py-3">
                <span className="mt-0.5 text-xl">{e.emoji}</span>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-xs text-gray-400">{e.shortId}…</span>
                    <StatusBadge status={e.to} size="sm" />
                    {e.from && (
                      <span className="rounded bg-gray-100 px-1.5 py-0.5 font-mono text-xs text-gray-500">
                        {e.kafkaTopic}
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-sm text-gray-700">{e.detail}</p>
                </div>
                <span className="shrink-0 text-xs text-gray-400">
                  {e.timestamp.toLocaleTimeString()}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ---------- Kafka tab ----------
function KafkaTab() {
  const { data: topics, isLoading: topicsLoading, error: topicsError } = useQuery<KafdropTopic[]>({
    queryKey: ['kafdrop-topics'],
    queryFn: fetchKafdropTopics,
    refetchInterval: 5000,
    retry: 1,
  });

  const groupQueries = CONSUMER_GROUPS.map((g) =>
    // eslint-disable-next-line react-hooks/rules-of-hooks
    useQuery<KafdropGroup>({
      queryKey: ['kafdrop-group', g],
      queryFn: () => fetchKafdropGroup(g),
      refetchInterval: 5000,
      retry: 1,
    }),
  );

  const appTopics = topics?.filter((t) => OUR_TOPICS.includes(t.name)) ?? [];

  if (topicsError) {
    return (
      <div className="card p-8 text-center">
        <p className="text-3xl">🚫</p>
        <p className="mt-3 font-semibold text-gray-900">Kafdrop not reachable</p>
        <p className="mt-1 text-sm text-gray-500">
          Start it with:{' '}
          <code className="rounded bg-gray-100 px-1.5 py-0.5 text-xs">docker compose up -d --no-deps kafdrop</code>
        </p>
        <a
          href="http://localhost:9000"
          target="_blank"
          rel="noreferrer"
          className="btn-secondary mt-4 inline-flex"
        >
          Open Kafdrop UI ↗
        </a>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <p className="text-sm text-gray-500">
          Live data from Kafdrop · auto-refreshes every 5s
        </p>
        <a
          href="http://localhost:9000"
          target="_blank"
          rel="noreferrer"
          className="btn-secondary py-1.5 px-3 text-xs"
        >
          Open full Kafdrop UI ↗
        </a>
      </div>

      {/* Topics */}
      <div className="card overflow-hidden">
        <div className="border-b border-gray-100 px-5 py-4">
          <h2 className="font-semibold text-gray-900">Saga Topics</h2>
        </div>
        {topicsLoading ? (
          <p className="px-5 py-6 text-sm text-gray-400">Loading…</p>
        ) : (
          <table className="w-full text-sm">
            <thead className="border-b border-gray-100 bg-gray-50 text-xs text-gray-500">
              <tr>
                <th className="px-5 py-3 text-left font-medium">Topic</th>
                <th className="px-5 py-3 text-right font-medium">Partitions</th>
                <th className="px-5 py-3 text-right font-medium">Total messages</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {appTopics.map((topic) => {
                const totalMsgs = topic.partitions.reduce((s, p) => s + p.size, 0);
                return (
                  <tr key={topic.name} className="hover:bg-gray-50">
                    <td className="px-5 py-3 font-mono text-xs text-gray-800">{topic.name}</td>
                    <td className="px-5 py-3 text-right text-gray-600">{topic.partitions.length}</td>
                    <td className="px-5 py-3 text-right font-semibold text-gray-900">{totalMsgs}</td>
                  </tr>
                );
              })}
              {appTopics.length === 0 && (
                <tr>
                  <td colSpan={3} className="px-5 py-6 text-center text-gray-400">
                    No saga topics found yet
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </div>

      {/* Consumer group lag */}
      <div className="card overflow-hidden">
        <div className="border-b border-gray-100 px-5 py-4">
          <h2 className="font-semibold text-gray-900">Consumer Group Lag</h2>
          <p className="mt-0.5 text-xs text-gray-500">Lag = messages produced but not yet consumed. 0 = fully caught up.</p>
        </div>
        <div className="divide-y divide-gray-50">
          {groupQueries.map((q, i) => {
            const group = q.data;
            const groupId = CONSUMER_GROUPS[i];
            const totalLag = group?.topicAssignments
              ?.flatMap((ta) => ta.partitionAssignments)
              ?.reduce((s, p) => s + (p.lag ?? 0), 0) ?? null;

            return (
              <div key={groupId} className="px-5 py-4">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="font-mono text-sm font-semibold text-gray-800">{groupId}</span>
                    {group?.state && (
                      <span className={`ml-2 rounded-full px-2 py-0.5 text-xs font-medium ${
                        group.state === 'Stable' ? 'bg-green-100 text-green-700' : 'bg-yellow-100 text-yellow-700'
                      }`}>
                        {group.state}
                      </span>
                    )}
                  </div>
                  {totalLag !== null && (
                    <span className={`font-mono text-sm font-bold ${totalLag === 0 ? 'text-green-600' : 'text-red-600'}`}>
                      lag: {totalLag}
                    </span>
                  )}
                </div>
                {group?.topicAssignments?.map((ta) => (
                  <div key={ta.topic} className="mt-2 ml-2">
                    <span className="font-mono text-xs text-gray-500">↳ {ta.topic}</span>
                    <div className="mt-1 flex gap-3 flex-wrap">
                      {ta.partitionAssignments.map((pa) => (
                        <span
                          key={pa.partitionId}
                          className="rounded bg-gray-100 px-2 py-0.5 font-mono text-xs text-gray-600"
                        >
                          p{pa.partitionId} offset:{pa.offset}/{pa.logEndOffset} lag:{pa.lag}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
                {q.isLoading && <p className="mt-1 text-xs text-gray-400">Loading…</p>}
                {q.error && <p className="mt-1 text-xs text-red-400">Kafdrop not available</p>}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// ---------- Debug tab ----------
function DebugTab() {
  const services = [
    { name: 'Gateway', url: 'http://localhost:8080', desc: 'Spring Cloud Gateway · JWT validation · CORS', port: 8080 },
    { name: 'Order Service', url: 'http://localhost:8081/actuator/health', desc: 'Saga orchestrator · REST + Kafka producer', port: 8081 },
    { name: 'Payment Service', url: 'http://localhost:8082/actuator/health', desc: 'Kafka consumer · charge logic', port: 8082 },
    { name: 'Delivery Service', url: 'http://localhost:8083/actuator/health', desc: 'Kafka consumer · driver assignment', port: 8083 },
  ];

  const tools = [
    { name: 'Kafdrop', url: 'http://localhost:9000', desc: 'Browse Kafka topics, read messages, inspect consumer group lag', emoji: '📊' },
    { name: 'Keycloak Admin', url: 'http://localhost:8088/admin', desc: 'Manage users, clients, sessions. Login: admin / admin', emoji: '🔐' },
    { name: 'Order DB', url: 'postgresql://order:order@localhost:5433/orderdb', desc: 'psql or any Postgres client. Tables: orders, order_items', emoji: '🗃️' },
    { name: 'Payment DB', url: 'postgresql://payment:payment@localhost:5434/paymentdb', desc: 'Tables: payments', emoji: '🗃️' },
    { name: 'Delivery DB', url: 'postgresql://delivery:delivery@localhost:5435/deliverydb', desc: 'Tables: deliveries', emoji: '🗃️' },
  ];

  const cliSnippets = [
    {
      label: 'Get a JWT token',
      code: `export TOKEN=$(./scripts/token.sh)\necho $TOKEN | cut -d. -f2 | base64 -d | python -m json.tool`,
    },
    {
      label: 'Place an order (happy path)',
      code: `curl -s -X POST http://localhost:8080/api/orders \\\n  -H "Authorization: Bearer $TOKEN" \\\n  -H "Content-Type: application/json" \\\n  -d '{"restaurantId":"rest-01","items":[{"menuItemId":"m1","name":"Burger","quantity":1,"unitPrice":15}]}' | python -m json.tool`,
    },
    {
      label: 'Place a failing order (> €200)',
      code: `curl -s -X POST http://localhost:8080/api/orders \\\n  -H "Authorization: Bearer $TOKEN" \\\n  -H "Content-Type: application/json" \\\n  -d '{"restaurantId":"rest-01","items":[{"menuItemId":"m1","name":"Lobster","quantity":1,"unitPrice":250}]}' | python -m json.tool`,
    },
    {
      label: 'Watch Kafka topics live',
      code: `# Run each in a separate terminal:\ndocker exec quickbite-kafka kafka-console-consumer --bootstrap-server localhost:9092 --topic order.placed --from-beginning\ndocker exec quickbite-kafka kafka-console-consumer --bootstrap-server localhost:9092 --topic payment.settled --from-beginning\ndocker exec quickbite-kafka kafka-console-consumer --bootstrap-server localhost:9092 --topic driver.assigned --from-beginning`,
    },
    {
      label: 'Query the order DB',
      code: `docker exec -it quickbite-order-db psql -U order -d orderdb \\\n  -c "SELECT id, status, total_amount, driver_name, eta_minutes FROM orders ORDER BY created_at DESC LIMIT 10;"`,
    },
    {
      label: 'Check consumer group lag',
      code: `docker exec quickbite-kafka kafka-consumer-groups \\\n  --bootstrap-server localhost:9092 --describe --all-groups`,
    },
  ];

  const [copied, setCopied] = useState<string | null>(null);

  function copy(code: string, label: string) {
    navigator.clipboard.writeText(code.replace(/\\\n/g, '\\\n'));
    setCopied(label);
    setTimeout(() => setCopied(null), 2000);
  }

  return (
    <div className="space-y-6">
      {/* Service health links */}
      <div className="card p-5">
        <h2 className="mb-4 font-semibold text-gray-900">Services</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {services.map((s) => (
            <a
              key={s.name}
              href={s.url}
              target="_blank"
              rel="noreferrer"
              className="flex items-start gap-3 rounded-xl border border-gray-100 p-3 transition hover:border-brand-300 hover:bg-brand-50"
            >
              <span className="mt-0.5 text-lg">🔗</span>
              <div>
                <p className="font-semibold text-gray-900">{s.name}</p>
                <p className="text-xs text-gray-500">{s.desc}</p>
                <p className="mt-1 font-mono text-xs text-brand-500">:{s.port}</p>
              </div>
            </a>
          ))}
        </div>
      </div>

      {/* Debug tools */}
      <div className="card p-5">
        <h2 className="mb-4 font-semibold text-gray-900">Debug Tools & Connections</h2>
        <div className="space-y-3">
          {tools.map((t) => (
            <div key={t.name} className="flex items-start gap-3 rounded-xl border border-gray-100 p-3">
              <span className="mt-0.5 text-xl">{t.emoji}</span>
              <div className="flex-1">
                <p className="font-semibold text-gray-900">{t.name}</p>
                <p className="text-xs text-gray-500">{t.desc}</p>
                <code className="mt-1 block font-mono text-xs text-gray-400 break-all">{t.url}</code>
              </div>
              {t.url.startsWith('http') && (
                <a href={t.url} target="_blank" rel="noreferrer" className="btn-secondary py-1 px-2 text-xs shrink-0">
                  Open ↗
                </a>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* CLI cheatsheet */}
      <div className="card overflow-hidden">
        <div className="border-b border-gray-100 px-5 py-4">
          <h2 className="font-semibold text-gray-900">CLI Cheatsheet</h2>
          <p className="mt-0.5 text-xs text-gray-500">Run in bash / Git Bash</p>
        </div>
        <div className="divide-y divide-gray-50">
          {cliSnippets.map((s) => (
            <div key={s.label} className="px-5 py-4">
              <div className="flex items-center justify-between mb-2">
                <p className="text-sm font-medium text-gray-700">{s.label}</p>
                <button
                  onClick={() => copy(s.code, s.label)}
                  className="btn-secondary py-0.5 px-2 text-xs"
                >
                  {copied === s.label ? '✓ Copied' : 'Copy'}
                </button>
              </div>
              <pre className="overflow-x-auto rounded-lg bg-gray-900 px-4 py-3 text-xs text-green-400 whitespace-pre">
                {s.code}
              </pre>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ---------- Main page ----------
type TabId = 'overview' | 'kafka' | 'debug';

export default function StatsPage() {
  const [tab, setTab] = useState<TabId>('overview');

  const { data: orders = [] } = useQuery<Order[]>({
    queryKey: ['orders'],
    queryFn: ordersApi.listMine,
    refetchInterval: 2000,
  });

  return (
    <main className="mx-auto max-w-5xl px-4 py-8">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Stats & Debug</h1>
        <p className="mt-1 text-sm text-gray-500">Live view into the QuickBite event-driven architecture</p>
      </div>

      <div className="mb-6 flex gap-2 rounded-xl bg-gray-100 p-1 w-fit">
        <Tab active={tab === 'overview'} onClick={() => setTab('overview')}>📊 Overview</Tab>
        <Tab active={tab === 'kafka'} onClick={() => setTab('kafka')}>📨 Kafka</Tab>
        <Tab active={tab === 'debug'} onClick={() => setTab('debug')}>🛠 Debug</Tab>
      </div>

      {tab === 'overview' && <OverviewTab orders={orders} />}
      {tab === 'kafka' && <KafkaTab />}
      {tab === 'debug' && <DebugTab />}
    </main>
  );
}
