import { useState, useEffect } from "react";

const API = import.meta.env.VITE_API_URL || "http://localhost:3000";

const JOB_TYPES = ["send_email", "send_sms", "generate_invoice", "resize_image"];

const STATS = [
  { key: "pending", label: "Pending", color: "#fbbf24", hint: "waiting in queue" },
  { key: "completed", label: "Completed", color: "#34d399", hint: "processed OK" },
  { key: "failed", label: "Failed", color: "#f87171", hint: "retries exhausted" },
  { key: "dlq", label: "Dead letter", color: "#a78bfa", hint: "needs attention" },
];

const STATUS_COLOR = {
  pending: "#fbbf24",
  active: "#60a5fa",
  completed: "#34d399",
  failed: "#f87171",
};

function StatCard({ label, value, color, hint }) {
  return (
    <div className="stat" style={{ "--c": color }}>
      <div className="stat-label">
        <span className="dot" />
        {label}
      </div>
      <div className="stat-value">{value}</div>
      <div className="stat-hint">{hint}</div>
    </div>
  );
}

export default function App() {
  const [stats, setStats] = useState({ pending: 0, completed: 0, failed: 0, dlq: 0 });
  const [online, setOnline] = useState(true);
  const [jobType, setJobType] = useState("send_email");
  const [priority, setPriority] = useState("low");
  const [recent, setRecent] = useState([]);

  const fetchStats = async () => {
    try {
      const res = await fetch(`${API}/jobs/stats`);
      setStats(await res.json());
      setOnline(true);
    } catch {
      setOnline(false);
    }
  };

  const refreshRecent = async (jobs) => {
    const updated = await Promise.all(
      jobs.map(async (j) => {
        try {
          const res = await fetch(`${API}/jobs/${j.id}`);
          const data = await res.json();
          return { ...j, status: data.job?.status || j.status, retries: data.job?.retries || "0" };
        } catch {
          return j;
        }
      }),
    );
    setRecent(updated);
  };

  useEffect(() => {
    fetchStats();
    const interval = setInterval(fetchStats, 3000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (!recent.length) return;
    const interval = setInterval(() => refreshRecent(recent), 2000);
    return () => clearInterval(interval);
  }, [recent]);

  const submitJob = async () => {
    const res = await fetch(`${API}/jobs`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: jobType, priority, data: { to: "test@gmail.com" } }),
    });
    const data = await res.json();
    setRecent((r) => [{ id: data.id, type: jobType, priority, status: "pending", retries: "0" }, ...r].slice(0, 6));
    fetchStats();
  };

  return (
    <div className="shell">
      <header className="top">
        <div>
          <h1>
            Queue<span>Flow</span>
          </h1>
          <p>Distributed task queue · Redis · priority · retries · DLQ</p>
        </div>
        <div className={`live ${online ? "" : "off"}`}>
          <span className="pulse" />
          {online ? "Live · refreshing every 3s" : "API offline"}
        </div>
      </header>

      <section className="stats">
        {STATS.map((s) => (
          <StatCard key={s.key} {...s} value={stats[s.key]} />
        ))}
      </section>

      <section className="panel">
        <h2>Submit a job</h2>
        <div className="row">
          <select value={jobType} onChange={(e) => setJobType(e.target.value)}>
            {JOB_TYPES.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
          <select value={priority} onChange={(e) => setPriority(e.target.value)}>
            <option value="high">high priority</option>
            <option value="low">low priority</option>
          </select>
          <button onClick={submitJob}>Enqueue job</button>
        </div>
      </section>

      <section className="panel">
        <h2>Recent jobs</h2>
        {recent.length === 0 ? (
          <p className="empty">Submitted jobs show up here with live status.</p>
        ) : (
          <ul className="jobs">
            {recent.map((j) => (
              <li key={j.id}>
                <span className="badge" style={{ "--c": STATUS_COLOR[j.status] || "#9ca3af" }}>
                  {j.status}
                </span>
                <span className="type">{j.type}</span>
                <span className={`prio ${j.priority}`}>{j.priority}</span>
                <span className="id">{j.id.slice(0, 8)}</span>
                {j.retries !== "0" && <span className="retries">retries {j.retries}</span>}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
