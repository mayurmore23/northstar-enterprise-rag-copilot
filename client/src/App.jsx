import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { useEffect, useState } from "react";
import { Routes, Route, Navigate, Link, useNavigate } from "react-router-dom";
import {
  Activity,
  ArrowRight,
  Bell,
  BookOpen,
  Bot,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  Command,
  FileText,
  LayoutDashboard,
  LogOut,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  Ticket,
  Users,
  X,
  Send,
  Upload,
  MessageSquare,
  Clock,
  ChartNoAxesCombined,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
} from "recharts";
import api from "./api";
function Brand() {
  return (
    <div className="flex items-center gap-3">
      <div className="w-10 h-10 rounded-xl bg-forest text-white grid place-items-center">
        <Command size={20} />
      </div>
      <div>
        <b className="display text-xl">northstar</b>
        <small className="block text-[9px] tracking-[.2em] text-slate-400">
          ENTERPRISE SERVICE DESK
        </small>
      </div>
    </div>
  );
}
function Field({ label, ...p }) {
  return (
    <label className="block mb-4">
      <span className="block text-sm font-semibold mb-2">{label}</span>
      <input className="field" {...p} />
    </label>
  );
}
function Shell({ title, sub, children }) {
  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-paper">
      <div className="hidden lg:flex bg-forest text-white p-14 flex-col justify-between">
        <Brand />
        <div>
          <p className="eyebrow text-brass">ENTERPRISE IT OPERATIONS</p>
          <h1 className="display text-5xl mt-5 leading-tight">
            Clarity for every
            <br />
            <i className="text-[#c9b58d]">IT interaction.</i>
          </h1>
          <p className="text-white/60 mt-5 max-w-md">
            A considered workspace for support teams, employees and the systems
            that keep work moving.
          </p>
        </div>
        <small className="text-white/40">
          NORTHSTAR · SERVICE OPERATIONS PLATFORM
        </small>
      </div>
      <div className="flex items-center justify-center p-6">
        <div className="w-full max-w-md">
          <div className="lg:hidden mb-10">
            <Brand />
          </div>
          <p className="eyebrow">SECURE WORKSPACE</p>
          <h2 className="display text-4xl mt-2">{title}</h2>
          <p className="text-slate-500 mt-3 mb-8">{sub}</p>
          {children}
        </div>
      </div>
    </div>
  );
}
function App() {
  const [user, setUser] = useState(null),
    [loading, setLoading] = useState(true);
 
useEffect(() => {
  async function initializeApp() {
    try {
      // First obtain the CSRF cookie
      await api.get("/auth/csrf");

      // Then check whether the user is logged in
      const response = await api.get("/auth/me");
      setUser(response.data.user);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }

  initializeApp();
}, []);

  if (loading)
    return (
      <div className="min-h-screen grid place-items-center">
        Loading Northstar…
      </div>
    );
  return (
    <Routes>
      <Route
        path="/login"
        element={user ? <Navigate to="/" /> : <Auth mode="login" />}
      />
      <Route
        path="/signup"
        element={user ? <Navigate to="/" /> : <Auth mode="signup" />}
      />
      <Route path="/verify" element={<Verify onAuth={setUser} />} />
      <Route path="/forgot" element={<Auth mode="forgot" />} />
      <Route path="/reset" element={<Reset />} />
      <Route
        path="/*"
        element={
          user ? (
            <Workspace user={user} onLogout={() => setUser(null)} />
          ) : (
            <Navigate to="/login" />
          )
        }
      />
    </Routes>
  );
}
function Auth({ mode }) {
  const nav = useNavigate(),
    [v, setV] = useState({ name: "", email: "", password: "", department: "" }),
    [err, setErr] = useState(""),
    [busy, setBusy] = useState(false);
  const change = (e) => setV({ ...v, [e.target.name]: e.target.value });
  async function go(e) {
    e.preventDefault();
    setBusy(true);
    setErr("");
    try {
      if (mode === "signup") await api.post("/auth/register", v);
      else if (mode === "login")
        await api.post("/auth/login", { email: v.email, password: v.password });
      else await api.post("/auth/forgot-password", { email: v.email });
      sessionStorage.setItem("ns_email", v.email);
      sessionStorage.setItem(
        "ns_purpose",
        mode === "signup"
          ? "verify_email"
          : mode === "login"
            ? "login"
            : "password_reset",
      );
      nav("/verify");
    } catch (e) {
      setErr(e.response?.data?.error || "Request failed");
    } finally {
      setBusy(false);
    }
  }
  return (
    <Shell
      title={
        mode === "signup"
          ? "Create your account"
          : mode === "forgot"
            ? "Recover your account"
            : "Welcome back."
      }
      sub="Use your work email to access Northstar."
    >
      <form onSubmit={go}>
        {mode === "signup" && (
          <>
            <Field
              label="Full name"
              name="name"
              value={v.name}
              onChange={change}
              required
            />
            <Field
              label="Department"
              name="department"
              value={v.department}
              onChange={change}
              required
            />
          </>
        )}
        <Field
          label="Work email"
          name="email"
          type="email"
          value={v.email}
          onChange={change}
          required
        />
        {mode !== "forgot" && (
          <Field
            label="Password"
            name="password"
            type="password"
            value={v.password}
            onChange={change}
            minLength={10}
            required
          />
        )}
        {err && <p className="text-red-700 text-sm mb-3">{err}</p>}
        <button className="btn w-full" disabled={busy}>
          {busy
            ? "Please wait…"
            : mode === "signup"
              ? "Create account"
              : mode === "forgot"
                ? "Send recovery code"
                : "Continue securely"}{" "}
          <ArrowRight size={16} />
        </button>
      </form>
      <div className="flex justify-between text-sm mt-6 text-slate-500">
        <Link to={mode === "signup" ? "/login" : "/signup"}>
          {mode === "signup"
            ? "Already registered? Sign in"
            : "Create an account"}
        </Link>
        {mode === "login" && <Link to="/forgot">Forgot password?</Link>}
      </div>
    </Shell>
  );
}
function Verify({ onAuth }) {
  const nav = useNavigate(),
    email = sessionStorage.getItem("ns_email") || "",
    purpose = sessionStorage.getItem("ns_purpose") || "login",
    [otp, setOtp] = useState(""),
    [err, setErr] = useState("");
  async function submit(e) {
    e.preventDefault();
    setErr("");
    try {
      if (purpose === "verify_email") {
        await api.post("/auth/verify-email", { email, otp });
        nav("/login");
      } else if (purpose === "password_reset") {
        const r = await api.post("/auth/verify-reset-otp", { email, otp });
        sessionStorage.setItem("ns_reset", r.data.resetToken);
        nav("/reset");
      } else {
        const r = await api.post("/auth/verify-login", { email, otp });
        onAuth(r.data.user);
        nav("/");
      }
    } catch (e) {
      setErr(e.response?.data?.error || "Verification failed");
    }
  }
  async function resend() {
    try {
      await api.post("/auth/resend-otp", { email, purpose });
      setErr("A new code was sent.");
    } catch (e) {
      setErr(e.response?.data?.error || "Could not resend");
    }
  }
  return (
    <Shell
      title="Check your inbox."
      sub={`Enter the six-digit code sent to ${email}.`}
    >
      <form onSubmit={submit}>
        <Field
          label="Six-digit code"
          value={otp}
          onChange={(e) =>
            setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))
          }
          required
        />
        <button className="btn w-full">Verify code</button>
      </form>
      {err && <p className="text-sm text-red-700 mt-3">{err}</p>}
      <button className="text-forest text-sm mt-5 font-bold" onClick={resend}>
        Resend code
      </button>
    </Shell>
  );
}
function Reset() {
  const nav = useNavigate(),
    [password, setPassword] = useState(""),
    [err, setErr] = useState("");
  async function submit(e) {
    e.preventDefault();
    try {
      await api.post("/auth/reset-password", {
        email: sessionStorage.getItem("ns_email"),
        resetToken: sessionStorage.getItem("ns_reset"),
        password,
      });
      nav("/login");
    } catch (e) {
      setErr(e.response?.data?.error || "Reset failed");
    }
  }
  return (
    <Shell title="Set a new password." sub="Choose a strong password.">
      <form onSubmit={submit}>
        <Field
          label="New password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          minLength={10}
          required
        />
        <button className="btn w-full">Update password</button>
      </form>
      {err && <p className="text-red-700">{err}</p>}
    </Shell>
  );
}
function Workspace({ user, onLogout }) {
  const [page, setPage] = useState("Overview"),
    [inc, setInc] = useState([]),
    [modal, setModal] = useState(false),
    [search, setSearch] = useState(""),
    [toast, setToast] = useState("");
  const [form, setForm] = useState({
    title: "",
    description: "",
    category: "General",
    priority: "Medium",
  });
  const role = user.role || "employee",
    manager = ["analyst", "admin"].includes(role),
    admin = role === "admin";
  async function load() {
    try {
      setInc((await api.get("/incidents")).data.incidents);
    } catch {}
  }
  useEffect(() => {
    load();
  }, []);
  async function logout() {
    await api.post("/auth/logout").catch(() => {});
    onLogout();
  }
  async function create(e) {
    e.preventDefault();
    try {
      await api.post("/incidents", form);
      setModal(false);
      setForm({
        title: "",
        description: "",
        category: "General",
        priority: "Medium",
      });
      load();
      setToast("Incident created");
    } catch (e) {
      setToast(e.response?.data?.error || "Could not create");
    }
    setTimeout(() => setToast(""), 2500);
  }
  const nav = [
    ["Overview", LayoutDashboard],
    ["Incidents", Ticket],
    ["AI Copilot", Bot],
    ["Knowledge", BookOpen],
    ["Notifications", Bell],
    ...(admin
      ? [
          ["Administration", Users],
          ["Analytics", ChartNoAxesCombined],
          ["Audit log", ShieldCheck],
          ["SLA Management", Settings],
        ]
      : []),
  ];
  return (
    <div className="min-h-screen flex bg-paper">
      <aside className="hidden lg:flex fixed inset-y-0 w-64 bg-[#fffefa] border-r p-5 flex-col">
        <Brand />
        <div className="mt-9 bg-paper rounded-xl p-3">
          <b className="text-sm">Northstar workspace</b>
          <p className="text-xs text-slate-400">IT Operations</p>
        </div>
        <p className="eyebrow mt-8 mb-3">WORKSPACE</p>
        {nav.map(([n, I]) => (
          <button
            key={n}
            className={`nav ${page === n ? "active" : ""}`}
            onClick={() => setPage(n)}
          >
            <I size={17} />
            {n}
          </button>
        ))}
        <div className="mt-auto bg-forest text-white rounded-xl p-4">
          <ShieldCheck />
          <b className="block mt-2 text-sm">Protected workspace</b>
          <p className="text-xs text-white/60 mt-1">Role-controlled access</p>
        </div>
        <div className="flex items-center gap-3 border-t pt-4 mt-4">
          <div className="avatar">{user.name?.[0]}</div>
          <div className="flex-1 min-w-0">
            <b className="text-sm block truncate">{user.name}</b>
            <small className="text-slate-400 capitalize">{role}</small>
          </div>
          <button onClick={logout}>
            <LogOut size={17} />
          </button>
        </div>
      </aside>
      <main className="lg:ml-64 w-full">
        <header className="h-[70px] bg-[#fffefa] border-b sticky top-0 flex items-center justify-between px-7 z-10">
          <span className="text-sm text-slate-400">
            Workspace / <b className="text-ink">{page}</b>
          </span>
          <span className="text-sm text-moss">● Services connected</span>
        </header>
        <div className="p-6 lg:p-10 max-w-[1450px] mx-auto">
          {page === "Overview" && (
            <>
              <div className="flex justify-between flex-wrap gap-4 mb-8">
                <div>
                  <p className="eyebrow">INTELLIGENT IT OPERATIONS</p>
                  <h1 className="heading mt-2">
                    Good to have you back, {user.name?.split(" ")[0]}.
                  </h1>
                  <p className="text-slate-500 mt-2">
                    A clear view of your service desk.
                  </p>
                </div>
                <button className="btn" onClick={() => setModal(true)}>
                  <Plus size={16} /> Create incident
                </button>
              </div>
              <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-8">
                {[
                  ["Total incidents", inc.length],
                  [
                    "Active incidents",
                    inc.filter(
                      (x) => x.status !== "Resolved" && x.status !== "Closed",
                    ).length,
                  ],
                  [
                    "Resolved",
                    inc.filter((x) => ["Resolved", "Closed"].includes(x.status))
                      .length,
                  ],
                  ["Your role", role.toUpperCase()],
                ].map(([a, b]) => (
                  <div className="panel p-5" key={a}>
                    <small className="text-slate-500">{a}</small>
                    <p className="text-3xl mt-4 font-semibold">{b}</p>
                  </div>
                ))}
              </div>
              <div className="bg-forest text-white rounded-2xl p-8">
                <p className="eyebrow text-brass">NORTHSTAR INTELLIGENCE</p>
                <h2 className="display text-4xl mt-3">
                  Support that starts
                  <br />
                  <i className="text-[#c9b58d]">with understanding.</i>
                </h2>
                <p className="text-white/60 mt-4">
                  Ask the AI Copilot to search approved IT knowledge.
                </p>
                <button
                  className="bg-white text-forest rounded-lg px-4 py-3 mt-5 text-sm font-bold"
                  onClick={() => setPage("AI Copilot")}
                >
                  Open AI Copilot →
                </button>
              </div>
              <div className="mt-8">
                <Section title="Recent incidents" />
                <IncidentTable
                  items={inc.slice(0, 5)}
                  manager={manager}
                  reload={load}
                />
              </div>
            </>
          )}
          {page === "Incidents" && (
            <>
              <div className="flex justify-between mb-6">
                <div>
                  <p className="eyebrow">SERVICE MANAGEMENT</p>
                  <h1 className="heading mt-2">Incident management</h1>
                </div>
                <button className="btn" onClick={() => setModal(true)}>
                  <Plus size={16} /> New incident
                </button>
              </div>
              <div className="panel p-3 mb-4 flex gap-3 items-center">
                <Search size={17} />
                <input
                  className="bg-transparent outline-none flex-1"
                  placeholder="Search incidents…"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
              <IncidentTable
                items={inc.filter((x) =>
                  `${x.title} ${x.category} ${x.status}`
                    .toLowerCase()
                    .includes(search.toLowerCase()),
                )}
                manager={manager}
                reload={load}
              />
            </>
          )}
          {page === "AI Copilot" && <Copilot />}
          {page === "Knowledge" && <Knowledge user={user} />}
          {page === "Notifications" && <Notifications />}
          {page === "Administration" && admin && <Admin />}
          {page === "Analytics" && admin && <Analytics />}
          {page === "Audit log" && admin && <Audit />}
          {page === "SLA Management" && admin && <SlaManagement />}
        </div>
        <footer className="border-t px-10 py-5 text-xs text-slate-400">
          Northstar · Enterprise IT Operations · v2.1
        </footer>
      </main>
      {modal && (
        <div className="fixed inset-0 bg-black/40 z-30 grid place-items-center p-4">
          <form onSubmit={create} className="panel p-7 w-full max-w-xl">
            <div className="flex justify-between">
              <h2 className="display text-3xl">Create incident</h2>
              <button type="button" onClick={() => setModal(false)}>
                <X />
              </button>
            </div>
            <label className="block mt-5 text-sm font-bold">
              Title
              <input
                className="field mt-2"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                required
              />
            </label>
            <label className="block mt-4 text-sm font-bold">
              Description
              <textarea
                className="field mt-2"
                value={form.description}
                onChange={(e) =>
                  setForm({ ...form, description: e.target.value })
                }
                required
              />
            </label>
            <div className="grid grid-cols-2 gap-3 mt-4">
              <label className="text-sm">
                Category
                <select
                  className="field mt-2"
                  value={form.category}
                  onChange={(e) =>
                    setForm({ ...form, category: e.target.value })
                  }
                >
                  {[
                    "General",
                    "Identity & Access",
                    "Network",
                    "Hardware",
                    "Productivity",
                    "Security",
                  ].map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </label>
              <label className="text-sm">
                Priority
                <select
                  className="field mt-2"
                  value={form.priority}
                  onChange={(e) =>
                    setForm({ ...form, priority: e.target.value })
                  }
                >
                  {["Low", "Medium", "High", "Critical"].map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </label>
            </div>
            <button className="btn w-full mt-5">Submit incident</button>
          </form>
        </div>
      )}
      {toast && (
        <div className="fixed bottom-5 right-5 bg-ink text-white rounded-lg px-5 py-3">
          {toast}
        </div>
      )}
    </div>
  );
}
function Section({ title }) {
  return <h2 className="display text-2xl mb-4">{title}</h2>;
}
function IncidentTable({ items, manager, reload }) {
  async function update(id, patch) {
    await api.patch(`/incidents/${id}`, patch);
    reload();
  }
  return (
    <div className="panel overflow-x-auto">
      <table>
        <thead>
          <tr>
            <th>INCIDENT</th>
            <th>CATEGORY</th>
            <th>PRIORITY</th>
            <th>STATUS</th>
            <th>CREATED</th>
            {manager && <th>UPDATE</th>}
          </tr>
        </thead>
        <tbody>
          {items.length === 0 ? (
            <tr>
              <td
                colSpan={manager ? 6 : 5}
                className="text-center text-slate-400 p-8"
              >
                No incidents found.
              </td>
            </tr>
          ) : (
            items.map((t) => (
              <tr key={t._id}>
                <td>
                  <b>{t.title}</b>
                  <small className="block text-slate-400">
                    #{t._id.slice(-7)}
                  </small>
                </td>
                <td>{t.category}</td>
                <td>
                  <span className={`pill ${t.priority}`}>{t.priority}</span>
                </td>
                <td>{t.status}</td>
                <td>{new Date(t.createdAt).toLocaleDateString()}</td>
                {manager && (
                  <td>
                    <select
                      className="border rounded p-2"
                      value={t.status}
                      onChange={(e) =>
                        update(t._id, { status: e.target.value })
                      }
                    >
                      <option>Open</option>
                      <option>In Progress</option>
                      <option>Resolved</option>
                      <option>Closed</option>
                    </select>
                  </td>
                )}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
function Copilot() {
  const [q, setQ] = useState(""),
    [conv, setConv] = useState(null),
    [items, setItems] = useState([]),
    [list, setList] = useState([]),
    [busy, setBusy] = useState(false);
  async function load() {
    const r = await api.get("/conversations");
    setList(r.data.conversations);
  }
  useEffect(() => {
    load();
  }, []);
  async function choose(id) {
    setConv(id);
    const r = await api.get(`/conversations/${id}`);
    setItems(r.data.conversation.messages || []);
  }
  async function ask(value = q) {
    if (!value.trim() || busy) return;
    setBusy(true);
    const optimistic = [...items, { role: "user", content: value }];
    setItems(optimistic);
    setQ("");
    try {
      const r = await api.post("/copilot/ask", {
        question: value,
        conversationId: conv,
      });
      setConv(r.data.conversationId);
      setItems([
        ...optimistic,
        {
          role: "assistant",
          content: r.data.answer,
          sources: r.data.sources || [],
        },
      ]);
      load();
    } catch (e) {
      setItems([
        ...optimistic,
        {
          role: "assistant",
          content: e.response?.data?.error || "Copilot service unavailable.",
        },
      ]);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <p className="eyebrow">NORTHSTAR INTELLIGENCE</p>
      <h1 className="heading mt-2">AI Support Copilot</h1>
      <p className="text-slate-500 mt-2 mb-6">
        Grounded answers from approved enterprise knowledge.
      </p>
      <div className="grid xl:grid-cols-[230px_1fr] gap-4">
        <div className="panel p-4">
          <button
            className="btn w-full"
            onClick={() => {
              setConv(null);
              setItems([]);
            }}
          >
            <Plus size={15} /> New conversation
          </button>
          <p className="eyebrow mt-6 mb-2">HISTORY</p>
          {list.map((c) => (
            <button
              key={c._id}
              onClick={() => choose(c._id)}
              className={`block w-full text-left text-xs p-3 rounded-lg mb-1 ${conv === c._id ? "bg-[#edf1eb]" : ""}`}
            >
              {c.title || "New conversation"}
            </button>
          ))}
        </div>
        <div className="panel overflow-hidden">
          <div className="p-4 border-b flex items-center gap-3">
            <div className="w-9 h-9 bg-forest text-white rounded-lg grid place-items-center">
              <Bot />
            </div>
            <div>
              <b>Northstar AI</b>
              <small className="block text-moss">RAG · LangGraph</small>
            </div>
          </div>
          <div className="p-5 h-[440px] overflow-y-auto space-y-4">
            {items.length === 0 && (
              <div className="text-center py-24 text-slate-400">
                <Bot size={35} className="mx-auto mb-3" />
                Ask about VPN, account access, email or your IT knowledge.
              </div>
            )}
            {items.map((m, i) => (
              <div
                key={i}
                className={`max-w-[90%] rounded-xl p-4 ${m.role === "user" ? "ml-auto bg-forest text-white" : "bg-paper"}`}
              >
                <b className="text-xs">
                  {m.role === "user" ? "You" : "Northstar"}
                </b>
                {m.role === "assistant" ? (
                  <div className="text-sm mt-2 leading-7 space-y-3 break-words">
                    <ReactMarkdown
                      remarkPlugins={[remarkGfm]}
                      components={{
                        p: ({ children }) => (
                          <p className="mb-3 last:mb-0">{children}</p>
                        ),
                        h1: ({ children }) => (
                          <h1 className="text-xl font-bold mt-4 mb-2">
                            {children}
                          </h1>
                        ),
                        h2: ({ children }) => (
                          <h2 className="text-lg font-bold mt-4 mb-2">
                            {children}
                          </h2>
                        ),
                        h3: ({ children }) => (
                          <h3 className="font-bold mt-3 mb-2">{children}</h3>
                        ),
                        strong: ({ children }) => (
                          <strong className="font-bold text-ink">
                            {children}
                          </strong>
                        ),
                        ul: ({ children }) => (
                          <ul className="list-disc pl-6 space-y-1 my-3">
                            {children}
                          </ul>
                        ),
                        ol: ({ children }) => (
                          <ol className="list-decimal pl-6 space-y-1 my-3">
                            {children}
                          </ol>
                        ),
                        li: ({ children }) => (
                          <li className="pl-1">{children}</li>
                        ),
                        blockquote: ({ children }) => (
                          <blockquote className="border-l-4 border-moss pl-4 italic my-3">
                            {children}
                          </blockquote>
                        ),
                        code: ({ children, className }) => (
                          <code
                            className={`bg-[#e9ede7] text-forest rounded px-1 py-0.5 ${className || ""}`}
                          >
                            {children}
                          </code>
                        ),
                        pre: ({ children }) => (
                          <pre className="bg-[#182b22] text-white p-4 rounded-lg overflow-x-auto my-3">
                            {children}
                          </pre>
                        ),
                        a: ({ children, href }) => (
                          <a
                            href={href}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-moss underline"
                          >
                            {children}
                          </a>
                        ),
                        table: ({ children }) => (
                          <div className="overflow-x-auto my-3">
                            <table className="w-full text-sm">{children}</table>
                          </div>
                        ),
                        th: ({ children }) => (
                          <th className="border p-2 text-left font-bold">
                            {children}
                          </th>
                        ),
                        td: ({ children }) => (
                          <td className="border p-2">{children}</td>
                        ),
                      }}
                    >
                      {m.content}
                    </ReactMarkdown>
                  </div>
                ) : (
                  <p className="text-sm whitespace-pre-wrap mt-2 leading-6">
                    {m.content}
                  </p>
                )}
                {m.sources?.map((s, j) => (
                  <p key={j} className="text-xs mt-2 text-moss">
                    Source: {s.title || s.source || s}
                  </p>
                ))}
              </div>
            ))}
            {busy && (
              <p className="text-sm text-slate-400">
                Retrieving knowledge and reasoning…
              </p>
            )}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              ask();
            }}
            className="p-4 border-t flex gap-3"
          >
            <input
              className="field"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Describe your IT issue…"
            />
            <button className="btn" disabled={busy || !q.trim()}>
              <Send size={16} />
            </button>
          </form>
        </div>
      </div>
    </>
  );
}
function Knowledge({ user }) {
  const [docs, setDocs] = useState([]),
    [file, setFile] = useState(null),
    [msg, setMsg] = useState("");
  async function load() {
    try {
      setDocs((await api.get("/knowledge")).data.documents);
    } catch {}
  }
  useEffect(() => {
    load();
  }, []);
  async function upload(e) {
    e.preventDefault();
    if (!file) return;
    const d = new FormData();
    d.append("file", file);
    try {
      await api.post("/knowledge/upload", d, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      setMsg("Uploaded. Awaiting approval before indexing.");
      setFile(null);
      load();
    } catch (e) {
      setMsg(e.response?.data?.error || "Upload failed");
    }
  }
  async function approve(id) {
    await api.post(`/knowledge/${id}/approve`);
    load();
  }
  return (
    <>
      <p className="eyebrow">KNOWLEDGE INTELLIGENCE</p>
      <h1 className="heading mt-2">Knowledge library</h1>
      <p className="text-slate-500 mt-2 mb-6">
        Upload and approve source documents for grounded AI answers.
      </p>
      {["analyst", "admin"].includes(user.role) && (
        <form
          onSubmit={upload}
          className="panel p-5 mb-5 flex flex-wrap gap-3 items-center"
        >
          <input
            type="file"
            accept=".pdf,.docx,.txt,.md"
            onChange={(e) => setFile(e.target.files[0])}
          />
          <button className="btn" disabled={!file}>
            <Upload size={15} /> Upload document
          </button>
          {msg && <span className="text-sm text-moss">{msg}</span>}
        </form>
      )}
      <div className="panel overflow-x-auto">
        <table>
          <thead>
            <tr>
              <th>DOCUMENT</th>
              <th>VERSION</th>
              <th>STATUS</th>
              <th>UPLOADED</th>
              {user.role === "admin" && <th>ACTION</th>}
            </tr>
          </thead>
          <tbody>
            {docs.map((d) => (
              <tr key={d._id}>
                <td>
                  <b>{d.title}</b>
                  <small className="block text-slate-400">{d.filename}</small>
                </td>
                <td>v{d.version}</td>
                <td>{d.status}</td>
                <td>{new Date(d.createdAt).toLocaleDateString()}</td>
                {user.role === "admin" && (
                  <td>
                    {d.status === "pending" && (
                      <button
                        className="text-forest font-bold"
                        onClick={() => approve(d._id)}
                      >
                        Approve & index
                      </button>
                    )}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
        {!docs.length && (
          <p className="p-8 text-center text-slate-400">
            No documents uploaded yet.
          </p>
        )}
      </div>
    </>
  );
}
function Notifications() {
  const [rows, setRows] = useState([]);
  useEffect(() => {
    api
      .get("/notifications")
      .then((r) => setRows(r.data.notifications))
      .catch(() => {});
  }, []);
  return (
    <>
      <p className="eyebrow">WORKSPACE ACTIVITY</p>
      <h1 className="heading mt-2 mb-6">Notifications</h1>
      <div className="panel p-4">
        {rows.map((n) => (
          <div key={n._id} className="py-4 border-b">
            <b className="text-sm">{n.title}</b>
            <p className="text-sm text-slate-500 mt-1">{n.message}</p>
            <small className="text-slate-400">
              {new Date(n.createdAt).toLocaleString()}
            </small>
          </div>
        ))}
        {!rows.length && (
          <p className="p-6 text-slate-400">You're all caught up.</p>
        )}
      </div>
    </>
  );
}
function Admin() {
  const [users, setUsers] = useState([]);
  useEffect(() => {
    api
      .get("/admin/users")
      .then((r) => setUsers(r.data.users))
      .catch(() => {});
  }, []);
  return (
    <>
      <p className="eyebrow">GOVERNANCE</p>
      <h1 className="heading mt-2 mb-6">Administration</h1>
      <div className="panel overflow-x-auto">
        <table>
          <thead>
            <tr>
              <th>NAME</th>
              <th>EMAIL</th>
              <th>ROLE</th>
              <th>VERIFIED</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u._id}>
                <td>{u.name}</td>
                <td>{u.email}</td>
                <td>{u.role}</td>
                <td>{u.emailVerified ? "Yes" : "No"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
function Analytics() {
  const [data, setData] = useState(null);
  useEffect(() => {
    api
      .get("/analytics/overview")
      .then((r) => setData(r.data))
      .catch(() => {});
  }, []);
  return (
    <>
      <p className="eyebrow">SERVICE INTELLIGENCE</p>
      <h1 className="heading mt-2 mb-6">Operational analytics</h1>
      <div className="grid md:grid-cols-3 gap-4 mb-5">
        {[
          ["Total", data?.total || 0],
          ["Open", data?.open || 0],
          ["Resolved", data?.resolved || 0],
        ].map(([k, v]) => (
          <div className="panel p-5" key={k}>
            <small>{k}</small>
            <p className="text-3xl mt-3">{v}</p>
          </div>
        ))}
      </div>
      <div className="panel p-5 h-80">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data?.byStatus || []}>
            <XAxis dataKey="_id" />
            <YAxis />
            <Tooltip />
            <Bar dataKey="count" fill="#456b58" />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </>
  );
}
function Audit() {
  const [rows, setRows] = useState([]);
  useEffect(() => {
    api
      .get("/admin/audit")
      .then((r) => setRows(r.data.events))
      .catch(() => {});
  }, []);
  return (
    <>
      <h1 className="heading mb-6">Audit explorer</h1>
      <div className="panel overflow-x-auto">
        <table>
          <thead>
            <tr>
              <th>ACTION</th>
              <th>ACTOR</th>
              <th>ENTITY</th>
              <th>DATE</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((x) => (
              <tr key={x._id}>
                <td>{x.action}</td>
                <td>{x.actor?.name || "System"}</td>
                <td>{x.entityType}</td>
                <td>{new Date(x.createdAt).toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

function SlaManagement() {
  const [policies, setPolicies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function loadPolicies() {
    setLoading(true);
    setError("");
    try {
      const response = await api.get("/admin/sla");
      setPolicies(response.data.policies || []);
    } catch (err) {
      setError(err.response?.data?.error || "Could not load SLA policies.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadPolicies();
  }, []);

  function updatePolicy(id, field, value) {
    setPolicies((current) =>
      current.map((policy) =>
        policy._id === id ? { ...policy, [field]: value } : policy,
      ),
    );
    setMessage("");
    setError("");
  }

  async function savePolicy(policy) {
    const responseMinutes = Number(policy.responseMinutes);
    const resolutionMinutes = Number(policy.resolutionMinutes);

    if (
      !Number.isInteger(responseMinutes) ||
      !Number.isInteger(resolutionMinutes) ||
      responseMinutes <= 0 ||
      resolutionMinutes <= 0
    ) {
      setError("Enter valid positive whole-number minute values.");
      return;
    }

    setSaving(policy._id);
    setMessage("");
    setError("");

    try {
      const response = await api.put("/admin/sla", {
        priority: policy.priority,
        responseMinutes,
        resolutionMinutes,
      });
      setPolicies((current) =>
        current.map((item) =>
          item.priority === policy.priority ? response.data.policy : item,
        ),
      );
      setMessage(`${policy.priority} SLA policy saved successfully.`);
    } catch (err) {
      setError(err.response?.data?.error || "Could not save SLA policy.");
    } finally {
      setSaving("");
    }
  }

  const priorities = ["Critical", "High", "Medium", "Low"];
  const sortedPolicies = [...policies].sort(
    (a, b) => priorities.indexOf(a.priority) - priorities.indexOf(b.priority),
  );

  function formatMinutes(value) {
    const minutes = Number(value);
    if (!Number.isFinite(minutes) || minutes <= 0) return "Enter a valid target";
    if (minutes < 60) return `${minutes} min`;
    if (minutes % 60 === 0) return `${minutes / 60} hr`;
    return `${Math.floor(minutes / 60)} hr ${minutes % 60} min`;
  }

  return (
    <>
      <p className="eyebrow">SERVICE GOVERNANCE</p>
      <div className="flex flex-wrap justify-between items-end gap-4 mb-7">
        <div>
          <h1 className="heading mt-2">SLA Management</h1>
          <p className="text-slate-500 mt-2">
            Configure response and resolution targets for each incident priority.
          </p>
        </div>
        <button className="btn" onClick={loadPolicies} disabled={loading || !!saving}>
          {loading ? "Refreshing..." : "Refresh policies"}
        </button>
      </div>

      {message && (
        <div role="status" className="bg-[#e8f2e9] text-[#28583b] rounded-lg p-4 mb-5 text-sm">
          {message}
        </div>
      )}
      {error && (
        <div role="alert" className="bg-red-50 text-red-700 rounded-lg p-4 mb-5 text-sm">
          {error}
        </div>
      )}

      {loading ? (
        <div className="panel p-8 text-center text-slate-400">Loading SLA policies...</div>
      ) : sortedPolicies.length === 0 ? (
        <div className="panel p-8 text-center text-slate-400">No SLA policies found.</div>
      ) : (
        <div className="grid xl:grid-cols-2 gap-5">
          {sortedPolicies.map((policy) => (
            <div className="panel p-6" key={policy._id}>
              <div className="flex justify-between items-center mb-6">
                <div>
                  <p className="eyebrow">PRIORITY</p>
                  <h2 className="display text-3xl mt-2">{policy.priority}</h2>
                </div>
                <span className={`pill ${policy.priority}`}>
                  {policy.active ? "Active" : "Inactive"}
                </span>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <label className="block text-sm font-semibold">
                  Response target (minutes)
                  <input
                    className="field mt-2"
                    type="number"
                    min="1"
                    step="1"
                    value={policy.responseMinutes}
                    onChange={(e) =>
                      updatePolicy(policy._id, "responseMinutes", e.target.value)
                    }
                  />
                  <small className="block text-slate-400 mt-2">
                    {formatMinutes(policy.responseMinutes)}
                  </small>
                </label>
                <label className="block text-sm font-semibold">
                  Resolution target (minutes)
                  <input
                    className="field mt-2"
                    type="number"
                    min="1"
                    step="1"
                    value={policy.resolutionMinutes}
                    onChange={(e) =>
                      updatePolicy(policy._id, "resolutionMinutes", e.target.value)
                    }
                  />
                  <small className="block text-slate-400 mt-2">
                    {formatMinutes(policy.resolutionMinutes)}
                  </small>
                </label>
              </div>

              <div className="border-t mt-6 pt-4 flex justify-end">
                <button
                  className="btn"
                  disabled={saving === policy._id || !!saving}
                  onClick={() => savePolicy(policy)}
                >
                  {saving === policy._id ? "Saving..." : "Save policy"}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}

export default App;
