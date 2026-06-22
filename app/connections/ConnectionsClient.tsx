"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  createConnection, updateConnection, deleteConnection,
  testConnectionDetails, testConnection,
} from "@/lib/actions/connections";

type Conn = {
  id: string; name: string; type: string; host: string;
  port: number; dbName: string; username: string; password: string;
};

const EMPTY: Omit<Conn, "id"> = { name: "", type: "postgres", host: "localhost", port: 5432, dbName: "", username: "", password: "" };
const DB_TYPES = ["postgres", "mysql", "mssql", "oracle"];
const DEFAULT_PORTS: Record<string, number> = { postgres: 5432, mysql: 3306, mssql: 1433, oracle: 1521 };

type TestState = { status: "idle" | "testing" | "ok" | "fail"; message: string };

export default function ConnectionsClient({ initialData }: { initialData: Conn[] }) {
  const router = useRouter();
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Conn | null>(null);
  const [form, setForm] = useState<Omit<Conn, "id">>(EMPTY);
  const [formTest, setFormTest] = useState<TestState>({ status: "idle", message: "" });
  const [saving, setSaving] = useState(false);
  const [rowTests, setRowTests] = useState<Record<string, TestState>>({});

  function openCreate() { setEditing(null); setForm(EMPTY); setFormTest({ status: "idle", message: "" }); setShowForm(true); }
  function openEdit(c: Conn) {
    setEditing(c);
    setForm({ name: c.name, type: c.type, host: c.host, port: c.port, dbName: c.dbName, username: c.username, password: "" });
    setFormTest({ status: "idle", message: "" });
    setShowForm(true);
  }

  function handleTypeChange(type: string) {
    setForm((f) => ({ ...f, type, port: DEFAULT_PORTS[type] ?? f.port }));
    setFormTest({ status: "idle", message: "" });
  }

  async function handleFormTest() {
    if (!form.host || !form.dbName || !form.username || (!form.password && !editing)) return;
    setFormTest({ status: "testing", message: "" });
    const result = await testConnectionDetails({
      type: form.type, host: form.host, port: form.port,
      dbName: form.dbName, username: form.username, password: form.password,
    });
    setFormTest({ status: result.ok ? "ok" : "fail", message: result.message });
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) await updateConnection(editing.id, form);
      else await createConnection(form);
      setShowForm(false);
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    if (!confirm("Bu bağlantıyı silmek istediğinize emin misiniz?")) return;
    await deleteConnection(id);
    router.refresh();
  }

  async function handleRowTest(id: string) {
    setRowTests((prev) => ({ ...prev, [id]: { status: "testing", message: "" } }));
    const result = await testConnection(id);
    setRowTests((prev) => ({ ...prev, [id]: { status: result.ok ? "ok" : "fail", message: result.message } }));
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold">DB Connections</h1>
        <button onClick={openCreate} className="btn-primary">+ New Connection</button>
      </div>

      {showForm && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl shadow-xl p-6 w-full max-w-md">
            <h2 className="text-lg font-semibold mb-4">{editing ? "Edit" : "New"} Connection</h2>
            <form onSubmit={handleSave} className="space-y-3">
              <div>
                <label className="label">Name</label>
                <input className="input" required value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} />
              </div>
              <div>
                <label className="label">DB Type</label>
                <select className="input" value={form.type} onChange={(e) => handleTypeChange(e.target.value)}>
                  {DB_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div className="col-span-2">
                  <label className="label">Host</label>
                  <input className="input" required value={form.host} onChange={(e) => setForm((f) => ({ ...f, host: e.target.value }))} />
                </div>
                <div>
                  <label className="label">Port</label>
                  <input className="input" type="number" required value={form.port} onChange={(e) => setForm((f) => ({ ...f, port: +e.target.value }))} />
                </div>
              </div>
              <div>
                <label className="label">Database Name</label>
                <input className="input" required value={form.dbName} onChange={(e) => setForm((f) => ({ ...f, dbName: e.target.value }))} />
              </div>
              <div>
                <label className="label">Username</label>
                <input className="input" required value={form.username} onChange={(e) => setForm((f) => ({ ...f, username: e.target.value }))} />
              </div>
              <div>
                <label className="label">
                  Password {editing && <span className="text-gray-400 font-normal">(boş bırakırsan mevcut kalır)</span>}
                </label>
                <input className="input" type="password" required={!editing} value={form.password} onChange={(e) => { setForm((f) => ({ ...f, password: e.target.value })); setFormTest({ status: "idle", message: "" }); }} />
              </div>

              {/* Test Connection — form içinde */}
              <div>
                <button
                  type="button"
                  onClick={handleFormTest}
                  disabled={formTest.status === "testing"}
                  className={`w-full py-2 rounded-md text-sm font-medium border transition-colors ${
                    formTest.status === "ok"
                      ? "bg-green-50 border-green-500 text-green-700"
                      : formTest.status === "fail"
                      ? "bg-red-50 border-red-500 text-red-700"
                      : "bg-gray-50 border-gray-300 text-gray-600 hover:bg-gray-100"
                  }`}
                >
                  {formTest.status === "testing" ? (
                    "Test ediliyor..."
                  ) : formTest.status === "ok" ? (
                    "✓ " + formTest.message
                  ) : formTest.status === "fail" ? (
                    "✗ Bağlantı başarısız"
                  ) : (
                    "Bağlantıyı Test Et"
                  )}
                </button>
                {formTest.status === "fail" && (
                  <p className="text-xs text-red-600 mt-1 break-all">{formTest.message}</p>
                )}
              </div>

              <div className="flex gap-2 pt-1">
                <button type="submit" disabled={saving} className="btn-primary">{saving ? "Kaydediliyor..." : "Kaydet"}</button>
                <button type="button" onClick={() => setShowForm(false)} className="btn-secondary">İptal</button>
              </div>
            </form>
          </div>
        </div>
      )}

      <div className="space-y-3">
        {initialData.length === 0 && (
          <div className="card text-gray-400 text-sm text-center py-10">Henüz bağlantı yok.</div>
        )}
        {initialData.map((conn) => {
          const rt = rowTests[conn.id];
          return (
            <div key={conn.id} className="card flex items-center gap-4">
              <div className="flex-1">
                <div className="font-medium">{conn.name}</div>
                <div className="text-sm text-gray-500">{conn.type} · {conn.host}:{conn.port} · {conn.dbName}</div>
                {rt && (
                  <div className={`text-xs mt-1 font-medium ${rt.status === "ok" ? "text-green-600" : rt.status === "fail" ? "text-red-600" : "text-gray-400"}`}>
                    {rt.status === "testing" ? "Test ediliyor..." : rt.status === "ok" ? "✓ " + rt.message : "✗ " + rt.message}
                  </div>
                )}
              </div>
              <button onClick={() => handleRowTest(conn.id)} disabled={rt?.status === "testing"} className={`text-xs px-3 py-1.5 rounded border font-medium transition-colors ${
                rt?.status === "ok" ? "border-green-500 text-green-700 bg-green-50" :
                rt?.status === "fail" ? "border-red-400 text-red-600 bg-red-50" :
                "border-gray-300 text-gray-600 hover:bg-gray-50"
              }`}>
                {rt?.status === "testing" ? "..." : "Test"}
              </button>
              <button onClick={() => openEdit(conn)} className="btn-secondary text-xs">Düzenle</button>
              <button onClick={() => handleDelete(conn.id)} className="btn-danger text-xs">Sil</button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
