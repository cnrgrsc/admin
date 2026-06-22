"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import {
  createEndpoint, updateEndpoint, deleteEndpoint,
  toggleEndpoint, regenerateApiKey, testSqlQuery,
} from "@/lib/actions/endpoints";

const MonacoEditor = dynamic(() => import("@monaco-editor/react"), { ssr: false });

type Param  = { name: string; type: string; required: boolean };
type Conn   = { id: string; name: string; type: string };
type Endpoint = {
  id: string; name: string; path: string; method: string; type: string;
  dbConnectionId: string | null; sqlQuery: string | null; codeSnippet: string | null;
  parameters: Param[]; apiKey: string | null; isActive: boolean;
  dbConnection?: Conn | null;
};

const METHODS     = ["GET", "POST", "PUT", "DELETE", "PATCH"];
const PARAM_TYPES = ["string", "int", "decimal", "bool", "datetime"];
const CODE_TEMPLATE = `def handler(params, body):
    # params: query string parametreleri (dict)
    # body: request body (dict veya None)
    # db_query: DB bağlantısı atanmışsa kullanılabilir
    return {"message": "Merhaba API Generator!"}
`;

const EMPTY_FORM = {
  name: "", path: "", method: "GET", type: "sql",
  dbConnectionId: "", sqlQuery: "SELECT * FROM your_table WHERE id = :id",
  codeSnippet: CODE_TEMPLATE, parameters: [] as Param[],
  generateApiKey: true, isActive: true,
};

type SqlTestState = {
  status: "idle" | "running" | "ok" | "error";
  rows?: unknown[]; total?: number; error?: string;
  testParams: Record<string, string>;
  showParams: boolean;
};

const GATEWAY_URL = process.env.NEXT_PUBLIC_GATEWAY_URL ?? "http://localhost:8080";

export default function EndpointsClient({
  initialEndpoints, connections,
}: {
  initialEndpoints: Endpoint[];
  connections: Conn[];
}) {
  const router = useRouter();
  const [showForm, setShowForm]   = useState(false);
  const [editing, setEditing]     = useState<Endpoint | null>(null);
  const [form, setForm]           = useState({ ...EMPTY_FORM });
  const [saving, setSaving]       = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);
  const [sqlTest, setSqlTest]     = useState<SqlTestState>({
    status: "idle", testParams: {}, showParams: false,
  });

  function openCreate() { setEditing(null); setForm({ ...EMPTY_FORM }); resetSqlTest(); setShowForm(true); }
  function openEdit(ep: Endpoint) {
    setEditing(ep);
    setForm({
      name: ep.name, path: ep.path.replace(/^\//, ""), method: ep.method, type: ep.type,
      dbConnectionId: ep.dbConnectionId ?? "", sqlQuery: ep.sqlQuery ?? "SELECT * FROM your_table",
      codeSnippet: ep.codeSnippet ?? CODE_TEMPLATE, parameters: ep.parameters ?? [],
      generateApiKey: false, isActive: ep.isActive,
    });
    resetSqlTest();
    setShowForm(true);
  }
  function resetSqlTest() { setSqlTest({ status: "idle", testParams: {}, showParams: false }); }

  function addParam() { setForm((f) => ({ ...f, parameters: [...f.parameters, { name: "", type: "string", required: false }] })); }
  function updateParam(i: number, field: keyof Param, value: string | boolean) {
    setForm((f) => { const p = [...f.parameters]; p[i] = { ...p[i], [field]: value }; return { ...f, parameters: p }; });
  }
  function removeParam(i: number) { setForm((f) => ({ ...f, parameters: f.parameters.filter((_, idx) => idx !== i) })); }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault(); setSaving(true);
    try {
      const data = {
        name: form.name, path: form.path, method: form.method, type: form.type,
        dbConnectionId: form.type === "sql" ? form.dbConnectionId || null : (form.dbConnectionId || null),
        sqlQuery: form.type === "sql" ? form.sqlQuery : undefined,
        codeSnippet: form.type === "code" ? form.codeSnippet : undefined,
        parameters: form.parameters, isActive: form.isActive,
      };
      if (editing) await updateEndpoint(editing.id, data);
      else await createEndpoint({ ...data, generateApiKey: form.generateApiKey });
      setShowForm(false); router.refresh();
    } finally { setSaving(false); }
  }

  async function handleDelete(id: string) {
    if (!confirm("Bu endpoint silinecek. Devam edilsin mi?")) return;
    await deleteEndpoint(id); router.refresh();
  }

  async function handleRunSqlTest() {
    if (!form.dbConnectionId || !form.sqlQuery) return;
    setSqlTest((s) => ({ ...s, status: "running" }));
    const result = await testSqlQuery(form.dbConnectionId, form.sqlQuery, sqlTest.testParams);
    setSqlTest((s) => ({
      ...s,
      status: result.ok ? "ok" : "error",
      rows: result.rows, total: result.total, error: result.error,
    }));
  }

  async function copyText(text: string, setter: (v: string | null) => void) {
    await navigator.clipboard.writeText(text);
    setter(text); setTimeout(() => setter(null), 2000);
  }

  function endpointUrl(ep: Endpoint) {
    return `${GATEWAY_URL}/api${ep.path}`;
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold">Endpoints</h1>
        <button onClick={openCreate} className="btn-primary">+ New Endpoint</button>
      </div>

      {showForm && (
        <div className="fixed inset-0 bg-black/40 flex items-start justify-center z-50 overflow-y-auto py-8">
          <div className="bg-white rounded-xl shadow-xl p-6 w-full max-w-2xl mx-4">
            <h2 className="text-lg font-semibold mb-4">{editing ? "Düzenle" : "Yeni"} Endpoint</h2>
            <form onSubmit={handleSave} className="space-y-4">

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label">Ad</label>
                  <input className="input" required value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} />
                </div>
                <div>
                  <label className="label">Tip</label>
                  <select className="input" value={form.type} onChange={(e) => { setForm((f) => ({ ...f, type: e.target.value })); resetSqlTest(); }}>
                    <option value="sql">SQL</option>
                    <option value="code">Code (Python)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <label className="label">Path <span className="text-gray-400 font-normal">(örn: users/list)</span></label>
                  <div className="flex items-center">
                    <span className="text-gray-400 text-sm mr-1">/</span>
                    <input className="input" required value={form.path} onChange={(e) => setForm((f) => ({ ...f, path: e.target.value }))} placeholder="users/list" />
                  </div>
                </div>
                <div>
                  <label className="label">Method</label>
                  <select className="input" value={form.method} onChange={(e) => setForm((f) => ({ ...f, method: e.target.value }))}>
                    {METHODS.map((m) => <option key={m}>{m}</option>)}
                  </select>
                </div>
              </div>

              {/* DB Connection — SQL ve Code için */}
              <div>
                <label className="label">
                  DB Connection {form.type === "sql" ? "" : <span className="text-gray-400 font-normal">(isteğe bağlı — db_query için)</span>}
                </label>
                <select className="input" value={form.dbConnectionId} onChange={(e) => setForm((f) => ({ ...f, dbConnectionId: e.target.value }))}>
                  <option value="">-- bağlantı seçin --</option>
                  {connections.map((c) => <option key={c.id} value={c.id}>{c.name} ({c.type})</option>)}
                </select>
              </div>

              {form.type === "sql" && (
                <div>
                  <label className="label">SQL Sorgusu <span className="text-gray-400 font-normal">(parametre için :paramAdi kullan)</span></label>
                  <div className="border rounded-md overflow-hidden">
                    <MonacoEditor
                      height="150px" language="sql" value={form.sqlQuery}
                      onChange={(v) => { setForm((f) => ({ ...f, sqlQuery: v ?? "" })); resetSqlTest(); }}
                      options={{ minimap: { enabled: false }, fontSize: 13, scrollBeyondLastLine: false }}
                    />
                  </div>

                  {/* SQL Test Paneli */}
                  <div className="mt-2 border rounded-md">
                    <button
                      type="button"
                      onClick={() => setSqlTest((s) => ({ ...s, showParams: !s.showParams }))}
                      className="w-full flex items-center justify-between px-3 py-2 text-sm text-gray-600 hover:bg-gray-50"
                    >
                      <span>Sorguyu Test Et</span>
                      <span className="text-xs text-gray-400">{sqlTest.showParams ? "▲" : "▼"}</span>
                    </button>

                    {sqlTest.showParams && (
                      <div className="px-3 pb-3 space-y-2 border-t">
                        {form.parameters.length > 0 && (
                          <div className="mt-2">
                            <p className="text-xs text-gray-500 mb-1">Test parametrelerini girin:</p>
                            {form.parameters.map((p) => (
                              <div key={p.name} className="flex items-center gap-2 mb-1">
                                <span className="text-xs w-24 text-gray-600 shrink-0">:{p.name}</span>
                                <input
                                  className="input text-xs py-1"
                                  placeholder={p.type}
                                  value={sqlTest.testParams[p.name] ?? ""}
                                  onChange={(e) => setSqlTest((s) => ({ ...s, testParams: { ...s.testParams, [p.name]: e.target.value } }))}
                                />
                              </div>
                            ))}
                          </div>
                        )}
                        <button
                          type="button"
                          onClick={handleRunSqlTest}
                          disabled={!form.dbConnectionId || sqlTest.status === "running"}
                          className="btn-primary text-xs py-1.5 w-full"
                        >
                          {sqlTest.status === "running" ? "Çalışıyor..." : !form.dbConnectionId ? "Önce DB bağlantısı seçin" : "▶ Çalıştır"}
                        </button>

                        {sqlTest.status === "ok" && sqlTest.rows && (
                          <div className="mt-2">
                            <p className="text-xs text-green-600 mb-1">
                              ✓ {sqlTest.total} satır döndü{(sqlTest.total ?? 0) > 50 ? " (ilk 50 gösteriliyor)" : ""}
                            </p>
                            <div className="overflow-auto max-h-48 border rounded text-xs">
                              <pre className="p-2 text-gray-700">{JSON.stringify(sqlTest.rows, null, 2)}</pre>
                            </div>
                          </div>
                        )}
                        {sqlTest.status === "error" && (
                          <div className="mt-2 p-2 bg-red-50 border border-red-200 rounded text-xs text-red-700 break-all">
                            ✗ {sqlTest.error}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {form.type === "code" && (
                <div>
                  <label className="label">Python Kodu</label>
                  <div className="border rounded-md overflow-hidden">
                    <MonacoEditor
                      height="220px" language="python" value={form.codeSnippet}
                      onChange={(v) => setForm((f) => ({ ...f, codeSnippet: v ?? "" }))}
                      options={{ minimap: { enabled: false }, fontSize: 13, scrollBeyondLastLine: false }}
                    />
                  </div>
                </div>
              )}

              {/* Parametreler */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="label mb-0">Parametreler</label>
                  <button type="button" onClick={addParam} className="text-blue-600 text-xs hover:underline">+ Ekle</button>
                </div>
                {form.parameters.map((p, i) => (
                  <div key={i} className="flex gap-2 mb-2">
                    <input className="input flex-1" placeholder="ad" value={p.name}
                      onChange={(e) => { updateParam(i, "name", e.target.value); resetSqlTest(); }} />
                    <select className="input w-28" value={p.type} onChange={(e) => updateParam(i, "type", e.target.value)}>
                      {PARAM_TYPES.map((t) => <option key={t}>{t}</option>)}
                    </select>
                    <label className="flex items-center gap-1 text-sm whitespace-nowrap">
                      <input type="checkbox" checked={p.required} onChange={(e) => updateParam(i, "required", e.target.checked)} />
                      Zorunlu
                    </label>
                    <button type="button" onClick={() => removeParam(i)} className="text-red-400 hover:text-red-600 px-1">×</button>
                  </div>
                ))}
              </div>

              <div className="flex items-center gap-4">
                {!editing && (
                  <label className="flex items-center gap-2 text-sm">
                    <input type="checkbox" checked={form.generateApiKey} onChange={(e) => setForm((f) => ({ ...f, generateApiKey: e.target.checked }))} />
                    API Key Oluştur
                  </label>
                )}
                {editing && (
                  <label className="flex items-center gap-2 text-sm">
                    <input type="checkbox" checked={form.isActive} onChange={(e) => setForm((f) => ({ ...f, isActive: e.target.checked }))} />
                    Aktif
                  </label>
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

      {/* Endpoint Listesi */}
      <div className="space-y-3">
        {initialEndpoints.length === 0 && (
          <div className="card text-gray-400 text-sm text-center py-10">Henüz endpoint yok.</div>
        )}
        {initialEndpoints.map((ep) => {
          const url = endpointUrl(ep);
          return (
            <div key={ep.id} className={`card ${!ep.isActive ? "opacity-60" : ""}`}>
              <div className="flex items-start gap-3">
                {/* Sol: bilgiler */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className={`text-xs font-bold px-1.5 py-0.5 rounded ${
                      ep.method === "GET" ? "bg-green-100 text-green-700" :
                      ep.method === "POST" ? "bg-blue-100 text-blue-700" :
                      ep.method === "DELETE" ? "bg-red-100 text-red-700" : "bg-gray-100 text-gray-600"
                    }`}>{ep.method}</span>
                    <span className={`text-xs px-1.5 py-0.5 rounded ${ep.type === "sql" ? "bg-purple-100 text-purple-700" : "bg-orange-100 text-orange-700"}`}>
                      {ep.type}
                    </span>
                    <span className="font-semibold text-sm">{ep.name}</span>
                    {!ep.isActive && <span className="text-xs text-gray-400 italic">pasif</span>}
                  </div>

                  {/* Tam URL — kopyalanabilir */}
                  <div className="flex items-center gap-2 mt-1.5 bg-gray-50 rounded px-2 py-1 border">
                    <code className="text-xs text-gray-700 font-mono truncate flex-1">{url}</code>
                    <button
                      onClick={() => copyText(url, setCopiedUrl)}
                      className="text-xs text-blue-500 hover:text-blue-700 shrink-0"
                    >
                      {copiedUrl === url ? "✓ Kopyalandı" : "Kopyala"}
                    </button>
                  </div>

                  {/* API Key */}
                  {ep.apiKey && (
                    <div className="flex items-center gap-2 mt-1">
                      <span className="text-xs text-gray-400">X-Api-Key:</span>
                      <code className="text-xs text-gray-500 font-mono">{ep.apiKey.slice(0, 20)}…</code>
                      <button onClick={() => copyText(ep.apiKey!, setCopiedKey)} className="text-xs text-blue-500 hover:underline">
                        {copiedKey === ep.apiKey ? "✓ Kopyalandı" : "Kopyala"}
                      </button>
                    </div>
                  )}
                </div>

                {/* Sağ: aksiyonlar */}
                <div className="flex gap-2 shrink-0 flex-wrap justify-end">
                  <button onClick={() => toggleEndpoint(ep.id, !ep.isActive).then(() => router.refresh())}
                    className="btn-secondary text-xs">{ep.isActive ? "Pasif Et" : "Aktif Et"}</button>
                  {ep.apiKey && (
                    <button onClick={() => regenerateApiKey(ep.id).then(() => router.refresh())}
                      className="btn-secondary text-xs">Key Yenile</button>
                  )}
                  <button onClick={() => openEdit(ep)} className="btn-secondary text-xs">Düzenle</button>
                  <button onClick={() => handleDelete(ep.id)} className="btn-danger text-xs">Sil</button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
