"use client";

import React, { useState, useEffect, useMemo } from "react";
import { getDashboardData, updateTicketStatus, createIntervention, createTicket } from "@/app/actions/itsm";

// ─── TYPES ────────────────────────────────────────────────────────────────────
type StatutTicket = "NOUVEAU" | "EN_COURS" | "EN_ATTENTE_INFO" | "ESCALADE" | "RESOLU" | "FERME";
type Priorite = "BASSE" | "MOYENNE" | "HAUTE" | "CRITIQUE";
type TypeEquipement = "PC_FIXE" | "SERVEUR" | "ROUTEUR" | "SWITCH" | "IMPRIMANTE_LOCALE" | "IMPRIMANTE_RESEAU" | "AUTRE";
type EtatEquipement = "EN_SERVICE" | "EN_STOCK" | "EN_REPARATION" | "REFORME" | "PERDU_VOLE";
type EscalationType = "PIECE" | "EXPERTISE" | null;
type LogisticStep = "PREPARATION" | "EXPEDIE" | "TRANSIT" | "RECU";

interface Site { idSite: number; nom: string; typeSite?: string; }
interface Utilisateur { idUtilisateur: number; nomComplet: string; email: string; role: string; siteId?: number; site?: Site }
interface Equipement { idEquipement: number; codeInventaire: string; nomReseau: string; type: TypeEquipement; marque?: string; modele?: string; adresseIP?: string; adresseMAC?: string; dateAchat?: string; dateGarantie?: string; etat: EtatEquipement; siteId: number; proprietaire?: string; nombrePannes?: number; pannes6Mois?: number; healthStatus?: string; healthColor?: string; recentTickets?: Ticket[]; }
interface Intervention { idIntervention: number; message: string; estResolution: boolean; dateCreation: string; author: Utilisateur }
interface Ticket { idTicket: number; titre: string; description: string; statut: StatutTicket; priorite: Priorite; dateCreation: string; dateMiseAJour: string; dateResolution?: string; slaExpiry?: string; equipement?: Equipement; demandeur: Utilisateur; technicien?: Utilisateur; interventions: Intervention[]; siteId?: number }
interface TechnicianStats { technicien: Utilisateur; open: number; resolved: number; avgMinutes: number; successRate: number }

// ─── CONSTANTES UI ─────────────────────────────────────────────────────────────
const NAV_ITEMS = [
  { id: "tickets",    icon: "🎫", label: "Mes tickets" },
  { id: "cmdb",       icon: "🖥",  label: "Inventaire" },
  { id: "escalades",  icon: "🆘",  label: "Escalades" },
  { id: "rapports",   icon: "📊",  label: "Rapports" },
];

const PRIO: Record<Priorite, { label: string; color: string; light: string; dot: string; ring: string }> = {
  CRITIQUE: { label: "Critique", color: "#ef4444", light: "rgba(239,68,68,0.10)", dot: "#ef4444", ring: "rgba(239,68,68,0.25)" },
  HAUTE:    { label: "Haute",    color: "#f97316", light: "rgba(249,115,22,0.10)", dot: "#f97316", ring: "rgba(249,115,22,0.25)" },
  MOYENNE:  { label: "Moyenne",  color: "#3b82f6", light: "rgba(59,130,246,0.10)", dot: "#3b82f6", ring: "rgba(59,130,246,0.20)" },
  BASSE:    { label: "Basse",    color: "#22c55e", light: "rgba(34,197,94,0.10)",  dot: "#22c55e", ring: "rgba(34,197,94,0.20)" },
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

// ─── HELPERS ──────────────────────────────────────────────────────────────────
const slaMinutes = (exp?: string) => exp ? Math.floor((new Date(exp).getTime() - Date.now()) / 60000) : null;
const relTime = (d: string) => { const m = Math.floor((Date.now() - new Date(d).getTime()) / 60000); return m < 60 ? `${m}m` : m < 1440 ? `${Math.floor(m/60)}h` : `${Math.floor(m/1440)}j`; };
const formatMinutes = (m: number) => m < 60 ? `${m}m` : `${Math.floor(m / 60)}h${m % 60 > 0 ? `${m % 60}m` : ''}`;

// ─── TINY COMPONENTS ─────────────────────────────────────────────────────────
function Avatar({ name, size = 36, color = "#3b82f6" }: { name: string; size?: number; color?: string }) {
  const initials = name ? name.split(" ").map(n => n[0]).join("").slice(0, 2).toUpperCase() : "XX";
  return (
    <div style={{ width: size, height: size, borderRadius: "50%", background: `linear-gradient(135deg, ${color}, ${color}99)`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: size * 0.36, fontWeight: 700, color: "#fff", flexShrink: 0, letterSpacing: "-0.02em" }}>
      {initials}
    </div>
  );
}

function Badge({ label, color, bg }: { label: string; color: string; bg: string }) {
  return <span style={{ fontSize: 11, fontWeight: 600, color, background: bg, borderRadius: 6, padding: "2px 8px", letterSpacing: "0.01em", whiteSpace: "nowrap" }}>{label}</span>;
}

function SlaChip({ expiry }: { expiry?: string }) {
  const [min, setMin] = useState(slaMinutes(expiry));
  useEffect(() => { const iv = setInterval(() => setMin(slaMinutes(expiry)), 15000); return () => clearInterval(iv); }, [expiry]);
  if (min === null) return null;
  if (min < 0) return <span style={{ fontSize: 10, fontWeight: 700, color: "#ef4444", background: "rgba(239,68,68,0.12)", borderRadius: 5, padding: "2px 6px", display: "flex", alignItems: "center", gap: 4 }}><span style={{ width: 5, height: 5, borderRadius: "50%", background: "#ef4444", display: "inline-block", animation: "blink 1s infinite" }} />SLA expiré</span>;
  const color = min < 60 ? "#ef4444" : min < 120 ? "#f97316" : "#64748b";
  return <span style={{ fontSize: 10, fontWeight: 600, color, background: `${color}14`, borderRadius: 5, padding: "2px 6px", display: "flex", alignItems: "center", gap: 3 }}>{min < 60 && <span style={{ width: 5, height: 5, borderRadius: "50%", background: color, display: "inline-block", animation: "blink 1s infinite" }} />}{min < 60 ? `${min}m` : `${Math.floor(min / 60)}h${min % 60 > 0 ? `${min % 60}m` : ""}`}</span>;
}

function LogisticTracker({ step }: { step: LogisticStep | null }) {
  if (!step) return null;
  const steps: { key: LogisticStep; label: string; icon: string }[] = [
    { key: "PREPARATION", label: "Préparation", icon: "📦" },
    { key: "EXPEDIE", label: "Expédié", icon: "🚚" },
    { key: "TRANSIT", label: "En transit", icon: "🛣️" },
    { key: "RECU", label: "Sur site", icon: "✅" },
  ];
  const idx = steps.findIndex(s => s.key === step);
  return (
    <div style={{ background: "rgba(168,85,247,0.06)", border: "1px solid rgba(168,85,247,0.18)", borderRadius: 12, padding: "14px 16px" }}>
      <div style={{ fontSize: 11, fontWeight: 600, color: "#a855f7", marginBottom: 12 }}>📦 Suivi logistique</div>
      <div style={{ display: "flex", alignItems: "center" }}>
        {steps.map((s, i) => (
          <div key={s.key} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", position: "relative" }}>
            {i > 0 && <div style={{ position: "absolute", top: 12, right: "50%", width: "100%", height: 2, background: i <= idx ? "#a855f7" : "#1e293b", zIndex: 0, transition: "background .4s" }} />}
            <div style={{ width: 26, height: 26, borderRadius: "50%", background: i <= idx ? "#a855f7" : "#1e293b", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12, position: "relative", zIndex: 1, boxShadow: i === idx ? "0 0 14px rgba(168,85,247,0.5)" : "none", transition: "all .4s" }}>
              {i <= idx ? s.icon : "·"}
            </div>
            <div style={{ fontSize: 9, color: i <= idx ? "#a855f7" : "#334155", marginTop: 5, textAlign: "center", fontWeight: i === idx ? 700 : 400, transition: "color .4s" }}>{s.label}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── MAIN APP COMPONENT ───────────────────────────────────────────────────────
export default function TechnicianPage() {
  const [currentUser, setCurrentUser] = useState<Utilisateur | null>(null);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [inventory, setInventory] = useState<Equipement[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // ÉTATS DE L'INTERFACE
  const [selected, setSelected] = useState<Ticket | null>(null);
  const [note, setNote] = useState("");
  const [filter, setFilter] = useState<StatutTicket | "TOUS">("TOUS");
  const [escaladeOpen, setEscaladeOpen] = useState(false);
  const [escType, setEscType] = useState<EscalationType>(null);
  const [escPiece, setEscPiece] = useState("");
  const [logStep, setLogStep] = useState<LogisticStep | null>(null);
  const [resolving, setResolving] = useState(false);
  const [resolved, setResolved] = useState(false);
  const [activeNav, setActiveNav] = useState("tickets");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  
  // ÉTATS DE LA CMDB / TICKET SECOURS
  const [showOfflineOnly, setShowOfflineOnly] = useState(false);
  const [parcSearch, setParcSearch] = useState("");
  const [etatFilter, setEtatFilter] = useState<EtatEquipement | "TOUS">("TOUS");
  const [showAddEq, setShowAddEq] = useState(false);
  const [newEq, setNewEq] = useState<Partial<Equipement>>({
    type: "PC_FIXE", etat: "EN_SERVICE", codeInventaire: "", nomReseau: "", marque: "", modele: "", adresseIP: "", adresseMAC: "", proprietaire: ""
  });
  
  const [isCreatingTicket, setIsCreatingTicket] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [newTicketData, setNewTicketData] = useState({ titre: "", description: "", priorite: "MOYENNE", equipementId: "" });

  // ÉTATS DES FILTRES ARCHIVE
  const [archiveStatusFilter, setArchiveStatusFilter] = useState<StatutTicket | "TOUS">("TOUS");
  const [archiveStartDate, setArchiveStartDate] = useState("");
  const [archiveEndDate, setArchiveEndDate] = useState("");

  // ─── 1. FETCH API AVEC RAFRAÎCHISSEMENT ────────────────────────────────────
  const fetchDashboard = async (silent = false) => {
    if (!silent) setIsLoading(true);
    if (silent) setIsRefreshing(true);
    
    try {
      const data = await getDashboardData();
      if (!data || !data.user) throw new Error("Impossible de trouver l'utilisateur. Vérifiez vos identifiants ou l'API.");

      setCurrentUser(data.user as unknown as Utilisateur);
      setTickets(data.tickets as unknown as Ticket[] || []);
      setInventory(data.inventory as unknown as Equipement[] || []);
      
      // Mettre à jour le ticket ouvert pour voir la nouvelle réponse instantanément
      setSelected((prevSelected) => {
        if (!prevSelected) return null;
        const updatedTicket = (data.tickets as unknown as Ticket[]).find(t => t.idTicket === prevSelected.idTicket);
        return updatedTicket || prevSelected;
      });

    } catch (error: any) {
      if (!silent) setErrorMsg(error.message || "Erreur de connexion avec le serveur.");
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    fetchDashboard();
    
    // Auto-refresh toutes les 30 secondes pour ne rater aucune réponse du responsable
    const interval = setInterval(() => fetchDashboard(true), 30000);
    return () => clearInterval(interval);
  }, []);

  // ─── 2. CALCULS 100% REELS DES STATISTIQUES (useMemo) ────────────────────────
  
  const mySiteId = currentUser?.siteId;

  const siteInventory = useMemo(() => {
    if (!mySiteId) return [];
    return inventory.filter(e => e.siteId === mySiteId);
  }, [inventory, mySiteId]);

  const siteTickets = useMemo(() => {
    if (!mySiteId) return [];
    return tickets.filter(t => t.equipement?.siteId === mySiteId || t.demandeur?.siteId === mySiteId);
  }, [tickets, mySiteId]);

  // LOGIQUE DE SANTÉ PRO
  const inventoryWithPannes = useMemo(() => {
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);

    return siteInventory.map(eq => {
      const eqTickets = siteTickets.filter(t => t.equipement?.idEquipement === eq.idEquipement);
      const recentTickets = eqTickets.filter(t => new Date(t.dateCreation) >= sixMonthsAgo)
        .sort((a, b) => new Date(b.dateCreation).getTime() - new Date(a.dateCreation).getTime());
      
      const pannes6Mois = recentTickets.length;

      let healthStatus = "Fiable";
      let healthColor = "#22c55e"; 
      if (pannes6Mois >= 3) {
        healthStatus = "Critique";
        healthColor = "#ef4444"; 
      } else if (pannes6Mois >= 1) {
        healthStatus = "À surveiller";
        healthColor = "#f97316"; 
      }

      return { 
        ...eq, 
        nombrePannes: eqTickets.length, 
        pannes6Mois, 
        healthStatus, 
        healthColor, 
        recentTickets 
      };
    });
  }, [siteInventory, siteTickets]);

  const myTickets = useMemo(() => {
    if (!currentUser) return [];
    return siteTickets.filter(t => t.technicien?.idUtilisateur === currentUser.idUtilisateur);
  }, [siteTickets, currentUser]);

  const openSiteTickets = useMemo(() => {
    return siteTickets.filter(t => !["RESOLU", "FERME"].includes(t.statut));
  }, [siteTickets]);

  const escalatedTickets = useMemo(() => {
    return [...siteTickets]
      .filter(t => t.statut === "ESCALADE")
      .sort((a, b) => PRIO_ORDER.indexOf(a.priorite) - PRIO_ORDER.indexOf(b.priorite));
  }, [siteTickets]);

  // KPIs
  const offlineCount = siteInventory.filter(e => ["EN_REPARATION", "REFORME", "PERDU_VOLE"].includes(e.etat)).length;
  const avail = siteInventory.length > 0 ? (((siteInventory.length - offlineCount) / siteInventory.length) * 100).toFixed(1) : "0.0";

  const resolvedMyTickets = myTickets.filter(t => t.dateResolution);
  const totalMinutes = resolvedMyTickets.reduce((acc, t) => {
    return acc + (new Date(t.dateResolution!).getTime() - new Date(t.dateCreation).getTime()) / 60000;
  }, 0);
  const avgMin = resolvedMyTickets.length > 0 ? Math.floor(totalMinutes / resolvedMyTickets.length) : 0;

  const slaSuccess = resolvedMyTickets.filter(t => {
    const diffMs = new Date(t.dateResolution!).getTime() - new Date(t.dateCreation).getTime();
    return diffMs <= (240 * 60000);
  }).length;
  const slaRate = resolvedMyTickets.length > 0 ? Math.round((slaSuccess / resolvedMyTickets.length) * 100) : 100;

  const interventionsThisMonth = useMemo(() => {
    const currentMonth = new Date().getMonth();
    const currentYear = new Date().getFullYear();
    return tickets.flatMap(t => t.interventions || [])
      .filter(i => i.author?.idUtilisateur === currentUser?.idUtilisateur)
      .filter(i => {
        const d = new Date(i.dateCreation);
        return d.getMonth() === currentMonth && d.getFullYear() === currentYear;
      }).length;
  }, [tickets, currentUser]);

  const totalSiteOpen = openSiteTickets.length || 1;
  const prioStats = [
    { label: "Critique", count: openSiteTickets.filter(t => t.priorite === "CRITIQUE").length, color: "#ef4444" },
    { label: "Haute", count: openSiteTickets.filter(t => t.priorite === "HAUTE").length, color: "#f97316" },
    { label: "Moyenne", count: openSiteTickets.filter(t => t.priorite === "MOYENNE").length, color: "#3b82f6" },
    { label: "Basse", count: openSiteTickets.filter(t => t.priorite === "BASSE").length, color: "#22c55e" }
  ].map(p => ({ ...p, p: Math.round((p.count / totalSiteOpen) * 100) }));

  const dynamicNavItems = useMemo(() => {
    return NAV_ITEMS.map(item => {
      if (item.id === "tickets") return { ...item, badge: openSiteTickets.length };
      if (item.id === "cmdb") return { ...item, badge: offlineCount > 0 ? offlineCount : 0 };
      if (item.id === "escalades") return { ...item, badge: escalatedTickets.length };
      return { ...item, badge: 0 };
    });
  }, [openSiteTickets.length, offlineCount, escalatedTickets.length]);

  const visibleList = (filter === "TOUS" ? openSiteTickets : openSiteTickets.filter(t => t.statut === filter))
    .sort((a, b) => (PRIO_ORDER.indexOf(a.priorite)) - (PRIO_ORDER.indexOf(b.priorite)));

  const filteredInventory = inventoryWithPannes.filter(eq => {
    const matchSearch = !parcSearch || eq.nomReseau.toLowerCase().includes(parcSearch.toLowerCase()) || eq.codeInventaire.toLowerCase().includes(parcSearch.toLowerCase()) || (eq.adresseIP || "").includes(parcSearch);
    const matchEtat = etatFilter === "TOUS" || eq.etat === etatFilter;
    
    // 🚨 FILTRE DES MACHINES HORS-SERVICE 
    const isOffline = ["EN_REPARATION", "REFORME", "PERDU_VOLE"].includes(eq.etat);
    const matchOfflineKPI = showOfflineOnly ? isOffline : true;

    return matchSearch && matchEtat && matchOfflineKPI;
  });

  // LOGIQUE DES ARCHIVES FILTRÉES
  const archivedTickets = useMemo(() => {
    return siteTickets.filter(t => {
      // Filtre Statut
      if (archiveStatusFilter !== "TOUS" && t.statut !== archiveStatusFilter) return false;
      
      // Filtre Date
      if (archiveStartDate) {
        if (new Date(t.dateCreation) < new Date(archiveStartDate)) return false;
      }
      if (archiveEndDate) {
        // Ajouter 1 jour complet pour inclure toute la journée de fin
        const end = new Date(archiveEndDate);
        end.setDate(end.getDate() + 1);
        if (new Date(t.dateCreation) >= end) return false;
      }
      
      return true;
    }).sort((a, b) => new Date(b.dateCreation).getTime() - new Date(a.dateCreation).getTime());
  }, [siteTickets, archiveStatusFilter, archiveStartDate, archiveEndDate]);

  // ─── 3. SECURITÉ DE RENDU ────────────────────────────────────────────────
  if (isLoading) {
    return (
      <div style={{ minHeight: "100vh", background: "#070c18", display: "flex", alignItems: "center", justifyContent: "center", color: "#f1f5f9" }}>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 16 }}>
          <div style={{ width: 40, height: 40, border: "4px solid #1e293b", borderTopColor: "#3b82f6", borderRadius: "50%", animation: "spin 1s linear infinite" }} />
          <div style={{ fontSize: 15, fontWeight: 600 }}>Connexion à PostgreSQL...</div>
        </div>
        <style dangerouslySetInnerHTML={{ __html: `@keyframes spin { to { transform: rotate(360deg); } }` }} />
      </div>
    );
  }

  if (errorMsg || !currentUser) {
    return (
      <div style={{ minHeight: "100vh", background: "#070c18", display: "flex", alignItems: "center", justifyContent: "center", color: "#ef4444", flexDirection: "column", gap: 10 }}>
        <div style={{ fontSize: 40 }}>⚠️</div>
        <h2 style={{ fontSize: 20 }}>Erreur</h2>
        <p>{errorMsg || "Impossible de charger le profil."}</p>
      </div>
    );
  }

  const handleSelectTicket = (t: Ticket | null) => {
    setSelected(t);
    setNote("");
    setEscaladeOpen(false);
    setEscType(null);
    setEscPiece("");
    setLogStep(null);
    setResolving(false);
    setResolved(false);
  };

  // ─── ACTIONS CONNECTÉES À LA BASE DE DONNÉES ────────────────────────────

  const assign = async () => {
    if (!selected || selected.technicien) return;
    const response = await updateTicketStatus(selected.idTicket, "EN_COURS", currentUser!.idUtilisateur);
    if (response.success) {
      const updated = { ...selected, statut: "EN_COURS" as StatutTicket, technicien: currentUser! };
      setTickets(p => p.map(t => t.idTicket === selected.idTicket ? updated : t));
      handleSelectTicket(updated);
    }
  };

  const addNote = async () => {
    if (!note.trim() || !selected) return;
    const response = await createIntervention(selected.idTicket, currentUser!.idUtilisateur, note, false);
    if (response.success) {
      const intv: Intervention = { idIntervention: response.intervention.idIntervention, message: note, estResolution: false, dateCreation: new Date().toISOString(), author: currentUser! };
      const updated = { ...selected, interventions: [...(selected.interventions || []), intv] };
      setTickets(p => p.map(t => t.idTicket === selected.idTicket ? updated : t));
      handleSelectTicket(updated);
    }
  };

  const resolve = async () => {
    if (!selected) return;
    setResolving(true);
    const messageResolution = note || "Ticket résolu par technicien.";
    const response = await createIntervention(selected.idTicket, currentUser!.idUtilisateur, messageResolution, true);

    if (response.success) {
      setTimeout(() => {
        const intv: Intervention = { idIntervention: response.intervention.idIntervention, message: messageResolution, estResolution: true, dateCreation: new Date().toISOString(), author: currentUser! };
        const updated = { ...selected, statut: "RESOLU" as StatutTicket, dateResolution: new Date().toISOString(), interventions: [...(selected.interventions || []), intv] };
        setTickets(p => p.map(t => t.idTicket === selected.idTicket ? updated : t));
        handleSelectTicket(updated);
        setResolving(false);
        setResolved(true);
        setTimeout(() => setResolved(false), 2800);
      }, 500);
    } else {
      setResolving(false);
      alert("Échec de la résolution en base de données.");
    }
  };

  const confirmEscalade = async () => {
    if (!selected || !escType) return;
    const response = await updateTicketStatus(selected.idTicket, "ESCALADE");
    if (response.success) {
      const updated = { ...selected, statut: "ESCALADE" as StatutTicket };
      setTickets(p => p.map(t => t.idTicket === selected.idTicket ? updated : t));
      handleSelectTicket(updated);
      if (escType === "PIECE") setLogStep("PREPARATION");
    }
  };

  const handleLogout = async () => {
    try {
      const res = await fetch("/api/auth/logout", { method: "POST" });
      if (res.ok) window.location.href = "/login";
    } catch (error) {
      console.error("Erreur réseau lors de la déconnexion :", error);
    }
  };

  const handleChangeEquipmentState = async (idEquipement: number, newEtat: EtatEquipement) => {
    setInventory(prev => prev.map(eq => eq.idEquipement === idEquipement ? { ...eq, etat: newEtat } : eq));
    try {
      const res = await fetch('/api/parkresponsible', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'PLAN_REPAIR', payload: { equipementId: idEquipement, etat: newEtat } })
      });
      if (!res.ok) throw new Error("Erreur de sauvegarde de l'état.");
    } catch (e) {
      console.error(e);
      alert("Le changement n'a pas pu être sauvegardé en base de données.");
    }
  };

  // ─── ACTION: TICKET DE SECOURS (SAUVEGARDE DB) ──────────────────────────────
  const submitNewTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetEq = siteInventory.find(eq => eq.idEquipement === Number(newTicketData.equipementId));
    if (!targetEq || !newTicketData.titre) return alert("Veuillez remplir les champs.");

    setIsSubmitting(true);
    
    try {
      const response = await createTicket({
        titre: newTicketData.titre,
        description: newTicketData.description,
        priorite: newTicketData.priorite,
        equipementId: targetEq.idEquipement,
        demandeurId: currentUser!.idUtilisateur
      });

      if (response.success) {
        setTickets([response.ticket, ...tickets]); 
        setIsCreatingTicket(false);
        setNewTicketData({ titre: "", description: "", priorite: "MOYENNE", equipementId: "" });
        alert("✅ Ticket de secours créé et sauvegardé avec succès.");
      } else {
        alert("Erreur lors de la création : " + response.error);
      }
    } catch (error) {
      alert("Erreur réseau de communication avec le serveur.");
    } finally {
      setIsSubmitting(false);
    }
  };

  // ─── RENDERERS FOR EACH TAB ─────────────────────────────────────────────────

  const renderTickets = () => (
    <>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 12 }}>
        {[
          { label: "Tickets ouverts", value: openSiteTickets.length, unit: "", color: "#3b82f6", bg: "rgba(59,130,246,0.08)", icon: "🎫", sub: `sur ${currentUser.site?.nom || "votre site"}`, action: null },
          { label: "Machines hors-service", value: offlineCount, unit: "", color: "#ef4444", bg: "rgba(239,68,68,0.08)", icon: "💻", sub: "Cliquez pour voir la liste", action: () => { setShowOfflineOnly(true); setActiveNav("cmdb"); } },
          { label: "Temps moyen résolution", value: formatMinutes(avgMin), unit: "", color: "#f97316", bg: "rgba(249,115,22,0.08)", icon: "⏱️", sub: "Sur vos tickets", action: null },
          { label: "Disponibilité site", value: `${avail}%`, unit: "", color: "#22c55e", bg: "rgba(34,197,94,0.08)", icon: "📡", sub: "machines opérationnelles", action: null },
        ].map((k, i) => (
          <div key={i} onClick={k.action || undefined} style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 14, padding: "16px 18px", position: "relative", overflow: "hidden", animation: `slideUp .3s ease ${i * .06}s both`, cursor: k.action ? "pointer" : "default", transition: "transform 0.15s ease", transform: "scale(1)" }} onMouseEnter={(e) => { if(k.action) e.currentTarget.style.transform = "translateY(-3px)"; }} onMouseLeave={(e) => { if(k.action) e.currentTarget.style.transform = "translateY(0)"; }}>
            <div style={{ position: "absolute", top: 14, right: 16, fontSize: 20, opacity: 0.5 }}>{k.icon}</div>
            <div style={{ fontSize: 11, fontWeight: 600, color: "var(--text-3)", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 8 }}>{k.label}</div>
            <div style={{ fontSize: 30, fontWeight: 800, color: k.color, lineHeight: 1, letterSpacing: "-0.03em" }}>
              {k.value}<span style={{ fontSize: 14, fontWeight: 500, color: "var(--text-3)", marginLeft: 4 }}>{k.unit}</span>
            </div>
            <div style={{ fontSize: 11, color: "var(--text-3)", marginTop: 6 }}>{k.sub}</div>
            <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, height: 3, background: `linear-gradient(90deg, ${k.color}60, ${k.color}20)`, borderRadius: "0 0 14px 14px" }} />
          </div>
        ))}
      </div>

      <div style={{ display: "flex", gap: 16, flex: 1, minHeight: 0 }}>
        <div style={{ width: 360, flexShrink: 0, display: "flex", flexDirection: "column", gap: 10 }}>
          <div style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 12, padding: 12, display: "flex", flexDirection: "column", gap: 10 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, background: "var(--bg)", borderRadius: 8, padding: "8px 12px", border: "1px solid var(--border)" }}>
              <span style={{ fontSize: 13, color: "var(--text-3)" }}>🔍</span>
              <input type="text" placeholder="Rechercher…" style={{ background: "transparent", border: "none", color: "var(--text)", width: "100%", outline: "none", fontSize: 12 }} />
            </div>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              {(["TOUS", "NOUVEAU", "EN_COURS", "EN_ATTENTE_INFO", "ESCALADE", "RESOLU"] as const).map(s => {
                const active = filter === s;
                const cfg = s !== "TOUS" ? STATUS[s] : null;
                return (
                  <button key={s} className="filter-btn" onClick={() => setFilter(s)} style={{ padding: "4px 10px", borderRadius: 7, fontSize: 11, fontWeight: 600, background: active ? (cfg?.bg || "rgba(59,130,246,0.15)") : "transparent", color: active ? (cfg?.color || "#3b82f6") : "var(--text-3)", border: `1px solid ${active ? (cfg?.color || "#3b82f6") + "40" : "transparent"}`, cursor: "pointer" }}>
                    {s === "TOUS" ? "Tous" : cfg?.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div style={{ flex: 1, overflowY: "auto", display: "flex", flexDirection: "column", gap: 6, paddingRight: 4 }}>
            {visibleList.length === 0 && (
              <div style={{ textAlign: "center", padding: "48px 24px", color: "var(--text-3)" }}>
                <div style={{ fontSize: 32, marginBottom: 8 }}>✓</div>
                <div style={{ fontSize: 13, fontWeight: 600 }}>File vide</div>
                <div style={{ fontSize: 11, marginTop: 4 }}>Aucun ticket dans cette catégorie</div>
              </div>
            )}
            {visibleList.map((t, i) => {
              const p = PRIO[t.priorite];
              const s = STATUS[t.statut];
              const isActive = selected?.idTicket === t.idTicket;
              const slaMins = slaMinutes(t.slaExpiry);
              const slaUrgent = slaMins !== null && slaMins < 60 && slaMins > 0;

              return (
                <div key={t.idTicket} className="ticket-card" onClick={() => handleSelectTicket(t)} style={{ background: isActive ? "var(--surface2)" : "var(--surface)", border: `1px solid ${isActive ? "#3b82f640" : slaUrgent ? "rgba(239,68,68,0.2)" : "var(--border)"}`, borderRadius: 12, padding: "12px 14px", animation: `slideUp .25s ease ${i * .04}s both`, boxShadow: isActive ? "0 0 0 2px rgba(59,130,246,0.15)" : slaUrgent ? "0 0 0 1px rgba(239,68,68,0.12)" : "none", position: "relative", overflow: "hidden" }}>
                  {isActive && <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 3, background: "#3b82f6", borderRadius: "3px 0 0 3px" }} />}
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8, marginBottom: 6 }}>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 11, color: "var(--text-3)", marginBottom: 2, fontFamily: "'Fira Code', monospace" }}>#{String(t.idTicket).padStart(4, "0")}</div>
                      <div style={{ fontSize: 13, fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", lineHeight: 1.3 }}>{t.titre}</div>
                    </div>
                    <div style={{ width: 9, height: 9, borderRadius: "50%", background: p.color, flexShrink: 0, marginTop: 4, boxShadow: slaUrgent ? `0 0 8px ${p.color}` : "none" }} />
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                    <Badge label={s.label} color={s.color} bg={s.bg} />
                    <Badge label={p.label} color={p.color} bg={p.light} />
                    <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 6 }}>
                      <SlaChip expiry={t.slaExpiry} />
                      <span style={{ fontSize: 10, color: "var(--text-3)" }}>{relTime(t.dateCreation)}</span>
                    </div>
                  </div>
                  {t.equipement && (
                    <div style={{ marginTop: 8, display: "flex", alignItems: "center", gap: 6, padding: "5px 8px", background: "var(--bg)", borderRadius: 7 }}>
                      <span style={{ fontSize: 11 }}>{EQ_ICON[t.equipement.type]}</span>
                      <span style={{ fontSize: 11, color: "var(--text-2)", fontFamily: "'Fira Code', monospace", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{t.equipement.nomReseau}</span>
                      {t.equipement.adresseIP && <span style={{ fontSize: 10, color: "var(--text-3)", marginLeft: "auto", flexShrink: 0 }}>{t.equipement.adresseIP}</span>}
                    </div>
                  )}
                  <div style={{ marginTop: 8, display: "flex", alignItems: "center", gap: 6 }}>
                    <Avatar name={t.demandeur?.nomComplet || ""} size={18} color="#64748b" />
                    <span style={{ fontSize: 11, color: "var(--text-3)" }}>{t.demandeur?.nomComplet || "Utilisateur inconnu"}</span>
                    {t.technicien && <span style={{ fontSize: 10, color: "var(--green)", marginLeft: "auto" }}>● Assigné</span>}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* RIGHT PANEL INSPECTOR */}
        <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 14 }}>
          {!selected ? (
            <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 12, background: "var(--surface)", border: "1px dashed var(--border)", borderRadius: 16, color: "var(--text-3)", animation: "fadeIn .3s ease" }}>
              <div style={{ fontSize: 42 }}>🎫</div>
              <div style={{ fontSize: 14, fontWeight: 600, color: "var(--text-2)" }}>Sélectionnez un ticket</div>
              <div style={{ fontSize: 12 }}>Cliquez sur un ticket de la file pour ouvrir l'inspecteur</div>
            </div>
          ) : (
            <div style={{ flex: 1, overflowY: "auto", display: "flex", flexDirection: "column", gap: 14, paddingRight: 4 }}>
              
              {/* TICKET HEADER */}
              <div style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 16, padding: "20px 22px", animation: "slideUp .2s ease", position: "relative" }}>
                {resolved && (
                  <div style={{ position: "absolute", inset: 0, background: "rgba(10,15,30,0.92)", borderRadius: 16, zIndex: 10, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 12, animation: "fadeIn .2s ease" }}>
                    <div style={{ width: 60, height: 60, borderRadius: "50%", background: "rgba(34,197,94,0.12)", border: "2px solid #22c55e", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 28, animation: "pop .4s ease, successRing .6s ease" }}>✅</div>
                    <div style={{ fontSize: 17, fontWeight: 700, color: "#22c55e" }}>Ticket résolu !</div>
                    <div style={{ fontSize: 12, color: "var(--text-3)" }}>Le demandeur a été notifié.</div>
                  </div>
                )}
                
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 16 }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
                      <span style={{ fontSize: 11, color: "var(--text-3)", fontFamily: "'Fira Code', monospace" }}>TICKET #{String(selected.idTicket).padStart(4, "0")}</span>
                      <SlaChip expiry={selected.slaExpiry} />
                    </div>
                    <h1 style={{ fontSize: 18, fontWeight: 700, letterSpacing: "-0.02em", lineHeight: 1.3, marginBottom: 6 }}>{selected.titre}</h1>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                      <Badge label={STATUS[selected.statut].label} color={STATUS[selected.statut].color} bg={STATUS[selected.statut].bg} />
                      <Badge label={PRIO[selected.priorite].label} color={PRIO[selected.priorite].color} bg={PRIO[selected.priorite].light} />
                      <span style={{ fontSize: 11, color: "var(--text-3)" }}>Ouvert il y a {relTime(selected.dateCreation)}</span>
                    </div>
                  </div>
                  <button className="btn" onClick={() => handleSelectTicket(null)} style={{ width: 30, height: 30, borderRadius: 8, background: "var(--surface2)", border: "1px solid var(--border)", color: "var(--text-3)", fontSize: 14, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>×</button>
                </div>
                
                <p style={{ marginTop: 12, fontSize: 13, color: "var(--text-2)", lineHeight: 1.65, padding: "12px 14px", background: "var(--bg)", borderRadius: 10, border: "1px solid var(--border)" }}>
                  {selected.description}
                </p>
                
                <div style={{ marginTop: 10, display: "flex", alignItems: "center", gap: 8 }}>
                  <Avatar name={selected.demandeur?.nomComplet || ""} size={24} color="#64748b" />
                  <span style={{ fontSize: 12, color: "var(--text-2)" }}>Demandé par <strong>{selected.demandeur?.nomComplet || "Utilisateur inconnu"}</strong></span>
                  {selected.technicien && <>
                    <span style={{ color: "var(--border)" }}>·</span>
                    <Avatar name={selected.technicien.nomComplet} size={24} color="#3b82f6" />
                    <span style={{ fontSize: 12, color: "var(--text-2)" }}>Assigné à <strong>{selected.technicien.nomComplet}</strong></span>
                  </>}
                </div>
                
                <div style={{ marginTop: 14, display: "flex", gap: 8, flexWrap: "wrap" }}>
                  {!selected.technicien && (
                    <button className="btn" onClick={assign} style={{ padding: "9px 18px", borderRadius: 10, fontSize: 13, fontWeight: 600, background: "rgba(59,130,246,0.12)", border: "1px solid rgba(59,130,246,0.3)", color: "#3b82f6", display: "flex", alignItems: "center", gap: 6 }}>
                      ⚡ Prendre en charge
                    </button>
                  )}
                  {selected.technicien && !["RESOLU","FERME","ESCALADE"].includes(selected.statut) && (<>
                    <button className="btn" onClick={resolve} disabled={resolving} style={{ padding: "9px 18px", borderRadius: 10, fontSize: 13, fontWeight: 600, background: "rgba(34,197,94,0.12)", border: "1px solid rgba(34,197,94,0.3)", color: "#22c55e", display: "flex", alignItems: "center", gap: 6 }}>
                      {resolving ? "⏳ En cours…" : "✓ Marquer résolu"}
                    </button>
                    <button className="btn" onClick={() => setEscaladeOpen(o => !o)} style={{ padding: "9px 18px", borderRadius: 10, fontSize: 13, fontWeight: 600, background: "rgba(168,85,247,0.10)", border: "1px solid rgba(168,85,247,0.3)", color: "#a855f7", display: "flex", alignItems: "center", gap: 6 }}>
                      🆘 Escalader
                    </button>
                  </>)}
                  {selected.statut === "ESCALADE" && logStep === "TRANSIT" && (
                    <button className="btn" onClick={() => setLogStep("RECU")} style={{ padding: "9px 18px", borderRadius: 10, fontSize: 13, fontWeight: 600, background: "rgba(168,85,247,0.10)", border: "1px solid rgba(168,85,247,0.3)", color: "#a855f7" }}>
                      📦 Matériel reçu
                    </button>
                  )}
                </div>

                {escaladeOpen && (
                  <div style={{ marginTop: 12, padding: 16, background: "rgba(168,85,247,0.05)", border: "1px solid rgba(168,85,247,0.18)", borderRadius: 12, animation: "slideUp .2s ease" }}>
                    <div style={{ fontSize: 12, fontWeight: 700, color: "#a855f7", marginBottom: 10 }}>🆘 Type d'escalade</div>
                    <div style={{ display: "flex", gap: 8, marginBottom: 10 }}>
                      {(["PIECE","EXPERTISE"] as EscalationType[]).map(t => (
                        <button key={t as string} className="btn" onClick={() => setEscType(t)} style={{ flex: 1, padding: "10px 12px", borderRadius: 9, fontSize: 12, fontWeight: 600, background: escType === t ? "rgba(168,85,247,0.15)" : "var(--bg)", border: `1px solid ${escType === t ? "rgba(168,85,247,0.45)" : "var(--border)"}`, color: escType === t ? "#a855f7" : "var(--text-2)", cursor: "pointer" }}>
                          {t === "PIECE" ? "🔧 Pièce de rechange" : "📚 Assistance niveau 2"}
                        </button>
                      ))}
                    </div>
                    {escType === "PIECE" && (
                      <select value={escPiece} onChange={e => setEscPiece(e.target.value)} style={{ width: "100%", padding: "9px 12px", borderRadius: 9, background: "var(--bg)", border: "1px solid var(--border)", color: "var(--text-2)", fontSize: 12, marginBottom: 10 }}>
                        <option value="">Sélectionner la pièce…</option>
                        {["Disque SSD 512GB","RAM DDR4 8GB","Alimentation 500W","Clavier USB","Câble Cat6","Module SFP"].map(p => <option key={p}>{p}</option>)}
                      </select>
                    )}
                    <div style={{ display: "flex", gap: 8 }}>
                      <button className="btn" onClick={confirmEscalade} disabled={!escType} style={{ padding: "8px 18px", borderRadius: 9, fontSize: 12, fontWeight: 700, background: "#a855f7", border: "none", color: "#fff", cursor: escType ? "pointer" : "not-allowed" }}>
                        Confirmer l'escalade
                      </button>
                      <button className="btn" onClick={() => setEscaladeOpen(false)} style={{ padding: "8px 14px", borderRadius: 9, fontSize: 12, background: "transparent", border: "1px solid var(--border)", color: "var(--text-3)", cursor: "pointer" }}>
                        Annuler
                      </button>
                    </div>
                  </div>
                )}

                {selected.statut === "ESCALADE" && logStep && (
                  <div style={{ marginTop: 12 }}><LogisticTracker step={logStep} /></div>
                )}
              </div>

              {/* BOTTOM SPLIT */}
              <div style={{ display: "grid", gridTemplateColumns: selected.equipement ? "1fr 1fr" : "1fr", gap: 14 }}>
                
                {/* HARDWARE CARD */}
                {selected.equipement && (
                  <div style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 16, padding: "18px 20px", display: "flex", flexDirection: "column", gap: 14 }}>
                    <div style={{ fontSize: 12, fontWeight: 700, color: "var(--text-2)", display: "flex", alignItems: "center", gap: 6 }}>
                      <span style={{ fontSize: 16 }}>{EQ_ICON[selected.equipement.type]}</span> Hardware — CMDB
                    </div>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                      {[
                        ["Inventaire", selected.equipement.codeInventaire],
                        ["Hostname", selected.equipement.nomReseau],
                        ["Appareil", `${selected.equipement.marque || ""} ${selected.equipement.modele || ""}`.trim() || "—"],
                        ["IP Address", selected.equipement.adresseIP || "—"],
                        ["MAC", selected.equipement.adresseMAC || "—"],
                        ["Garantie", selected.equipement.dateGarantie ? new Date(selected.equipement.dateGarantie).toLocaleDateString("fr-MA") : "—"],
                      ].map(([k, v]) => (
                        <div key={k} style={{ background: "var(--bg)", borderRadius: 9, padding: "9px 11px", border: "1px solid var(--border)" }}>
                          <div style={{ fontSize: 9, fontWeight: 700, color: "var(--text-3)", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 3 }}>{k}</div>
                          <div style={{ fontSize: 12, color: "var(--text)", fontFamily: "'Fira Code', monospace", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{v}</div>
                        </div>
                      ))}
                    </div>
                    
                    {/* ALGORITHME PRO : SANTÉ ET PANNES RÉCENTES (6 MOIS) */}
                    {(() => {
                      const equipement = selected.equipement!;
                      
                      const fullEqInfo = inventoryWithPannes.find(e => e.idEquipement === equipement.idEquipement) || equipement;
                      const vraisTickets = (fullEqInfo.recentTickets || []).filter(t => t.idTicket !== selected.idTicket);
                      const adjustedPannes = vraisTickets.length;

                      if (adjustedPannes === 0) {
                        return (
                          <div style={{ background: "rgba(34,197,94,0.05)", border: "1px solid rgba(34,197,94,0.14)", borderRadius: 10, padding: "12px 14px", display: "flex", alignItems: "center", gap: 10 }}>
                            <div style={{ fontSize: 24 }}>🛡️</div>
                            <div>
                              <div style={{ fontSize: 13, fontWeight: 700, color: "#22c55e" }}>Équipement Fiable</div>
                              <div style={{ fontSize: 11, color: "var(--text-3)", marginTop: 2 }}>Aucune autre panne signalée ces 6 derniers mois.</div>
                            </div>
                          </div>
                        );
                      }

                      return (
                        <div style={{ background: adjustedPannes >= 3 ? "rgba(239, 68, 68, 0.05)" : "rgba(249, 115, 22, 0.05)", border: `1px solid ${adjustedPannes >= 3 ? "rgba(239, 68, 68, 0.2)" : "rgba(249, 115, 22, 0.2)"}`, borderRadius: 10, padding: "14px 16px", animation: "fadeIn .3s ease" }}>
                          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
                            <div style={{ width: 8, height: 8, borderRadius: "50%", background: adjustedPannes >= 3 ? "#ef4444" : "#f97316" }} />
                            <div style={{ fontSize: 12, fontWeight: 700, color: adjustedPannes >= 3 ? "#ef4444" : "#f97316", textTransform: "uppercase", letterSpacing: "0.05em" }}>
                              {adjustedPannes >= 3 ? "Matériel Instable" : "À Surveiller"} — {adjustedPannes} panne{adjustedPannes > 1 ? "s" : ""} (6 mois)
                            </div>
                          </div>
                          
                          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                            {vraisTickets.slice(0, 3).map(panne => {
                              const daysAgo = Math.floor((Date.now() - new Date(panne.dateCreation).getTime()) / (1000 * 60 * 60 * 24));
                              const timeAgo = daysAgo === 0 ? "Aujourd'hui" : daysAgo < 30 ? `il y a ${daysAgo} j` : `il y a ${Math.floor(daysAgo / 30)} mois`;
                              return (
                                <div key={panne.idTicket} style={{ fontSize: 11, color: "var(--text-2)", display: "flex", gap: 8, alignItems: "baseline" }}>
                                  <span style={{ color: "var(--text-3)", flexShrink: 0, minWidth: 60 }}>{timeAgo}</span>
                                  <span style={{ color: "var(--border)" }}>—</span>
                                  <strong style={{ color: "var(--text)" }}>#{panne.idTicket}</strong>
                                  <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{panne.titre}</span>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                )}

                {/* JOURNAL CARD */}
                <div style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 16, padding: "18px 20px", display: "flex", flexDirection: "column", gap: 12 }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: "var(--text-2)" }}>📋 Journal d'intervention</div>
                  
                  <div style={{ flex: 1, overflowY: "auto", display: "flex", flexDirection: "column", gap: 8, maxHeight: 400 }}>
                    {selected.interventions?.length === 0 && (
                      <div style={{ textAlign: "center", padding: "20px 0", color: "var(--text-3)", fontSize: 12 }}>Aucune intervention enregistrée</div>
                    )}
                    {selected.interventions?.map(intv => (
                      <div key={intv.idIntervention} style={{ padding: "10px 12px", borderRadius: 10, background: intv.estResolution ? "rgba(34,197,94,0.06)" : "var(--bg)", border: `1px solid ${intv.estResolution ? "rgba(34,197,94,0.2)" : "var(--border)"}` }}>
                        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 5 }}>
                          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                            <Avatar name={intv.author?.nomComplet || ""} size={18} color={intv.estResolution ? "#22c55e" : "#3b82f6"} />
                            <span style={{ fontSize: 11, fontWeight: 600, color: intv.estResolution ? "#22c55e" : "var(--text-2)" }}>
                              {intv.estResolution ? "✓ Résolution" : intv.author?.nomComplet || "Utilisateur inconnu"}
                            </span>
                          </div>
                          <span style={{ fontSize: 10, color: "var(--text-3)" }}>{relTime(intv.dateCreation)}</span>
                        </div>
                        <p style={{ fontSize: 12, color: "var(--text-2)", lineHeight: 1.6 }}>{intv.message}</p>
                      </div>
                    ))}
                  </div>

                  {!["RESOLU","FERME"].includes(selected.statut) && (
                    <div style={{ borderTop: "1px solid var(--border)", paddingTop: 12 }}>
                      <textarea
                        value={note}
                        onChange={e => setNote(e.target.value)}
                        placeholder="Décrire votre intervention… (Ctrl+Entrée pour enregistrer)"
                        rows={3}
                        style={{ width: "100%", padding: "10px 12px", borderRadius: 10, background: "var(--bg)", border: "1px solid var(--border)", color: "var(--text)", fontSize: 12, resize: "none", fontFamily: "'Plus Jakarta Sans', sans-serif", lineHeight: 1.6 }}
                        onKeyDown={e => e.ctrlKey && e.key === "Enter" && addNote()}
                      />
                      <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
                        <button className="btn" onClick={addNote} disabled={!note.trim()} style={{ flex: 1, padding: "9px", borderRadius: 9, fontSize: 12, fontWeight: 600, background: "rgba(59,130,246,0.12)", border: "1px solid rgba(59,130,246,0.3)", color: "#3b82f6", cursor: note.trim() ? "pointer" : "not-allowed" }}>
                          Enregistrer la note
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  );

  const renderCmdb = () => (
    <div style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 16, flex: 1, display: "flex", flexDirection: "column", overflow: "hidden", animation: "fadeIn .3s ease", position: "relative" }}>
      
      {/* 🚨 NOUVEAU BANDEAU D'ALERTE FILTRE */}
      {showOfflineOnly && (
        <div style={{ padding: "10px 24px", background: "rgba(239,68,68,0.1)", color: "#ef4444", fontSize: 12, display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "1px solid rgba(239,68,68,0.2)" }}>
          <span style={{ fontWeight: 600 }}>⚠️ Affichage filtré : Uniquement les machines nécessitant une attention (En réparation, Réformé...).</span>
          <button onClick={() => setShowOfflineOnly(false)} className="btn" style={{ padding: "4px 12px", background: "#ef4444", color: "#fff", borderRadius: 6, fontSize: 11, fontWeight: 700 }}>Désactiver le filtre</button>
        </div>
      )}

      <div style={{ padding: "20px 24px", borderBottom: "1px solid var(--border)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div>
          <h2 style={{ fontSize: 18, fontWeight: 700, color: "var(--text)" }}>Base de données matérielle (CMDB)</h2>
          <div style={{ fontSize: 12, color: "var(--text-3)", marginTop: 4 }}>Parc informatique de {currentUser?.site?.nom || "votre site"}</div>
        </div>
        <div style={{ display: "flex", gap: 10 }}>
          <input type="text" value={parcSearch} onChange={e => setParcSearch(e.target.value)} placeholder="Rechercher IP, MAC, Nom..." style={{ padding: "8px 14px", borderRadius: 8, border: "1px solid var(--border)", background: "var(--bg)", color: "var(--text)", fontSize: 13, minWidth: 250, outline: "none" }} />
          <button className="btn" onClick={() => { setIsCreatingTicket(true); setNewTicketData({ titre: "", description: "", priorite: "MOYENNE", equipementId: "" }); }} style={{ padding: "8px 16px", borderRadius: 8, background: "#f97316", color: "white", fontWeight: 600, fontSize: 13 }}>+ Ticket de secours</button>
        </div>
      </div>
      <div style={{ flex: 1, overflow: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left" }}>
          <thead style={{ position: "sticky", top: 0, background: "var(--surface)", zIndex: 10, boxShadow: "0 1px 0 var(--border)" }}>
            <tr>
              {["Inventaire", "Équipement", "Adresse IP / MAC", "Statut interactif", "Santé (6m)"].map(h => (
                <th key={h} style={{ padding: "14px 24px", fontSize: 11, fontWeight: 700, color: "var(--text-3)", textTransform: "uppercase", letterSpacing: "0.05em" }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filteredInventory.map((eq, i) => {
              const isOk = eq.etat === "EN_SERVICE";
              const isBad = eq.etat === "EN_REPARATION" || eq.etat === "REFORME" || eq.etat === "PERDU_VOLE";
              
              return (
              <tr key={eq.idEquipement} style={{ borderBottom: "1px solid var(--border)", background: i % 2 === 0 ? "transparent" : "var(--bg)" }}>
                <td style={{ padding: "16px 24px", fontSize: 13, fontFamily: "'Fira Code', monospace", color: "var(--text-2)" }}>{eq.codeInventaire}</td>
                <td style={{ padding: "16px 24px", display: "flex", alignItems: "center", gap: 10 }}>
                  <div style={{ width: 32, height: 32, borderRadius: 8, background: "rgba(255,255,255,0.05)", border: "1px solid var(--border)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16 }}>{EQ_ICON[eq.type]}</div>
                  <div>
                    <div style={{ fontSize: 14, fontWeight: 600, color: "var(--text)" }}>{eq.nomReseau}</div>
                    <div style={{ fontSize: 11, color: "var(--text-3)" }}>{eq.type.replace(/_/g, " ")}</div>
                  </div>
                </td>
                <td style={{ padding: "16px 24px", fontFamily: "'Fira Code', monospace", fontSize: 12, color: "var(--text-2)" }}>
                  <div>{eq.adresseIP || "—"}</div>
                  <div style={{ color: "var(--text-3)", fontSize: 11, marginTop: 4 }}>{eq.adresseMAC || "—"}</div>
                </td>
                <td style={{ padding: "16px 24px" }}>
                  <select 
                    value={eq.etat}
                    onChange={(e) => handleChangeEquipmentState(eq.idEquipement, e.target.value as EtatEquipement)}
                    style={{ 
                      padding: "4px 8px", 
                      borderRadius: 6, 
                      fontSize: 11, 
                      fontWeight: 700, 
                      background: isOk ? "rgba(34,197,94,0.12)" : isBad ? "rgba(239,68,68,0.12)" : "rgba(249,115,22,0.12)", 
                      color: isOk ? "#22c55e" : isBad ? "#ef4444" : "#f97316", 
                      border: "none", 
                      outline: "none", 
                      cursor: "pointer",
                      appearance: "none",
                      textAlign: "center"
                    }}
                  >
                    <option value="EN_SERVICE">En service</option>
                    <option value="EN_STOCK">En stock</option>
                    <option value="EN_REPARATION">En réparation</option>
                    <option value="REFORME">Réformé</option>
                    <option value="PERDU_VOLE">Perdu / Volé</option>
                  </select>
                </td>
                
                <td style={{ padding: "16px 24px" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <div style={{ display: "flex", gap: 3 }}>
                      {Array.from({ length: 3 }).map((_, j) => (
                        <div key={j} style={{ width: 6, height: 12, borderRadius: 2, background: j < (eq.pannes6Mois || 0) ? eq.healthColor : "rgba(255,255,255,0.05)" }} />
                      ))}
                    </div>
                    <span style={{ fontSize: 11, fontWeight: 700, color: eq.healthColor }}>
                      {eq.healthStatus}
                    </span>
                  </div>
                  <div style={{ fontSize: 10, color: "var(--text-3)", marginTop: 4 }}>
                    {eq.pannes6Mois} incident{eq.pannes6Mois !== 1 ? 's' : ''} récent{eq.pannes6Mois !== 1 ? 's' : ''}
                  </div>
                </td>
              </tr>
            )})}
          </tbody>
        </table>
      </div>

      {/* 🚀 MODAL : CRÉER UN TICKET DE SECOURS */}
      {isCreatingTicket && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(7, 12, 24, 0.8)", backdropFilter: "blur(4px)", zIndex: 999, display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}>
          <div style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 16, width: "100%", maxWidth: 500, padding: 32, animation: "pop .3s ease", boxShadow: "0 20px 40px rgba(0,0,0,0.4)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
              <div>
                <h2 style={{ fontSize: 18, fontWeight: 700 }}>Créer un ticket de secours</h2>
                <div style={{ fontSize: 12, color: "var(--text-3)", marginTop: 4 }}>Ouverture manuelle au nom d'un employé.</div>
              </div>
              <button className="btn" onClick={() => setIsCreatingTicket(false)} style={{ background: "transparent", border: "none", color: "var(--text-3)", fontSize: 24, cursor: "pointer" }}>×</button>
            </div>

            <form onSubmit={submitNewTicket} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              
              <div>
                <label style={{ display: "block", fontSize: 12, color: "var(--text-2)", marginBottom: 6, fontWeight: 600 }}>Équipement concerné *</label>
                <select required value={newTicketData.equipementId} onChange={e => setNewTicketData({...newTicketData, equipementId: e.target.value})} style={{ width: "100%", padding: "10px 12px", borderRadius: 8, background: "var(--bg)", border: "1px solid var(--border)", color: "var(--text)", outline: "none", fontSize: 13, cursor: "pointer" }}>
                  <option value="">Sélectionnez un équipement dans l'inventaire...</option>
                  {siteInventory.map(eq => (
                    <option key={eq.idEquipement} value={eq.idEquipement}>{eq.nomReseau} ({eq.codeInventaire})</option>
                  ))}
                </select>
              </div>

              <div>
                <label style={{ display: "block", fontSize: 12, color: "var(--text-2)", marginBottom: 6, fontWeight: 600 }}>Titre de l'incident *</label>
                <input required value={newTicketData.titre} onChange={e => setNewTicketData({...newTicketData, titre: e.target.value})} placeholder="Ex: PC ne s'allume plus" style={{ width: "100%", padding: "10px 12px", borderRadius: 8, background: "var(--bg)", border: "1px solid var(--border)", color: "var(--text)", outline: "none", fontSize: 13 }} />
              </div>
              
              <div>
                <label style={{ display: "block", fontSize: 12, color: "var(--text-2)", marginBottom: 6, fontWeight: 600 }}>Description</label>
                <textarea value={newTicketData.description} onChange={e => setNewTicketData({...newTicketData, description: e.target.value})} placeholder="Détails du problème..." rows={3} style={{ width: "100%", padding: "10px 12px", borderRadius: 8, background: "var(--bg)", border: "1px solid var(--border)", color: "var(--text)", outline: "none", fontSize: 13, resize: "none", fontFamily: "inherit" }} />
              </div>

              <div>
                <label style={{ display: "block", fontSize: 12, color: "var(--text-2)", marginBottom: 6, fontWeight: 600 }}>Priorité</label>
                <select value={newTicketData.priorite} onChange={e => setNewTicketData({...newTicketData, priorite: e.target.value})} style={{ width: "100%", padding: "10px 12px", borderRadius: 8, background: "var(--bg)", border: "1px solid var(--border)", color: "var(--text)", outline: "none", fontSize: 13 }}>
                  <option value="BASSE">Basse</option>
                  <option value="MOYENNE">Moyenne</option>
                  <option value="HAUTE">Haute</option>
                  <option value="CRITIQUE">Critique</option>
                </select>
              </div>

              <div style={{ display: "flex", gap: 12, justifyContent: "flex-end", marginTop: 10 }}>
                <button type="button" className="btn" onClick={() => setIsCreatingTicket(false)} style={{ padding: "10px 20px", borderRadius: 8, background: "transparent", border: "1px solid var(--border)", color: "var(--text-3)", fontWeight: 600, fontSize: 13 }}>Annuler</button>
                <button type="submit" disabled={isSubmitting} className="btn" style={{ padding: "10px 20px", borderRadius: 8, background: "#f97316", border: "none", color: "white", fontWeight: 600, fontSize: 13, cursor: isSubmitting ? "not-allowed" : "pointer", opacity: isSubmitting ? 0.7 : 1 }}>
                  {isSubmitting ? "Création en cours..." : "Ouvrir le ticket"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );

  const renderEscalades = () => {
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 20, flex: 1, animation: "fadeIn .3s ease" }}>
        <div style={{ background: "linear-gradient(135deg, rgba(168,85,247,0.1), rgba(168,85,247,0.02))", border: "1px solid rgba(168,85,247,0.2)", borderRadius: 16, padding: "24px 30px" }}>
          <h2 style={{ fontSize: 24, fontWeight: 800, color: "#a855f7", display: "flex", alignItems: "center", gap: 10 }}>
            <span>🆘</span> Centre des Escalades N2
          </h2>
          <p style={{ color: "var(--text-2)", fontSize: 14, marginTop: 6 }}>Suivi des dossiers nécessitant une expertise externe ou des pièces de rechange.</p>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(400px, 1fr))", gap: 16 }}>
          {escalatedTickets.map(t => {
            // NOUVEAU: On récupère la dernière intervention du responsable
            const lastMessage = t.interventions && t.interventions.length > 0 
              ? t.interventions[t.interventions.length - 1] 
              : null;

            return (
              <div key={t.idTicket} style={{ background: "var(--surface)", border: "1px solid rgba(168,85,247,0.3)", borderRadius: 14, padding: 20, display: "flex", flexDirection: "column", gap: 14 }}>
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <div style={{ fontSize: 12, color: "var(--text-3)", fontFamily: "'Fira Code', monospace" }}>TICKET #{t.idTicket}</div>
                  <Badge label="En attente de pièce" color="#a855f7" bg="rgba(168,85,247,0.15)" />
                </div>
                <h3 style={{ fontSize: 16, fontWeight: 700 }}>{t.titre}</h3>
                <p style={{ fontSize: 13, color: "var(--text-2)", lineHeight: 1.5 }}>{t.description}</p>
                
                {/* 🚨 Affichage visuel du dernier commentaire sur la carte Escalade */}
                {lastMessage && (
                  <div style={{ background: "rgba(168,85,247,0.08)", border: "1px solid rgba(168,85,247,0.2)", borderRadius: 8, padding: 12, marginTop: 4 }}>
                    <div style={{ fontSize: 11, fontWeight: 700, color: "#a855f7", marginBottom: 4 }}>
                      💬 Dernière réponse par {lastMessage.author?.nomComplet || "Responsable"} :
                    </div>
                    <div style={{ fontSize: 12, color: "var(--text)" }}>{lastMessage.message}</div>
                  </div>
                )}

                <div style={{ marginTop: "auto", paddingTop: 14, borderTop: "1px solid var(--border)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <div style={{ fontSize: 12, color: "var(--text-3)" }}>Technicien: {t.technicien?.nomComplet || "Non assigné"}</div>
                  <button className="btn" onClick={() => { setFilter("ESCALADE"); setActiveNav("tickets"); handleSelectTicket(t); }} style={{ padding: "6px 12px", borderRadius: 6, fontSize: 12, background: "#a855f7", color: "white", fontWeight: 600 }}>Voir le dossier</button>
                </div>
              </div>
            );
          })}
          {escalatedTickets.length === 0 && <div style={{ color: "var(--text-3)", padding: 20 }}>Aucune escalade en cours sur votre site.</div>}
        </div>
      </div>
    );
  };

  const renderRapports = () => (
    <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 20, animation: "fadeIn .3s ease", overflow: "hidden" }}>
      <h2 style={{ fontSize: 22, fontWeight: 700 }}>Performances ITSM</h2>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 16 }}>
        <div style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 16, padding: 24 }}>
          <div style={{ fontSize: 13, color: "var(--text-3)", fontWeight: 600, textTransform: "uppercase", marginBottom: 16 }}>Taux de résolution SLA</div>
          <div style={{ fontSize: 48, fontWeight: 800, color: "#22c55e", marginBottom: 8 }}>{slaRate}%</div>
          <div style={{ width: "100%", height: 8, background: "var(--bg)", borderRadius: 4, overflow: "hidden" }}>
            <div style={{ width: `${slaRate}%`, height: "100%", background: "#22c55e", borderRadius: 4 }} />
          </div>
        </div>
        <div style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 16, padding: 24 }}>
          <div style={{ fontSize: 13, color: "var(--text-3)", fontWeight: 600, textTransform: "uppercase", marginBottom: 16 }}>Tickets par Priorité</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {prioStats.map(s => (
              <div key={s.label} style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <div style={{ width: 60, fontSize: 12, color: "var(--text-2)" }}>{s.label}</div>
                <div style={{ flex: 1, height: 6, background: "var(--bg)", borderRadius: 3 }}>
                  <div style={{ width: `${s.p}%`, height: "100%", background: s.color, borderRadius: 3 }} />
                </div>
                <div style={{ width: 30, fontSize: 12, fontWeight: 600, textAlign: "right" }}>{s.p}%</div>
              </div>
            ))}
          </div>
        </div>
        <div style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 16, padding: 24 }}>
          <div style={{ fontSize: 13, color: "var(--text-3)", fontWeight: 600, textTransform: "uppercase", marginBottom: 16 }}>Mes interventions (ce mois)</div>
          <div style={{ fontSize: 48, fontWeight: 800, color: "#3b82f6", marginBottom: 8 }}>{interventionsThisMonth}</div>
          <div style={{ fontSize: 13, color: "var(--text-2)" }}>Validées en base de données</div>
        </div>
      </div>

      {/* 🚨 NOUVELLE SECTION : ARCHIVE DES TICKETS */}
      <div style={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 16, display: "flex", flexDirection: "column", flex: 1, minHeight: 400, overflow: "hidden" }}>
        
        <div style={{ padding: "20px 24px", borderBottom: "1px solid var(--border)", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 16 }}>
          <div>
            <h3 style={{ fontSize: 18, fontWeight: 700 }}>🗄️ Archive des Tickets</h3>
          </div>
          
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <select 
              value={archiveStatusFilter} 
              onChange={e => setArchiveStatusFilter(e.target.value as any)} 
              style={{ padding: "8px 12px", borderRadius: 8, background: "var(--bg)", border: "1px solid var(--border)", color: "var(--text)", fontSize: 12, outline: "none", cursor: "pointer" }}
            >
              <option value="TOUS">Tous les statuts</option>
              <option value="NOUVEAU">Nouveau</option>
              <option value="EN_COURS">En cours</option>
              <option value="EN_ATTENTE_INFO">En attente</option>
              <option value="ESCALADE">Escaladé</option>
              <option value="RESOLU">Résolu</option>
              <option value="FERME">Fermé</option>
            </select>
            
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
                <th style={{ padding: "14px 24px", fontSize: 11, fontWeight: 700, color: "var(--text-3)", textTransform: "uppercase" }}>Date</th>
                <th style={{ padding: "14px 24px", fontSize: 11, fontWeight: 700, color: "var(--text-3)", textTransform: "uppercase" }}>Statut</th>
                <th style={{ padding: "14px 24px", fontSize: 11, fontWeight: 700, color: "var(--text-3)", textTransform: "uppercase" }}>Priorité</th>
                <th style={{ padding: "14px 24px", fontSize: 11, fontWeight: 700, color: "var(--text-3)", textTransform: "uppercase" }}>Technicien Assigné</th>
              </tr>
            </thead>
            <tbody>
              {archivedTickets.map((t, i) => (
                <tr key={t.idTicket} style={{ borderBottom: "1px solid var(--border)", background: i % 2 === 0 ? "transparent" : "var(--bg)" }}>
                  <td style={{ padding: "14px 24px" }}>
                    <div style={{ fontSize: 11, color: "var(--text-3)", fontFamily: "'Fira Code', monospace" }}>#{String(t.idTicket).padStart(4, "0")}</div>
                    <div style={{ fontSize: 13, fontWeight: 600, color: "var(--text)", marginTop: 2, maxWidth: 300, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{t.titre}</div>
                  </td>
                  <td style={{ padding: "14px 24px", fontSize: 12, color: "var(--text-2)" }}>
                    {new Date(t.dateCreation).toLocaleDateString("fr-MA", { day: "2-digit", month: "short", year: "numeric" })}
                    <div style={{ fontSize: 10, color: "var(--text-3)" }}>{new Date(t.dateCreation).toLocaleTimeString("fr-MA", { hour: "2-digit", minute: "2-digit" })}</div>
                  </td>
                  <td style={{ padding: "14px 24px" }}>
                    <Badge label={STATUS[t.statut].label} color={STATUS[t.statut].color} bg={STATUS[t.statut].bg} />
                  </td>
                  <td style={{ padding: "14px 24px" }}>
                    <Badge label={PRIO[t.priorite].label} color={PRIO[t.priorite].color} bg={PRIO[t.priorite].light} />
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
              ))}
              {archivedTickets.length === 0 && (
                <tr>
                  <td colSpan={5} style={{ padding: "60px", textAlign: "center", color: "var(--text-3)" }}>
                    <div style={{ fontSize: 24, marginBottom: 8 }}>📭</div>
                    <div>Aucun ticket trouvé pour ces critères de recherche.</div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );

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
          --sidebar-w: 220px;
          --sidebar-collapsed: 68px;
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
        @keyframes pop { 0%{transform:scale(.85);opacity:0} 60%{transform:scale(1.04)} 100%{transform:scale(1);opacity:1} }
        @keyframes successRing { 0%{box-shadow:0 0 0 0 rgba(34,197,94,.6)} 100%{box-shadow:0 0 0 20px rgba(34,197,94,0)} }
        .ticket-card { transition: all .15s ease; cursor: pointer; }
        .ticket-card:hover { background: rgba(255,255,255,0.04) !important; transform: translateX(2px); }
        .btn { transition: all .15s ease; cursor: pointer; outline: none; border: none; }
        .btn:hover { filter: brightness(1.15); transform: translateY(-1px); }
        .btn:active { transform: translateY(0); filter: brightness(0.95); }
        .btn:disabled { opacity: .35; cursor: not-allowed; transform: none !important; filter: none !important; }
        input, textarea, select { outline: none; }
        .filter-btn { transition: all .15s ease; }
        .filter-btn:hover { background: rgba(255,255,255,0.05) !important; }
        .nav-item { transition: all .15s ease; cursor: pointer; border-radius: 10px; display: flex; align-items: center; gap: 10px; }
        .nav-item:hover { background: rgba(255,255,255,0.05) !important; }
        .nav-item-active { background: rgba(59,130,246,0.12) !important; }
        .sidebar-transition { transition: width .25s cubic-bezier(.4,0,.2,1); }
        .collapse-btn { transition: all .2s ease; }
        .collapse-btn:hover { background: rgba(255,255,255,0.08) !important; }
        .logout-btn { transition: all .2s ease; color: var(--text-3); }
        .logout-btn:hover { color: var(--red); background: rgba(239,68,68,0.1) !important; }
      `}} />

      <div style={{ minHeight: "100vh", background: "var(--bg)", display: "flex" }}>

        {/* ══ SIDEBAR ══════════════════════════════════════════════════════════ */}
        <aside className="sidebar-transition" style={{ width: sidebarCollapsed ? "var(--sidebar-collapsed)" : "var(--sidebar-w)", flexShrink: 0, background: "var(--sidebar)", borderRight: "1px solid var(--border)", display: "flex", flexDirection: "column", height: "100vh", position: "sticky", top: 0, overflow: "hidden", zIndex: 300 }}>
          
          <div style={{ padding: sidebarCollapsed ? "18px 0" : "18px 16px", display: "flex", alignItems: "center", gap: 10, borderBottom: "1px solid var(--border)", justifyContent: sidebarCollapsed ? "center" : "flex-start" }}>
            <div style={{ width: 32, height: 32, borderRadius: 9, background: "linear-gradient(135deg, #3b82f6, #6366f1)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 15, fontWeight: 800, flexShrink: 0, boxShadow: "0 4px 12px rgba(59,130,246,0.3)" }}>S</div>
            {!sidebarCollapsed && (
              <div style={{ animation: "fadeIn .2s ease" }}>
                <div style={{ fontSize: 14, fontWeight: 800, letterSpacing: "-0.02em", lineHeight: 1 }}>SRM<span style={{ color: "#3b82f6" }}>/</span>ITSM</div>
                <div style={{ fontSize: 9, color: "var(--text-3)", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.1em", marginTop: 2 }}>Technicien</div>
              </div>
            )}
          </div>

          <nav style={{ flex: 1, padding: "12px 8px", display: "flex", flexDirection: "column", gap: 4, overflowY: "auto" }}>
            {!sidebarCollapsed && <div style={{ fontSize: 9, fontWeight: 700, color: "var(--text-3)", textTransform: "uppercase", letterSpacing: "0.12em", padding: "4px 8px 8px", marginTop: 4 }}>Navigation</div>}
            {dynamicNavItems.map(item => {
              const isActive = activeNav === item.id;
              return (
                <div key={item.id} className={`nav-item${isActive ? " nav-item-active" : ""}`} onClick={() => setActiveNav(item.id)} title={sidebarCollapsed ? item.label : undefined} style={{ padding: sidebarCollapsed ? "12px" : "10px 12px", justifyContent: sidebarCollapsed ? "center" : "flex-start", position: "relative" }}>
                  {isActive && <div style={{ position: "absolute", left: 0, top: "50%", transform: "translateY(-50%)", width: 3, height: 20, background: "#3b82f6", borderRadius: "0 3px 3px 0" }} />}
                  <span style={{ fontSize: 18, flexShrink: 0 }}>{item.icon}</span>
                  {!sidebarCollapsed && (
                    <div style={{ display: "flex", alignItems: "center", flex: 1, gap: 8, animation: "slideRight .15s ease" }}>
                      <span style={{ fontSize: 13, fontWeight: isActive ? 600 : 500, color: isActive ? "#f1f5f9" : "var(--text-2)" }}>{item.label}</span>
                      {item.badge > 0 && <span style={{ marginLeft: "auto", fontSize: 10, fontWeight: 700, background: isActive ? "#3b82f6" : "rgba(59,130,246,0.18)", color: isActive ? "#fff" : "#3b82f6", borderRadius: 20, padding: "1px 7px", minWidth: 20, textAlign: "center" }}>{item.badge}</span>}
                    </div>
                  )}
                  {sidebarCollapsed && item.badge > 0 && <div style={{ position: "absolute", top: 8, right: 8, width: 8, height: 8, borderRadius: "50%", background: "#3b82f6" }} />}
                </div>
              );
            })}
          </nav>

          <div style={{ borderTop: "1px solid var(--border)", padding: "12px 8px", display: "flex", flexDirection: "column", gap: 8 }}>
            {!sidebarCollapsed && (
              <div style={{ display: "flex", alignItems: "center", gap: 6, padding: "6px 10px", background: "rgba(34,197,94,0.06)", borderRadius: 8, border: "1px solid rgba(34,197,94,0.14)", animation: "fadeIn .2s ease" }}>
                <div style={{ width: 6, height: 6, borderRadius: "50%", background: "#22c55e", animation: "blink 2s infinite", flexShrink: 0 }} />
                <span style={{ fontSize: 11, color: "#22c55e", fontWeight: 600 }}>En ligne</span>
                <span style={{ fontSize: 10, color: "var(--text-3)", marginLeft: "auto", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: "80px" }}>📍 {currentUser?.site?.nom || "Inconnu"}</span>
              </div>
            )}
            
            <div style={{ display: "flex", alignItems: "center", gap: 8, padding: sidebarCollapsed ? "4px 0" : "4px 6px", justifyContent: sidebarCollapsed ? "center" : "flex-start", position: "relative" }}>
              <Avatar name={currentUser?.nomComplet || "?"} size={30} color="#3b82f6" />
              {!sidebarCollapsed && (
                <>
                  <div style={{ flex: 1, minWidth: 0, animation: "slideRight .15s ease" }}>
                    <div style={{ fontSize: 12, fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{currentUser?.nomComplet}</div>
                    <div style={{ fontSize: 10, color: "var(--text-3)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{currentUser?.email}</div>
                  </div>
                  <button onClick={handleLogout} className="logout-btn" title="Se déconnecter" style={{ background: "transparent", border: "none", cursor: "pointer", padding: "6px", borderRadius: "6px", display: "flex", alignItems: "center", justifyContent: "center" }}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path>
                      <polyline points="16 17 21 12 16 7"></polyline>
                      <line x1="21" y1="12" x2="9" y2="12"></line>
                    </svg>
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

        {/* ══ MAIN CONTENT AREA ════════════════════════════════════════════════ */}
        <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", overflow: "hidden" }}>
          
          <header style={{ height: 52, borderBottom: "1px solid var(--border)", display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 24px", background: "rgba(7,12,24,0.95)", backdropFilter: "blur(16px)", flexShrink: 0 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span style={{ fontSize: 16 }}>{NAV_ITEMS.find(n => n.id === activeNav)?.icon}</span>
              <span style={{ fontSize: 14, fontWeight: 700 }}>{NAV_ITEMS.find(n => n.id === activeNav)?.label || "Console"}</span>
              <span style={{ fontSize: 12, color: "var(--text-3)", marginLeft: 4 }}>— {currentUser?.site?.nom || "Votre site"}</span>
            </div>
            
            {/* 🚨 Bouton Actualiser */}
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <button 
                onClick={() => fetchDashboard()} 
                className="btn" 
                style={{ display: "flex", alignItems: "center", gap: 6, padding: "5px 12px", borderRadius: 8, background: "rgba(59,130,246,0.1)", color: "#3b82f6", border: "1px solid rgba(59,130,246,0.3)", fontSize: 12, fontWeight: 600 }}
              >
                <div style={{ animation: isRefreshing ? "spin 1s linear infinite" : "none" }}>↻</div>
                {isRefreshing ? "Mise à jour..." : "Actualiser"}
              </button>
              <div style={{ fontSize: 11, color: "var(--text-3)", fontFamily: "'Fira Code', monospace" }}>
                {new Date().toLocaleDateString("fr-MA", { weekday: "short", day: "numeric", month: "short" })} · {new Date().toLocaleTimeString("fr-MA", { hour: "2-digit", minute: "2-digit" })}
              </div>
            </div>
          </header>

          <div style={{ flex: 1, padding: "20px 24px", display: "flex", flexDirection: "column", gap: 18, overflow: "auto" }}>
            {activeNav === "tickets" && renderTickets()}
            {activeNav === "cmdb" && renderCmdb()}
            {activeNav === "escalades" && renderEscalades()}
            {activeNav === "rapports" && renderRapports()}
          </div>

        </div>
      </div>
    </>
  );
}