"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDownToLine,
  ArrowLeftRight,
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  Database,
  FileJson,
  FileUp,
  LayoutDashboard,
  LockKeyhole,
  Search,
  ShieldCheck,
  UserCheck,
  UserMinus,
  Users,
  UserPlus,
  X,
} from "lucide-react";
import {
  analyze,
  compare,
  toCsv,
  type Account,
  type Category,
  type Snapshot,
} from "../lib/analysis";
import { demo } from "../lib/demo";
type View = "overview" | Category | "changes" | "help";
const nav = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "notBack", label: "Not following back", icon: UserMinus },
  { id: "mutual", label: "Mutual connections", icon: UserCheck },
  { id: "fans", label: "Followers only", icon: UserPlus },
  { id: "followers", label: "All followers", icon: Users },
  { id: "following", label: "All following", icon: Users },
  { id: "changes", label: "Compare imports", icon: ArrowLeftRight },
] as const;
const labels: Record<Category, string> = {
  notBack: "Not following back",
  mutual: "Mutual connections",
  fans: "Followers only",
  followers: "All followers",
  following: "All following",
};
const PAGE_SIZE = 12;
const fmt = new Intl.NumberFormat("en");
const date = (ts: number | null) =>
  ts
    ? new Intl.DateTimeFormat("en", {
        month: "short",
        day: "numeric",
        year: "numeric",
        timeZone: "UTC",
      }).format(ts * 1000)
    : "—";
function Logo() {
  return (
    <div className="brand">
      <span className="brand-mark">
        <span />
      </span>
      <span>
        carbon<span className="brand-dot">.</span>
      </span>
    </div>
  );
}
function saveCsv(rows: Account[], title: string) {
  const url = URL.createObjectURL(
    new Blob([toCsv(rows)], { type: "text/csv;charset=utf-8" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = "carbon-" + title + ".csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function AccountList({
  rows,
  title,
  description,
  exportable = true,
}: {
  rows: Account[];
  title: string;
  description: string;
  exportable?: boolean;
}) {
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("alpha");
  const [page, setPage] = useState(1);
  const sorted = useMemo(
    () =>
      [...rows].sort((a, b) =>
        sort === "recent"
          ? (b.timestamp ?? 0) - (a.timestamp ?? 0) ||
            a.username.localeCompare(b.username)
          : sort === "old"
            ? (a.timestamp ?? Infinity) - (b.timestamp ?? Infinity) ||
              a.username.localeCompare(b.username)
            : a.username.localeCompare(b.username),
      ),
    [rows, sort],
  );
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase().replace(/^@/, "");
    return q ? sorted.filter((a) => a.username.includes(q)) : sorted;
  }, [sorted, query]);
  const total = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const p = Math.min(page, total);
  return (
    <section className="panel account-panel">
      <div className="panel-head">
        <div>
          <h2>
            {title} <span className="count">{fmt.format(rows.length)}</span>
          </h2>
          <p>{description}</p>
        </div>
        {exportable && (
          <button
            className="button secondary"
            disabled={!filtered.length}
            onClick={() =>
              saveCsv(filtered, title.toLowerCase().replaceAll(" ", "-"))
            }
          >
            <ArrowDownToLine size={16} /> Export CSV
          </button>
        )}
      </div>
      <div className="tools">
        <label className="search">
          <Search size={18} />
          <input
            aria-label="Search usernames"
            placeholder="Search username"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
          />
        </label>
        <select
          aria-label="Sort accounts"
          value={sort}
          onChange={(e) => {
            setSort(e.target.value);
            setPage(1);
          }}
        >
          <option value="alpha">Username A–Z</option>
          <option value="recent">Newest first</option>
          <option value="old">Oldest first</option>
        </select>
      </div>
      <div className="table-head">
        <span>Account</span>
        <span>Relationship date</span>
        <span>Profile</span>
      </div>
      {filtered.length ? (
        filtered.slice((p - 1) * PAGE_SIZE, p * PAGE_SIZE).map((a) => (
          <div className="table-row" key={a.username}>
            <div className="account">
              <span className="avatar">
                {a.username.slice(0, 2).toUpperCase()}
              </span>
              <strong>@{a.username}</strong>
            </div>
            <span className="date">{date(a.timestamp)}</span>
            <a
              className="profile"
              href={"https://www.instagram.com/" + a.username + "/"}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={"Open Instagram profile for " + a.username}
            >
              <ArrowUpRight size={17} />
            </a>
          </div>
        ))
      ) : (
        <div className="empty-list">
          <Search size={24} />
          <strong>
            {query ? "No matching accounts" : "No accounts in this category"}
          </strong>
          <span>
            {query
              ? "Try a different username."
              : "This list is empty in the selected export."}
          </span>
        </div>
      )}
      <div className="pagination">
        <span>
          {filtered.length
            ? `${(p - 1) * PAGE_SIZE + 1}–${Math.min(p * PAGE_SIZE, filtered.length)} of ${fmt.format(filtered.length)}`
            : "0 accounts"}
        </span>
        <div>
          <button
            aria-label="Previous page"
            disabled={p <= 1}
            onClick={() => setPage(p - 1)}
          >
            <ChevronLeft size={17} />
          </button>
          <span>
            {p} / {total}
          </span>
          <button
            aria-label="Next page"
            disabled={p >= total}
            onClick={() => setPage(p + 1)}
          >
            <ChevronRight size={17} />
          </button>
        </div>
      </div>
    </section>
  );
}
export default function Home() {
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [previous, setPrevious] = useState<Snapshot | null>(null);
  const [view, setView] = useState<View>("overview");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [drag, setDrag] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const worker = useRef<Worker | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      worker.current?.terminate();
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );
  const results = useMemo(
    () => (snapshot ? analyze(snapshot) : null),
    [snapshot],
  );
  const changes = useMemo(
    () =>
      previous && snapshot && !snapshot.demo && !previous.demo
        ? compare(previous, snapshot)
        : null,
    [previous, snapshot],
  );
  function clear() {
    worker.current?.terminate();
    worker.current = null;
    if (timer.current) clearTimeout(timer.current);
    setSnapshot(null);
    setPrevious(null);
    setBusy(false);
    setError("");
    setView("overview");
  }
  function importFiles(files: FileList | File[]) {
    if (busy || !files.length) return;
    setError("");
    setBusy(true);
    setDrag(false);
    let w: Worker;
    try {
      w = new Worker(new URL("../lib/import.worker.ts", import.meta.url), {
        type: "module",
      });
    } catch {
      setError(
        "Your browser could not start the private import. Try an updated browser.",
      );
      setBusy(false);
      return;
    }
    worker.current = w;
    const finish = () => {
      w.terminate();
      worker.current = null;
      if (timer.current) clearTimeout(timer.current);
      setBusy(false);
    };
    w.onmessage = (
      e: MessageEvent<{ snapshot?: Snapshot; error?: string }>,
    ) => {
      if (e.data.snapshot) {
        setPrevious(snapshot && !snapshot.demo ? snapshot : null);
        setSnapshot(e.data.snapshot);
        setView("overview");
      } else setError(e.data.error ?? "Import failed.");
      finish();
    };
    w.onerror = () => {
      setError("Could not process the export. Try individual JSON files.");
      finish();
    };
    timer.current = setTimeout(() => {
      setError(
        "Import took too long. Try exporting a smaller ZIP or select JSON files.",
      );
      finish();
    }, 60_000);
    w.postMessage(Array.from(files));
  }
  function loadDemo() {
    setSnapshot(demo);
    setPrevious(null);
    setError("");
    setView("overview");
  }
  const currentTitle =
    view === "overview"
      ? "Overview"
      : view === "changes"
        ? "Compare imports"
        : view === "help"
          ? "Import guide"
          : labels[view];
  const rate =
    results && results.following.length
      ? Math.round((results.mutual.length / results.following.length) * 100)
      : 0;
  const choose = () => fileInput.current?.click();
  return (
    <div className="shell">
      <aside className="sidebar">
        <Logo />
        <div className="workspace">
          <span className="workspace-icon">
            <Database size={19} />
          </span>
          <div>
            <strong>Personal workspace</strong>
            <small>Instagram analytics</small>
          </div>
        </div>
        <nav aria-label="Main navigation">
          <div className="nav-label">ANALYSIS</div>
          {nav.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              className={"nav-item " + (view === id ? "selected" : "")}
              aria-current={view === id ? "page" : undefined}
              onClick={() => setView(id)}
            >
              <Icon size={18} />
              <span>{label}</span>
              {id === "notBack" && results && (
                <small>{fmt.format(results.notBack.length)}</small>
              )}
            </button>
          ))}
          <div className="nav-label support-label">RESOURCES</div>
          <button
            className={"nav-item " + (view === "help" ? "selected" : "")}
            onClick={() => setView("help")}
          >
            <CircleHelp size={18} />
            <span>Import guide</span>
          </button>
        </nav>
        <div className="side-footer">
          <ShieldCheck size={21} />
          <div>
            <strong>Private by design</strong>
            <p>Your files stay on your device.</p>
          </div>
        </div>
      </aside>
      <main>
        <header className="topbar">
          <div className="crumb">
            <span>Workspace</span>
            <ChevronRight size={15} />
            <strong>{currentTitle}</strong>
          </div>
          <div className="top-actions">
            {snapshot && (
              <button className="button ghost" onClick={clear}>
                <X size={15} /> Clear data
              </button>
            )}
            <button className="button primary" onClick={choose} disabled={busy}>
              <FileUp size={16} /> {busy ? "Importing…" : "Import data"}
            </button>
          </div>
        </header>
        <input
          ref={fileInput}
          type="file"
          accept=".json,.zip,application/json,application/zip"
          multiple
          className="visually-hidden"
          tabIndex={-1}
          aria-label="Choose Instagram export files"
          onChange={(e) => {
            if (e.target.files) importFiles(e.target.files);
            e.target.value = "";
          }}
        />
        <div className="content">
          <div className="page-heading">
            <div>
              <p className="eyebrow">
                <span className="status-dot" />{" "}
                {snapshot
                  ? snapshot.demo
                    ? "Demo workspace"
                    : "Local snapshot"
                  : "Your connection insights"}
              </p>
              <h1>{currentTitle}</h1>
              <p>
                {view === "overview"
                  ? "See who follows you, who you follow, and where the relationship is one-sided."
                  : view === "changes"
                    ? "Compare two exports from the same Instagram account."
                    : view === "help"
                      ? "Get your data directly from Instagram and analyze it privately."
                      : "Explore and export the accounts in this category."}
              </p>
            </div>
            {snapshot && !snapshot.demo && (
              <div className="snapshot-label">
                <Check size={15} /> Imported{" "}
                {new Date(snapshot.importedAt).toLocaleDateString()}
              </div>
            )}
          </div>
          {error && (
            <div role="alert" className="alert">
              <span>{error}</span>
              <button aria-label="Dismiss error" onClick={() => setError("")}>
                <X size={18} />
              </button>
            </div>
          )}
          {busy && (
            <div className="notice" role="status">
              Reading and comparing your export locally…
            </div>
          )}
          {view === "help" ? (
            <Guide choose={choose} busy={busy} />
          ) : !results ? (
            <>
              <section className="welcome">
                <div className="welcome-copy">
                  <div className="welcome-tag">
                    <LockKeyhole size={15} /> On-device processing
                  </div>
                  <h2>
                    Know your network.
                    <br />
                    Keep it yours.
                  </h2>
                  <p>
                    Import your Instagram followers and following to uncover
                    mutual connections and accounts that don’t follow you back.
                    No password. No account connection.
                  </p>
                  <button
                    className="button light"
                    onClick={loadDemo}
                    disabled={busy}
                  >
                    Explore with demo data <ArrowRight size={17} />
                  </button>
                </div>
                <div
                  className={"drop-zone " + (drag ? "drag" : "")}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDrag(true);
                  }}
                  onDragLeave={() => setDrag(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDrag(false);
                    importFiles(e.dataTransfer.files);
                  }}
                >
                  <span className="upload-icon">
                    <FileUp size={29} />
                  </span>
                  <h3>
                    {busy
                      ? "Analyzing your export…"
                      : "Drop your Instagram export here"}
                  </h3>
                  <p>
                    ZIP or followers and following JSON files
                    <br />
                    Up to 64 MB
                  </p>
                  <button
                    className="button primary"
                    onClick={choose}
                    disabled={busy}
                  >
                    Choose files
                  </button>
                  <button
                    className="text-button"
                    onClick={() => setView("help")}
                  >
                    How do I get my export? <ArrowRight size={14} />
                  </button>
                </div>
              </section>
              <div className="section-heading">
                <h2>What you’ll discover</h2>
                <p>Three ways to understand your connections.</p>
              </div>
              <div className="feature-grid">
                {[
                  {
                    icon: UserMinus,
                    title: "Not following back",
                    text: "Accounts you follow that don't follow you.",
                    id: "notBack",
                  },
                  {
                    icon: UserCheck,
                    title: "Mutual connections",
                    text: "People who follow you and you follow back.",
                    id: "mutual",
                  },
                  {
                    icon: ArrowLeftRight,
                    title: "Follower changes",
                    text: "Compare exports to identify new and missing followers.",
                    id: "changes",
                  },
                ].map(({ icon: Icon, title, text, id }) => (
                  <div className="panel feature" key={id}>
                    <span className="feature-icon">
                      <Icon size={22} />
                    </span>
                    <h3>{title}</h3>
                    <p>{text}</p>
                  </div>
                ))}
              </div>
            </>
          ) : view === "changes" ? (
            <>
              {changes ? (
                <>
                  <div className="notice">
                    Comparing the previous and latest import in this session.
                    Only compare complete exports from the same account;
                    username changes can look like gained or lost followers.
                  </div>
                  <AccountList
                    key="gained"
                    title="New followers"
                    rows={changes.newFollowers}
                    description="Present in this import, absent from the previous import."
                  />
                  <AccountList
                    key="lost"
                    title="Missing followers"
                    rows={changes.lostFollowers}
                    description="Present before, absent now. This does not establish why the account disappeared."
                  />
                </>
              ) : (
                <section className="panel compare-empty">
                  <ArrowLeftRight size={36} />
                  <h2>Compare your next export</h2>
                  <p>
                    Import two complete snapshots from the same account, oldest
                    first. Carbon will compare them in this browser session.
                    Demo data cannot be compared with personal data.
                  </p>
                  <button
                    className="button primary"
                    onClick={choose}
                    disabled={busy}
                  >
                    Import another export
                  </button>
                </section>
              )}
            </>
          ) : view === "overview" ? (
            <>
              {snapshot?.demo && (
                <div className="notice">
                  <span>
                    You’re viewing fictional sample data. Import your own export
                    to see real results.
                  </span>
                  <button
                    className="text-button"
                    onClick={choose}
                    disabled={busy}
                  >
                    Import your data <ArrowRight size={15} />
                  </button>
                </div>
              )}
              <div className="metric-grid">
                {(
                  [
                    { id: "followers", label: "Followers", icon: Users },
                    { id: "following", label: "Following", icon: Users },
                    { id: "mutual", label: "Mutual", icon: UserCheck },
                    {
                      id: "notBack",
                      label: "Not following back",
                      icon: UserMinus,
                    },
                  ] as const
                ).map(({ id, label, icon: Icon }) => (
                  <button
                    className={
                      "metric panel " +
                      (id === "notBack" ? "metric-accent" : "")
                    }
                    key={id}
                    onClick={() => setView(id)}
                  >
                    <div>
                      <span>{label}</span>
                      <Icon size={19} />
                    </div>
                    <strong>{fmt.format(results[id].length)}</strong>
                    <span className="metric-link">
                      View accounts <ArrowUpRight size={14} />
                    </span>
                  </button>
                ))}
              </div>
              <section className="panel relationship">
                <div>
                  <h2>Relationship balance</h2>
                  <p>
                    Of all the accounts you follow, {rate}% follow you back.
                  </p>
                  <div
                    className={
                      "balance-bar " +
                      (!results.following.length ? "balance-empty" : "")
                    }
                    role="img"
                    aria-label={`${rate}% mutual, ${results.following.length ? 100 - rate : 0}% not following back`}
                  >
                    <div style={{ width: rate + "%" }} />
                  </div>
                  <div className="legend">
                    <span>
                      <i /> Mutual{" "}
                      <strong>{fmt.format(results.mutual.length)}</strong>
                    </span>
                    <span>
                      <i /> Not following back{" "}
                      <strong>{fmt.format(results.notBack.length)}</strong>
                    </span>
                  </div>
                </div>
                <div className="balance-score">
                  <strong>{rate}%</strong>
                  <span>Follow-back rate</span>
                </div>
              </section>
              <AccountList
                key={"overview-notback-" + snapshot?.importedAt}
                title="Not following back"
                description="Accounts you follow that are absent from your followers list."
                rows={results.notBack}
              />
            </>
          ) : (
            <AccountList
              key={view + "-" + snapshot?.importedAt}
              title={labels[view]}
              description={
                view === "notBack"
                  ? "Accounts you follow that do not follow you back."
                  : view === "mutual"
                    ? "Accounts present in both lists."
                    : view === "fans"
                      ? "People who follow you that you do not follow back."
                      : "Accounts in your imported Instagram relationship list."
              }
              rows={results[view]}
            />
          )}
          <footer>
            <span>
              Carbon · Independent tool, not affiliated with Instagram or Meta.
            </span>
            <span>
              <LockKeyhole size={14} /> No uploads. No tracking.
            </span>
          </footer>
        </div>
      </main>
    </div>
  );
}
function Guide({ choose, busy }: { choose: () => void; busy: boolean }) {
  return (
    <section className="panel guide">
      <div className="guide-intro">
        <FileJson size={29} />
        <h2>Import your Instagram data</h2>
        <p>
          Use a complete, all-time export for the most accurate comparison. You
          do not need to share your Instagram password with Carbon.
        </p>
      </div>
      <ol>
        <li>
          <strong>Open Accounts Center</strong>
          <p>
            In Instagram, go to Settings and activity → Accounts Center → Your
            information and permissions.
          </p>
        </li>
        <li>
          <strong>Export your information</strong>
          <p>
            Choose Export or Download your information, select your Instagram
            profile, then choose the followers and following category.
          </p>
        </li>
        <li>
          <strong>Choose JSON and all time</strong>
          <p>
            Export to your device, select JSON format and set the date range to
            all time. Wait for Instagram to prepare the export, then download
            it.
          </p>
        </li>
        <li>
          <strong>Import in Carbon</strong>
          <p>
            Choose the ZIP (maximum 64 MB) or extract all followers_*.json and
            following.json files and select them together. Do not combine
            exports from different accounts.
          </p>
        </li>
      </ol>
      <p className="muted">
        Instagram’s labels may vary by version. Carbon shows the state of the
        export, not live account activity. Data is held in memory and disappears
        when you reload or clear it.
      </p>
      <div className="guide-actions">
        <button className="button primary" onClick={choose} disabled={busy}>
          <FileUp size={17} /> Import files
        </button>
        <a
          className="button secondary"
          href="https://accountscenter.instagram.com/info_and_permissions/"
          target="_blank"
          rel="noopener noreferrer"
        >
          Open Accounts Center <ArrowUpRight size={16} />
        </a>
      </div>
    </section>
  );
}
