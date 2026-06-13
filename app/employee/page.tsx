"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";

// ══════════════════════════════════════════════════════════════════════════════
// 1. UTILITAIRES ET CONFIGURATION
// ══════════════════════════════════════════════════════════════════════════════

const generatePulse = () =>
  Array.from({ length: 20 }, (_, i) => ({
    t: i,
    cpu: Math.floor(30 + Math.random() * 40),
    ram: Math.floor(45 + Math.random() * 30),
  }));

const getGreeting = () => {
  const hour = new Date().getHours();
  return hour < 18 ? "Bonjour" : "Bonsoir";
};

const C = {
  bg: "#060b18",
  card: "rgba(15,23,42,0.85)",
  blue: "#38bdf8",
  green: "#10b981",
  red: "#ef4444",
  amber: "#f59e0b",
  text: "#e2e8f0",
  muted: "#64748b",
  border: "rgba(255,255,255,0.06)",
};

// ══════════════════════════════════════════════════════════════════════════════
// 2. COMPOSANTS D'INTERFACE (UI)
// ══════════════════════════════════════════════════════════════════════════════

const Badge = ({ status }: { status: string }) => {
  const map: Record<string, { color: string; label: string }> = {
    NOUVEAU: { color: C.blue, label: "NOUVEAU" },
    EN_COURS: { color: C.amber, label: "EN COURS" },
    RESOLU: { color: C.green, label: "RÉSOLU" },
    EN_ATTENTE_INFO: { color: C.muted, label: "ATTENTE" },
    ESCALADE: { color: C.red, label: "ESCALADÉ" },
    FERME: { color: "#334155", label: "FERMÉ" },
  };
  const { color, label } = map[status] || { color: C.muted, label: status };
  return (
    <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.08em", padding: "4px 10px", borderRadius: 99, background: `${color}22`, color, border: `1px solid ${color}55`, fontFamily: "'JetBrains Mono', monospace" }}>
      {label}
    </span>
  );
};

const PriBadge = ({ p }: { p: string }) => {
  const map: Record<string, string> = { BASSE: C.muted, MOYENNE: C.blue, HAUTE: C.amber, CRITIQUE: C.red };
  const c = map[p] || C.muted;
  return (
    <span style={{ fontSize: 9, fontWeight: 700, letterSpacing: "0.1em", padding: "2px 8px", borderRadius: 99, background: `${c}18`, color: c, border: `1px solid ${c}44`, fontFamily: "'JetBrains Mono', monospace" }}>
      {p}
    </span>
  );
};

const PulseDot = ({ color = C.green }) => (
  <span style={{ position: "relative", display: "inline-block", width: 10, height: 10 }}>
    <span style={{ position: "absolute", inset: 0, borderRadius: "50%", background: color, opacity: 0.3, animation: "ping 1.4s cubic-bezier(0,0,0.2,1) infinite" }} />
    <span style={{ position: "absolute", inset: 2, borderRadius: "50%", background: color }} />
  </span>
);

const Card = ({ children, style = {} }: { children: React.ReactNode; style?: React.CSSProperties }) => (
  <div style={{ background: C.card, backdropFilter: "blur(16px)", border: `1px solid ${C.border}`, borderRadius: 16, padding: "24px", ...style }}>
    {children}
  </div>
);

const GaugeRing = ({ value = 0, size = 110, color = C.green }) => {
  const r = (size - 14) / 2;
  const circ = 2 * Math.PI * r;
  const progress = circ - (value / 100) * circ;
  return (
    <div style={{ position: "relative", width: size, height: size }}>
      <svg width={size} height={size} style={{ transform: "rotate(-90deg)" }}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth={10} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={10} strokeDasharray={circ} strokeDashoffset={progress} strokeLinecap="round" style={{ transition: "stroke-dashoffset 0.8s ease", filter: `drop-shadow(0 0 6px ${color})` }} />
      </svg>
      <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
        <span style={{ fontFamily: "'JetBrains Mono',monospace", fontSize: 22, fontWeight: 700, color: C.text }}>{value}%</span>
        <span style={{ fontSize: 10, color: C.muted, letterSpacing: "0.05em" }}>SANTÉ</span>
      </div>
    </div>
  );
};

// ══════════════════════════════════════════════════════════════════════════════
// 3. MODAL DE CRÉATION DE TICKET
// ══════════════════════════════════════════════════════════════════════════════

const TicketModal = ({ onClose, onSubmit }: any) => {
  const [step, setStep] = useState(0);
  const [form, setForm] = useState({ type: "", description: "", priority: "" });
  const steps = ["Catégorie", "Description", "Priorité"];

  const canNext = () => {
    if (step === 0) return form.type !== "";
    if (step === 1) return form.description.trim().length > 10;
    if (step === 2) return form.priority !== "";
  };

  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 9999, background: "rgba(6,11,24,0.85)", backdropFilter: "blur(12px)", display: "flex", alignItems: "center", justifyContent: "center", padding: "20px" }} onClick={onClose}>
      <div style={{ background: "rgba(15,23,42,0.98)", border: `1px solid ${C.border}`, borderRadius: 24, padding: 40, width: 500, maxWidth: "100%", boxShadow: `0 0 80px rgba(56,189,248,0.1)`, animation: "slideUp 0.3s cubic-bezier(0.16, 1, 0.3, 1)" }} onClick={e => e.stopPropagation()}>
        
        {/* Header Modal */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 32 }}>
          <div>
            <div style={{ fontSize: 20, fontWeight: 800, color: C.text }}>Nouveau Ticket</div>
                <div style={{ fontSize: 14, fontWeight: 800, letterSpacing: "-0.02em", lineHeight: 1 }}>SRM<span style={{ color: "#a855f7" }}>/</span>ITSM</div>
          </div>
          <button onClick={onClose} style={{ background: "rgba(255,255,255,0.05)", border: "none", borderRadius: 10, color: C.muted, width: 36, height: 36, cursor: "pointer", fontSize: 18, display: "flex", alignItems: "center", justifyContent: "center", transition: "all 0.2s" }} className="hover:bg-[rgba(255,255,255,0.1)] hover:text-white">×</button>
        </div>

        {/* Barre de progression */}
        <div style={{ display: "flex", gap: 8, marginBottom: 32 }}>
          {steps.map((s, i) => (
            <div key={i} style={{ flex: 1 }}>
              <div style={{ height: 4, borderRadius: 99, background: i <= step ? C.blue : "rgba(255,255,255,0.08)", transition: "background 0.4s ease" }} />
              <div style={{ fontSize: 10, color: i <= step ? C.blue : C.muted, marginTop: 8, fontWeight: 700, letterSpacing: "0.05em" }}>{s.toUpperCase()}</div>
            </div>
          ))}
        </div>

        {/* Étapes du Formulaire */}
        {step === 0 && (
          <div style={{ display: "flex", gap: 16 }}>
            {["Incident", "Demande"].map(t => (
              <button key={t} onClick={() => setForm(f => ({ ...f, type: t }))} style={{ flex: 1, padding: "24px 16px", borderRadius: 16, border: `2px solid ${form.type === t ? C.blue : C.border}`, background: form.type === t ? `${C.blue}15` : "transparent", color: form.type === t ? C.blue : C.text, cursor: "pointer", transition: "all 0.2s", transform: form.type === t ? "translateY(-2px)" : "none" }}>
                <div style={{ fontSize: 32, marginBottom: 12 }}>{t === "Incident" ? "🚨" : "📋"}</div>
                <div style={{ fontSize: 15, fontWeight: 700 }}>{t}</div>
                <div style={{ fontSize: 11, color: C.muted, marginTop: 6 }}>{t === "Incident" ? "Panne ou dysfonctionnement" : "Demande de matériel/accès"}</div>
              </button>
            ))}
          </div>
        )}

        {step === 1 && (
          <div>
            <textarea autoFocus placeholder="Décrivez le problème avec un maximum de détails..." value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} style={{ width: "100%", minHeight: 160, background: "rgba(255,255,255,0.03)", border: `1px solid ${C.border}`, borderRadius: 12, color: C.text, padding: 16, fontSize: 14, resize: "vertical", outline: "none", fontFamily: "inherit", transition: "border 0.2s" }} className="focus:border-[#38bdf8]" />
            <div style={{ fontSize: 11, color: C.muted, marginTop: 8, textAlign: "right" }}>Minimum 10 caractères</div>
          </div>
        )}

        {step === 2 && (
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            {[{ key: "BASSE", label: "Basse", icon: "🟢", color: C.green }, { key: "MOYENNE", label: "Moyenne", icon: "🔵", color: C.blue }, { key: "HAUTE", label: "Haute", icon: "🟠", color: C.amber }, { key: "CRITIQUE", label: "Critique", icon: "🔴", color: C.red }].map(p => (
              <button key={p.key} onClick={() => setForm(f => ({ ...f, priority: p.key }))} style={{ padding: "16px 12px", borderRadius: 12, border: `2px solid ${form.priority === p.key ? p.color : C.border}`, background: form.priority === p.key ? `${p.color}15` : "transparent", color: form.priority === p.key ? p.color : C.text, cursor: "pointer", transition: "all 0.2s", transform: form.priority === p.key ? "translateY(-2px)" : "none" }}>
                <div style={{ fontSize: 24, marginBottom: 8 }}>{p.icon}</div>
                <div style={{ fontSize: 14, fontWeight: 700 }}>{p.label}</div>
              </button>
            ))}
          </div>
        )}

        {/* Boutons d'Action */}
        <div style={{ display: "flex", gap: 12, marginTop: 32 }}>
          {step > 0 && (
            <button onClick={() => setStep(s => s - 1)} style={{ flex: 1, padding: "14px", borderRadius: 12, background: "rgba(255,255,255,0.05)", border: "none", color: C.text, cursor: "pointer", fontWeight: 600, transition: "background 0.2s" }} className="hover:bg-[rgba(255,255,255,0.1)]">Retour</button>
          )}
          <button disabled={!canNext()} onClick={() => step < 2 ? setStep(s => s + 1) : onSubmit(form)} style={{ flex: 2, padding: "14px", borderRadius: 12, background: canNext() ? C.blue : "rgba(56,189,248,0.15)", border: "none", color: canNext() ? "#000" : C.muted, cursor: canNext() ? "pointer" : "not-allowed", fontWeight: 800, fontSize: 14, transition: "all 0.2s", boxShadow: canNext() ? `0 4px 20px rgba(56,189,248,0.3)` : "none" }}>
            {step < 2 ? "Continuer →" : "🚀 Envoyer le Ticket"}
          </button>
        </div>
      </div>
    </div>
  );
};

// ══════════════════════════════════════════════════════════════════════════════
// 4. DASHBOARD PRINCIPAL (EMPLOYÉ)
// ══════════════════════════════════════════════════════════════════════════════

export default function EmployeeDashboard() {
  const router = useRouter();
  
  // États de l'Application
  const [user, setUser] = useState<any>(null);
  const [equipment, setEquipment] = useState<any>(null);
  const [tickets, setTickets] = useState<any[]>([]); 
  const [isLoading, setIsLoading] = useState(true);

  // États de Télémétrie Fictive
  const [telemetry, setTelemetry] = useState(generatePulse());
  const [cpu, setCpu] = useState(52);
  const [ram, setRam] = useState(61);
  const [health] = useState(87); // Fixe pour la démo
  
  // États de l'UI
  const [showModal, setShowModal] = useState(false);
  const [focusMode, setFocusMode] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [activeNav, setActiveNav] = useState("dashboard");
  const [incidentMode] = useState(false);

  // Initialisation et Fetch des Données
  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        const [meRes, ticketsRes] = await Promise.all([ fetch("/api/employee/me"), fetch("/api/employee/tickets") ]);
        
        if (meRes.status === 401 || meRes.status === 403) { router.push("/login"); return; }
        if (!meRes.ok) throw new Error("Failed to fetch user data");
        
        const userData = await meRes.json();
        if (userData.role !== "EMPLOYEE") { router.push("/unauthorized"); return; }

        setUser(userData);
        setEquipment(userData.equipements?.[0] || null);

        if (ticketsRes.ok) {
          const ticketsData = await ticketsRes.json();
          setTickets(ticketsData.tickets || []);
        }
      } catch (error) { 
        console.error(error); 
      } finally { 
        setIsLoading(false); 
      }
    };
    fetchDashboardData();
  }, [router]);

  // Boucle de Télémétrie
  useEffect(() => {
    if (isLoading) return;
    const iv = setInterval(() => {
      const newCpu = Math.max(10, Math.min(95, cpu + (Math.random() * 10 - 5)));
      const newRam = Math.max(20, Math.min(90, ram + (Math.random() * 6 - 3)));
      setCpu(Math.round(newCpu)); setRam(Math.round(newRam));
      setTelemetry(prev => [...prev.slice(1), { t: prev[prev.length - 1].t + 1, cpu: Math.round(newCpu), ram: Math.round(newRam) }]);
    }, 1800);
    return () => clearInterval(iv);
  }, [cpu, ram, isLoading]);

  // Actions
  const handleLogout = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/login");
    } catch (err) {
      console.error("Logout failed", err);
    }
  };

  const handleConfirmResolution = async (e: React.MouseEvent, idTicket: number) => {
    e.stopPropagation();
    try {
      const res = await fetch(`/api/employee/tickets/${idTicket}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "CONFIRMER_RESOLUTION" }),
      });
      if (res.ok) {
        setTickets(prev => prev.map(t => t.idTicket === idTicket ? { ...t, statut: "FERME" } : t));
      }
    } catch (error) {
      console.error(error);
    }
  };

  const handleSubmitTicket = async (form: any) => {
    try {
      const res = await fetch("/api/employee/tickets", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ titre: `[${form.type}] ${form.description.substring(0, 45)}...`, description: form.description, priorite: form.priority, equipementId: equipment?.idEquipement }),
      });
      if (res.ok) {
        const newTicket = await res.json();
        setTickets(prev => [newTicket, ...prev]);
        setShowModal(false);
        setActiveNav("tickets");
      }
    } catch (error) { console.error(error); }
  };

  const navItems = [
    { id: "dashboard", icon: "⬡", label: "Dashboard" },
    { id: "tickets", icon: "🎫", label: "Tickets" },
    { id: "device", icon: "💻", label: "Mon Équipement" },
    { id: "notifications", icon: "🔔", label: "Notifications" },
  ];

  const cpuColor = cpu > 80 ? C.red : cpu > 60 ? C.amber : C.green;
  const ramColor = ram > 80 ? C.red : ram > 60 ? C.amber : C.green;

  // ── Rendu Conditionnel ──

  if (isLoading) return <div style={{ minHeight: "100vh", background: C.bg, display: "flex", alignItems: "center", justifyContent: "center" }}><PulseDot color={C.blue} /></div>;

  if (!user) {
    return (
      <div style={{ minHeight: "100vh", background: C.bg, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", color: C.text }}>
        <div style={{ fontSize: 60, marginBottom: 20 }}>⚠️</div>
        <h2 style={{ fontSize: 24, fontWeight: "bold", marginBottom: 8 }}>Session Expirée</h2>
        <p style={{ color: C.muted, marginBottom: 32 }}>Veuillez vous reconnecter pour accéder au portail.</p>
        <button onClick={handleLogout} style={{ padding: "14px 28px", borderRadius: 12, background: C.blue, border: "none", color: "#000", fontWeight: "bold", cursor: "pointer", transition: "all 0.2s" }} className="hover:scale-105">
          Retour à la connexion
        </button>
      </div>
    );
  }

  return (
    <div style={{ minHeight: "100vh", background: C.bg, color: C.text, fontFamily: "'Inter', sans-serif", display: "flex", fontSize: 14 }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;600;700&family=Inter:wght@300;400;500;600;700&display=swap');
        @keyframes ping { 75%,100% { transform: scale(2); opacity: 0; } }
        @keyframes slideUp { from { opacity:0; transform: translateY(20px); } to { opacity:1; transform:translateY(0); } }
        @keyframes fadeIn { from { opacity:0; } to { opacity:1; } }
        @keyframes heartbeat { 0%,100% { box-shadow: 0 0 0 0 rgba(239,68,68,0.4); } 50% { box-shadow: 0 0 0 12px rgba(239,68,68,0); } }
        @keyframes gradientShift { 0% { background-position: 0% 50%; } 50% { background-position: 100% 50%; } 100% { background-position: 0% 50%; } }
        .nav-item { transition: all 0.2s ease; }
        .nav-item:hover { background: rgba(56,189,248,0.08) !important; color: ${C.blue} !important; }
        .ticket-row { transition: background 0.15s; }
        .ticket-row:hover { background: rgba(56,189,248,0.04) !important; }
        * { box-sizing: border-box; }
        ::-webkit-scrollbar { width: 6px; }
        ::-webkit-scrollbar-track { background: transparent; }
        ::-webkit-scrollbar-thumb { background: rgba(56,189,248,0.2); border-radius: 6px; }
        ::-webkit-scrollbar-thumb:hover { background: rgba(56,189,248,0.4); }
      `}</style>

      {/* ══ SIDEBAR ═════════════════════════════════════════════════════════════ */}
      {!focusMode && (
        <div style={{ width: sidebarOpen ? 240 : 72, flexShrink: 0, transition: "width 0.3s cubic-bezier(0.16, 1, 0.3, 1)", background: "rgba(9,16,34,0.9)", borderRight: `1px solid ${C.border}`, display: "flex", flexDirection: "column", padding: "24px 0", position: "sticky", top: 0, height: "100vh", zIndex: 100, backdropFilter: "blur(12px)" }}>
          
          <div style={{ padding: "0 20px 32px", display: "flex", alignItems: "center", gap: 12 }}>
            <div style={{ width: 40, height: 40, borderRadius: 12, background: `linear-gradient(135deg, rgba(56,189,248,0.1), rgba(56,189,248,0.02))`, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, position: "relative", overflow: "hidden", border: `1px solid rgba(56,189,248,0.2)` }}>
              <Image src="/logo-srm.png" alt="SRM Logo" fill style={{ objectFit: "contain", padding: "6px" }} sizes="40px" />
            </div>
            {sidebarOpen && (<div style={{ overflow: "hidden", whiteSpace: "nowrap", animation: "fadeIn 0.3s" }}><div style={{ fontSize: 14, fontWeight: 900, color: C.text, letterSpacing: "0.05em" }}>SRM/ITSM</div><div style={{ fontSize: 10, color: C.blue, letterSpacing: "0.1em", fontWeight: 700 }}>PORTAIL EMPLOYÉ</div></div>)}
          </div>

          <nav style={{ flex: 1, padding: "0 12px" }}>
            {navItems.map(item => (
              <div key={item.id} className="nav-item" onClick={() => setActiveNav(item.id)} style={{ display: "flex", alignItems: "center", gap: 14, padding: "12px 14px", borderRadius: 12, cursor: "pointer", marginBottom: 6, background: activeNav === item.id ? `${C.blue}15` : "transparent", color: activeNav === item.id ? C.blue : C.muted, borderLeft: activeNav === item.id ? `4px solid ${C.blue}` : "4px solid transparent", position: "relative" }}>
                <span style={{ fontSize: 18, flexShrink: 0 }}>{item.icon}</span>
                {sidebarOpen && <span style={{ fontSize: 14, fontWeight: 600, whiteSpace: "nowrap" }}>{item.label}</span>}
                {activeNav === item.id && <span style={{ position: "absolute", right: 10, width: 6, height: 6, borderRadius: "50%", background: C.blue, boxShadow: `0 0 10px ${C.blue}` }} />}
              </div>
            ))}
          </nav>

          <div style={{ padding: "12px", display: "flex", flexDirection: "column", gap: 12, borderTop: `1px solid ${C.border}`, margin: "0 12px" }}>
            <div className="nav-item" onClick={handleLogout} style={{ display: "flex", alignItems: "center", gap: 14, padding: "12px 14px", borderRadius: 12, cursor: "pointer", color: C.red, transition: "background 0.2s" }}>
              <span style={{ fontSize: 18, flexShrink: 0 }}>🚪</span>
              {sidebarOpen && <span style={{ fontSize: 14, fontWeight: 600 }}>Déconnexion</span>}
            </div>
            <button onClick={() => setSidebarOpen(o => !o)} style={{ padding: "12px", borderRadius: 12, background: "rgba(255,255,255,0.03)", border: `1px solid ${C.border}`, color: C.muted, cursor: "pointer", fontSize: 14, display: "flex", alignItems: "center", justifyContent: "center", transition: "all 0.2s" }} className="hover:bg-[rgba(255,255,255,0.08)]">
              {sidebarOpen ? "◀" : "▶"}
            </button>
          </div>
        </div>
      )}

      {/* ══ CONTENU PRINCIPAL ═══════════════════════════════════════════════════ */}
      <div style={{ flex: 1, display: "flex", flexDirection: "column", minWidth: 0, position: "relative" }}>
        
        {/* TOPBAR */}
        {!focusMode && (
          <div style={{ position: "sticky", top: 0, zIndex: 50, background: "rgba(6,11,24,0.7)", backdropFilter: "blur(24px)", borderBottom: `1px solid ${C.border}`, padding: "16px 32px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <div style={{ fontSize: 24 }}>✨</div>
              <div>
                <div style={{ fontSize: 18, fontWeight: 800, color: C.text }}>{getGreeting()}, {user?.nomComplet ? user.nomComplet.split(" ")[0] : "Employé"}</div>
                <div style={{ fontSize: 12, color: C.muted, marginTop: 2, display: "flex", alignItems: "center", gap: 6 }}>📍 {user?.site?.nom || "Site Inconnu"}</div>
              </div>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, background: `${C.green}12`, border: `1px solid ${C.green}40`, padding: "8px 16px", borderRadius: 99 }}>
                <PulseDot color={C.green} />
                <span style={{ fontSize: 12, color: C.green, fontWeight: 700, letterSpacing: "0.05em" }}>CONNECTÉ</span>
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 13, color: C.text, fontWeight: 600 }}>
                Focus
                <div onClick={() => setFocusMode(f => !f)} style={{ width: 44, height: 24, borderRadius: 99, cursor: "pointer", background: focusMode ? C.blue : "rgba(255,255,255,0.1)", position: "relative", transition: "background 0.3s" }}>
                  <div style={{ position: "absolute", top: 2, left: focusMode ? 22 : 2, width: 20, height: 20, borderRadius: "50%", background: "#fff", transition: "left 0.3s cubic-bezier(0.16, 1, 0.3, 1)", boxShadow: focusMode ? `0 0 10px ${C.blue}` : "none" }} />
                </div>
              </div>

              <div style={{ width: 44, height: 44, borderRadius: "50%", background: `linear-gradient(135deg, ${C.blue}, #7c3aed)`, display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 800, fontSize: 15, color: "#fff", cursor: "pointer", boxShadow: `0 0 0 3px ${C.border}`, transition: "transform 0.2s" }} className="hover:scale-105">
                {user?.nomComplet ? user.nomComplet.split(" ").map((n: string) => n[0]).join("").slice(0, 2) : "U"}
              </div>
            </div>
          </div>
        )}

        {/* CONTAINER SCROLLABLE */}
        <div style={{ flex: 1, padding: "32px", overflowY: "auto" }}>
          
          {focusMode ? (
            /* ── VUE MODE FOCUS ── */
            <div style={{ maxWidth: 600, margin: "10vh auto", textAlign: "center", animation: "slideUp 0.4s ease" }}>
              <div style={{ fontSize: 60, marginBottom: 16, filter: `drop-shadow(0 0 30px ${C.blue})`, animation: "pulse 2s infinite" }}>⬡</div>
              <div style={{ fontSize: 28, fontWeight: 800, color: C.text, marginBottom: 8 }}>Mode Focus Activé</div>
              <div style={{ fontSize: 16, color: C.muted, marginBottom: 40 }}>Votre tableau de bord a été masqué pour éliminer les distractions.</div>
              {tickets.filter(t => t.statut === "EN_COURS")[0] && (
                <Card style={{ textAlign: "left", marginBottom: 24, border: `1px solid ${C.blue}50`, background: `${C.blue}05` }}>
                  <div style={{ fontSize: 12, color: C.blue, letterSpacing: "0.1em", fontWeight: 700, marginBottom: 12 }}>TICKET EN COURS DE RÉSOLUTION</div>
                  <div style={{ fontSize: 18, fontWeight: 700, color: C.text, marginBottom: 12 }}>{tickets.filter(t => t.statut === "EN_COURS")[0].titre}</div>
                  <Badge status="EN_COURS" />
                </Card>
              )}
              <button style={{ padding: "16px 32px", borderRadius: 12, background: C.blue, border: "none", color: "#000", fontWeight: 800, cursor: "pointer", fontSize: 15, transition: "all 0.2s" }} onClick={() => setFocusMode(false)} className="hover:scale-105">
                Quitter le Mode Focus
              </button>
            </div>
          ) : (
            <div style={{ maxWidth: 1400, margin: "0 auto" }}>
              {/* 🟢 PAGE : DASHBOARD */}
              {activeNav === "dashboard" && (
                <div style={{ animation: "fadeIn 0.4s ease" }}>
                  
                  {/* Bannière de Statut Global */}
                  <div style={{ borderRadius: 24, padding: "32px 40px", marginBottom: 24, background: incidentMode ? "linear-gradient(135deg, rgba(239,68,68,0.15), rgba(239,68,68,0.05))" : "linear-gradient(135deg, rgba(16,185,129,0.15), rgba(16,185,129,0.05))", border: `1px solid ${incidentMode ? C.red + "40" : C.green + "40"}`, display: "flex", alignItems: "center", justifyContent: "space-between", position: "relative", overflow: "hidden" }}>
                    <div style={{ position: "relative", zIndex: 1 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 8 }}>
                        <PulseDot color={incidentMode ? C.red : C.green} />
                        <span style={{ fontSize: 13, fontWeight: 800, letterSpacing: "0.15em", color: incidentMode ? C.red : C.green }}>{incidentMode ? "INCIDENT DÉTECTÉ" : "SYSTÈMES OPÉRATIONNELS"}</span>
                      </div>
                      <div style={{ fontSize: 32, fontWeight: 900, color: C.text, marginBottom: 6 }}>{incidentMode ? "Perturbation en cours" : "Environnement Stable"}</div>
                      <div style={{ fontSize: 15, color: C.muted }}>{incidentMode ? "Un technicien intervient actuellement sur le réseau." : "Aucune anomalie détectée sur vos équipements ou votre réseau."}</div>
                    </div>
                    <div style={{ fontFamily: "'JetBrains Mono', monospace", textAlign: "right", position: "relative", zIndex: 1 }}>
                      <div style={{ fontSize: 14, color: C.muted, fontWeight: 600 }}>{new Date().toLocaleDateString("fr-MA", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</div>
                      <div style={{ color: incidentMode ? C.red : C.green, fontSize: 32, marginTop: 4, fontWeight: 700 }}>{new Date().toLocaleTimeString("fr-MA", { hour: "2-digit", minute: "2-digit" })}</div>
                    </div>
                    {/* Décoration d'arrière-plan */}
                    <div style={{ position: "absolute", right: "-5%", top: "-50%", opacity: 0.05, fontSize: 300, transform: "rotate(-15deg)", pointerEvents: "none" }}>{incidentMode ? "⚠️" : "🛡️"}</div>
                  </div>

                  {/* Ligne KPI */}
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 24, marginBottom: 24 }}>
                    <Card style={{ padding: "28px" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 20 }}>
                        <div><div style={{ fontSize: 12, color: C.muted, letterSpacing: "0.1em", fontWeight: 700, marginBottom: 8 }}>RESSOURCES CPU</div><div style={{ display: "flex", alignItems: "center", gap: 12 }}><PulseDot color={cpuColor} /><span style={{ fontFamily: "'JetBrains Mono',monospace", fontSize: 36, fontWeight: 800, color: cpuColor }}>{cpu}%</span></div></div>
                        <div style={{ width: 48, height: 48, borderRadius: 14, background: `${cpuColor}15`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 24 }}>⚡</div>
                      </div>
                      <div style={{ height: 4, borderRadius: 99, background: "rgba(255,255,255,0.06)", overflow: "hidden" }}><div style={{ width: `${cpu}%`, height: "100%", background: cpuColor, transition: "width 0.8s cubic-bezier(0.4, 0, 0.2, 1)" }} /></div>
                    </Card>

                    <Card style={{ padding: "28px" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 20 }}>
                        <div><div style={{ fontSize: 12, color: C.muted, letterSpacing: "0.1em", fontWeight: 700, marginBottom: 8 }}>MÉMOIRE RAM</div><div style={{ display: "flex", alignItems: "center", gap: 12 }}><PulseDot color={ramColor} /><span style={{ fontFamily: "'JetBrains Mono',monospace", fontSize: 36, fontWeight: 800, color: ramColor }}>{ram}%</span></div></div>
                        <div style={{ width: 48, height: 48, borderRadius: 14, background: `${ramColor}15`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 24 }}>🧠</div>
                      </div>
                      <div style={{ height: 4, borderRadius: 99, background: "rgba(255,255,255,0.06)", overflow: "hidden" }}><div style={{ width: `${ram}%`, height: "100%", background: ramColor, transition: "width 0.8s cubic-bezier(0.4, 0, 0.2, 1)" }} /></div>
                    </Card>

                    <Card style={{ padding: "28px" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 16 }}>
                        <div><div style={{ fontSize: 12, color: C.muted, letterSpacing: "0.1em", fontWeight: 700, marginBottom: 8 }}>MES DEMANDES</div><div style={{ display: "flex", alignItems: "center", gap: 12 }}><PulseDot color={C.amber} /><span style={{ fontFamily: "'JetBrains Mono',monospace", fontSize: 36, fontWeight: 800, color: C.amber }}>{tickets.filter(t => t.statut !== "RESOLU" && t.statut !== "FERME").length}</span></div></div>
                        <div style={{ width: 48, height: 48, borderRadius: 14, background: `${C.amber}15`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 24 }}>🎫</div>
                      </div>
                      <div style={{ fontSize: 13, color: C.green, fontWeight: 600, display: "flex", alignItems: "center", gap: 6 }}><span>✓</span> {tickets.filter(t => t.statut === "RESOLU" || t.statut === "FERME").length} tickets clôturés</div>
                    </Card>
                  </div>

                  {/* Ligne Graphiques & Info Poste */}
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 400px", gap: 24 }}>
                    <Card style={{ padding: "28px" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
                        <div><div style={{ fontSize: 16, fontWeight: 800, color: C.text }}>Télémétrie en Direct</div><div style={{ fontSize: 13, color: C.muted, marginTop: 4 }}>Surveillance locale des performances</div></div>
                        <div style={{ display: "flex", gap: 16, fontSize: 12, color: C.muted, fontWeight: 600 }}>
                          <span style={{ display: "flex", alignItems: "center", gap: 6 }}><span style={{ width: 10, height: 10, borderRadius: 3, background: C.blue }} /> CPU</span>
                          <span style={{ display: "flex", alignItems: "center", gap: 6 }}><span style={{ width: 10, height: 10, borderRadius: 3, background: C.green }} /> RAM</span>
                        </div>
                      </div>
                      <ResponsiveContainer width="100%" height={220}>
                        <AreaChart data={telemetry} margin={{ top: 10, right: 0, left: -20, bottom: 0 }}>
                          <defs>
                            <linearGradient id="gCpu" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor={C.blue} stopOpacity={0.4} /><stop offset="95%" stopColor={C.blue} stopOpacity={0} /></linearGradient>
                            <linearGradient id="gRam" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor={C.green} stopOpacity={0.3} /><stop offset="95%" stopColor={C.green} stopOpacity={0} /></linearGradient>
                          </defs>
                          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
                          <XAxis dataKey="t" hide />
                          <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: C.muted }} axisLine={false} tickLine={false} />
                          <Tooltip contentStyle={{ background: "rgba(15,23,42,0.95)", border: `1px solid ${C.border}`, borderRadius: 12, boxShadow: "0 10px 30px rgba(0,0,0,0.5)" }} labelStyle={{ color: C.muted, fontSize: 12, marginBottom: 4 }} itemStyle={{ fontSize: 13, fontWeight: 700 }} />
                          <Area type="monotone" dataKey="cpu" stroke={C.blue} strokeWidth={3} fill="url(#gCpu)" dot={false} isAnimationActive={false} />
                          <Area type="monotone" dataKey="ram" stroke={C.green} strokeWidth={3} fill="url(#gRam)" dot={false} isAnimationActive={false} />
                        </AreaChart>
                      </ResponsiveContainer>
                    </Card>

                    <Card style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 20, padding: "32px 24px" }}>
                      <div style={{ fontSize: 12, color: C.muted, letterSpacing: "0.15em", fontWeight: 800, alignSelf: "flex-start" }}>VOTRE ÉQUIPEMENT</div>
                      <div style={{ fontSize: 56, filter: "drop-shadow(0 10px 20px rgba(0,0,0,0.2))" }}>💻</div>
                      <GaugeRing value={health} color={health > 70 ? C.green : health > 40 ? C.amber : C.red} size={130} />
                      <div style={{ textAlign: "center", width: "100%" }}>
                        <div style={{ fontSize: 16, fontWeight: 800, color: C.text, marginBottom: 4 }}>{equipment?.nomReseau || "Poste Non Assigné"}</div>
                        <div style={{ fontSize: 13, color: C.muted }}>{equipment?.modele || "Modèle Inconnu"}</div>
                      </div>
                      <div style={{ width: "100%", padding: "12px", borderRadius: 12, background: `${C.green}10`, border: `1px solid ${C.green}30`, display: "flex", alignItems: "center", justifyContent: "center", gap: 10 }}>
                        <PulseDot color={C.green} />
                        <span style={{ fontSize: 13, color: C.green, fontWeight: 700, letterSpacing: "0.05em" }}>{equipment?.etat || "EN SERVICE"}</span>
                      </div>
                    </Card>
                  </div>
                </div>
              )}

              {/* 🔵 PAGE : TICKETS */}
              {activeNav === "tickets" && (
                <div style={{ animation: "fadeIn 0.4s ease" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", marginBottom: 32 }}>
                    <div>
                      <div style={{ fontSize: 32, fontWeight: 900, color: C.text, letterSpacing: "-0.02em" }}>Centre de Services</div>
                      <div style={{ fontSize: 15, color: C.muted, marginTop: 4 }}>Historique et suivi de vos demandes d'assistance IT.</div>
                    </div>
                    <button onClick={() => setShowModal(true)} style={{ padding: "14px 24px", borderRadius: 12, background: C.blue, border: "none", color: "#000", fontWeight: 800, fontSize: 14, cursor: "pointer", transition: "all 0.2s", boxShadow: `0 4px 20px rgba(56,189,248,0.25)` }} className="hover:scale-105 hover:bg-[#7dd3fc]">
                      + Soumettre un Ticket
                    </button>
                  </div>

                  <Card style={{ padding: 0, overflow: "hidden" }}>
                    {/* Header Table */}
                    <div style={{ display: "grid", gridTemplateColumns: "80px 1fr 120px 110px 160px", padding: "16px 24px", background: "rgba(255,255,255,0.02)", borderBottom: `1px solid ${C.border}`, fontSize: 11, fontWeight: 700, color: C.muted, letterSpacing: "0.1em" }}>
                      <span>#ID</span><span>DÉTAILS DU TICKET</span><span>STATUT</span><span>PRIORITÉ</span><span style={{ textAlign: "right" }}>ACTION / DATE</span>
                    </div>

                    {/* Liste des Tickets */}
                    {tickets.length > 0 ? tickets.map((t, i) => (
                      <div key={t.idTicket} className="ticket-row" style={{ display: "grid", gridTemplateColumns: "80px 1fr 120px 110px 160px", padding: "24px", borderBottom: i === tickets.length - 1 ? "none" : `1px solid ${C.border}`, alignItems: "center", transition: "background 0.2s" }}>
                        <span style={{ fontFamily: "'JetBrains Mono',monospace", fontSize: 14, color: C.muted, fontWeight: 700 }}>#{t.idTicket}</span>
                        <div style={{ paddingRight: 32 }}>
                          <div style={{ fontSize: 15, fontWeight: 700, color: C.text, marginBottom: 8 }}>{t.titre}</div>
                          <div style={{ fontSize: 13, color: C.muted, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden", lineHeight: "1.5" }}>{t.description || "Aucune description."}</div>
                        </div>
                        <div><Badge status={t.statut} /></div>
                        <div><PriBadge p={t.priorite} /></div>
                        <div style={{ textAlign: "right" }}>
                          {t.statut === "RESOLU" ? (
                            <button onClick={(e) => handleConfirmResolution(e, t.idTicket)} style={{ padding: "8px 16px", borderRadius: 8, background: `${C.green}15`, border: `1px solid ${C.green}40`, color: C.green, fontSize: 12, fontWeight: 800, cursor: "pointer", transition: "all 0.2s", boxShadow: `0 2px 10px rgba(16,185,129,0.1)` }} className="hover:bg-[#10b981] hover:text-black">
                              ✓ Confirmer
                            </button>
                          ) : (
                            <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 4 }}>
                              <span style={{ fontSize: 13, color: C.text, fontWeight: 600 }}>{new Date(t.dateCreation).toLocaleDateString("fr-FR", { day: "numeric", month: "short" })}</span>
                              <span style={{ fontFamily: "'JetBrains Mono',monospace", fontSize: 11, color: C.muted }}>{new Date(t.dateCreation).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}</span>
                            </div>
                          )}
                        </div>
                      </div>
                    )) : (
                      <div style={{ padding: "80px 20px", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
                        <div style={{ fontSize: 48, marginBottom: 16, opacity: 0.5 }}>📝</div>
                        <div style={{ fontSize: 16, fontWeight: 600, color: C.text, marginBottom: 8 }}>Aucun ticket actif</div>
                        <div style={{ fontSize: 14, color: C.muted }}>Vous n'avez pas encore soumis de demande d'assistance.</div>
                      </div>
                    )}
                  </Card>
                </div>
              )}

              {/* 🟡 PAGE : MON ÉQUIPEMENT */}
              {activeNav === "device" && (
                <div style={{ animation: "fadeIn 0.4s ease", maxWidth: 1000, margin: "0 auto" }}>
                  <div style={{ marginBottom: 32 }}>
                    <div style={{ fontSize: 32, fontWeight: 900, color: C.text, letterSpacing: "-0.02em" }}>Mon Poste de Travail</div>
                    <div style={{ fontSize: 15, color: C.muted, marginTop: 4 }}>Fiche technique complète de votre équipement professionnel.</div>
                  </div>
                  
                  <Card style={{ padding: "40px" }}>
                    {/* En-tête Matériel */}
                    <div style={{ display: "flex", alignItems: "center", gap: 32, marginBottom: 40, padding: "32px", background: "rgba(255,255,255,0.02)", borderRadius: 20, border: `1px solid ${C.border}` }}>
                      <div style={{ fontSize: 80, filter: "drop-shadow(0 10px 20px rgba(0,0,0,0.3))" }}>💻</div>
                      <div>
                        <div style={{ fontSize: 12, color: C.muted, letterSpacing: "0.15em", fontWeight: 800, marginBottom: 8 }}>{equipment?.type || "ÉQUIPEMENT IT"}</div>
                        <div style={{ fontSize: 28, fontWeight: 800, color: C.text }}>{equipment?.nomReseau || "Non Assigné"}</div>
                        <div style={{ fontSize: 14, color: C.muted, marginTop: 8, display: "flex", gap: 12, alignItems: "center" }}>
                          <span style={{ padding: "4px 10px", background: "rgba(255,255,255,0.05)", borderRadius: 6, border: `1px solid ${C.border}` }}>CMDB: {equipment?.codeInventaire || "Inconnu"}</span>
                        </div>
                      </div>
                      <div style={{ marginLeft: "auto", display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 12 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 10, background: `${C.green}15`, border: `1px solid ${C.green}40`, padding: "10px 20px", borderRadius: 99 }}>
                          <PulseDot color={C.green} />
                          <span style={{ fontSize: 14, color: C.green, fontWeight: 800, letterSpacing: "0.05em" }}>{equipment?.etat || "N/A"}</span>
                        </div>
                      </div>
                    </div>

                    {/* Grille de Spécifications */}
                    <div style={{ fontSize: 14, fontWeight: 700, color: C.text, marginBottom: 16, paddingLeft: 8 }}>Spécifications Techniques</div>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
                      {[
                        { label: "Adresse IPv4", value: equipment?.adresseIP, icon: "🌐" },
                        { label: "Adresse Physique (MAC)", value: equipment?.adresseMAC, icon: "🔗" },
                        { label: "Constructeur", value: equipment?.marque, icon: "🏭" },
                        { label: "Modèle Exact", value: equipment?.modele, icon: "🏷️" },
                        { label: "Numéro de Série (S/N)", value: equipment?.numSerie, icon: "🔢" },
                        { label: "Système d'Exploitation", value: "Windows 11 Pro 23H2", icon: "🪟" },
                        { label: "Emplacement / Site", value: user?.site?.nom, icon: "📍" },
                        { label: "Dernière Maintenance", value: "Aujourd'hui", icon: "🛠️" },
                      ].map(({ label, value, icon }) => (
                        <div key={label} style={{ background: "rgba(255,255,255,0.015)", padding: "20px 24px", borderRadius: 16, border: `1px solid ${C.border}`, display: "flex", alignItems: "center", gap: 16, transition: "background 0.2s" }} className="hover:bg-[rgba(255,255,255,0.03)]">
                          <div style={{ fontSize: 20, opacity: 0.8 }}>{icon}</div>
                          <div style={{ flex: 1 }}>
                            <div style={{ fontSize: 12, color: C.muted, letterSpacing: "0.05em", marginBottom: 4 }}>{label}</div>
                            <div style={{ fontFamily: "'JetBrains Mono',monospace", fontSize: 14, color: C.text, fontWeight: 600 }}>{value || "Donnée manquante"}</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </Card>
                </div>
              )}

              {/* 🟣 PAGE : NOTIFICATIONS */}
              {activeNav === "notifications" && (
                <div style={{ animation: "fadeIn 0.4s ease", maxWidth: 800, margin: "0 auto" }}>
                  <div style={{ marginBottom: 32 }}>
                    <div style={{ fontSize: 32, fontWeight: 900, color: C.text, letterSpacing: "-0.02em" }}>Journal d'Activité</div>
                    <div style={{ fontSize: 15, color: C.muted, marginTop: 4 }}>Historique chronologique de vos incidents.</div>
                  </div>
                  
                  <Card style={{ padding: 0 }}>
                    {tickets.slice(0, 10).map((t, index) => (
                      <div key={`notif-${t.idTicket}-${index}`} style={{ display: "flex", gap: 20, padding: "24px 32px", borderBottom: index === 9 || index === tickets.length - 1 ? "none" : `1px solid ${C.border}`, transition: "background 0.2s" }} className="hover:bg-[rgba(255,255,255,0.01)]">
                        <div style={{ fontSize: 24, background: "rgba(255,255,255,0.03)", width: 48, height: 48, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", border: `1px solid ${C.border}`, flexShrink: 0 }}>
                          {t.statut === "RESOLU" ? "✅" : t.statut === "EN_COURS" ? "🛠️" : "🔔"}
                        </div>
                        <div>
                          <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 8 }}>
                            <div style={{ fontSize: 15, fontWeight: 700, color: C.text }}>Mise à jour du Ticket #{t.idTicket}</div>
                            <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 11, color: C.muted, background: "rgba(255,255,255,0.05)", padding: "2px 8px", borderRadius: 4 }}>
                              {new Date(t.dateMiseAJour || t.dateCreation).toLocaleString("fr-FR", { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                            </div>
                          </div>
                          <div style={{ fontSize: 14, color: C.muted, lineHeight: "1.5" }}>
                            Le statut de votre demande <strong style={{ color: C.text }}>"{t.titre}"</strong> est passé à : <span style={{ color: C.blue, fontWeight: 700 }}>{t.statut}</span>.
                          </div>
                        </div>
                      </div>
                    ))}
                    {tickets.length === 0 && (
                      <div style={{ padding: "60px", textAlign: "center", color: C.muted, fontSize: 14 }}>Aucune activité récente.</div>
                    )}
                  </Card>
                </div>
              )}

             {/* ⚙️ PAGE : PARAMÈTRES (Placeholder Pro) */}
              {activeNav === "settings" && (
                <div style={{ animation: "fadeIn 0.4s ease", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", minHeight: "60vh" }}>
                 
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* MODAL GLOBAL */}
      {showModal && <TicketModal onClose={() => setShowModal(false)} onSubmit={handleSubmitTicket} />}
    </div>
  );
}