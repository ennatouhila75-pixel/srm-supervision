"use client";

import React, { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";

// ─── TYPES ────────────────────────────────────────────────────────────────────
type StatutTicket = "NOUVEAU" | "EN_COURS" | "EN_ATTENTE_INFO" | "ESCALADE" | "RESOLU" | "FERME";
type Priorite = "BASSE" | "MOYENNE" | "HAUTE" | "CRITIQUE";
type TypeEquipement = "PC_FIXE" | "SERVEUR" | "ROUTEUR" | "SWITCH" | "IMPRIMANTE_LOCALE" | "IMPRIMANTE_RESEAU" | "AUTRE";
type EtatEquipement = "EN_SERVICE" | "EN_STOCK" | "EN_REPARATION" | "REFORME" | "PERDU_VOLE";
type NavItem = "escalades" | "supervision" | "parc" | "rapports";

interface Site { idSite: number; nom: string; typeSite: string; }
interface Utilisateur { idUtilisateur: number; nomComplet: string; email: string; role: string; siteId?: number; site?: Site }
interface Equipement { idEquipement: number; codeInventaire: string; nomReseau: string; type: TypeEquipement; marque?: string; modele?: string; adresseIP?: string; adresseMAC?: string; etat?: EtatEquipement; dateGarantie?: string; nombrePannes?: number; utilisateur?: { nomComplet: string }; site?: Site; siteId?: number }
interface Intervention { idIntervention: number; message: string; estResolution: boolean; dateCreation: string; author: Utilisateur }
interface Ticket { idTicket: number; titre: string; description: string; statut: StatutTicket; priorite: Priorite; dateCreation: string; dateMiseAJour: string; dateResolution?: string; equipement?: Equipement; demandeur: Utilisateur; technicien?: Utilisateur; interventions: Intervention[]; siteId?: number }
interface TechnicianStats { technicien: Utilisateur; open: number; resolved: number; avgMinutes: number; successRate: number }

// ─── CONSTANTES UI ─────────────────────────────────────────────────────────────
const PRIO: Record<Priorite, { label: string; color: string; light: string }> = {
  CRITIQUE: { label: "Critique", color: "#ef4444", light: "rgba(239,68,68,0.10)" },
  HAUTE:    { label: "Haute",    color: "#f97316", light: "rgba(249,115,22,0.10)" },
  MOYENNE:  { label: "Moyenne",  color: "#3b82f6", light: "rgba(59,130,246,0.10)" },
  BASSE:    { label: "Basse",    color: "#22c55e", light: "rgba(34,197,94,0.10)"  },
};

const STATUS: Record<StatutTicket, { label: string; color: string; bg: string }> = {
  NOUVEAU:         { label: "Nouveau",      color: "#3b82f6", bg: "rgba(59,130,246,0.12)" },
  EN_COURS:        { label: "En cours",    color: "#22c55e", bg: "rgba(34,197,94,0.12)" },
  EN_ATTENTE_INFO: { label: "En attente",  color: "#f97316", bg: "rgba(249,115,22,0.12)" },
  ESCALADE:        { label: "Escaladé",    color: "#a855f7", bg: "rgba(168,85,247,0.12)" },
  RESOLU:          { label: "Résolu",      color: "#64748b", bg: "rgba(100,116,139,0.12)" },
  FERME:           { label: "Fermé",       color: "#475569", bg: "rgba(71,85,105,0.12)" },
};

const ETAT_CFG: Record<EtatEquipement, { label: string; color: string; bg: string }> = {
  EN_SERVICE:    { label: "En service",    color: "#22c55e", bg: "rgba(34,197,94,0.12)"  },
  EN_STOCK:      { label: "En stock",      color: "#3b82f6", bg: "rgba(59,130,246,0.12)" },
  EN_REPARATION: { label: "En réparation", color: "#f97316", bg: "rgba(249,115,22,0.12)" },
  REFORME:       { label: "Réformé",       color: "#64748b", bg: "rgba(100,116,139,0.12)" },
  PERDU_VOLE:    { label: "Perdu/Volé",    color: "#ef4444", bg: "rgba(239,68,68,0.12)"  },
};

const EQ_ICON: Record<TypeEquipement, string> = { PC_FIXE: "🖥", SERVEUR: "🗄", ROUTEUR: "📡", SWITCH: "🔀", IMPRIMANTE_LOCALE: "🖨", IMPRIMANTE_RESEAU: "🖨", AUTRE: "📦" };
const PRIO_ORDER: Priorite[] = ["CRITIQUE", "HAUTE", "MOYENNE", "BASSE"];
const NAV_ITEMS = [
  { id: "escalades",   icon: "🆘", label: "Escalades L2" },
  { id: "supervision", icon: "👥", label: "Supervision Tech." },
  { id: "parc",        icon: "💻", label: "Parc informatique" },
  { id: "rapports",    icon: "📊", label: "Rapports & Archives" },
];

const relTime = (d: string) => { const m = Math.floor((Date.now() - new Date(d).getTime()) / 60000); return m < 60 ? `${m}m` : m < 1440 ? `${Math.floor(m / 60)}h` : `${Math.floor(m / 1440)}j`; };

// ─── TINY COMPONENTS ──────────────────────────────────────────────────────────
function Avatar({ name, size = 36, color = "#3b82f6" }: { name?: string; size?: number; color?: string }) {
  const initials = name ? name.split(" ").map(n => n[0]).join("").slice(0, 2).toUpperCase() : "XX";
  return <div style={{ width: size, height: size, borderRadius: "50%", background: `linear-gradient(135deg, ${color}, ${color}99)`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: size * 0.36, fontWeight: 700, color: "#fff", flexShrink: 0, letterSpacing: "-0.02em" }}>{initials}</div>;
}
function Badge({ label, color, bg }: { label: string; color: string; bg: string }) { return <span style={{ fontSize: 11, fontWeight: 600, color, background: bg, borderRadius: 6, padding: "2px 8px", letterSpacing: "0.01em", whiteSpace: "nowrap" }}>{label}</span>; }
function PriorityBar({ value, max = 100, color }: { value: number; max?: number; color: string }) { return <div style={{ flex: 1, height: 6, background: "var(--bg)", borderRadius: 3, overflow: "hidden" }}><div style={{ width: `${(value / max) * 100}%`, height: "100%", background: color, borderRadius: 3, transition: "width .6s ease" }} /></div>; }

// ─── MAIN COMPONENT ───────────────────────────────────────────────────────────
export default function ParkResponsiblePage() {
  const router = useRouter();

  const [currentUser, setCurrentUser] = useState<Utilisateur | null>(null);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [inventory, setInventory] = useState<Equipement[]>([]);
  const [technicians, setTechnicians] = useState<Utilisateur[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [selected, setSelected] = useState<Ticket | null>(null);
  const [activeNav, setActiveNav] = useState<NavItem>("escalades");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [diagNote, setDiagNote] = useState("");
  const [reassignTarget, setReassignTarget] = useState<number | "">("");
  const [showReassign, setShowReassign] = useState(false);
  const [showValidate, setShowValidate] = useState(false);
  const [confirmingClose, setConfirmingClose] = useState(false);
  const [closedSuccess, setClosedSuccess] = useState(false);
  const [filterPrio, setFilterPrio] = useState<Priorite | "TOUS">("TOUS");
  const [parcSearch, setParcSearch] = useState("");
  const [etatFilter, setEtatFilter] = useState<EtatEquipement | "TOUS">("TOUS");

  // NOUVEAUX ÉTATS POUR L'ARCHIVE L2
  const [archiveStatusFilter, setArchiveStatusFilter] = useState<StatutTicket | "TOUS">("TOUS");
  const [archiveValidationFilter, setArchiveValidationFilter] = useState<"TOUS" | "ACCEPTED" | "REJECTED" | "PENDING">("TOUS");
  const [archiveStartDate, setArchiveStartDate] = useState("");
  const [archiveEndDate, setArchiveEndDate] = useState("");

  useEffect(() => {
    async function loadData() {
      try {
        setIsLoading(true);
        const response = await fetch(`/api/parkresponsible`);
        const data = await response.json();
        
        if (!response.ok) throw new Error(data.error || "Profil Responsable de Parc introuvable.");

        setCurrentUser(data.user);
        setTickets(data.tickets || []);
        setInventory(data.inventory || []);
        setTechnicians(data.technicians || []);
      } catch (err: any) {
        setErrorMsg(err.message || "Erreur de chargement des données.");
      } finally {
        setIsLoading(false);
      }
    }
    loadData();
  }, []);

  const mySiteId = currentUser?.siteId;

  const myTickets = useMemo(() => {
    if (!mySiteId) return [];
    return tickets.filter(t => t.equipement?.siteId === mySiteId || t.demandeur?.siteId === mySiteId);
  }, [tickets, mySiteId]);

  const myInventory = useMemo(() => {
    if (!mySiteId) return [];
    return inventory.filter(e => e.siteId === mySiteId).map(eq => {
      const nbPannes = myTickets.filter(t => t.equipement?.idEquipement === eq.idEquipement).length;
      return { ...eq, nombrePannes: nbPannes };
    });
  }, [inventory, myTickets, mySiteId]);

  const myTechnicians = useMemo(() => {
    if (!mySiteId) return [];
    return technicians.filter(t => t.siteId === mySiteId);
  }, [technicians, mySiteId]);

  const escalatedTickets = useMemo(() => {
    return [...tickets]
      .filter(t => t.statut === "ESCALADE")
      .sort((a, b) => PRIO_ORDER.indexOf(a.priorite) - PRIO_ORDER.indexOf(b.priorite));
  }, [tickets]);

  const visibleEscalades = useMemo(() => {
    return filterPrio === "TOUS" ? escalatedTickets : escalatedTickets.filter(t => t.priorite === filterPrio);
  }, [escalatedTickets, filterPrio]);

  const criticalEquipment = useMemo(() => {
    return myInventory.filter(e => (e.nombrePannes || 0) >= 3 || e.etat === "EN_REPARATION");
  }, [myInventory]);

  const filteredInventory = useMemo(() => {
    return myInventory.filter(eq => {
      const matchSearch = !parcSearch || eq.nomReseau.toLowerCase().includes(parcSearch.toLowerCase()) || eq.codeInventaire.toLowerCase().includes(parcSearch.toLowerCase()) || (eq.adresseIP || "").includes(parcSearch);
      const matchEtat = etatFilter === "TOUS" || eq.etat === etatFilter;
      return matchSearch && matchEtat;
    }).sort((a, b) => (b.nombrePannes || 0) - (a.nombrePannes || 0));
  }, [myInventory, parcSearch, etatFilter]);

  const techStats: TechnicianStats[] = useMemo(() => {
    return myTechnicians.map(tech => {
      const assignedTickets = tickets.filter(t => t.technicien?.idUtilisateur === tech.idUtilisateur);
      const res = assignedTickets.filter(t => t.statut === "RESOLU" || t.statut === "FERME").length;
      const op = assignedTickets.filter(t => t.statut !== "RESOLU" && t.statut !== "FERME").length;
      const rate = assignedTickets.length > 0 ? Math.round((res / assignedTickets.length) * 100) : 0;
      
      let avg = 0;
      const resolvedTickets = assignedTickets.filter(t => t.dateResolution);
      if (resolvedTickets.length > 0) {
        const totalMin = resolvedTickets.reduce((acc, t) => acc + (new Date(t.dateResolution!).getTime() - new Date(t.dateCreation).getTime()) / 60000, 0);
        avg = Math.round(totalMin / resolvedTickets.length);
      }

      return { technicien: tech, open: op, resolved: res, avgMinutes: avg, successRate: rate };
    });
  }, [myTechnicians, tickets]);

  const dynamicNavItems = useMemo(() => {
    return NAV_ITEMS.map(item => {
      if (item.id === "escalades") return { ...item, badge: escalatedTickets.length };
      if (item.id === "parc") return { ...item, badge: criticalEquipment.length };
      return { ...item, badge: 0 };
    });
  }, [escalatedTickets.length, criticalEquipment.length]);

  // LOGIQUE DES ARCHIVES FILTRÉES (L2 PRO LOGIC)
  const archivedEscalades = useMemo(() => {
    return myTickets.filter(t => {
      // Vérifier si le ticket est (ou a été) escaladé au L2 
      // On fouille les interventions pour voir si le Responsable a agit dessus
      const isL2 = t.statut === "ESCALADE" || t.interventions?.some(i => i.message.includes("[L2]") || i.message.includes("L2"));
      if (!isL2) return false;

      // Filtre de décision (Accepté, Rejeté, En attente)
      const hasAccepted = t.interventions?.some(i => i.message.includes("Résolution validée"));
      const hasRejected = t.interventions?.some(i => i.message.includes("Résolution rejetée"));
      
      if (archiveValidationFilter === "ACCEPTED" && !hasAccepted) return false;
      if (archiveValidationFilter === "REJECTED" && !hasRejected) return false;
      if (archiveValidationFilter === "PENDING" && (hasAccepted || hasRejected)) return false;

      // Filtre Statut Global
      if (archiveStatusFilter !== "TOUS" && t.statut !== archiveStatusFilter) return false;
      
      // Filtre Date
      if (archiveStartDate && new Date(t.dateCreation) < new Date(archiveStartDate)) return false;
      if (archiveEndDate) {
        const end = new Date(archiveEndDate);
        end.setDate(end.getDate() + 1);
        if (new Date(t.dateCreation) >= end) return false;
      }
      
      return true;
    }).sort((a, b) => new Date(b.dateCreation).getTime() - new Date(a.dateCreation).getTime());
  }, [myTickets, archiveStatusFilter, archiveValidationFilter, archiveStartDate, archiveEndDate]);


  if (isLoading) return <div style={{ minHeight: "100vh", background: "#070c18", display: "flex", alignItems: "center", justifyContent: "center", color: "#f1f5f9" }}><div style={{ width: 40, height: 40, border: "4px solid #1e293b", borderTopColor: "#a855f7", borderRadius: "50%", animation: "spin 1s linear infinite" }} /><style dangerouslySetInnerHTML={{ __html: `@keyframes spin { to { transform: rotate(360deg); } }` }} /></div>;
  if (errorMsg || !currentUser) return <div style={{ minHeight: "100vh", background: "#070c18", display: "flex", alignItems: "center", justifyContent: "center", color: "#ef4444" }}><h2>⚠️ {errorMsg}</h2></div>;

  // ─── ACTIONS ─────────────────────────────────────────────────────────────
  const callApi = async (action: string, payload: any = {}) => {
    const res = await fetch('/api/parkresponsible', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, ticketId: selected?.idTicket, authorId: currentUser.idUtilisateur, payload })
    });
    return res.json();
  };

  const handleLogout = async () => {
    try {
      const res = await fetch("/api/auth/logout", { method: "POST" });
      if (res.ok) window.location.href = "/login";
    } catch (error) { console.error(error); }
  };

  const addDiagnosis = async () => {
    if (!diagNote.trim() || !selected) return;
    const data = await callApi('ADD_DIAGNOSIS', { message: `[Diagnostic L2] ${diagNote}` });
    if (data.success) {
      const updated = { ...selected, interventions: [...(selected.interventions || []), data.intervention] };
      setTickets(p => p.map(t => t.idTicket === selected.idTicket ? updated : t));
      setSelected(updated);
      setDiagNote("");
    }
  };

  const changePriority = async (p: Priorite) => {
    if (!selected) return;
    const data = await callApi('CHANGE_PRIORITY', { priorite: p });
    if (data.success) {
      const updated = { ...selected, priorite: p };
      setTickets(prev => prev.map(t => t.idTicket === selected.idTicket ? updated : t));
      setSelected(updated);
    }
  };

  const doReassign = async () => {
    if (!selected || !reassignTarget) return;
    const data = await callApi('REASSIGN_TECHNICIAN', { technicienId: Number(reassignTarget) });
    if (data.success) {
      const tech = technicians.find(t => t.idUtilisateur === Number(reassignTarget));
      const updated = { ...selected, technicien: tech, statut: "EN_COURS" as StatutTicket };
      setTickets(prev => prev.map(t => t.idTicket === selected.idTicket ? updated : t));
      setSelected(updated);
      setShowReassign(false);
      setReassignTarget("");
    }
  };

  const validateResolution = async (action: "accept" | "reject") => {
    if (!selected) return;
    const data = await callApi('VALIDATE_RESOLUTION', { decision: action });
    if (data.success) {
      const isAccepted = action === "accept";
      const intvMsg = isAccepted ? "[L2] Résolution validée par Responsable Parc. Ticket accepté." : "[L2] Résolution rejetée — technicien doit reprendre l'investigation.";
      const intv: Intervention = { idIntervention: Date.now(), message: intvMsg, estResolution: isAccepted, dateCreation: new Date().toISOString(), author: currentUser };
      const updated = { ...selected, statut: (isAccepted ? "RESOLU" : "EN_COURS") as StatutTicket, interventions: [...(selected.interventions||[]), intv] };
      setTickets(p => p.map(t => t.idTicket === selected.idTicket ? updated : t));
      setSelected(updated);
    }
    setShowValidate(false);
  };

  const forceClose = async () => {
    if (!selected) return;
    setConfirmingClose(true);
    const data = await callApi('FORCE_CLOSE');
    if (data.success) {
      const intv: Intervention = { idIntervention: Date.now(), message: "[L2] Ticket fermé de force par le Responsable Parc.", estResolution: true, dateCreation: new Date().toISOString(), author: currentUser };
      const updated = { ...selected, statut: "FERME" as StatutTicket, interventions: [...(selected.interventions||[]), intv] };
      setTickets(prev => prev.map(t => t.idTicket === selected.idTicket ? updated : t));
      setSelected(updated);
      setConfirmingClose(false);
      setClosedSuccess(true);
      setTimeout(() => setClosedSuccess(false), 2500);
    } else {
      setConfirmingClose(false);
    }
  };

  // ─── TABS RENDERERS ───────────────────────────────────────────────────────
  const renderEscalades = () => (
    <div style={{ display: "flex", gap: 16, flex: 1, minHeight: 0 }}>
      <div style={{ width: 360, flexShrink: 0, display: "flex", flexDirection: "column", gap: 10 }}>
        <div style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 12, padding: 12, display: "flex", flexDirection: "column", gap: 8 }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: "#a855f7", textTransform: "uppercase", letterSpacing: ".08em" }}>
            🆘 {escalatedTickets.length} ticket{escalatedTickets.length > 1 ? "s" : ""} escaladé{escalatedTickets.length > 1 ? "s" : ""}
          </div>
          <div style={{ display: "flex", gap: 5, flexWrap: "wrap" }}>
            {(["TOUS", "CRITIQUE", "HAUTE", "MOYENNE", "BASSE"] as const).map(p => {
              const active = filterPrio === p;
              const cfg = p !== "TOUS" ? PRIO[p] : null;
              return (
                <button key={p} className="filter-btn" onClick={() => setFilterPrio(p)} style={{ padding: "3px 9px", borderRadius: 7, fontSize: 11, fontWeight: 600, background: active ? (cfg?.light || "rgba(59,130,246,0.15)") : "transparent", color: active ? (cfg?.color || "#3b82f6") : "var(--text-3)", border: `1px solid ${active ? (cfg?.color || "#3b82f6") + "40" : "transparent"}`, cursor: "pointer" }}>
                  {p === "TOUS" ? "Tous" : cfg?.label}
                </button>
              );
            })}
          </div>
        </div>

        <div style={{ flex: 1, overflowY: "auto", display: "flex", flexDirection: "column", gap: 6, paddingRight: 4 }}>
          {visibleEscalades.length === 0 && (
            <div style={{ textAlign: "center", padding: "48px 24px", color: "var(--text-3)" }}>
              <div style={{ fontSize: 32, marginBottom: 8 }}>✅</div>
              <div style={{ fontSize: 13, fontWeight: 600 }}>Aucune escalade</div>
            </div>
          )}
          {visibleEscalades.map((t, i) => {
            const p = PRIO[t.priorite];
            const isActive = selected?.idTicket === t.idTicket;
            const isCritique = t.priorite === "CRITIQUE";
            return (
              <div key={t.idTicket} className="ticket-card" onClick={() => { setSelected(t); setShowReassign(false); setShowValidate(false); }} style={{ background: isActive ? "var(--surface2)" : "var(--surface)", border: `1px solid ${isActive ? "#a855f740" : isCritique ? "rgba(239,68,68,0.22)" : "var(--border)"}`, borderRadius: 12, padding: "12px 14px", animation: `slideUp .25s ease ${i * .05}s both`, boxShadow: isActive ? "0 0 0 2px rgba(168,85,247,0.15)" : "none", position: "relative", overflow: "hidden" }}>
                {isActive && <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 3, background: "#a855f7", borderRadius: "3px 0 0 3px" }} />}
                {isCritique && <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: 2, background: "linear-gradient(90deg, #ef4444, transparent)" }} />}
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8, marginBottom: 6 }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 11, color: "var(--text-3)", marginBottom: 2, fontFamily: "'Fira Code', monospace" }}>#{String(t.idTicket).padStart(4, "0")}</div>
                    <div style={{ fontSize: 13, fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{t.titre}</div>
                  </div>
                  <div style={{ width: 9, height: 9, borderRadius: "50%", background: p.color, flexShrink: 0, marginTop: 4, boxShadow: isCritique ? `0 0 8px ${p.color}` : "none" }} />
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                  <Badge label={p.label} color={p.color} bg={p.light} />
                  <span style={{ fontSize: 10, color: "var(--text-3)", marginLeft: "auto" }}>{relTime(t.dateCreation)}</span>
                </div>
                {t.equipement && (
                  <div style={{ marginTop: 8, display: "flex", alignItems: "center", gap: 6, padding: "5px 8px", background: "var(--bg)", borderRadius: 7 }}>
                    <span style={{ fontSize: 11 }}>{EQ_ICON[t.equipement.type]}</span>
                    <span style={{ fontSize: 11, color: "var(--text-2)", fontFamily: "'Fira Code', monospace", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{t.equipement.nomReseau}</span>
                    <span style={{ fontSize: 10, color: "var(--text-3)", marginLeft: "auto", flexShrink: 0 }}>📍 {t.equipement.site?.nom || currentUser?.site?.nom}</span>
                  </div>
                )}
                <div style={{ marginTop: 8, display: "flex", alignItems: "center", gap: 6 }}>
                  <Avatar name={t.technicien?.nomComplet || "?"} size={18} color="#a855f7" />
                  <span style={{ fontSize: 11, color: "var(--text-3)" }}>Tech: {t.technicien?.nomComplet || "Non assigné"}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div style={{ flex: 1, minWidth: 0, overflowY: "auto", display: "flex", flexDirection: "column", gap: 14, paddingRight: 4 }}>
        {!selected ? (
          <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 12, background: "var(--surface)", border: "1px dashed var(--border)", borderRadius: 16, color: "var(--text-3)", animation: "fadeIn .3s ease", minHeight: 400 }}>
            <div style={{ fontSize: 42 }}>🆘</div>
            <div style={{ fontSize: 14, fontWeight: 600, color: "var(--text-2)" }}>Sélectionnez une escalade</div>
            <div style={{ fontSize: 12 }}>Cliquez sur un ticket pour ouvrir l'inspecteur L2</div>
          </div>
        ) : (
          <>
            <div style={{ background: "var(--surface)", border: "1px solid rgba(168,85,247,0.2)", borderRadius: 16, padding: "20px 22px", position: "relative", overflow: "hidden" }}>
              <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: 3, background: `linear-gradient(90deg, ${PRIO[selected.priorite].color}, transparent)` }} />

              {closedSuccess && (
                <div style={{ position: "absolute", inset: 0, background: "rgba(10,15,30,0.92)", borderRadius: 16, zIndex: 10, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 12, animation: "fadeIn .2s ease" }}>
                  <div style={{ width: 60, height: 60, borderRadius: "50%", background: "rgba(100,116,139,0.12)", border: "2px solid #64748b", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 28 }}>🔒</div>
                  <div style={{ fontSize: 17, fontWeight: 700, color: "#64748b" }}>Ticket fermé</div>
                </div>
              )}

              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 16 }}>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 11, color: "var(--text-3)", fontFamily: "'Fira Code', monospace", marginBottom: 5 }}>TICKET #{String(selected.idTicket).padStart(4, "0")} · ESCALADE L2</div>
                  <h1 style={{ fontSize: 17, fontWeight: 700, lineHeight: 1.3, marginBottom: 8 }}>{selected.titre}</h1>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                    <Badge label={PRIO[selected.priorite].label} color={PRIO[selected.priorite].color} bg={PRIO[selected.priorite].light} />
                    <Badge label="Escaladé" color="#a855f7" bg="rgba(168,85,247,0.12)" />
                    <span style={{ fontSize: 11, color: "var(--text-3)" }}>Escaladé il y a {relTime(selected.dateCreation)}</span>
                  </div>
                </div>
                <button className="btn" onClick={() => setSelected(null)} style={{ width: 30, height: 30, borderRadius: 8, background: "var(--surface2)", border: "1px solid var(--border)", color: "var(--text-3)", fontSize: 14, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>×</button>
              </div>

              <p style={{ marginTop: 12, fontSize: 13, color: "var(--text-2)", lineHeight: 1.65, padding: "12px 14px", background: "var(--bg)", borderRadius: 10, border: "1px solid var(--border)" }}>
                {selected.description}
              </p>

              <div style={{ marginTop: 10, display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                <Avatar name={selected.demandeur.nomComplet} size={22} color="#64748b" />
                <span style={{ fontSize: 12, color: "var(--text-2)" }}>Demandeur: <strong>{selected.demandeur.nomComplet}</strong></span>
                {selected.technicien && <>
                  <span style={{ color: "var(--border)" }}>·</span>
                  <Avatar name={selected.technicien.nomComplet} size={22} color="#a855f7" />
                  <span style={{ fontSize: 12, color: "var(--text-2)" }}>Technicien L1: <strong>{selected.technicien.nomComplet}</strong></span>
                </>}
              </div>

              <div style={{ marginTop: 16, display: "flex", gap: 8, flexWrap: "wrap" }}>
                <div style={{ position: "relative" }}>
                  <select value={selected.priorite} onChange={e => changePriority(e.target.value as Priorite)} style={{ padding: "8px 14px", borderRadius: 9, fontSize: 12, fontWeight: 600, background: "rgba(59,130,246,0.1)", border: "1px solid rgba(59,130,246,0.3)", color: "#3b82f6", cursor: "pointer", outline: "none" }}>
                    <option value="BASSE">↓ Basse</option>
                    <option value="MOYENNE">→ Moyenne</option>
                    <option value="HAUTE">↑ Haute</option>
                    <option value="CRITIQUE">🔴 Critique</option>
                  </select>
                </div>
                <button className="btn" onClick={() => setShowReassign(o => !o)} style={{ padding: "8px 14px", borderRadius: 9, fontSize: 12, fontWeight: 600, background: "rgba(249,115,22,0.1)", border: "1px solid rgba(249,115,22,0.3)", color: "#f97316", display: "flex", alignItems: "center", gap: 5 }}>
                  🔄 Réassigner
                </button>
                {(selected.interventions?.length || 0) > 0 && (
                  <button className="btn" onClick={() => setShowValidate(o => !o)} style={{ padding: "8px 14px", borderRadius: 9, fontSize: 12, fontWeight: 600, background: "rgba(34,197,94,0.1)", border: "1px solid rgba(34,197,94,0.3)", color: "#22c55e", display: "flex", alignItems: "center", gap: 5 }}>
                    ✓ Valider résolution
                  </button>
                )}
                <button className="btn" onClick={forceClose} disabled={confirmingClose} style={{ padding: "8px 14px", borderRadius: 9, fontSize: 12, fontWeight: 600, background: "rgba(100,116,139,0.1)", border: "1px solid rgba(100,116,139,0.3)", color: "#64748b", display: "flex", alignItems: "center", gap: 5 }}>
                  {confirmingClose ? "⏳ Fermeture…" : "🔒 Forcer clôture"}
                </button>
              </div>

              {showReassign && (
                <div style={{ marginTop: 12, padding: 14, background: "rgba(249,115,22,0.05)", border: "1px solid rgba(249,115,22,0.18)", borderRadius: 10, animation: "slideUp .2s ease", display: "flex", gap: 8, alignItems: "center" }}>
                  <span style={{ fontSize: 12, color: "var(--text-2)", whiteSpace: "nowrap" }}>Réassigner à:</span>
                  <select value={reassignTarget} onChange={e => setReassignTarget(Number(e.target.value))} style={{ flex: 1, padding: "8px 12px", borderRadius: 8, background: "var(--bg)", border: "1px solid var(--border)", color: "var(--text)", fontSize: 12, outline: "none" }}>
                    <option value="">Choisir un technicien de mon site…</option>
                    {technicians.filter(t => t.siteId === mySiteId).map(t => <option key={t.idUtilisateur} value={t.idUtilisateur}>{t.nomComplet}</option>)}
                  </select>
                  <button className="btn" onClick={doReassign} disabled={!reassignTarget} style={{ padding: "8px 16px", borderRadius: 8, background: "#f97316", color: "#fff", fontSize: 12, fontWeight: 700, flexShrink: 0 }}>Confirmer</button>
                  <button className="btn" onClick={() => setShowReassign(false)} style={{ padding: "8px 12px", borderRadius: 8, background: "transparent", border: "1px solid var(--border)", color: "var(--text-3)", fontSize: 12 }}>✕</button>
                </div>
              )}

              {showValidate && (
                <div style={{ marginTop: 12, padding: 14, background: "rgba(34,197,94,0.05)", border: "1px solid rgba(34,197,94,0.18)", borderRadius: 10, animation: "slideUp .2s ease" }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: "#22c55e", marginBottom: 10 }}>Validation de la résolution L1</div>
                  <div style={{ display: "flex", gap: 8 }}>
                    <button className="btn" onClick={() => validateResolution("accept")} style={{ flex: 1, padding: "9px", borderRadius: 9, fontSize: 12, fontWeight: 700, background: "#22c55e", color: "#fff" }}>
                      ✅ Accepter la résolution
                    </button>
                    <button className="btn" onClick={() => validateResolution("reject")} style={{ flex: 1, padding: "9px", borderRadius: 9, fontSize: 12, fontWeight: 700, background: "rgba(239,68,68,0.12)", border: "1px solid rgba(239,68,68,0.3)", color: "#ef4444" }}>
                      ❌ Rejeter — renvoyer au technicien
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
              {selected.equipement && (
                <div style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 14, padding: "16px 18px", display: "flex", flexDirection: "column", gap: 12 }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: "var(--text-2)", display: "flex", alignItems: "center", gap: 6 }}>
                    <span>{EQ_ICON[selected.equipement.type]}</span> CMDB — Hardware
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                    {[
                      ["Inventaire", selected.equipement.codeInventaire],
                      ["Hostname",   selected.equipement.nomReseau],
                      ["Matériel",   `${selected.equipement.marque || ""} ${selected.equipement.modele || ""}`.trim() || "—"],
                      ["IP",         selected.equipement.adresseIP || "—"],
                      ["Site",       currentUser?.site?.nom || "—"],
                      ["État",       selected.equipement.etat ? ETAT_CFG[selected.equipement.etat]?.label : "—"],
                    ].map(([k, v]) => (
                      <div key={k} style={{ background: "var(--bg)", borderRadius: 8, padding: "8px 10px", border: "1px solid var(--border)" }}>
                        <div style={{ fontSize: 9, fontWeight: 700, color: "var(--text-3)", textTransform: "uppercase", letterSpacing: ".08em", marginBottom: 2 }}>{k}</div>
                        <div style={{ fontSize: 12, color: "var(--text)", fontFamily: "'Fira Code', monospace", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{v}</div>
                      </div>
                    ))}
                  </div>
                  
                  {(() => {
                    const equipement = selected.equipement!;
                    const sixMonthsAgo = new Date();
                    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);

                    const vraisTickets = myTickets.filter(t => 
                      t.equipement?.idEquipement === equipement.idEquipement &&
                      t.idTicket !== selected.idTicket &&
                      new Date(t.dateCreation) >= sixMonthsAgo
                    ).sort((a, b) => new Date(b.dateCreation).getTime() - new Date(a.dateCreation).getTime());

                    if (vraisTickets.length === 0) {
                      return (
                        <div style={{ background: "rgba(34,197,94,0.05)", border: "1px solid rgba(34,197,94,0.14)", borderRadius: 10, padding: "10px 12px" }}>
                          <div style={{ fontSize: 11, fontWeight: 700, color: "#22c55e" }}>✅ Aucune panne récente (6 mois)</div>
                        </div>
                      );
                    }

                    return (
                      <div style={{ background: "rgba(239, 68, 68, 0.05)", border: "1px solid rgba(239, 68, 68, 0.14)", borderRadius: 10, padding: "10px 12px", animation: "fadeIn .3s ease" }}>
                        <div style={{ fontSize: 11, fontWeight: 700, color: "rgb(239, 68, 68)", marginBottom: 7 }}>
                          ⚠️ {vraisTickets.length} panne{vraisTickets.length > 1 ? "s" : ""} (6 mois)
                        </div>
                        {vraisTickets.slice(0, 5).map(panne => {
                          const daysAgo = Math.floor((Date.now() - new Date(panne.dateCreation).getTime()) / (1000 * 60 * 60 * 24));
                          const timeAgo = daysAgo === 0 ? "Aujourd'hui" : daysAgo < 30 ? `il y a ${daysAgo} jour${daysAgo > 1 ? 's' : ''}` : `il y a ${Math.floor(daysAgo / 30)} mois`;
                          return (
                            <div key={panne.idTicket} style={{ fontSize: 11, color: "var(--text-2)", borderLeft: "2px solid rgba(239, 68, 68, 0.3)", paddingLeft: 8, marginBottom: 4, lineHeight: 1.5 }}>
                              <strong>#{panne.idTicket}</strong> {panne.titre} — {timeAgo}
                            </div>
                          );
                        })}
                      </div>
                    );
                  })()}
                </div>
              )}

              <div style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 14, padding: "16px 18px", display: "flex", flexDirection: "column", gap: 10 }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: "var(--text-2)" }}>📋 Journal + Diagnostic L2</div>
                <div style={{ flex: 1, overflowY: "auto", display: "flex", flexDirection: "column", gap: 8, maxHeight: 300 }}>
                  {selected.interventions?.length === 0 && <div style={{ textAlign: "center", padding: "20px 0", color: "var(--text-3)", fontSize: 12 }}>Aucune intervention</div>}
                  {selected.interventions?.map(intv => (
                    <div key={intv.idIntervention} style={{ padding: "9px 11px", borderRadius: 9, background: intv.estResolution ? "rgba(34,197,94,0.06)" : intv.message.includes("[L2]") ? "rgba(168,85,247,0.06)" : "var(--bg)", border: `1px solid ${intv.estResolution ? "rgba(34,197,94,0.2)" : intv.message.includes("[L2]") ? "rgba(168,85,247,0.18)" : "var(--border)"}` }}>
                      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
                          <Avatar name={intv.author?.nomComplet} size={16} color={intv.message.includes("[L2]") ? "#a855f7" : "#3b82f6"} />
                          <span style={{ fontSize: 11, fontWeight: 600, color: intv.message.includes("[L2]") ? "#a855f7" : "var(--text-2)" }}>{intv.author?.nomComplet}</span>
                        </div>
                        <span style={{ fontSize: 10, color: "var(--text-3)" }}>{relTime(intv.dateCreation)}</span>
                      </div>
                      <p style={{ fontSize: 12, color: "var(--text-2)", lineHeight: 1.55 }}>{intv.message}</p>
                    </div>
                  ))}
                </div>
                {!["RESOLU","FERME"].includes(selected.statut) && (
                  <div style={{ borderTop: "1px solid var(--border)", paddingTop: 10 }}>
                    <textarea value={diagNote} onChange={e => setDiagNote(e.target.value)} placeholder="Rapport de diagnostic L2… (Ctrl+Entrée)" rows={3} style={{ width: "100%", padding: "9px 11px", borderRadius: 9, background: "var(--bg)", border: "1px solid var(--border)", color: "var(--text)", fontSize: 12, resize: "none", fontFamily: "'Plus Jakarta Sans', sans-serif", lineHeight: 1.55 }} onKeyDown={e => e.ctrlKey && e.key === "Enter" && addDiagnosis()} />
                    <button className="btn" onClick={addDiagnosis} disabled={!diagNote.trim()} style={{ marginTop: 8, width: "100%", padding: "8px", borderRadius: 9, fontSize: 12, fontWeight: 600, background: "rgba(168,85,247,0.12)", border: "1px solid rgba(168,85,247,0.3)", color: "#a855f7", cursor: diagNote.trim() ? "pointer" : "not-allowed" }}>
                      Enregistrer diagnostic L2
                    </button>
                  </div>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );

  const renderSupervision = () => (
    <div style={{ display: "flex", flexDirection: "column", gap: 20, flex: 1, animation: "fadeIn .3s ease" }}>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 12 }}>
        {[
          { label: "Techniciens de mon site", value: myTechnicians.length, icon: "👥", color: "#3b82f6" },
          { label: "Tickets en cours (total)", value: techStats.reduce((s, t) => s + t.open, 0), icon: "🎫", color: "#f97316" },
          { label: "Taux moyen de succès", value: `${Math.round(techStats.reduce((s, t) => s + t.successRate, 0) / (techStats.length || 1))}%`, icon: "📈", color: "#22c55e" },
        ].map((k, i) => (
          <div key={i} style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 14, padding: "16px 18px", animation: `slideUp .3s ease ${i * .07}s both`, position: "relative", overflow: "hidden" }}>
            <div style={{ position: "absolute", top: 14, right: 16, fontSize: 20, opacity: .45 }}>{k.icon}</div>
            <div style={{ fontSize: 11, fontWeight: 600, color: "var(--text-3)", textTransform: "uppercase", letterSpacing: ".06em", marginBottom: 8 }}>{k.label}</div>
            <div style={{ fontSize: 32, fontWeight: 800, color: k.color, letterSpacing: "-0.03em" }}>{k.value}</div>
            <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, height: 3, background: `linear-gradient(90deg, ${k.color}60, ${k.color}20)` }} />
          </div>
        ))}
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))", gap: 16 }}>
        {techStats.map((ts, i) => {
          const techTickets = myTickets.filter(t => t.technicien?.idUtilisateur === ts.technicien.idUtilisateur);
          const loadColor = ts.open >= 4 ? "#ef4444" : ts.open >= 2 ? "#f97316" : "#22c55e";
          return (
            <div key={ts.technicien.idUtilisateur} style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 16, padding: 20, display: "flex", flexDirection: "column", gap: 16, animation: `slideUp .3s ease ${i * .09}s both` }}>
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <Avatar name={ts.technicien.nomComplet} size={44} color="#a855f7" />
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 14, fontWeight: 700 }}>{ts.technicien.nomComplet}</div>
                  <div style={{ fontSize: 12, color: "var(--text-3)", marginTop: 2 }}>📍 {currentUser?.site?.nom}</div>
                </div>
                <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 4 }}>
                  <span style={{ fontSize: 10, fontWeight: 700, background: `${loadColor}18`, color: loadColor, borderRadius: 5, padding: "2px 7px" }}>{ts.open} ticket{ts.open > 1 ? "s" : ""} ouverts</span>
                </div>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10 }}>
                {[
                  { label: "Résolus", value: ts.resolved, color: "#22c55e" },
                  { label: "MTTR", value: ts.avgMinutes > 60 ? `${Math.floor(ts.avgMinutes/60)}h${ts.avgMinutes%60}m` : `${ts.avgMinutes}m`, color: "#3b82f6" },
                  { label: "Succès", value: `${ts.successRate}%`, color: ts.successRate >= 90 ? "#22c55e" : ts.successRate >= 80 ? "#f97316" : "#ef4444" },
                ].map(m => (
                  <div key={m.label} style={{ background: "var(--bg)", borderRadius: 9, padding: "10px 12px", border: "1px solid var(--border)", textAlign: "center" }}>
                    <div style={{ fontSize: 18, fontWeight: 800, color: m.color }}>{m.value}</div>
                    <div style={{ fontSize: 10, color: "var(--text-3)", marginTop: 2 }}>{m.label}</div>
                  </div>
                ))}
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span style={{ fontSize: 10, color: "var(--text-3)", width: 48 }}>Perf.</span>
                <PriorityBar value={ts.successRate} color={ts.successRate >= 90 ? "#22c55e" : ts.successRate >= 80 ? "#f97316" : "#ef4444"} />
                <span style={{ fontSize: 11, fontWeight: 700, color: "var(--text-2)", width: 32, textAlign: "right" }}>{ts.successRate}%</span>
              </div>

              {techTickets.length > 0 && (
                <div style={{ borderTop: "1px solid var(--border)", paddingTop: 12 }}>
                  <div style={{ fontSize: 11, fontWeight: 600, color: "#a855f7", marginBottom: 8 }}>Escalades en cours</div>
                  {techTickets.filter(t => !["RESOLU","FERME"].includes(t.statut)).map(t => (
                    <div key={t.idTicket} style={{ display: "flex", alignItems: "center", gap: 8, padding: "7px 10px", background: "var(--bg)", borderRadius: 8, marginBottom: 6, border: "1px solid var(--border)" }}>
                      <div style={{ width: 7, height: 7, borderRadius: "50%", background: PRIO[t.priorite].color, flexShrink: 0 }} />
                      <span style={{ fontSize: 12, color: "var(--text-2)", flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{t.titre}</span>
                      <button className="btn" onClick={() => { setActiveNav("escalades"); setSelected(t); }} style={{ fontSize: 10, padding: "3px 8px", borderRadius: 5, background: "rgba(168,85,247,0.12)", border: "1px solid rgba(168,85,247,0.2)", color: "#a855f7", flexShrink: 0 }}>Voir</button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );

  const renderParc = () => (
    <div style={{ display: "flex", flexDirection: "column", gap: 16, flex: 1, animation: "fadeIn .3s ease" }}>
      {criticalEquipment.length > 0 && (
        <div style={{ background: "rgba(239,68,68,0.04)", border: "1px solid rgba(239,68,68,0.2)", borderRadius: 12, padding: "14px 16px" }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: "#ef4444", marginBottom: 10 }}>⚠️ {criticalEquipment.length} équipements nécessitant attention</div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {criticalEquipment.slice(0, 4).map(eq => (
              <div key={eq.idEquipement} style={{ display: "flex", alignItems: "center", gap: 6, padding: "5px 10px", background: "var(--surface)", border: "1px solid rgba(239,68,68,0.2)", borderRadius: 8 }}>
                <span style={{ fontSize: 12 }}>{EQ_ICON[eq.type]}</span>
                <span style={{ fontSize: 12, color: "var(--text-2)", fontFamily: "'Fira Code', monospace" }}>{eq.nomReseau}</span>
                <span style={{ fontSize: 10, color: "#ef4444", fontWeight: 700 }}>{eq.nombrePannes}×</span>
              </div>
            ))}
            {criticalEquipment.length > 4 && <span style={{ fontSize: 11, color: "var(--text-3)", padding: "5px 0" }}>+{criticalEquipment.length - 4} autres</span>}
          </div>
        </div>
      )}

      <div style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 12, padding: "12px 14px", display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
        <input type="text" value={parcSearch} onChange={e => setParcSearch(e.target.value)} placeholder="Rechercher hostname, IP, code…" style={{ padding: "8px 12px", borderRadius: 8, background: "var(--bg)", border: "1px solid var(--border)", color: "var(--text)", fontSize: 12, minWidth: 240, outline: "none" }} />
        <select value={etatFilter} onChange={e => setEtatFilter(e.target.value as EtatEquipement | "TOUS")} style={{ padding: "8px 12px", borderRadius: 8, background: "var(--bg)", border: "1px solid var(--border)", color: "var(--text)", fontSize: 12, outline: "none" }}>
          <option value="TOUS">Tous les états</option>
          <option value="EN_SERVICE">En service</option>
          <option value="EN_REPARATION">En réparation</option>
          <option value="EN_STOCK">En stock</option>
          <option value="REFORME">Réformé</option>
        </select>
        <span style={{ fontSize: 12, color: "var(--text-3)", marginLeft: "auto" }}>{filteredInventory.length} résultats</span>
      </div>

      <div style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 14, flex: 1, overflow: "hidden", display: "flex", flexDirection: "column" }}>
        <div style={{ flex: 1, overflow: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left" }}>
            <thead style={{ position: "sticky", top: 0, background: "var(--surface)", zIndex: 10, boxShadow: "0 1px 0 var(--border)" }}>
              <tr>
                {["Inventaire", "Équipement", "Site", "IP / MAC", "Pannes (6m)", "État", "Maintenance"].map(h => (
                  <th key={h} style={{ padding: "12px 20px", fontSize: 10, fontWeight: 700, color: "var(--text-3)", textTransform: "uppercase", letterSpacing: ".05em" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filteredInventory.map((eq, i) => {
                const etCfg = eq.etat ? ETAT_CFG[eq.etat] : null;
                const isCritical = (eq.nombrePannes || 0) >= 3;
                return (
                  <tr key={eq.idEquipement} style={{ borderBottom: "1px solid var(--border)", background: isCritical ? "rgba(239,68,68,0.02)" : i % 2 === 0 ? "transparent" : "rgba(255,255,255,0.01)" }}>
                    <td style={{ padding: "14px 20px", fontSize: 12, fontFamily: "'Fira Code', monospace", color: "var(--text-3)" }}>{eq.codeInventaire}</td>
                    <td style={{ padding: "14px 20px" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
                        <div style={{ width: 30, height: 30, borderRadius: 7, background: "rgba(255,255,255,0.04)", border: "1px solid var(--border)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14 }}>{EQ_ICON[eq.type]}</div>
                        <div>
                          <div style={{ fontSize: 13, fontWeight: 600 }}>{eq.nomReseau}</div>
                          <div style={{ fontSize: 11, color: "var(--text-3)" }}>{eq.marque} {eq.modele}</div>
                          {eq.utilisateur && <div style={{ fontSize: 10, color: "var(--text-3)" }}>👤 {eq.utilisateur.nomComplet}</div>}
                        </div>
                      </div>
                    </td>
                    <td style={{ padding: "14px 20px", fontSize: 12, color: "var(--text-2)" }}>{currentUser?.site?.nom || "—"}</td>
                    <td style={{ padding: "14px 20px", fontFamily: "'Fira Code', monospace", fontSize: 12, color: "var(--text-2)" }}>
                      <div>{eq.adresseIP || "—"}</div>
                      {eq.adresseMAC && <div style={{ color: "var(--text-3)", fontSize: 10, marginTop: 3 }}>{eq.adresseMAC}</div>}
                    </td>
                    <td style={{ padding: "14px 20px" }}>
                      {(eq.nombrePannes || 0) > 0 ? (
                        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                          <div style={{ display: "flex", gap: 2 }}>
                            {Array.from({ length: Math.min(eq.nombrePannes || 0, 5) }).map((_, j) => (
                              <div key={j} style={{ width: 6, height: 12, borderRadius: 2, background: isCritical ? "#ef4444" : "#f97316", opacity: 1 - j * 0.1 }} />
                            ))}
                          </div>
                          <span style={{ fontSize: 12, fontWeight: 700, color: isCritical ? "#ef4444" : "#f97316" }}>{eq.nombrePannes}×</span>
                        </div>
                      ) : <span style={{ fontSize: 12, color: "var(--text-3)" }}>—</span>}
                    </td>
                    <td style={{ padding: "14px 20px" }}>
                      {etCfg && <Badge label={etCfg.label} color={etCfg.color} bg={etCfg.bg} />}
                    </td>
                    <td style={{ padding: "14px 20px" }}>
                      {eq.etat === "EN_REPARATION" ? (
                        <span style={{ fontSize: 11, color: "#f97316" }}>En cours</span>
                      ) : isCritical ? (
                        <span style={{ fontSize: 11, color: "#ef4444", fontWeight: 600 }}>⚠️ À planifier</span>
                      ) : (
                        <span style={{ fontSize: 11, color: "var(--text-3)" }}>RAS</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );

  const renderRapports = () => {
    const ticketsDuSite = myTickets;
    
    const resoluesL2 = ticketsDuSite.filter(t => t.statut === "RESOLU" || t.statut === "FERME").length;
    const escaladeesL3 = ticketsDuSite.filter(t => t.interventions?.some(i => i.message.includes("[L2→L3]"))).length;
    
    // Temps moyen L2
    const mttrL2Arr = ticketsDuSite.filter(t => t.dateResolution);
    let mttrL2Val = "—";
    if (mttrL2Arr.length > 0) {
      const total = mttrL2Arr.reduce((acc, t) => acc + (new Date(t.dateResolution!).getTime() - new Date(t.dateCreation).getTime())/60000, 0);
      const avgM = Math.round(total / mttrL2Arr.length);
      mttrL2Val = avgM > 60 ? `${Math.floor(avgM/60)}h${avgM%60}m` : `${avgM}m`;
    }

    const ticketsByPrio = [
      { priorite: "CRITIQUE", count: ticketsDuSite.filter(t => t.priorite === "CRITIQUE").length, color: "#ef4444", label: "Critique" },
      { priorite: "HAUTE",    count: ticketsDuSite.filter(t => t.priorite === "HAUTE").length,    color: "#f97316", label: "Haute" },
      { priorite: "MOYENNE",  count: ticketsDuSite.filter(t => t.priorite === "MOYENNE").length,  color: "#3b82f6", label: "Moyenne" },
      { priorite: "BASSE",    count: ticketsDuSite.filter(t => t.priorite === "BASSE").length,    color: "#22c55e", label: "Basse" },
    ];

    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 20, flex: 1, animation: "fadeIn .3s ease" }}>
        <h2 style={{ fontSize: 20, fontWeight: 700 }}>Rapports & Analyses ({currentUser?.site?.nom})</h2>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 14 }}>
          
          <div style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 16, padding: 22 }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: "var(--text-3)", textTransform: "uppercase", letterSpacing: ".05em", marginBottom: 16 }}>Tickets par priorité</div>
            {ticketsByPrio.map(s => (
              <div key={s.priorite} style={{ marginBottom: 12 }}>
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 5 }}>
                  <span style={{ fontSize: 12, color: "var(--text-2)" }}>{s.label}</span>
                  <span style={{ fontSize: 12, fontWeight: 700, color: s.color }}>{s.count}</span>
                </div>
                <PriorityBar value={s.count} max={Math.max(...ticketsByPrio.map(p => p.count), 5)} color={s.color} />
              </div>
            ))}
          </div>

          <div style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 16, padding: 22 }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: "var(--text-3)", textTransform: "uppercase", letterSpacing: ".05em", marginBottom: 16 }}>Top équipements défaillants</div>
            {myInventory.filter(e => (e.nombrePannes || 0) > 0)
              .sort((a, b) => (b.nombrePannes || 0) - (a.nombrePannes || 0))
              .slice(0, 5)
              .map(eq => (
                <div key={eq.idEquipement} style={{ display: "flex", alignItems: "center", gap: 9, marginBottom: 10, padding: "8px 10px", background: "var(--bg)", borderRadius: 8, border: "1px solid var(--border)" }}>
                  <span style={{ fontSize: 14 }}>{EQ_ICON[eq.type]}</span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 12, fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{eq.nomReseau}</div>
                    <div style={{ fontSize: 10, color: "var(--text-3)" }}>Pannes répétées</div>
                  </div>
                  <span style={{ fontSize: 13, fontWeight: 800, color: (eq.nombrePannes || 0) >= 3 ? "#ef4444" : "#f97316" }}>{eq.nombrePannes}×</span>
                </div>
              ))}
            {myInventory.filter(e => (e.nombrePannes || 0) > 0).length === 0 && <span style={{fontSize: 12, color: "var(--text-3)"}}>Aucun équipement défaillant recensé.</span>}
          </div>

          <div style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 16, padding: 22 }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: "var(--text-3)", textTransform: "uppercase", letterSpacing: ".05em", marginBottom: 16 }}>Performance techniciens</div>
            {techStats.map(ts => (
              <div key={ts.technicien.idUtilisateur} style={{ marginBottom: 14 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 5 }}>
                  <Avatar name={ts.technicien.nomComplet} size={22} color="#a855f7" />
                  <span style={{ fontSize: 12, color: "var(--text-2)", flex: 1 }}>{ts.technicien.nomComplet}</span>
                  <span style={{ fontSize: 12, fontWeight: 700, color: ts.successRate >= 90 ? "#22c55e" : ts.successRate >= 80 ? "#f97316" : "#ef4444" }}>{ts.successRate}%</span>
                </div>
                <PriorityBar value={ts.successRate} color={ts.successRate >= 90 ? "#22c55e" : ts.successRate >= 80 ? "#f97316" : "#ef4444"} />
              </div>
            ))}
            {techStats.length === 0 && <span style={{fontSize: 12, color: "var(--text-3)"}}>Aucun technicien sur ce site.</span>}
          </div>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 12 }}>
          {[
            { label: "Total Escalades", value: escalatedTickets.length,   icon: "🆘", color: "#a855f7" },
            { label: "Résolues L2",       value: resoluesL2,   icon: "✅", color: "#22c55e" },
            { label: "Escaladées L3",     value: escaladeesL3,    icon: "⬆",  color: "#ef4444" },
            { label: "MTTR L2 moyen",     value: mttrL2Val, icon: "⏱",  color: "#3b82f6" },
          ].map((k, i) => (
            <div key={i} style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 13, padding: "16px 18px", position: "relative", overflow: "hidden" }}>
              <div style={{ position: "absolute", top: 12, right: 14, fontSize: 20, opacity: .45 }}>{k.icon}</div>
              <div style={{ fontSize: 10, fontWeight: 600, color: "var(--text-3)", textTransform: "uppercase", letterSpacing: ".06em", marginBottom: 6 }}>{k.label}</div>
              <div style={{ fontSize: 28, fontWeight: 800, color: k.color }}>{k.value}</div>
              <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, height: 3, background: `linear-gradient(90deg, ${k.color}60, ${k.color}20)` }} />
            </div>
          ))}
        </div>

        {/* 🚨 NOUVELLE SECTION ARCHIVE L2 */}
        <div style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 16, display: "flex", flexDirection: "column", flex: 1, minHeight: 400, overflow: "hidden" }}>
          
          <div style={{ padding: "20px 24px", borderBottom: "1px solid var(--border)", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 16 }}>
            <div>
              <h3 style={{ fontSize: 18, fontWeight: 700, color: "#a855f7", display: "flex", alignItems: "center", gap: 8 }}>🗄️ Historique des Escalades (L2)</h3>
              <div style={{ fontSize: 12, color: "var(--text-3)", marginTop: 4 }}>Tous les tickets soumis à votre expertise et leurs décisions finales.</div>
            </div>
            
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              {/* Filtre de Validation */}
              <select 
                value={archiveValidationFilter} 
                onChange={e => setArchiveValidationFilter(e.target.value as any)} 
                style={{ padding: "8px 12px", borderRadius: 8, background: "var(--bg)", border: "1px solid var(--border)", color: "var(--text)", fontSize: 12, outline: "none", cursor: "pointer" }}
              >
                <option value="TOUS">Toutes décisions</option>
                <option value="ACCEPTED">✅ Acceptés (Résolu)</option>
                <option value="REJECTED">❌ Rejetés (Renvoyé au tech)</option>
                <option value="PENDING">⏳ En attente de décision</option>
              </select>

              {/* Filtre de Statut */}
              <select 
                value={archiveStatusFilter} 
                onChange={e => setArchiveStatusFilter(e.target.value as any)} 
                style={{ padding: "8px 12px", borderRadius: 8, background: "var(--bg)", border: "1px solid var(--border)", color: "var(--text)", fontSize: 12, outline: "none", cursor: "pointer" }}
              >
                <option value="TOUS">Tous les statuts</option>
                <option value="ESCALADE">Escaladé</option>
                <option value="RESOLU">Résolu</option>
                <option value="FERME">Fermé</option>
              </select>
              
              {/* Filtre Date */}
              <div style={{ display: "flex", alignItems: "center", gap: 6, background: "var(--bg)", border: "1px solid var(--border)", borderRadius: 8, padding: "0 10px" }}>
                <span style={{ fontSize: 11, color: "var(--text-3)", fontWeight: 600 }}>Du</span>
                <input 
                  type="date" 
                  value={archiveStartDate} 
                  onChange={e => setArchiveStartDate(e.target.value)} 
                  style={{ background: "transparent", border: "none", color: "var(--text)", fontSize: 12, outline: "none", padding: "8px 0", colorScheme: "dark" }} 
                />
                <span style={{ fontSize: 11, color: "var(--text-3)", fontWeight: 600 }}>Au</span>
                <input 
                  type="date" 
                  value={archiveEndDate} 
                  onChange={e => setArchiveEndDate(e.target.value)} 
                  style={{ background: "transparent", border: "none", color: "var(--text)", fontSize: 12, outline: "none", padding: "8px 0", colorScheme: "dark" }} 
                />
                {(archiveStartDate || archiveEndDate) && (
                  <button 
                    onClick={() => { setArchiveStartDate(""); setArchiveEndDate(""); }} 
                    style={{ background: "rgba(239,68,68,0.1)", border: "none", color: "#ef4444", cursor: "pointer", fontSize: 12, fontWeight: 700, borderRadius: "50%", width: 20, height: 20, display: "flex", alignItems: "center", justifyContent: "center", marginLeft: 4 }}
                    title="Réinitialiser les dates"
                  >
                    ×
                  </button>
                )}
              </div>
            </div>
          </div>

          <div style={{ flex: 1, overflow: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left" }}>
              <thead style={{ position: "sticky", top: 0, background: "var(--surface)", zIndex: 10, boxShadow: "0 1px 0 var(--border)" }}>
                <tr>
                  <th style={{ padding: "14px 24px", fontSize: 11, fontWeight: 700, color: "var(--text-3)", textTransform: "uppercase" }}>Ticket</th>
                  <th style={{ padding: "14px 24px", fontSize: 11, fontWeight: 700, color: "var(--text-3)", textTransform: "uppercase" }}>Date Création</th>
                  <th style={{ padding: "14px 24px", fontSize: 11, fontWeight: 700, color: "var(--text-3)", textTransform: "uppercase" }}>Décision L2</th>
                  <th style={{ padding: "14px 24px", fontSize: 11, fontWeight: 700, color: "var(--text-3)", textTransform: "uppercase" }}>Statut Actuel</th>
                  <th style={{ padding: "14px 24px", fontSize: 11, fontWeight: 700, color: "var(--text-3)", textTransform: "uppercase" }}>Technicien L1</th>
                </tr>
              </thead>
              <tbody>
                {archivedEscalades.map((t, i) => {
                  // Déterminer la décision finale du Responsable
                  let valStatus = { label: "—", color: "#64748b", bg: "rgba(100,116,139,0.12)" };
                  const hasAcc = t.interventions?.some(int => int.message.includes("Résolution validée"));
                  const hasRej = t.interventions?.some(int => int.message.includes("Résolution rejetée"));
                  const forceClose = t.interventions?.some(int => int.message.includes("fermé de force"));

                  if (hasAcc) valStatus = { label: "✓ Accepté", color: "#22c55e", bg: "rgba(34,197,94,0.12)" };
                  else if (hasRej) valStatus = { label: "❌ Rejeté", color: "#ef4444", bg: "rgba(239,68,68,0.12)" };
                  else if (forceClose) valStatus = { label: "🔒 Fermeture forcée", color: "#64748b", bg: "rgba(100,116,139,0.12)" };
                  else if (t.statut === "ESCALADE") valStatus = { label: "⏳ En cours (À traiter)", color: "#a855f7", bg: "rgba(168,85,247,0.12)" };
                  
                  return (
                    <tr key={t.idTicket} style={{ borderBottom: "1px solid var(--border)", background: i % 2 === 0 ? "transparent" : "var(--bg)", cursor: "pointer", transition: "background 0.2s" }} onClick={() => { setActiveNav("escalades"); setFilterPrio("TOUS"); setSelected(t); }}>
                      <td style={{ padding: "14px 24px" }}>
                        <div style={{ fontSize: 11, color: "var(--text-3)", fontFamily: "'Fira Code', monospace" }}>#{String(t.idTicket).padStart(4, "0")}</div>
                        <div style={{ fontSize: 13, fontWeight: 600, color: "var(--text)", marginTop: 2, maxWidth: 300, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{t.titre}</div>
                      </td>
                      <td style={{ padding: "14px 24px", fontSize: 12, color: "var(--text-2)" }}>
                        {new Date(t.dateCreation).toLocaleDateString("fr-MA", { day: "2-digit", month: "short", year: "numeric" })}
                        <div style={{ fontSize: 10, color: "var(--text-3)" }}>{new Date(t.dateCreation).toLocaleTimeString("fr-MA", { hour: "2-digit", minute: "2-digit" })}</div>
                      </td>
                      <td style={{ padding: "14px 24px" }}>
                        <Badge label={valStatus.label} color={valStatus.color} bg={valStatus.bg} />
                      </td>
                      <td style={{ padding: "14px 24px" }}>
                        <Badge label={STATUS[t.statut].label} color={STATUS[t.statut].color} bg={STATUS[t.statut].bg} />
                      </td>
                      <td style={{ padding: "14px 24px", display: "flex", alignItems: "center", gap: 8 }}>
                        {t.technicien ? (
                          <>
                            <Avatar name={t.technicien.nomComplet} size={24} />
                            <span style={{ fontSize: 12, color: "var(--text-2)" }}>{t.technicien.nomComplet}</span>
                          </>
                        ) : (
                          <span style={{ fontSize: 12, color: "var(--text-3)", fontStyle: "italic" }}>Non assigné</span>
                        )}
                      </td>
                    </tr>
                  )
                })}
                {archivedEscalades.length === 0 && (
                  <tr>
                    <td colSpan={5} style={{ padding: "60px", textAlign: "center", color: "var(--text-3)" }}>
                      <div style={{ fontSize: 24, marginBottom: 8 }}>📭</div>
                      <div>Aucune escalade trouvée pour ces critères.</div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

      </div>
    );
  };

  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: `
        @import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=Fira+Code:wght@400;500&display=swap');
        *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
        :root {
          --bg: #070c18;
          --sidebar: #0d1220;
          --surface: #111827;
          --surface2: #1a2236;
          --border: #1e293b;
          --text: #f1f5f9;
          --text-2: #94a3b8;
          --text-3: #475569;
          --blue: #3b82f6;
          --green: #22c55e;
          --red: #ef4444;
          --orange: #f97316;
          --purple: #a855f7;
          color-scheme: dark;
        }
        body { background: var(--bg); color: var(--text); font-family: 'Plus Jakarta Sans', sans-serif; -webkit-font-smoothing: antialiased; }
        ::-webkit-scrollbar { width: 4px; }
        ::-webkit-scrollbar-track { background: transparent; }
        ::-webkit-scrollbar-thumb { background: #1e293b; border-radius: 4px; }
        @keyframes blink { 0%,100%{opacity:1} 50%{opacity:0.3} }
        @keyframes slideUp { from{opacity:0;transform:translateY(8px)} to{opacity:1;transform:translateY(0)} }
        @keyframes slideRight { from{opacity:0;transform:translateX(-8px)} to{opacity:1;transform:translateX(0)} }
        @keyframes fadeIn { from{opacity:0} to{opacity:1} }
        .ticket-card { transition: all .15s ease; cursor: pointer; }
        .ticket-card:hover { background: rgba(255,255,255,0.04) !important; transform: translateX(2px); }
        .btn { transition: all .15s ease; cursor: pointer; outline: none; border: none; }
        .btn:hover { filter: brightness(1.15); transform: translateY(-1px); }
        .btn:active { transform: translateY(0); filter: brightness(0.95); }
        .btn:disabled { opacity:.35; cursor:not-allowed; transform:none !important; filter:none !important; }
        input, textarea, select { outline: none; }
        .filter-btn { transition: all .15s ease; }
        .filter-btn:hover { background: rgba(255,255,255,0.05) !important; }
        .nav-item { transition: all .15s ease; cursor: pointer; border-radius: 10px; display: flex; align-items: center; gap: 10px; }
        .nav-item:hover { background: rgba(255,255,255,0.05) !important; }
        .nav-item-active { background: rgba(168,85,247,0.12) !important; }
        .sidebar-transition { transition: width .25s cubic-bezier(.4,0,.2,1); }
        .collapse-btn { transition: all .2s ease; }
        .collapse-btn:hover { background: rgba(255,255,255,0.08) !important; }
        .logout-btn { transition: all .2s ease; color: var(--text-3); }
        .logout-btn:hover { color: var(--red); background: rgba(239,68,68,0.1) !important; }
      `}} />

      <div style={{ minHeight: "100vh", background: "var(--bg)", display: "flex" }}>
        {/* SIDEBAR */}
        <aside className="sidebar-transition" style={{ width: sidebarCollapsed ? 68 : 220, flexShrink: 0, background: "var(--sidebar)", borderRight: "1px solid var(--border)", display: "flex", flexDirection: "column", height: "100vh", position: "sticky", top: 0, overflow: "hidden", zIndex: 300 }}>
          <div style={{ padding: sidebarCollapsed ? "18px 0" : "18px 16px", display: "flex", alignItems: "center", gap: 10, borderBottom: "1px solid var(--border)", justifyContent: sidebarCollapsed ? "center" : "flex-start" }}>
            <div style={{ width: 32, height: 32, borderRadius: 9, background: "linear-gradient(135deg, #a855f7, #6366f1)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 15, fontWeight: 800, flexShrink: 0, boxShadow: "0 4px 12px rgba(168,85,247,0.3)" }}>S</div>
            {!sidebarCollapsed && (
              <div style={{ animation: "fadeIn .2s ease" }}>
                <div style={{ fontSize: 14, fontWeight: 800, letterSpacing: "-0.02em", lineHeight: 1 }}>SRM<span style={{ color: "#a855f7" }}>/</span>ITSM</div>
                <div style={{ fontSize: 9, color: "var(--text-3)", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.1em", marginTop: 2 }}>Resp. Parc</div>
              </div>
            )}
          </div>

          <nav style={{ flex: 1, padding: "12px 8px", display: "flex", flexDirection: "column", gap: 4, overflowY: "auto" }}>
            {!sidebarCollapsed && <div style={{ fontSize: 9, fontWeight: 700, color: "var(--text-3)", textTransform: "uppercase", letterSpacing: ".12em", padding: "4px 8px 8px", marginTop: 4 }}>Navigation</div>}
            {dynamicNavItems.map(item => {
              const isActive = activeNav === item.id;
              return (
                <div key={item.id} className={`nav-item${isActive ? " nav-item-active" : ""}`} onClick={() => setActiveNav(item.id as NavItem)} title={sidebarCollapsed ? item.label : undefined} style={{ padding: sidebarCollapsed ? "12px" : "10px 12px", justifyContent: sidebarCollapsed ? "center" : "flex-start", position: "relative" }}>
                  {isActive && <div style={{ position: "absolute", left: 0, top: "50%", transform: "translateY(-50%)", width: 3, height: 20, background: "#a855f7", borderRadius: "0 3px 3px 0" }} />}
                  <span style={{ fontSize: 18, flexShrink: 0 }}>{item.icon}</span>
                  {!sidebarCollapsed && (
                    <div style={{ display: "flex", alignItems: "center", flex: 1, gap: 8, animation: "slideRight .15s ease" }}>
                      <span style={{ fontSize: 13, fontWeight: isActive ? 600 : 500, color: isActive ? "#f1f5f9" : "var(--text-2)" }}>{item.label}</span>
                      {item.badge > 0 && <span style={{ marginLeft: "auto", fontSize: 10, fontWeight: 700, background: isActive ? "#a855f7" : "rgba(168,85,247,0.18)", color: isActive ? "#fff" : "#a855f7", borderRadius: 20, padding: "1px 7px", minWidth: 20, textAlign: "center" }}>{item.badge}</span>}
                    </div>
                  )}
                  {sidebarCollapsed && item.badge > 0 && <div style={{ position: "absolute", top: 8, right: 8, width: 8, height: 8, borderRadius: "50%", background: "#a855f7" }} />}
                </div>
              );
            })}
          </nav>

          <div style={{ borderTop: "1px solid var(--border)", padding: "12px 8px", display: "flex", flexDirection: "column", gap: 8 }}>
            {!sidebarCollapsed && currentUser?.site?.nom && (
              <div style={{ display: "flex", alignItems: "center", gap: 6, padding: "6px 10px", background: "rgba(168,85,247,0.06)", borderRadius: 8, border: "1px solid rgba(168,85,247,0.14)", animation: "fadeIn .2s ease" }}>
                <div style={{ width: 6, height: 6, borderRadius: "50%", background: "#a855f7", animation: "blink 2s infinite", flexShrink: 0 }} />
                <span style={{ fontSize: 11, color: "#a855f7", fontWeight: 600 }}>L2 Actif</span>
                <span style={{ fontSize: 10, color: "var(--text-3)", marginLeft: "auto" }}>📍 {currentUser.site.nom}</span>
              </div>
            )}
            <div style={{ display: "flex", alignItems: "center", gap: 8, padding: sidebarCollapsed ? "4px 0" : "4px 6px", justifyContent: sidebarCollapsed ? "center" : "flex-start", position: "relative" }}>
              <Avatar name={currentUser?.nomComplet} size={30} color="#a855f7" />
              {!sidebarCollapsed && (
                <>
                  <div style={{ flex: 1, minWidth: 0, animation: "slideRight .15s ease" }}>
                    <div style={{ fontSize: 12, fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{currentUser?.nomComplet}</div>
                    <div style={{ fontSize: 10, color: "var(--text-3)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{currentUser?.email}</div>
                  </div>
                  <button onClick={handleLogout} className="logout-btn" title="Se déconnecter" style={{ background: "transparent", border: "none", cursor: "pointer", padding: "6px", borderRadius: "6px", display: "flex", alignItems: "center" }}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path><polyline points="16 17 21 12 16 7"></polyline><line x1="21" y1="12" x2="9" y2="12"></line></svg>
                  </button>
                </>
              )}
            </div>
            <button className="collapse-btn" onClick={() => setSidebarCollapsed(c => !c)} style={{ width: "100%", padding: "7px", borderRadius: 8, background: "transparent", border: "1px solid var(--border)", color: "var(--text-3)", fontSize: 12, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 6 }}>
              <span style={{ display: "inline-block", transform: sidebarCollapsed ? "rotate(0deg)" : "rotate(180deg)", transition: "transform .25s ease", fontSize: 13 }}>›</span>
              {!sidebarCollapsed && <span style={{ fontSize: 11, animation: "fadeIn .2s ease" }}>Réduire</span>}
            </button>
          </div>
        </aside>

        {/* MAIN */}
        <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", overflow: "hidden" }}>
          <header style={{ height: 52, borderBottom: "1px solid var(--border)", display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 24px", background: "rgba(7,12,24,0.95)", backdropFilter: "blur(16px)", flexShrink: 0 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span style={{ fontSize: 16 }}>{NAV_ITEMS.find(n => n.id === activeNav)?.icon}</span>
              <span style={{ fontSize: 14, fontWeight: 700 }}>{NAV_ITEMS.find(n => n.id === activeNav)?.label}</span>
              <span style={{ fontSize: 12, color: "var(--text-3)", marginLeft: 4 }}>— {currentUser?.site?.nom}</span>
            </div>
            <div style={{ fontSize: 11, color: "var(--text-3)", fontFamily: "'Fira Code', monospace" }}>
              {new Date().toLocaleDateString("fr-MA", { weekday: "short", day: "numeric", month: "short" })} · {new Date().toLocaleTimeString("fr-MA", { hour: "2-digit", minute: "2-digit" })}
            </div>
          </header>

          <div style={{ flex: 1, padding: "20px 24px", display: "flex", flexDirection: "column", gap: 18, overflow: "auto" }}>
            {activeNav === "escalades"   && renderEscalades()}
            {activeNav === "supervision" && renderSupervision()}
            {activeNav === "parc"        && renderParc()}
            {activeNav === "rapports"    && renderRapports()}
          </div>
        </div>
      </div>
    </>
  );
}