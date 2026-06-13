"use client";

import React, { useEffect, useState, useCallback, useRef } from "react";
import Image from "next/image";
import AppLayout from "@/components/Layout/AppLayout";
import {
  Row, Col, Card, Statistic, Progress, List, Avatar, Tag,
  Skeleton, Typography, Button, Space, Modal, Form, Input,
  Select, message, Table, Popconfirm, Drawer, Divider, Badge,
  Tooltip, Spin,
} from "antd";
import {
  XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip,
  ResponsiveContainer, PieChart, Pie, Cell, AreaChart, Area, Legend,
} from "recharts";
import {
  DashboardOutlined, AlertOutlined, CheckCircleOutlined,
  HistoryOutlined, NodeIndexOutlined, UserAddOutlined,
  EnvironmentOutlined, LaptopOutlined, SettingOutlined,
  EditOutlined, DeleteOutlined, EyeOutlined, PlusOutlined,
  TeamOutlined, BankOutlined, DesktopOutlined, ReloadOutlined,
  SearchOutlined, CloseOutlined, ApiOutlined, PrinterOutlined,
  ThunderboltOutlined, DatabaseOutlined, WifiOutlined,
  SafetyCertificateOutlined, UserOutlined, LockOutlined,
  GlobalOutlined, ClusterOutlined, ControlOutlined, AimOutlined,
  RadarChartOutlined,
} from "@ant-design/icons";

const { Title, Text } = Typography;
const { Option } = Select;

// =====================================================================
// TYPES (basés sur le schéma Prisma)
// =====================================================================
type RoleUtilisateur =
  | "EMPLOYEE"
  | "TECHNICIAN"
  | "PARK_RESPONSIBLE"
  | "MANAGER"
  | "ADMINISTRATOR";

type StatutTicket =
  | "NOUVEAU"
  | "EN_COURS"
  | "EN_ATTENTE_INFO"
  | "ESCALADE"
  | "RESOLU"
  | "FERME";

type EtatEquipement =
  | "EN_SERVICE"
  | "EN_STOCK"
  | "EN_REPARATION"
  | "REFORME"
  | "PERDU_VOLE";

type TypeEquipement =
  | "PC_FIXE"
  | "SERVEUR"
  | "ROUTEUR"
  | "SWITCH"
  | "IMPRIMANTE_LOCALE"
  | "IMPRIMANTE_RESEAU"
  | "AUTRE";

interface Utilisateur {
  idUtilisateur: number;
  nomComplet: string;
  email: string;
  role: RoleUtilisateur;
  actif: boolean;
  telephone?: string;
  siteId?: number;
  site?: { nom: string };
  dateCreation: string;
}

interface Site {
  idSite: number;
  nom: string;
  typeSite: string;
  latitude: number;
  longitude: number;
  dateCreation: string;
  totalEquipements?: number;
}

interface Equipement {
  idEquipement: number;
  codeInventaire: string;
  nomReseau: string;
  type: TypeEquipement;
  marque?: string;
  modele?: string;
  numSerie?: string;
  adresseIP?: string;
  adresseMAC?: string;
  etat: EtatEquipement;
  siteId: number;
  site?: { nom: string };
  utilisateurId?: number;
  utilisateur?: { nomComplet: string };
  dateAchat?: string;
  dateGarantie?: string;
  processeur?: string;
  ram?: string;
  stockage?: string;
  os?: string;
}

interface DashboardStats {
  summary?: {
    totalEquipements: number;
    equipementsEnPanne: number;
    activeTickets: number;
    totalOperateurs: number;
    disponibilite: number;
  };
  priorityDistribution?: { priorite: string; _count: { idTicket: number } }[];
  recentActivity?: any[];
  santeActifs?: { name: string; value: number }[];
}

// =====================================================================
// HELPERS
// =====================================================================
const roleLabel: Record<RoleUtilisateur, string> = {
  EMPLOYEE: "Employé",
  TECHNICIAN: "Technicien",
  PARK_RESPONSIBLE: "Resp. Parc",
  MANAGER: "Manager",
  ADMINISTRATOR: "Administrateur",
};

const etatColor: Record<EtatEquipement, string> = {
  EN_SERVICE: "green",
  EN_STOCK: "blue",
  EN_REPARATION: "orange",
  REFORME: "default",
  PERDU_VOLE: "red",
};

const etatLabel: Record<EtatEquipement, string> = {
  EN_SERVICE: "En Service",
  EN_STOCK: "En Stock",
  EN_REPARATION: "En Réparation",
  REFORME: "Réformé",
  PERDU_VOLE: "Perdu / Volé",
};

const typeIcon: Record<TypeEquipement, React.ReactNode> = {
  PC_FIXE: <DesktopOutlined />,
  SERVEUR: <DatabaseOutlined />,
  ROUTEUR: <GlobalOutlined />,
  SWITCH: <ClusterOutlined />,
  IMPRIMANTE_LOCALE: <PrinterOutlined />,
  IMPRIMANTE_RESEAU: <PrinterOutlined />,
  AUTRE: <ControlOutlined />,
};

const typeLabel: Record<TypeEquipement, string> = {
  PC_FIXE: "PC Fixe",
  SERVEUR: "Serveur",
  ROUTEUR: "Routeur",
  SWITCH: "Switch",
  IMPRIMANTE_LOCALE: "Impr. Locale",
  IMPRIMANTE_RESEAU: "Impr. Réseau",
  AUTRE: "Autre",
};

const ipDisabledTypes: TypeEquipement[] = ["IMPRIMANTE_LOCALE"];

// =====================================================================
// STYLES CONSTANTS
// =====================================================================
const C = {
  bg: "#0b1120",
  card: "#1e293b",
  inner: "#0f172a",
  border: "#1e3a5f",
  borderSub: "#334155",
  textPrimary: "#f0f6ff",
  textSecondary: "#94a3b8",
  textMuted: "#475569",
  accent: "#38bdf8",
  accentGlow: "rgba(56, 189, 248, 0.15)",
  success: "#22c55e",
  danger: "#ef4444",
  warning: "#f59e0b",
  info: "#3b82f6",
};

const inputStyle: React.CSSProperties = {
  background: C.inner,
  color: C.textPrimary,
  borderColor: C.borderSub,
};

const btnGhost: React.CSSProperties = {
  background: "rgba(30,41,59,0.8)",
  borderColor: C.borderSub,
  color: C.textSecondary,
};

const PIE_COLORS = [C.success, C.danger, C.warning, C.info, "#8b5cf6"];
const AREA_COLORS = ["#38bdf8", "#f59e0b", "#ef4444", "#8b5cf6"];

// =====================================================================
// COMPOSANT PRINCIPAL
// =====================================================================
export default function NOCDashboard() {
  // ── Data States ──
  const [stats, setStats] = useState<DashboardStats>({});
  const [users, setUsers] = useState<Utilisateur[]>([]);
  const [sites, setSites] = useState<Site[]>([]);
  const [equipements, setEquipements] = useState<Equipement[]>([]);
  const [loading, setLoading] = useState(true);

  // ── Drawer ──
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerType, setDrawerType] = useState<"users" | "sites" | "equipements">("users");
  const [drawerSearch, setDrawerSearch] = useState("");

  // ── Modal Create/Edit ──
  const [modalOpen, setModalOpen] = useState(false);
  const [modalEntityType, setModalEntityType] = useState<"user" | "site" | "equipement">("user");
  const [modalMode, setModalMode] = useState<"create" | "edit">("create");
  const [editingRecord, setEditingRecord] = useState<any>(null);
  const [selectedEquipType, setSelectedEquipType] = useState<TypeEquipement | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // ── View Detail ──
  const [viewRecord, setViewRecord] = useState<{ type: string; data: any } | null>(null);

  const [form] = Form.useForm();
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // =====================================================================
  // DATA LOADING
  // =====================================================================
  const loadAllData = useCallback(async () => {
    try {
      const [statsRes, sitesRes, usersRes, equipRes] = await Promise.all([
        fetch("/api/stats"),
        fetch("/api/sites"),
        fetch("/api/users"),
        fetch("/api/equipements"),
      ]);

      const [statsJson, sitesJson, usersJson, equipJson] = await Promise.all([
        statsRes.ok ? statsRes.json() : {},
        sitesRes.ok ? sitesRes.json() : [],
        usersRes.ok ? usersRes.json() : [],
        equipRes.ok ? equipRes.json() : [],
      ]);

      setStats(statsJson || {});
      setSites(Array.isArray(sitesJson) ? sitesJson : sitesJson?.data || []);
      setUsers(Array.isArray(usersJson) ? usersJson : usersJson?.data || []);
      setEquipements(Array.isArray(equipJson) ? equipJson : equipJson?.data || []);
    } catch (err) {
      message.error("Erreur lors du chargement des données.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAllData();
    intervalRef.current = setInterval(loadAllData, 120_000);
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [loadAllData]);

  // =====================================================================
  // KPIs CALCULÉS
  // =====================================================================
  const totalEquipements = equipements.length;
  const enPanne = equipements.filter((e) => e.etat === "EN_REPARATION" || e.etat === "PERDU_VOLE").length;
  const enService = equipements.filter((e) => e.etat === "EN_SERVICE").length;
  const disponibilite =
    totalEquipements > 0
      ? Math.round((enService / totalEquipements) * 1000) / 10
      : 0;
  const activeTickets = stats?.summary?.activeTickets ?? 0;
  const totalOperateurs = users.filter((u) => u.actif).length;

  // =====================================================================
  // GRAPHIQUE DATA
  // =====================================================================
  const priorityData = stats?.priorityDistribution || [];
  const pieData = [
    { name: "En Service", value: equipements.filter((e) => e.etat === "EN_SERVICE").length },
    { name: "En Réparation", value: equipements.filter((e) => e.etat === "EN_REPARATION").length },
    { name: "En Stock", value: equipements.filter((e) => e.etat === "EN_STOCK").length },
    { name: "Réformé", value: equipements.filter((e) => e.etat === "REFORME").length },
    { name: "Perdu/Volé", value: equipements.filter((e) => e.etat === "PERDU_VOLE").length },
  ].filter((d) => d.value > 0);

  // =====================================================================
  // MODAL HELPERS
  // =====================================================================
  const openCreate = (type: "user" | "site" | "equipement") => {
    setModalEntityType(type);
    setModalMode("create");
    setEditingRecord(null);
    setSelectedEquipType(null);
    form.resetFields();
    setModalOpen(true);
  };

  const openEdit = (type: "user" | "site" | "equipement", record: any) => {
    setModalEntityType(type);
    setModalMode("edit");
    setEditingRecord(record);
    form.setFieldsValue(record);
    if (type === "equipement") setSelectedEquipType(record.type);
    setModalOpen(true);
  };
// =====================================================================
  // CRUD SUBMIT
  // =====================================================================
  const handleSave = async () => {
    try {
      const values = await form.validateFields();
      setSubmitting(true);

      // 🛠️ CORRECTION : Formatage des données avant l'envoi
      let formattedData = { ...values };

      // Si l'entité est un site, Prisma exige des nombres (Float) et non du texte (String)
      if (modalEntityType === "site") {
        formattedData = {
          ...formattedData,
          latitude: parseFloat(values.latitude),
          longitude: parseFloat(values.longitude),
        };
      }

      const endpoint = "/api/admin/create"; // Ajustez si vous avez une route séparée pour l'édition
      const body =
        modalMode === "create"
          ? { entity: modalEntityType, data: formattedData }
          : { 
              entity: modalEntityType, 
              id: editingRecord?.idUtilisateur ?? editingRecord?.idSite ?? editingRecord?.idEquipement, 
              data: formattedData 
            };

      const method = modalMode === "create" ? "POST" : "PUT";
      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.message || "Erreur serveur");
      }

      message.success(
        modalMode === "create"
          ? `${modalEntityType === "user" ? "Utilisateur" : modalEntityType === "site" ? "Site" : "Équipement"} créé avec succès.`
          : "Mise à jour effectuée avec succès."
      );
      setModalOpen(false);
      form.resetFields();
      await loadAllData();
    } catch (err: any) {
      if (err?.errorFields) return; // Validation error, antd handles it
      message.error(err?.message || "Une erreur est survenue.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (entity: string, id: number) => {
    try {
      const res = await fetch("/api/admin/delete", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ entity, id }),
      });
      if (!res.ok) throw new Error("Erreur suppression");
      message.success("Supprimé avec succès.");
      await loadAllData();
    } catch {
      message.error("Erreur lors de la suppression.");
    }
  };

  // =====================================================================
  // DRAWER OPEN
  // =====================================================================
  const openDrawer = (type: "users" | "sites" | "equipements") => {
    setDrawerType(type);
    setDrawerSearch("");
    setDrawerOpen(true);
  };

  // =====================================================================
  // FILTERED DATA
  // =====================================================================
  const q = drawerSearch.toLowerCase();
  const filteredUsers = users.filter(
    (u) =>
      u.nomComplet.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q)
  );
  const filteredSites = sites.filter(
    (s) =>
      s.nom.toLowerCase().includes(q) ||
      s.typeSite?.toLowerCase().includes(q)
  );
  const filteredEquipements = equipements.filter(
    (e) =>
      e.nomReseau.toLowerCase().includes(q) ||
      e.codeInventaire.toLowerCase().includes(q) ||
      (e.adresseIP || "").toLowerCase().includes(q)
  );

  // =====================================================================
  // TABLE COLUMNS
  // =====================================================================
  const userColumns = [
    {
      title: "Nom Complet",
      dataIndex: "nomComplet",
      key: "nomComplet",
      render: (v: string, r: Utilisateur) => (
        <Space>
          <Avatar
            size={30}
            style={{ background: r.actif ? "#0e4429" : "#3f1515", color: r.actif ? C.success : C.danger, fontSize: 12 }}
            icon={<UserOutlined />}
          />
          <Text style={{ color: C.textPrimary, fontWeight: 500 }}>{v}</Text>
        </Space>
      ),
    },
    {
      title: "Email",
      dataIndex: "email",
      key: "email",
      render: (v: string) => <Text style={{ color: C.textSecondary, fontFamily: "monospace", fontSize: 12 }}>{v}</Text>,
    },
    {
      title: "Rôle",
      dataIndex: "role",
      key: "role",
      render: (v: RoleUtilisateur) => (
        <Tag color={v === "ADMINISTRATOR" ? "volcano" : v === "MANAGER" ? "geekblue" : "blue"} style={{ fontWeight: 600 }}>
          {roleLabel[v]}
        </Tag>
      ),
    },
    {
      title: "Statut",
      dataIndex: "actif",
      key: "actif",
      render: (v: boolean) => (
        <Badge status={v ? "success" : "error"} text={<Text style={{ color: v ? C.success : C.danger, fontSize: 12 }}>{v ? "Actif" : "Inactif"}</Text>} />
      ),
    },
    {
      title: "Site",
      key: "site",
      render: (_: any, r: Utilisateur) => (
        <Text style={{ color: C.textMuted, fontSize: 12 }}>{r.site?.nom || "—"}</Text>
      ),
    },
    {
      title: "Actions",
      key: "actions",
      render: (_: any, record: Utilisateur) => (
        <Space size={4}>
          <Tooltip title="Détail">
            <Button size="small" icon={<EyeOutlined />} onClick={() => setViewRecord({ type: "user", data: record })} style={btnGhost} />
          </Tooltip>
          <Tooltip title="Modifier">
            <Button size="small" icon={<EditOutlined />} onClick={() => openEdit("user", record)} style={btnGhost} />
          </Tooltip>
          <Popconfirm
            title="Supprimer cet utilisateur ?"
            onConfirm={() => handleDelete("user", record.idUtilisateur)}
            okText="Oui"
            cancelText="Non"
          >
            <Tooltip title="Supprimer">
              <Button size="small" icon={<DeleteOutlined />} danger />
            </Tooltip>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  const siteColumns = [
    {
      title: "Nom du Site",
      dataIndex: "nom",
      key: "nom",
      render: (v: string) => (
        <Space>
          <BankOutlined style={{ color: C.accent }} />
          <Text style={{ color: C.textPrimary, fontWeight: 500 }}>{v}</Text>
        </Space>
      ),
    },
    {
      title: "Type",
      dataIndex: "typeSite",
      key: "typeSite",
      render: (v: string) => <Tag color={v === "Siège" ? "purple" : "cyan"}>{v}</Tag>,
    },
    {
      title: "Coordonnées GPS",
      key: "gps",
      render: (_: any, r: Site) => (
        <Text style={{ color: C.textMuted, fontFamily: "monospace", fontSize: 11 }}>
          {r.latitude?.toFixed(4)}, {r.longitude?.toFixed(4)}
        </Text>
      ),
    },
    {
      title: "Équipements",
      dataIndex: "totalEquipements",
      key: "totalEquipements",
      render: (v: number) => (
        <Badge count={v ?? 0} style={{ backgroundColor: C.info }} showZero />
      ),
    },
    {
      title: "Actions",
      key: "actions",
      render: (_: any, record: Site) => (
        <Space size={4}>
          <Tooltip title="Détail">
            <Button size="small" icon={<EyeOutlined />} onClick={() => setViewRecord({ type: "site", data: record })} style={btnGhost} />
          </Tooltip>
          <Tooltip title="Modifier">
            <Button size="small" icon={<EditOutlined />} onClick={() => openEdit("site", record)} style={btnGhost} />
          </Tooltip>
          <Popconfirm
            title="Supprimer ce site ?"
            onConfirm={() => handleDelete("site", record.idSite)}
            okText="Oui"
            cancelText="Non"
          >
            <Tooltip title="Supprimer">
              <Button size="small" icon={<DeleteOutlined />} danger />
            </Tooltip>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  const equipColumns = [
    {
      title: "Inventaire",
      dataIndex: "codeInventaire",
      key: "codeInventaire",
      render: (v: string) => (
        <Text style={{ color: C.accent, fontFamily: "monospace", fontSize: 12, fontWeight: 600 }}>{v}</Text>
      ),
    },
    {
      title: "Type / Nom",
      key: "typeNom",
      render: (_: any, r: Equipement) => (
        <Space>
          <Avatar size={28} style={{ background: "#0f172a", color: C.textSecondary, fontSize: 14 }}>
            {typeIcon[r.type]}
          </Avatar>
          <div>
            <Text style={{ color: C.textPrimary, fontSize: 13 }}>{r.nomReseau}</Text>
            <br />
            <Text style={{ color: C.textMuted, fontSize: 11 }}>{typeLabel[r.type]}</Text>
          </div>
        </Space>
      ),
    },
    {
      title: "IP",
      dataIndex: "adresseIP",
      key: "adresseIP",
      render: (v: string) => (
        <Text style={{ color: C.textSecondary, fontFamily: "monospace", fontSize: 12 }}>{v || "—"}</Text>
      ),
    },
    {
      title: "Marque",
      dataIndex: "marque",
      key: "marque",
      render: (v: string) => v ? <Tag style={{ background: "#1e293b", borderColor: C.borderSub, color: C.textSecondary }}>{v}</Tag> : <Text style={{ color: C.textMuted }}>—</Text>,
    },
    {
      title: "Site",
      key: "site",
      render: (_: any, r: Equipement) => (
        <Text style={{ color: C.textMuted, fontSize: 12 }}>{r.site?.nom || "—"}</Text>
      ),
    },
    {
      title: "État",
      dataIndex: "etat",
      key: "etat",
      render: (v: EtatEquipement) => (
        <Tag color={etatColor[v]} style={{ fontWeight: 600 }}>{etatLabel[v]}</Tag>
      ),
    },
    {
      title: "Actions",
      key: "actions",
      render: (_: any, record: Equipement) => (
        <Space size={4}>
          <Tooltip title="Détail">
            <Button size="small" icon={<EyeOutlined />} onClick={() => setViewRecord({ type: "equipement", data: record })} style={btnGhost} />
          </Tooltip>
          <Tooltip title="Modifier">
            <Button size="small" icon={<EditOutlined />} onClick={() => openEdit("equipement", record)} style={btnGhost} />
          </Tooltip>
          <Popconfirm
            title="Supprimer cet équipement ?"
            onConfirm={() => handleDelete("equipement", record.idEquipement)}
            okText="Oui"
            cancelText="Non"
          >
            <Tooltip title="Supprimer">
              <Button size="small" icon={<DeleteOutlined />} danger />
            </Tooltip>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  // =====================================================================
  // LOADING SCREEN
  // =====================================================================
  if (loading) {
    return (
      <AppLayout>
        <div style={{ padding: 32 }}>
          <Skeleton active paragraph={{ rows: 6 }} />
          <div style={{ marginTop: 24 }}>
            <Skeleton active paragraph={{ rows: 8 }} />
          </div>
        </div>
      </AppLayout>
    );
  }

  // =====================================================================
  // RENDER
  // =====================================================================
  return (
    <AppLayout>
      {/* ── GLOBAL CSS ── */}
      <style>{`
        /* ── BODY & GLOBAL ── */
        body, #__next { background: ${C.bg} !important; }
        ::-webkit-scrollbar { width: 6px; height: 6px; }
        ::-webkit-scrollbar-track { background: ${C.inner}; }
        ::-webkit-scrollbar-thumb { background: ${C.borderSub}; border-radius: 3px; }

        /* ── CARDS ── */
        .noc-glass {
          background: rgba(30,41,59,0.75) !important;
          backdrop-filter: blur(14px) !important;
          border: 1px solid ${C.border} !important;
          border-radius: 14px !important;
          box-shadow: 0 4px 32px rgba(0,0,0,0.4) !important;
        }
        .noc-glass .ant-card-head {
          border-bottom: 1px solid ${C.border} !important;
          background: transparent !important;
        }
        .noc-glass .ant-card-head-title { color: ${C.textPrimary} !important; font-weight: 700 !important; font-size: 14px !important; letter-spacing: 0.3px; }
        .noc-kpi {
          background: linear-gradient(135deg, #0f172a 0%, #1e293b 100%) !important;
          border: 1px solid ${C.border} !important;
          border-radius: 14px !important;
          transition: transform 0.25s ease, border-color 0.25s ease, box-shadow 0.25s ease !important;
          cursor: default;
          box-shadow: 0 2px 12px rgba(0,0,0,0.3) !important;
        }
        .noc-kpi:hover { transform: translateY(-4px); border-color: ${C.accent} !important; box-shadow: 0 0 20px rgba(56,189,248,0.12) !important; }

        /* ── MODAL ── */
        .noc-modal .ant-modal-content { background: #1a2744 !important; border: 1px solid ${C.border}; border-radius: 14px !important; box-shadow: 0 8px 48px rgba(0,0,0,0.7) !important; }
        .noc-modal .ant-modal-header { background: transparent !important; border-bottom: 1px solid ${C.border}; padding: 16px 24px; }
        .noc-modal .ant-modal-body { padding: 20px 24px; }
        .noc-modal .ant-modal-footer { border-top: 1px solid ${C.border}; padding: 12px 24px; }
        .noc-modal .ant-modal-close-x { color: ${C.textMuted} !important; }
        .noc-modal .ant-modal-close:hover .ant-modal-close-x { color: ${C.danger} !important; }
        .noc-modal .ant-form-item-label > label { color: ${C.textSecondary} !important; font-size: 12px !important; font-weight: 600 !important; text-transform: uppercase; letter-spacing: 0.5px; }
        .noc-modal .ant-input, .noc-modal .ant-input-affix-wrapper { background: ${C.inner} !important; border-color: ${C.borderSub} !important; color: ${C.textPrimary} !important; border-radius: 8px !important; }
        .noc-modal .ant-input:focus, .noc-modal .ant-input-affix-wrapper:focus { border-color: ${C.accent} !important; box-shadow: 0 0 0 2px rgba(56,189,248,0.12) !important; }
        .noc-modal .ant-input::placeholder { color: ${C.textMuted} !important; }
        .noc-modal .ant-select .ant-select-selector { background: ${C.inner} !important; border-color: ${C.borderSub} !important; color: ${C.textPrimary} !important; border-radius: 8px !important; }
        .noc-modal .ant-select-arrow { color: ${C.textMuted} !important; }
        .noc-modal .ant-select-dropdown { background: #1e293b !important; border: 1px solid ${C.border}; border-radius: 10px; }
        .noc-modal .ant-select-item { color: ${C.textSecondary} !important; }
        .noc-modal .ant-select-item-option-active, .noc-modal .ant-select-item-option-selected { background: #0f172a !important; color: ${C.textPrimary} !important; }
        .noc-modal .ant-btn-default { background: rgba(30,41,59,0.8); border-color: ${C.borderSub}; color: ${C.textSecondary}; }
        .noc-modal .ant-divider { border-color: ${C.borderSub} !important; }
        .noc-modal .ant-divider-inner-text { color: ${C.textSecondary} !important; font-size: 12px; }
        .noc-modal .ant-input[disabled] { color: ${C.textMuted} !important; background: #060d1a !important; }

        /* ── DRAWER ── */
        .noc-drawer .ant-drawer-content { background: ${C.bg} !important; }
        .noc-drawer .ant-drawer-header { background: ${C.card} !important; border-bottom: 1px solid ${C.border} !important; }
        .noc-drawer .ant-drawer-title { color: ${C.textPrimary} !important; font-weight: 700; }
        .noc-drawer .ant-drawer-close { color: ${C.textMuted} !important; }
        .noc-drawer .ant-drawer-body { background: ${C.bg} !important; padding: 16px; }
        .noc-drawer .ant-input { background: ${C.inner} !important; border-color: ${C.borderSub} !important; color: ${C.textPrimary} !important; }
        .noc-drawer .ant-input::placeholder { color: ${C.textMuted} !important; }

        /* ── TABLE ── */
        .noc-table .ant-table { background: transparent !important; }
        .noc-table .ant-table-thead > tr > th { background: rgba(15,23,42,0.95) !important; color: ${C.textMuted} !important; border-bottom: 1px solid ${C.border} !important; font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px; }
        .noc-table .ant-table-tbody > tr > td { background: #0a111e !important; border-bottom: 1px solid ${C.border} !important; color: ${C.textSecondary}; }
        .noc-table .ant-table-tbody > tr:hover > td { background: ${C.inner} !important; }
        .noc-table .ant-pagination-item { background: ${C.card} !important; border-color: ${C.border} !important; }
        .noc-table .ant-pagination-item a { color: ${C.textSecondary}; }
        .noc-table .ant-pagination-item-active { border-color: ${C.accent} !important; }
        .noc-table .ant-pagination-item-active a { color: ${C.accent} !important; }
        .noc-table .ant-pagination-prev button, .noc-table .ant-pagination-next button { background: ${C.card} !important; border-color: ${C.border} !important; color: ${C.textSecondary} !important; }
        .noc-table .ant-empty-description { color: ${C.textMuted}; }
        .noc-table .ant-table-column-sorter { color: ${C.textMuted} !important; }

        /* ── TOOLTIP custom ── */
        .recharts-tooltip-wrapper { outline: none !important; }
        .recharts-cartesian-axis-tick text { fill: ${C.textMuted} !important; font-size: 11px; }

        /* ── LIST ── */
        .ant-list-item { border-bottom: 1px solid ${C.border} !important; }
        .ant-list-item-meta-title { color: ${C.textPrimary} !important; font-size: 13px !important; }
        .ant-list-item-meta-description { color: ${C.textSecondary} !important; font-size: 12px !important; }

        /* ── POPCONFIRM dark ── */
        .ant-popover-inner { background: ${C.card} !important; border: 1px solid ${C.border}; border-radius: 10px; }
        .ant-popover-message { color: ${C.textPrimary} !important; }
        .ant-popover-buttons .ant-btn { background: ${C.inner}; border-color: ${C.borderSub}; color: ${C.textSecondary}; }

        /* ── BADGE ── */
        .ant-badge-status-dot { width: 8px !important; height: 8px !important; }

        /* ── STATISTIC ── */
        .ant-statistic-title { margin-bottom: 8px !important; }
        .ant-statistic-content { line-height: 1.1 !important; }

        /* ── BUTTON GROUP ── */
        .ant-btn-group .ant-btn { border-radius: 0 !important; }
        .ant-btn-group .ant-btn:first-child { border-radius: 8px 0 0 8px !important; }
        .ant-btn-group .ant-btn:last-child { border-radius: 0 8px 8px 0 !important; }

        /* ── PULSE ANIMATION for live dot ── */
        @keyframes pulse-dot {
          0%, 100% { opacity: 1; transform: scale(1); }
          50% { opacity: 0.4; transform: scale(1.4); }
        }
        .live-dot { animation: pulse-dot 1.8s ease-in-out infinite; }

        /* ── SCAN LINE ── */
        @keyframes scan {
          0% { top: 0%; }
          100% { top: 100%; }
        }
      `}</style>

      {/* ══════════════════════════════════════════════════════════════ */}
      {/* EN-TÊTE NOC                                                   */}
      {/* ══════════════════════════════════════════════════════════════ */}
      <div
        style={{
          marginBottom: 28,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 16,
          padding: "20px 24px",
          background: "linear-gradient(135deg, rgba(14,20,36,0.9) 0%, rgba(30,41,59,0.6) 100%)",
          border: `1px solid ${C.border}`,
          borderRadius: 16,
          backdropFilter: "blur(16px)",
          position: "relative",
          overflow: "hidden",
        }}
      >
        {/* Background grid lines */}
        <div style={{
          position: "absolute", inset: 0,
          backgroundImage: `linear-gradient(${C.border}22 1px, transparent 1px), linear-gradient(90deg, ${C.border}22 1px, transparent 1px)`,
          backgroundSize: "40px 40px",
          pointerEvents: "none",
        }} />

        <div style={{ display: "flex", alignItems: "center", gap: 20, position: "relative" }}>
          {/* Logo with glow */}
          <div style={{
            width: 64, height: 64, borderRadius: 14,
            background: `radial-gradient(circle, rgba(0,195,255,0.18) 0%, rgba(0,195,255,0.04) 70%)`,
            border: `1px solid rgba(56,189,248,0.3)`,
            display: "flex", alignItems: "center", justifyContent: "center",
            boxShadow: "0 0 24px rgba(56,189,248,0.2), inset 0 0 12px rgba(56,189,248,0.05)",
            overflow: "hidden", flexShrink: 0,
          }}>
            <Image
              src="/logo-srm.jpg"
              alt="SRM Logo"
              width={60}
              height={60}
              style={{ objectFit: "cover", borderRadius: 12 }}
              onError={(e) => {
                (e.target as HTMLImageElement).style.display = "none";
              }}
            />
            <RadarChartOutlined style={{ color: C.accent, fontSize: 28, display: "none" }} />
          </div>

          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 4 }}>
              <Title level={4} style={{ color: C.textPrimary, margin: 0, fontWeight: 700, letterSpacing: "-0.3px" }}>
                Centre de Pilotage Opérationnel
              </Title>
              <div style={{
                display: "flex", alignItems: "center", gap: 5,
                background: "rgba(34,197,94,0.12)", border: "1px solid rgba(34,197,94,0.3)",
                padding: "2px 8px", borderRadius: 6,
              }}>
                <div className="live-dot" style={{ width: 6, height: 6, borderRadius: "50%", background: C.success }} />
                <Text style={{ color: C.success, fontSize: 10, fontWeight: 700, letterSpacing: "0.8px" }}>EN DIRECT</Text>
              </div>
            </div>
            <Text style={{ color: C.textMuted, letterSpacing: "2px", fontSize: 10, textTransform: "uppercase", fontWeight: 600 }}>
              <AimOutlined style={{ marginRight: 6, color: C.accent }} />
              SRM Guelmim–Oued Noun · Network Operations Center
            </Text>
          </div>
        </div>

        <Space style={{ position: "relative" }}>
          <Text style={{ color: C.textMuted, fontSize: 12 }}>
            Synchro : 2 min
          </Text>
          <Button
            icon={<ReloadOutlined />}
            onClick={loadAllData}
            style={btnGhost}
          >
            Actualiser
          </Button>
        </Space>
      </div>

      {/* ══════════════════════════════════════════════════════════════ */}
      {/* KPI CARDS                                                     */}
      {/* ══════════════════════════════════════════════════════════════ */}
      <Row gutter={[20, 20]}>
        {[
          {
            title: "Disponibilité Matérielle",
            value: disponibilite,
            suffix: "%",
            icon: <SafetyCertificateOutlined />,
            color: C.success,
            progress: disponibilite,
          },
          {
            title: "Équipements en Panne",
            value: enPanne,
            suffix: "",
            icon: <AlertOutlined />,
            color: C.danger,
            progress: totalEquipements > 0 ? (enPanne / totalEquipements) * 100 : 0,
          },
          {
            title: "Tickets Actifs",
            value: activeTickets,
            suffix: "",
            icon: <ThunderboltOutlined />,
            color: C.warning,
            progress: Math.min(activeTickets * 5, 100),
          },
          {
            title: "Opérateurs Actifs",
            value: totalOperateurs,
            suffix: "",
            icon: <TeamOutlined />,
            color: C.info,
            progress: users.length > 0 ? (totalOperateurs / users.length) * 100 : 0,
          },
        ].map((item, i) => (
          <Col xs={24} sm={12} lg={6} key={i}>
            <Card bordered={false} className="noc-kpi">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 12 }}>
                <div
                  style={{
                    width: 44, height: 44, borderRadius: 10,
                    background: `${item.color}18`,
                    border: `1px solid ${item.color}33`,
                    display: "flex", alignItems: "center", justifyContent: "center",
                    boxShadow: `0 0 12px ${item.color}20`,
                  }}
                >
                  {React.cloneElement(item.icon as React.ReactElement, {
                    style: { fontSize: 20, color: item.color },
                  })}
                </div>
                <Text style={{ color: C.textMuted, fontSize: 11, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.5px" }}>
                  {item.title}
                </Text>
              </div>
              <Statistic
                value={item.value}
                suffix={item.suffix}
                valueStyle={{ color: C.textPrimary, fontWeight: 800, fontSize: 32, lineHeight: 1 }}
              />
              <Progress
                percent={Math.round(item.progress)}
                size="small"
                showInfo={false}
                strokeColor={{ "0%": item.color, "100%": `${item.color}88` }}
                trailColor={`${item.color}15`}
                style={{ marginTop: 12 }}
              />
            </Card>
          </Col>
        ))}
      </Row>

      {/* ══════════════════════════════════════════════════════════════ */}
      {/* BARRE ADMINISTRATION RAPIDE                                   */}
      {/* ══════════════════════════════════════════════════════════════ */}
      <Row gutter={[20, 20]} style={{ marginTop: 20 }}>
        <Col span={24}>
          <Card
            bordered={false}
            className="noc-glass"
            bodyStyle={{ padding: "14px 24px" }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
              <Space>
                <div style={{ width: 32, height: 32, borderRadius: 8, background: `${C.accent}18`, display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <SettingOutlined style={{ color: C.accent, fontSize: 16 }} />
                </div>
                <Text style={{ color: C.textPrimary, fontWeight: 700, fontSize: 14, letterSpacing: "0.3px" }}>
                  Administration Rapide
                </Text>
              </Space>

              <Space wrap size={8}>
                {/* Utilisateurs */}
                <Button.Group>
                  <Button
                    type="primary"
                    ghost
                    icon={<UserAddOutlined />}
                    onClick={() => openCreate("user")}
                    style={{ borderRadius: "8px 0 0 8px" }}
                  >
                    Nouvel Utilisateur
                  </Button>
                  <Button
                    type="primary"
                    ghost
                    icon={<TeamOutlined />}
                    onClick={() => openDrawer("users")}
                    style={{ borderRadius: "0 8px 8px 0" }}
                  >
                    Voir ({users.length})
                  </Button>
                </Button.Group>

                {/* Sites */}
                <Button.Group>
                  <Button
                    icon={<EnvironmentOutlined />}
                    onClick={() => openCreate("site")}
                    style={{ ...btnGhost, borderRadius: "8px 0 0 8px" }}
                  >
                    Nouveau Site
                  </Button>
                  <Button
                    icon={<BankOutlined />}
                    onClick={() => openDrawer("sites")}
                    style={{ ...btnGhost, borderRadius: "0 8px 8px 0" }}
                  >
                    Voir ({sites.length})
                  </Button>
                </Button.Group>

                {/* Équipements */}
                <Button.Group>
                  <Button
                    icon={<LaptopOutlined />}
                    onClick={() => openCreate("equipement")}
                    style={{ ...btnGhost, borderRadius: "8px 0 0 8px" }}
                  >
                    Nouvel Équipement
                  </Button>
                  <Button
                    icon={<DesktopOutlined />}
                    onClick={() => openDrawer("equipements")}
                    style={{ ...btnGhost, borderRadius: "0 8px 8px 0" }}
                  >
                    Voir ({equipements.length})
                  </Button>
                </Button.Group>
              </Space>
            </div>
          </Card>
        </Col>
      </Row>

      {/* ══════════════════════════════════════════════════════════════ */}
      {/* MINI-STATS                                                    */}
      {/* ══════════════════════════════════════════════════════════════ */}
      <Row gutter={[20, 20]} style={{ marginTop: 20 }}>
        {[
          {
            icon: <TeamOutlined />,
            label: "Utilisateurs",
            value: users.length,
            sub: `${users.filter((u) => u.actif).length} actifs`,
            color: C.info,
            onClick: () => openDrawer("users"),
          },
          {
            icon: <BankOutlined />,
            label: "Sites",
            value: sites.length,
            sub: `${sites.length} référencés`,
            color: C.success,
            onClick: () => openDrawer("sites"),
          },
          {
            icon: <DesktopOutlined />,
            label: "Équipements IT",
            value: equipements.length,
            sub: `${enPanne} hors-service`,
            color: enPanne > 0 ? C.danger : C.success,
            onClick: () => openDrawer("equipements"),
          },
        ].map((item, i) => (
          <Col xs={24} sm={8} key={i}>
            <Card
              bordered={false}
              className="noc-kpi"
              onClick={item.onClick}
              style={{ cursor: "pointer" }}
            >
              <Space>
                <Avatar
                  size={52}
                  style={{ background: `${item.color}18`, color: item.color, border: `1px solid ${item.color}33` }}
                  icon={item.icon}
                />
                <div>
                  <Text style={{ color: C.textSecondary, fontSize: 12, display: "block" }}>{item.label}</Text>
                  <Text style={{ color: C.textPrimary, fontSize: 30, fontWeight: 800, lineHeight: 1.1, display: "block" }}>
                    {item.value}
                  </Text>
                  <Text style={{ color: C.textMuted, fontSize: 12 }}>{item.sub}</Text>
                </div>
              </Space>
            </Card>
          </Col>
        ))}
      </Row>

      {/* ══════════════════════════════════════════════════════════════ */}
      {/* GRAPHIQUES                                                    */}
      {/* ══════════════════════════════════════════════════════════════ */}
      <Row gutter={[20, 20]} style={{ marginTop: 20 }}>
        {/* AREA CHART */}
        <Col xs={24} lg={15}>
          <Card
            title={
              <Space>
                <ThunderboltOutlined style={{ color: C.warning }} />
                <span>Distribution des Alertes par Priorité</span>
              </Space>
            }
            className="noc-glass"
            bordered={false}
          >
            <div style={{ height: 280 }}>
              {priorityData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={priorityData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                    <defs>
                      {AREA_COLORS.map((color, i) => (
                        <linearGradient key={i} id={`grad${i}`} x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor={color} stopOpacity={0.25} />
                          <stop offset="95%" stopColor={color} stopOpacity={0} />
                        </linearGradient>
                      ))}
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke={`${C.border}88`} vertical={false} />
                    <XAxis dataKey="priorite" stroke={C.textMuted} tick={{ fill: C.textMuted, fontSize: 11 }} />
                    <YAxis stroke={C.textMuted} tick={{ fill: C.textMuted, fontSize: 11 }} />
                    <RechartsTooltip
                      contentStyle={{
                        backgroundColor: C.card,
                        border: `1px solid ${C.border}`,
                        borderRadius: 10,
                        color: C.textPrimary,
                        fontSize: 12,
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="_count.idTicket"
                      name="Tickets"
                      stroke={C.accent}
                      fill="url(#grad0)"
                      strokeWidth={2.5}
                      dot={{ fill: C.accent, strokeWidth: 0, r: 4 }}
                      activeDot={{ fill: C.textPrimary, r: 5, strokeWidth: 2, stroke: C.accent }}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              ) : (
                <div style={{ height: "100%", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <Text style={{ color: C.textMuted }}>Aucune donnée de priorité disponible</Text>
                </div>
              )}
            </div>
          </Card>
        </Col>

        {/* PIE CHART */}
        <Col xs={24} lg={9}>
          <Card
            title={
              <Space>
                <SafetyCertificateOutlined style={{ color: C.success }} />
                <span>Santé des Actifs IT</span>
              </Space>
            }
            className="noc-glass"
            bordered={false}
          >
            <div style={{ height: 280 }}>
              {pieData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={pieData}
                      innerRadius={60}
                      outerRadius={90}
                      paddingAngle={4}
                      dataKey="value"
                      strokeWidth={0}
                    >
                      {pieData.map((_, index) => (
                        <Cell key={index} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <RechartsTooltip
                      contentStyle={{
                        backgroundColor: C.card,
                        border: `1px solid ${C.border}`,
                        borderRadius: 10,
                        color: C.textPrimary,
                        fontSize: 12,
                      }}
                    />
                    <Legend
                      iconType="circle"
                      iconSize={8}
                      formatter={(value) => (
                        <Text style={{ color: C.textSecondary, fontSize: 12 }}>{value}</Text>
                      )}
                    />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <div style={{ height: "100%", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <Text style={{ color: C.textMuted }}>Aucun équipement enregistré</Text>
                </div>
              )}
            </div>
          </Card>
        </Col>
      </Row>

      {/* ══════════════════════════════════════════════════════════════ */}
      {/* JOURNAL D'ACTIVITÉ                                           */}
      {/* ══════════════════════════════════════════════════════════════ */}
      <Row gutter={[20, 20]} style={{ marginTop: 20 }}>
        <Col span={24}>
          <Card
            title={
              <Space>
                <HistoryOutlined style={{ color: C.accent }} />
                <span>Flux de Surveillance — Journal d'Activité</span>
                <div className="live-dot" style={{ width: 7, height: 7, borderRadius: "50%", background: C.success }} />
              </Space>
            }
            className="noc-glass"
            bordered={false}
          >
            <List
              itemLayout="horizontal"
              dataSource={stats?.recentActivity || []}
              locale={{
                emptyText: (
                  <div style={{ padding: "32px 0", textAlign: "center" }}>
                    <HistoryOutlined style={{ fontSize: 28, color: C.textMuted, display: "block", marginBottom: 8 }} />
                    <Text style={{ color: C.textMuted, fontSize: 13 }}>Aucune activité récente</Text>
                  </div>
                ),
              }}
              renderItem={(log: any) => (
                <List.Item
                  style={{ borderBottom: `1px solid ${C.border}`, padding: "12px 0" }}
                  extra={
                    <Text style={{ color: C.accent, fontSize: 12, fontFamily: "monospace" }}>
                      {log.source || "SYSTÈME"}
                    </Text>
                  }
                >
                  <List.Item.Meta
                    avatar={
                      <Avatar
                        size={36}
                        icon={<HistoryOutlined />}
                        style={{
                          background: `${C.accent}18`,
                          color: C.accent,
                          border: `1px solid ${C.accent}33`,
                        }}
                      />
                    }
                    title={
                      <Text style={{ color: C.textPrimary, fontWeight: 600, fontSize: 13 }}>
                        {log.action || "Changement d'état"} : {log.equipement?.nomReseau || log.entite || "—"}
                      </Text>
                    }
                    description={
                      <Space size={6} wrap>
                        {log.ancienEtat && (
                          <>
                            <Tag style={{ background: "#1e293b", borderColor: C.borderSub, color: C.textSecondary, fontSize: 11 }}>
                              {log.ancienEtat}
                            </Tag>
                            <Text style={{ color: C.textMuted }}>→</Text>
                            <Tag color={log.nouvelEtat === "EN_SERVICE" ? "green" : "red"} style={{ fontSize: 11 }}>
                              {log.nouvelEtat}
                            </Tag>
                          </>
                        )}
                        {log.details && (
                          <Text style={{ color: C.textMuted, fontSize: 11 }}>
                            {typeof log.details === "string" ? log.details.substring(0, 80) : ""}
                          </Text>
                        )}
                        <Text style={{ color: C.textMuted, fontSize: 11 }}>
                          {log.dateAction ? new Date(log.dateAction).toLocaleString("fr-MA") : ""}
                        </Text>
                      </Space>
                    }
                  />
                </List.Item>
              )}
            />
          </Card>
        </Col>
      </Row>

      {/* ══════════════════════════════════════════════════════════════ */}
      {/* DRAWER — EXPLORATEUR DE DONNÉES                              */}
      {/* ══════════════════════════════════════════════════════════════ */}
      <Drawer
        title={
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <Space>
              {drawerType === "users" && <TeamOutlined style={{ color: C.info }} />}
              {drawerType === "sites" && <BankOutlined style={{ color: C.success }} />}
              {drawerType === "equipements" && <DesktopOutlined style={{ color: C.warning }} />}
              <span style={{ color: C.textPrimary, fontWeight: 700 }}>
                {drawerType === "users" && "Gestion des Utilisateurs"}
                {drawerType === "sites" && "Gestion des Sites"}
                {drawerType === "equipements" && "Gestion des Équipements"}
              </span>
            </Space>
            <Button
              type="primary"
              size="small"
              icon={<PlusOutlined />}
              onClick={() => {
                setDrawerOpen(false);
                setTimeout(
                  () =>
                    openCreate(
                      drawerType === "users"
                        ? "user"
                        : drawerType === "sites"
                        ? "site"
                        : "equipement"
                    ),
                  150
                );
              }}
            >
              Nouveau
            </Button>
          </div>
        }
        placement="right"
        width="88%"
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        className="noc-drawer"
        closeIcon={<CloseOutlined style={{ color: C.textMuted }} />}
      >
        <Input
          prefix={<SearchOutlined style={{ color: C.textMuted }} />}
          placeholder="Rechercher…"
          value={drawerSearch}
          onChange={(e) => setDrawerSearch(e.target.value)}
          allowClear
          style={{ ...inputStyle, marginBottom: 16, borderRadius: 8 }}
        />

        {drawerType === "users" && (
          <Table
            dataSource={filteredUsers}
            columns={userColumns}
            rowKey="idUtilisateur"
            className="noc-table"
            pagination={{ pageSize: 10, size: "small" }}
            scroll={{ x: 820 }}
          />
        )}
        {drawerType === "sites" && (
          <Table
            dataSource={filteredSites}
            columns={siteColumns}
            rowKey="idSite"
            className="noc-table"
            pagination={{ pageSize: 10, size: "small" }}
            scroll={{ x: 700 }}
          />
        )}
        {drawerType === "equipements" && (
          <Table
            dataSource={filteredEquipements}
            columns={equipColumns}
            rowKey="idEquipement"
            className="noc-table"
            pagination={{ pageSize: 10, size: "small" }}
            scroll={{ x: 1000 }}
          />
        )}
      </Drawer>

      {/* ══════════════════════════════════════════════════════════════ */}
      {/* MODAL — FORMULAIRE DYNAMIQUE CRÉATION / ÉDITION              */}
      {/* ══════════════════════════════════════════════════════════════ */}
      <Modal
        title={
          <Space>
            {modalMode === "create" ? (
              <PlusOutlined style={{ color: C.accent }} />
            ) : (
              <EditOutlined style={{ color: C.warning }} />
            )}
            <span style={{ color: C.textPrimary, fontWeight: 700 }}>
              {modalMode === "create" ? "Créer" : "Modifier"} —{" "}
              {modalEntityType === "user"
                ? "Utilisateur"
                : modalEntityType === "site"
                ? "Site"
                : "Équipement"}
            </span>
          </Space>
        }
        open={modalOpen}
        onCancel={() => {
          setModalOpen(false);
          form.resetFields();
          setSelectedEquipType(null);
        }}
        onOk={handleSave}
        okText={
          submitting ? (
            <Space>
              <Spin size="small" />
              {modalMode === "create" ? "Création…" : "Enregistrement…"}
            </Space>
          ) : modalMode === "create" ? (
            "Créer"
          ) : (
            "Enregistrer"
          )
        }
        cancelText="Annuler"
        className="noc-modal"
        width={560}
        confirmLoading={submitting}
        destroyOnClose
      >
        <Form
          form={form}
          layout="vertical"
          requiredMark={false}
          style={{ marginTop: 12 }}
        >
          {/* ────────────────── FORMULAIRE UTILISATEUR ────────────────── */}
          {modalEntityType === "user" && (
            <>
              <Form.Item
                name="nomComplet"
                label="Nom Complet"
                rules={[{ required: true, message: "Champ requis" }]}
              >
                <Input prefix={<UserOutlined style={{ color: C.textMuted }} />} placeholder="Ahmed Yassine" style={inputStyle} />
              </Form.Item>

              <Form.Item
                name="email"
                label="Email Professionnel"
                rules={[{ required: true, type: "email", message: "Email invalide" }]}
              >
                <Input prefix={<GlobalOutlined style={{ color: C.textMuted }} />} placeholder="a.yassine@srm.ma" style={inputStyle} />
              </Form.Item>

              <Row gutter={12}>
                <Col span={12}>
                  <Form.Item
                    name="role"
                    label="Rôle Système"
                    rules={[{ required: true, message: "Requis" }]}
                  >
                    <Select placeholder="Sélectionner un rôle" style={{ width: "100%" }}>
                      <Option value="EMPLOYEE">Employé</Option>
                      <Option value="TECHNICIAN">Technicien</Option>
                      <Option value="PARK_RESPONSIBLE">Resp. Parc IT</Option>
                      <Option value="MANAGER">Manager</Option>
                      <Option value="ADMINISTRATOR">Administrateur</Option>
                    </Select>
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item name="telephone" label="Téléphone">
                    <Input placeholder="06 XX XX XX XX" style={inputStyle} />
                  </Form.Item>
                </Col>
              </Row>

              <Form.Item name="siteId" label="Site d'affectation">
                <Select placeholder="Sélectionner un site" allowClear style={{ width: "100%" }}>
                  {sites.map((s) => (
                    <Option key={s.idSite} value={s.idSite}>
                      {s.nom}
                    </Option>
                  ))}
                </Select>
              </Form.Item>

              {modalMode === "create" && (
                <Form.Item
                  name="motDePasseInitial"
                  label="Mot de passe initial"
                  rules={[{ required: true, min: 8, message: "8 caractères minimum" }]}
                >
                  <Input.Password
                    prefix={<LockOutlined style={{ color: C.textMuted }} />}
                    placeholder="Mot de passe sécurisé"
                    style={inputStyle}
                  />
                </Form.Item>
              )}
            </>
          )}

          {/* ────────────────── FORMULAIRE SITE ────────────────── */}
          {modalEntityType === "site" && (
            <>
              <Form.Item
                name="nom"
                label="Nom du Site"
                rules={[{ required: true, message: "Champ requis" }]}
              >
                <Input
                  prefix={<BankOutlined style={{ color: C.textMuted }} />}
                  placeholder="Ex : Agence Sidi Ifni Centre"
                  style={inputStyle}
                />
              </Form.Item>

              <Form.Item
                name="typeSite"
                label="Type de Site"
                rules={[{ required: true, message: "Requis" }]}
                initialValue="Agence"
              >
                <Select style={{ width: "100%" }}>
                  <Option value="Siège">Siège Régional</Option>
                  <Option value="Agence">Agence</Option>
                  <Option value="Bureau">Bureau Satellite</Option>
                  <Option value="Datacenter">Datacenter</Option>
                </Select>
              </Form.Item>

              <Row gutter={12}>
                <Col span={12}>
                  <Form.Item
                    name="latitude"
                    label="Latitude (GPS)"
                    rules={[{ required: true, message: "Requis" }]}
                  >
                    <Input
                      prefix={<AimOutlined style={{ color: C.textMuted }} />}
                      placeholder="28.9884"
                      style={inputStyle}
                    />
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item
                    name="longitude"
                    label="Longitude (GPS)"
                    rules={[{ required: true, message: "Requis" }]}
                  >
                    <Input
                      prefix={<AimOutlined style={{ color: C.textMuted }} />}
                      placeholder="-10.0573"
                      style={inputStyle}
                    />
                  </Form.Item>
                </Col>
              </Row>
            </>
          )}

          {/* ────────────────── FORMULAIRE ÉQUIPEMENT ────────────────── */}
          {modalEntityType === "equipement" && (
            <>
              <Row gutter={12}>
                <Col span={12}>
                  <Form.Item
                    name="codeInventaire"
                    label="Code Inventaire"
                    rules={[{ required: true, message: "Requis" }]}
                  >
                    <Input
                      placeholder="SRM-IT-001"
                      style={{ ...inputStyle, fontFamily: "monospace" }}
                    />
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item
                    name="type"
                    label="Type d'équipement"
                    rules={[{ required: true, message: "Requis" }]}
                  >
                    <Select
                      placeholder="Sélectionner"
                      onChange={(v: TypeEquipement) => {
                        setSelectedEquipType(v);
                        if (ipDisabledTypes.includes(v)) {
                          form.setFieldValue("adresseIP", undefined);
                        }
                      }}
                      style={{ width: "100%" }}
                    >
                      {(Object.keys(typeLabel) as TypeEquipement[]).map((t) => (
                        <Option key={t} value={t}>
                          <Space>
                            {typeIcon[t]}
                            {typeLabel[t]}
                          </Space>
                        </Option>
                      ))}
                    </Select>
                  </Form.Item>
                </Col>
              </Row>

              <Row gutter={12}>
                <Col span={12}>
                  <Form.Item
                    name="nomReseau"
                    label="Nom Réseau (Hostname)"
                    rules={[{ required: true, message: "Requis" }]}
                  >
                    <Input placeholder="DESKTOP-SRM-01" style={inputStyle} />
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item
                    name="adresseIP"
                    label="Adresse IP LAN"
                    rules={
                      selectedEquipType && !ipDisabledTypes.includes(selectedEquipType)
                        ? [{ required: true, message: "Requis" }]
                        : []
                    }
                  >
                    <Input
                      placeholder={ipDisabledTypes.includes(selectedEquipType as TypeEquipement) ? "Non applicable" : "10.0.x.x"}
                      disabled={
                        selectedEquipType
                          ? ipDisabledTypes.includes(selectedEquipType)
                          : false
                      }
                      style={{ ...inputStyle, fontFamily: "monospace" }}
                    />
                  </Form.Item>
                </Col>
              </Row>

              <Row gutter={12}>
                <Col span={12}>
                  <Form.Item name="marque" label="Marque">
                    <Select placeholder="Marque" allowClear style={{ width: "100%" }}>
                      {["Dell", "HP", "Lenovo", "Acer", "Asus", "Apple", "Cisco", "TP-Link", "Epson", "Brother", "Samsung", "Autre"].map((m) => (
                        <Option key={m} value={m}>{m}</Option>
                      ))}
                    </Select>
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item name="modele" label="Modèle">
                    <Input placeholder="OptiPlex 7090" style={inputStyle} />
                  </Form.Item>
                </Col>
              </Row>

              <Row gutter={12}>
                <Col span={12}>
                  <Form.Item
                    name="siteId"
                    label="Site d'affectation"
                    rules={[{ required: true, message: "Requis" }]}
                  >
                    <Select placeholder="Sélectionner" style={{ width: "100%" }}>
                      {sites.map((s) => (
                        <Option key={s.idSite} value={s.idSite}>{s.nom}</Option>
                      ))}
                    </Select>
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item
                    name="etat"
                    label="État"
                    initialValue="EN_SERVICE"
                  >
                    <Select style={{ width: "100%" }}>
                      {(Object.keys(etatLabel) as EtatEquipement[]).map((e) => (
                        <Option key={e} value={e}>
                          <Space>
                            <span style={{ color: etatColor[e] === "default" ? C.textMuted : etatColor[e] }}>●</span>
                            {etatLabel[e]}
                          </Space>
                        </Option>
                      ))}
                    </Select>
                  </Form.Item>
                </Col>
              </Row>

              <Form.Item name="numSerie" label="Numéro de Série">
                <Input placeholder="S/N constructeur" style={{ ...inputStyle, fontFamily: "monospace" }} />
              </Form.Item>

              {/* ── Champs spécifiques PC_FIXE ── */}
              {selectedEquipType === "PC_FIXE" && (
                <>
                  <Divider style={{ borderColor: C.borderSub }}>
                    <Text style={{ color: C.textSecondary, fontSize: 12, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.5px" }}>
                      <DesktopOutlined style={{ marginRight: 6 }} />
                      Spécifications Matérielles
                    </Text>
                  </Divider>

                  <Row gutter={12}>
                    <Col span={12}>
                      <Form.Item name="adresseMAC" label="Adresse MAC">
                        <Input
                          placeholder="AA:BB:CC:DD:EE:FF"
                          style={{ ...inputStyle, fontFamily: "monospace" }}
                        />
                      </Form.Item>
                    </Col>
                    <Col span={12}>
                      <Form.Item name="os" label="Système d'exploitation">
                        <Select placeholder="OS" allowClear style={{ width: "100%" }}>
                          <Option value="Windows 11 Pro">Windows 11 Pro</Option>
                          <Option value="Windows 10 Pro">Windows 10 Pro</Option>
                          <Option value="Ubuntu 22.04 LTS">Ubuntu 22.04 LTS</Option>
                          <Option value="Debian 12">Debian 12</Option>
                          <Option value="macOS Sonoma">macOS Sonoma</Option>
                        </Select>
                      </Form.Item>
                    </Col>
                  </Row>

                  <Row gutter={12}>
                    <Col span={8}>
                      <Form.Item name="processeur" label="Processeur (CPU)">
                        <Input placeholder="i5-12400" style={inputStyle} />
                      </Form.Item>
                    </Col>
                    <Col span={8}>
                      <Form.Item name="ram" label="RAM">
                        <Select placeholder="RAM" allowClear style={{ width: "100%" }}>
                          {["4 Go", "8 Go", "16 Go", "32 Go", "64 Go"].map((r) => (
                            <Option key={r} value={r}>{r}</Option>
                          ))}
                        </Select>
                      </Form.Item>
                    </Col>
                    <Col span={8}>
                      <Form.Item name="stockage" label="Stockage">
                        <Select placeholder="Stockage" allowClear style={{ width: "100%" }}>
                          {["256 Go SSD", "512 Go SSD", "1 To SSD", "1 To HDD", "2 To HDD"].map((s) => (
                            <Option key={s} value={s}>{s}</Option>
                          ))}
                        </Select>
                      </Form.Item>
                    </Col>
                  </Row>

                  <Form.Item name="utilisateurId" label="Assigné à l'utilisateur">
                    <Select
                      placeholder="Sélectionner un utilisateur (optionnel)"
                      allowClear
                      showSearch
                      filterOption={(input, option) =>
                        String(option?.children || "").toLowerCase().includes(input.toLowerCase())
                      }
                      style={{ width: "100%" }}
                    >
                      {users
                        .filter((u) => u.actif)
                        .map((u) => (
                          <Option key={u.idUtilisateur} value={u.idUtilisateur}>
                            {u.nomComplet} — {roleLabel[u.role]}
                          </Option>
                        ))}
                    </Select>
                  </Form.Item>
                </>
              )}
            </>
          )}
        </Form>
      </Modal>

      {/* ══════════════════════════════════════════════════════════════ */}
      {/* MODAL — VUE DÉTAIL                                           */}
      {/* ══════════════════════════════════════════════════════════════ */}
      <Modal
        title={
          <Space>
            <EyeOutlined style={{ color: C.accent }} />
            <span style={{ color: C.textPrimary, fontWeight: 700 }}>
              Détail —{" "}
              {viewRecord?.type === "user"
                ? "Utilisateur"
                : viewRecord?.type === "site"
                ? "Site"
                : "Équipement"}
            </span>
          </Space>
        }
        open={!!viewRecord}
        onCancel={() => setViewRecord(null)}
        footer={[
          <Button
            key="edit"
            type="primary"
            ghost
            icon={<EditOutlined />}
            onClick={() => {
              const t = viewRecord!.type as "user" | "site" | "equipement";
              setViewRecord(null);
              setTimeout(() => openEdit(t, viewRecord!.data), 150);
            }}
          >
            Modifier
          </Button>,
          <Button key="close" onClick={() => setViewRecord(null)} style={btnGhost}>
            Fermer
          </Button>,
        ]}
        className="noc-modal"
        width={500}
      >
        {viewRecord && (
          <div style={{ marginTop: 12 }}>
            {Object.entries(viewRecord.data)
              .filter(([k]) => !["id", "motDePasseHash"].includes(k))
              .map(([key, val]) => (
                <div
                  key={key}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "flex-start",
                    padding: "10px 0",
                    borderBottom: `1px solid ${C.border}`,
                    gap: 12,
                  }}
                >
                  <Text style={{ color: C.textMuted, fontSize: 12, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.4px", flexShrink: 0 }}>
                    {key.replace(/([A-Z])/g, " $1").trim()}
                  </Text>
                  <Text
                    style={{
                      color: C.textPrimary,
                      fontWeight: 500,
                      fontFamily: typeof val === "string" && (val.includes(".") && val.split(".").length === 4) ? "monospace" : "inherit",
                      textAlign: "right",
                      fontSize: 13,
                      wordBreak: "break-all",
                    }}
                  >
                    {val === null || val === undefined
                      ? "—"
                      : typeof val === "boolean"
                      ? val
                        ? "Oui"
                        : "Non"
                      : typeof val === "object"
                      ? JSON.stringify(val)
                      : String(val)}
                  </Text>
                </div>
              ))}
          </div>
        )}
      </Modal>
    </AppLayout>
  );
}