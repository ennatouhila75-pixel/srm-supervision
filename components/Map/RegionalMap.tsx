"use client";

import React, { useState, useEffect, useRef } from 'react';
import { MapContainer, TileLayer, Marker, Polyline, ZoomControl, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { 
  Typography, Tag, Card, Statistic, Row, Col, Badge, 
  Segmented, Drawer, Progress, Timeline, Button, Spin, Space, 
  Modal, Input, Tooltip
} from 'antd';
import { 
  DesktopOutlined, WarningOutlined, CheckCircleOutlined, 
  ThunderboltOutlined, EnvironmentOutlined, DatabaseOutlined,
  HddOutlined, PrinterOutlined, LaptopOutlined, CloseCircleOutlined,
  WifiOutlined, SearchOutlined, CloseOutlined, FilterOutlined,
  ReloadOutlined, ExportOutlined, EyeOutlined, GlobalOutlined,
  SafetyOutlined, BranchesOutlined, CloudServerOutlined
} from '@ant-design/icons';

const { Text, Title } = Typography;

type Status = 'ok' | 'warning' | 'error';

interface Site {
  id: string;
  name: string;
  type: 'Siège' | 'Agence' | string;
  coords: [number, number] | null;
  status: Status;
  ticketCount: number; // <-- AJOUT : Stockage du nombre de tickets
  stats: { total: number; online: number; offline: number };
  network: { ipRange: string; bandwidth: string; latency: number; uptime: number };
  logs: { time: string; msg: string; type: 'success' | 'danger' | 'warning' }[];
}

interface Machine {
  key: string | number;
  name: string;
  type: string;
  ip: string;
  hardware: string;
  status: string;
  mac?: string;
  serial?: string;
  site?: string;
  etat?: string;
}

const HQ_COORDS: [number, number] = [28.98696, -10.05738]; 

// ─── MARKER ICONS ─────────────────────────────────────────────────────────────
const createNodeIcon = (status: Status, isSelected: boolean, isHQ: boolean) => {
  const colors = { ok: '#00e5a0', warning: '#ffb347', error: '#ff4560' };
  const color = colors[status] || '#00b4ff';
  const size = isHQ ? 30 : (isSelected ? 22 : 14);
  const pulse = isSelected || isHQ;

  const pulseRing = pulse ? `
    <div style="
      position:absolute; top:50%; left:50%;
      transform:translate(-50%,-50%);
      width:${size * 2.5}px; height:${size * 2.5}px;
      border-radius:50%;
      border:1.5px solid ${color};
      animation: nodeRing 2s ease-out infinite;
      opacity:0;
    "></div>` : '';

  const innerShape = isHQ
    ? `<div style="width:100%;height:100%;background:${color};border-radius:6px;border:2px solid rgba(255,255,255,0.9);box-shadow:0 0 20px ${color},0 0 40px ${color}55;"></div>`
    : `<div style="width:100%;height:100%;background:${color};border-radius:50%;border:2px solid rgba(255,255,255,0.85);box-shadow:0 0 12px ${color};"></div>`;

  return L.divIcon({
    className: 'clear-icon',
    html: `<div style="position:relative;width:${size}px;height:${size}px;">${pulseRing}${innerShape}</div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });
};

// ─── MAP CAMERA ───────────────────────────────────────────────────────────────
function MapController({ coords, zoom }: { coords: [number, number] | null; zoom: number }) {
  const map = useMap();
  useEffect(() => {
    if (coords && !isNaN(coords[0]) && !isNaN(coords[1])) {
      map.flyTo(coords, zoom, { duration: 1.5, easeLinearity: 0.25 });
    }
  }, [coords, zoom, map]);
  return null;
}

// ─── TYPE CONFIG ──────────────────────────────────────────────────────────────
const TYPE_CONFIG: Record<string, { icon: React.ReactNode; color: string; bg: string; label: string }> = {
  PC_FIXE:            { icon: <LaptopOutlined />,     color: '#00b4ff', bg: 'rgba(0,180,255,0.12)',   label: 'PC Fixe' },
  SERVEUR:            { icon: <CloudServerOutlined />, color: '#a855f7', bg: 'rgba(168,85,247,0.12)', label: 'Serveur' },
  ROUTEUR:            { icon: <BranchesOutlined />,   color: '#00e5a0', bg: 'rgba(0,229,160,0.12)',   label: 'Routeur' },
  SWITCH:             { icon: <WifiOutlined />,        color: '#06b6d4', bg: 'rgba(6,182,212,0.12)',   label: 'Switch' },
  IMPRIMANTE_LOCALE:  { icon: <PrinterOutlined />,     color: '#f59e0b', bg: 'rgba(245,158,11,0.12)', label: 'Imprimante Locale' },
  IMPRIMANTE_RESEAU:  { icon: <PrinterOutlined />,     color: '#ff7c43', bg: 'rgba(255,124,67,0.12)', label: 'Imprimante Réseau' },
  AUTRE:              { icon: <HddOutlined />,         color: '#94a3b8', bg: 'rgba(148,163,184,0.12)', label: 'Autre' },
};

function getTypeConfig(type: string) {
  return TYPE_CONFIG[type?.toUpperCase()] ?? TYPE_CONFIG['AUTRE'];
}

// ─── MACHINE CARD ─────────────────────────────────────────────────────────────
function MachineCard({ machine, index }: { machine: Machine; index: number }) {
  const [expanded, setExpanded] = useState(false);
  const cfg = getTypeConfig(machine.type);
  const isOnline = machine.status === 'En Ligne';

  return (
    <div
      style={{
        background: 'linear-gradient(135deg, rgba(15,23,42,0.95) 0%, rgba(20,30,55,0.95) 100%)',
        border: `1px solid ${expanded ? cfg.color + '55' : 'rgba(255,255,255,0.06)'}`,
        borderRadius: 14,
        padding: '16px 20px',
        cursor: 'pointer',
        transition: 'all 0.3s cubic-bezier(0.4,0,0.2,1)',
        transform: expanded ? 'translateY(-2px)' : 'none',
        boxShadow: expanded ? `0 8px 32px ${cfg.color}22` : '0 2px 8px rgba(0,0,0,0.3)',
        animation: `fadeSlideIn 0.4s ease both`,
        animationDelay: `${index * 40}ms`,
        position: 'relative',
        overflow: 'hidden',
      }}
      onClick={() => setExpanded(!expanded)}
    >
      <div style={{
        position: 'absolute', top: 0, left: 0, right: 0, height: 2,
        background: `linear-gradient(90deg, transparent, ${cfg.color}, transparent)`,
        opacity: expanded ? 1 : 0,
        transition: 'opacity 0.3s',
      }} />

      <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
        <div style={{
          width: 44, height: 44, borderRadius: 10, flexShrink: 0,
          background: cfg.bg, border: `1px solid ${cfg.color}33`,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontSize: 18, color: cfg.color,
        }}>
          {cfg.icon}
        </div>

        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{
            color: '#f1f5f9', fontFamily: "'JetBrains Mono', 'Fira Code', monospace",
            fontSize: 13, fontWeight: 600, letterSpacing: '0.5px',
            overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
          }}>
            {machine.name}
          </div>
          <div style={{ marginTop: 3, display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span style={{
              fontSize: 11, color: cfg.color, background: cfg.bg,
              padding: '1px 8px', borderRadius: 4, letterSpacing: '0.3px', fontWeight: 500,
            }}>
              {cfg.label}
            </span>
            {machine.hardware && machine.hardware !== 'N/A' && (
              <span style={{ fontSize: 11, color: '#64748b' }}>{machine.hardware}</span>
            )}
          </div>
        </div>

        <div style={{ textAlign: 'right', flexShrink: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, justifyContent: 'flex-end', marginBottom: 4 }}>
            <div style={{
              width: 7, height: 7, borderRadius: '50%',
              background: isOnline ? '#00e5a0' : '#ff4560',
              boxShadow: isOnline ? '0 0 8px #00e5a0' : '0 0 8px #ff4560',
              animation: isOnline ? 'statusPulse 2s ease-in-out infinite' : 'none',
            }} />
            <span style={{
              fontSize: 11, fontWeight: 600,
              color: isOnline ? '#00e5a0' : '#ff4560',
              letterSpacing: '0.5px', textTransform: 'uppercase',
            }}>
              {machine.status}
            </span>
          </div>
          <code style={{
            fontSize: 11, color: '#00b4ff', background: 'rgba(0,180,255,0.08)',
            padding: '2px 6px', borderRadius: 4, letterSpacing: '0.3px',
          }}>
            {machine.ip || '—'}
          </code>
        </div>
      </div>

      {expanded && (
        <div style={{
          marginTop: 16, paddingTop: 16,
          borderTop: '1px solid rgba(255,255,255,0.06)',
          display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px 24px',
          animation: 'fadeSlideIn 0.25s ease both',
        }}>
          {[
            { label: 'Adresse IP', value: machine.ip || '—', mono: true },
            { label: 'Adresse MAC', value: machine.mac || '—', mono: true },
            { label: 'Matériel', value: machine.hardware || '—', mono: false },
            { label: 'N° Série', value: machine.serial || '—', mono: true },
          ].map(({ label, value, mono }) => (
            <div key={label}>
              <div style={{ fontSize: 10, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.8px', marginBottom: 3 }}>{label}</div>
              <div style={{
                fontSize: 12, color: '#cbd5e1',
                fontFamily: mono ? "'JetBrains Mono', 'Fira Code', monospace" : 'inherit',
              }}>{value}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── MACHINES MODAL ───────────────────────────────────────────────────────────
function MachinesModal({
  visible, onClose, siteName, siteId, siteStatus
}: {
  visible: boolean; onClose: () => void;
  siteName: string; siteId: string; siteStatus: Status;
}) {
  const [machines, setMachines] = useState<Machine[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [activeFilter, setActiveFilter] = useState<string>('all');
  const [refreshing, setRefreshing] = useState(false);

  const fetchMachines = async (showRefreshSpin = false) => {
    if (!siteId) return;
    if (showRefreshSpin) setRefreshing(true);
    else setLoading(true);
    try {
      const res = await fetch(`/api/sites/${siteId}/machines`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();

      if (!Array.isArray(data)) {
        console.error('API did not return an array:', data);
        setMachines([]);
        return;
      }

      const formatted: Machine[] = data.map((m: any) => {
        const etatRaw: string = (m.etat ?? m.statut ?? '').toString().toUpperCase().trim();
        const isOnline = etatRaw === 'EN_SERVICE';
        const ip = m.adresseIp ?? m.adresseIP ?? m.adresselP ?? m.ip ?? '';
        const marque = (m.marque && m.marque !== 'NULL') ? m.marque : '';
        const modele = (m.modele && m.modele !== 'NULL') ? m.modele : '';
        const hardware = [marque, modele].filter(Boolean).join(' ') || 'N/A';

        return {
          key: m.idEquipement ?? m.id ?? Math.random(),
          name: m.nomReseau || m.codeInventaire || 'Hôte Inconnu',
          type: m.type || 'AUTRE',
          ip,
          mac: m.adresseMAC ?? m.adresseMac ?? '',
          serial: m.numSerie ?? '',
          hardware,
          status: isOnline ? 'En Ligne' : 'Hors Ligne',
          etat: etatRaw,
        };
      });

      setMachines(formatted);
    } catch (err) {
      console.error('Erreur fetchMachines:', err);
      setMachines([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    if (visible && siteId) { setSearch(''); setActiveFilter('all'); fetchMachines(); }
  }, [visible, siteId]);

  const online = machines.filter(m => m.status === 'En Ligne').length;
  const offline = machines.filter(m => m.status === 'Hors Ligne').length;
  const typeGroups = machines.reduce((acc, m) => {
    acc[m.type] = (acc[m.type] || 0) + 1; return acc;
  }, {} as Record<string, number>);

  const filtered = machines.filter(m => {
    const matchType = activeFilter === 'all' || m.type === activeFilter ||
      (activeFilter === 'online' && m.status === 'En Ligne') ||
      (activeFilter === 'offline' && m.status === 'Hors Ligne');
    const q = search.toLowerCase();
    const matchSearch = !q || m.name.toLowerCase().includes(q) || m.ip.toLowerCase().includes(q) || m.hardware.toLowerCase().includes(q);
    return matchType && matchSearch;
  });

  const statusColors: Record<Status, string> = { ok: '#00e5a0', warning: '#ffb347', error: '#ff4560' };
  const sColor = statusColors[siteStatus];

  const filterOptions = [
    { key: 'all', label: 'Tout', count: machines.length },
    { key: 'online', label: 'En Ligne', count: online },
    { key: 'offline', label: 'Hors Ligne', count: offline },
    ...Object.entries(typeGroups).map(([type, count]) => ({
      key: type, label: getTypeConfig(type).label, count
    }))
  ];

  return (
    <Modal
      open={visible}
      onCancel={onClose}
      footer={null}
      width={900}
      destroyOnHidden
      closable={false}
      styles={{
        content: {
          background: '#080e1a',
          border: '1px solid rgba(255,255,255,0.08)',
          borderRadius: 20,
          padding: 0,
          overflow: 'hidden',
          boxShadow: `0 0 0 1px ${sColor}22, 0 40px 80px rgba(0,0,0,0.8)`,
        },
        mask: { backdropFilter: 'blur(8px)', background: 'rgba(0,0,0,0.75)' },
      }}
    >
      <style>{`
        @keyframes fadeSlideIn { from { opacity:0; transform:translateY(8px); } to { opacity:1; transform:none; } }
        @keyframes statusPulse { 0%,100% { opacity:1; } 50% { opacity:0.4; } }
        @keyframes nodeRing { 0% { transform:translate(-50%,-50%) scale(0.5); opacity:0.8; } 100% { transform:translate(-50%,-50%) scale(2.5); opacity:0; } }
        @keyframes spin { to { transform: rotate(360deg); } }
        .machine-scroll::-webkit-scrollbar { width: 4px; }
        .machine-scroll::-webkit-scrollbar-track { background: transparent; }
        .machine-scroll::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.1); border-radius: 2px; }
        .filter-chip:hover { border-color: rgba(255,255,255,0.2) !important; background: rgba(255,255,255,0.05) !important; }
        .search-dark .ant-input { background: transparent !important; color: #e2e8f0 !important; border: none !important; box-shadow: none !important; }
        .search-dark .ant-input-affix-wrapper { background: rgba(255,255,255,0.04) !important; border: 1px solid rgba(255,255,255,0.1) !important; border-radius: 10px !important; }
        .search-dark .ant-input-affix-wrapper:focus-within { border-color: rgba(0,180,255,0.5) !important; background: rgba(0,180,255,0.04) !important; }
        .search-dark .ant-input::placeholder { color: #475569 !important; }
      `}</style>

      <div style={{
        padding: '28px 32px 0',
        background: `linear-gradient(180deg, ${sColor}08 0%, transparent 100%)`,
        borderBottom: '1px solid rgba(255,255,255,0.06)',
        paddingBottom: 24,
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
              <div style={{
                width: 8, height: 8, borderRadius: '50%',
                background: sColor, boxShadow: `0 0 10px ${sColor}`,
              }} />
              <span style={{ fontSize: 11, color: sColor, fontWeight: 600, letterSpacing: '1px', textTransform: 'uppercase' }}>
                Inventaire Site · {siteName}
              </span>
            </div>

            <h2 style={{
              margin: 0, color: '#f1f5f9',
              fontSize: 22, fontWeight: 700,
              fontFamily: "'JetBrains Mono', 'Fira Code', monospace",
              letterSpacing: '-0.5px',
            }}>
              Parc Informatique
              <span style={{ color: sColor, marginLeft: 8 }}>_</span>
            </h2>

            <div style={{ display: 'flex', gap: 20, marginTop: 16 }}>
              {[
                { label: 'Total', value: machines.length, color: '#94a3b8' },
                { label: 'En Ligne', value: online, color: '#00e5a0' },
                { label: 'Hors Ligne', value: offline, color: '#ff4560' },
              ].map(s => (
                <div key={s.label} style={{ display: 'flex', alignItems: 'baseline', gap: 6 }}>
                  <span style={{ fontSize: 24, fontWeight: 800, color: s.color, fontFamily: "'JetBrains Mono', monospace", lineHeight: 1 }}>
                    {s.value}
                  </span>
                  <span style={{ fontSize: 11, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.5px' }}>{s.label}</span>
                </div>
              ))}
            </div>
          </div>

          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <Tooltip title="Actualiser">
              <button
                onClick={() => fetchMachines(true)}
                style={{
                  width: 36, height: 36, borderRadius: 8,
                  background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)',
                  color: '#94a3b8', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: 15, transition: 'all 0.2s',
                }}
              >
                <ReloadOutlined style={{ animation: refreshing ? 'spin 1s linear infinite' : 'none' }} />
              </button>
            </Tooltip>
            <button
              onClick={onClose}
              style={{
                width: 36, height: 36, borderRadius: 8,
                background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)',
                color: '#94a3b8', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: 15, transition: 'all 0.2s',
              }}
            >
              <CloseOutlined />
            </button>
          </div>
        </div>

        <div style={{ marginTop: 20, display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ flex: 1, height: 4, background: 'rgba(255,255,255,0.06)', borderRadius: 2, overflow: 'hidden' }}>
            <div style={{
              height: '100%', borderRadius: 2,
              width: machines.length ? `${Math.round(online / machines.length * 100)}%` : '0%',
              background: `linear-gradient(90deg, ${sColor}, ${sColor}aa)`,
              transition: 'width 0.8s ease',
            }} />
          </div>
          <span style={{ fontSize: 11, color: '#64748b', whiteSpace: 'nowrap' }}>
            {machines.length ? Math.round(online / machines.length * 100) : 0}% opérationnel
          </span>
        </div>
      </div>

      <div style={{ padding: '16px 32px', display: 'flex', gap: 12, alignItems: 'center', borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
        <Input
          className="search-dark"
          prefix={<SearchOutlined style={{ color: '#475569' }} />}
          placeholder="Filtrer par nom, IP, matériel..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          style={{ maxWidth: 280 }}
        />
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {filterOptions.map(opt => (
            <button
              key={opt.key}
              className="filter-chip"
              onClick={() => setActiveFilter(opt.key)}
              style={{
                padding: '4px 12px', borderRadius: 20,
                background: activeFilter === opt.key ? (opt.key === 'offline' ? 'rgba(255,69,96,0.15)' : opt.key === 'online' ? 'rgba(0,229,160,0.15)' : 'rgba(0,180,255,0.15)') : 'transparent',
                border: `1px solid ${activeFilter === opt.key ? (opt.key === 'offline' ? '#ff456066' : opt.key === 'online' ? '#00e5a066' : '#00b4ff66') : 'rgba(255,255,255,0.08)'}`,
                color: activeFilter === opt.key ? (opt.key === 'offline' ? '#ff4560' : opt.key === 'online' ? '#00e5a0' : '#00b4ff') : '#64748b',
                cursor: 'pointer', fontSize: 12, fontWeight: 500,
                transition: 'all 0.2s', whiteSpace: 'nowrap',
              }}
            >
              {opt.label}
              <span style={{
                marginLeft: 5, fontSize: 10,
                background: 'rgba(255,255,255,0.08)',
                padding: '0 5px', borderRadius: 8,
              }}>
                {opt.count}
              </span>
            </button>
          ))}
        </div>
      </div>

      <div
        className="machine-scroll"
        style={{ padding: '16px 32px 28px', maxHeight: 480, overflowY: 'auto' }}
      >
        {loading ? (
          <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: 200, gap: 12, color: '#475569' }}>
            <Spin size="large" />
            <span style={{ fontSize: 13 }}>Chargement du parc...</span>
          </div>
        ) : filtered.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '60px 0', color: '#334155' }}>
            <DatabaseOutlined style={{ fontSize: 40, marginBottom: 12, display: 'block' }} />
            <div style={{ fontSize: 14 }}>Aucun équipement trouvé</div>
            {search && <div style={{ fontSize: 12, marginTop: 4 }}>Essayez un autre terme de recherche</div>}
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {filtered.map((machine, i) => (
              <MachineCard key={machine.key} machine={machine} index={i} />
            ))}
          </div>
        )}
      </div>

      <div style={{
        padding: '12px 32px',
        borderTop: '1px solid rgba(255,255,255,0.04)',
        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
        background: 'rgba(0,0,0,0.2)',
      }}>
        <span style={{ fontSize: 11, color: '#334155' }}>
          <SafetyOutlined style={{ marginRight: 5 }} />
          SRM Network Operations Center · Données temps réel
        </span>
        <span style={{ fontSize: 11, color: '#334155', fontFamily: 'monospace' }}>
          {filtered.length} / {machines.length} équipements affichés
        </span>
      </div>
    </Modal>
  );
}

// ─── MAIN MAP COMPONENT ───────────────────────────────────────────────────────
export default function RegionalMap() {
  const [sites, setSites] = useState<Site[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeSite, setActiveSite] = useState<Site | null>(null);
  const [filter, setFilter] = useState<string>('all');
  const [mapCenter, setMapCenter] = useState<[number, number]>([28.98, -10.5]);
  const [mapZoom, setMapZoom] = useState(8);
  const [isMachineModalVisible, setIsMachineModalVisible] = useState(false);

  // Fetch sites
  useEffect(() => {
    const fetchMapData = async () => {
      try {
        const res = await fetch('/api/sites');
        const data = await res.json();
        if (!Array.isArray(data)) return;

        const formattedSites: Site[] = data.map((s: any) => {
          const lat = parseFloat(s.latitude);
          const lng = parseFloat(s.longitude);
          const isValidCoords = !isNaN(lat) && !isNaN(lng);

          // ─── LOGIQUE TICKETS ───
          // Remplacez `s.tickets` par le vrai nom de la propriété renvoyée par votre API
          const tickets = s.tickets || s.ticketCount || s.nombreTickets || 0; 

          let currentStatus: Status = 'ok';
          if (tickets >= 5) {
            currentStatus = 'error'; // Alerte critique (rouge)
          } else if (tickets > 0) {
            currentStatus = 'warning'; // Avertissement (orange)
          }

          return {
            id: s.idSite?.toString() || s.id?.toString() || Math.random().toString(),
            name: s.nom || 'Site Inconnu',
            type: s.typeSite || s.type || 'Agence',
            coords: isValidCoords ? [lat, lng] : null,
            
            status: currentStatus, // <-- Statut dynamique basé sur les tickets
            ticketCount: tickets,  // <-- Enregistrement du nombre de tickets

            stats: {
              total: s.totalEquipements || s.totalPC || 0,
              online: s.statistiques?.enService || s.statistiques?.enLigne || 0,
              offline: s.statistiques?.pannes || s.statistiques?.horsLigne || 0,
            },
            network: {
              ipRange: `10.0.${s.idSite || s.id || 1}.0/24`,
              bandwidth: s.typeSite === 'Siège' ? '1 Gbps' : '100 Mbps',
              latency: currentStatus === 'error' ? 999 : Math.floor(Math.random() * 20) + 10,
              uptime: currentStatus === 'error' ? 82.5 : 99.9,
            },
            logs: [{
              time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
              msg: currentStatus === 'error' ? `${tickets} tickets critiques en cours` : (currentStatus === 'warning' ? `${tickets} tickets signalés` : 'Fonctionnement normal'),
              type: currentStatus === 'error' ? 'danger' : (currentStatus === 'warning' ? 'warning' : 'success'),
            }],
          };
        });
        setSites(formattedSites);
      } catch (error) {
        console.error('Erreur de chargement de la carte', error);
      } finally {
        setLoading(false);
      }
    };
    fetchMapData();
    const interval = setInterval(fetchMapData, 30000);
    return () => clearInterval(interval);
  }, []);

  const filteredSites = sites.filter(site => {
    if (filter === 'critical') return site.status === 'error';
    if (filter === 'warning') return site.status === 'warning';
    return true;
  });

  const globalStats = sites.reduce(
    (acc, site) => ({ total: acc.total + site.stats.total, online: acc.online + site.stats.online, offline: acc.offline + site.stats.offline }),
    { total: 0, online: 0, offline: 0 }
  );

  if (loading) {
    return (
      <div style={{ height: '600px', display: 'flex', justifyContent: 'center', alignItems: 'center', flexDirection: 'column', gap: 16, background: '#080e1a', borderRadius: 12 }}>
        <Spin size="large" />
        <span style={{ color: '#475569', fontSize: 13 }}>Chargement de la topologie réseau...</span>
      </div>
    );
  }

  return (
    <div style={{ position: 'relative', width: '100%', height: 'calc(100vh - 100px)', minHeight: '600px', borderRadius: '12px', overflow: 'hidden' }}>
      <style>{`
        .leaflet-control-attribution { display: none !important; }
        .clear-icon { background: none; border: none; }
        .data-flow-ok { stroke-dasharray: 10 15; animation: dash-flow 2s linear infinite; }
        .data-flow-error { stroke-dasharray: 5 20; animation: dash-flow 8s linear infinite; opacity: 0.4; }
        @keyframes dash-flow { to { stroke-dashoffset: -50; } }
        @keyframes nodeRing { 0% { transform: translate(-50%,-50%) scale(0.5); opacity: 0.8; } 100% { transform: translate(-50%,-50%) scale(2.5); opacity: 0; } }
        .ant-drawer-content { background-color: #0a111f !important; }
        .ant-drawer-header { background-color: #0f172a !important; border-bottom: 1px solid #1e293b !important; }
        .ant-drawer-title, .ant-drawer-close { color: white !important; }
        .ant-timeline-item-content { color: #d9d9d9 !important; }
      `}</style>

      {/* Top filter bar */}
      <div style={{ position: 'absolute', top: 20, left: 20, zIndex: 1000 }}>
        <Card size="small" style={{ background: 'rgba(8,14,26,0.9)', backdropFilter: 'blur(12px)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 10 }}>
          <Segmented
            options={[
              { label: 'Vue Globale', value: 'all' },
              { label: <span style={{ color: '#ff4560' }}>Critiques</span>, value: 'critical' },
              { label: <span style={{ color: '#ffb347' }}>Avertissements</span>, value: 'warning' },
            ]}
            value={filter}
            onChange={val => { setFilter(val as string); setMapCenter([28.98, -10.5]); setMapZoom(8); setActiveSite(null); }}
          />
        </Card>
      </div>

      {/* Global stats */}
      <Card size="small" style={{ position: 'absolute', top: 20, right: 20, zIndex: 1000, width: 320, background: 'rgba(8,14,26,0.9)', backdropFilter: 'blur(12px)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 12 }}>
        <Title level={5} style={{ color: '#fff', margin: '0 0 14px', borderBottom: '1px solid #1e293b', paddingBottom: 8 }}>
          <DesktopOutlined style={{ color: '#00b4ff', marginRight: 8 }} /> État du Parc · SRM
        </Title>
        <Row gutter={16}>
          <Col span={8}><Statistic title={<span style={{ color: '#475569', fontSize: 11 }}>Total</span>} value={globalStats.total} styles={{ content: { color: '#fff', fontSize: 18 } }} /></Col>
          <Col span={8}><Statistic title={<span style={{ color: '#475569', fontSize: 11 }}>En Ligne</span>} value={globalStats.online} styles={{ content: { color: '#00e5a0', fontSize: 18 } }} /></Col>
          <Col span={8}><Statistic title={<span style={{ color: '#475569', fontSize: 11 }}>Pannes</span>} value={globalStats.offline} styles={{ content: { color: '#ff4560', fontSize: 18 } }} /></Col>
        </Row>
      </Card>

      {/* Map */}
      <MapContainer center={mapCenter} zoom={mapZoom} style={{ height: '100%', width: '100%', backgroundColor: '#080e1a' }} zoomControl={false}>
        <TileLayer url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png" />
        <ZoomControl position="bottomright" />
        <MapController coords={mapCenter} zoom={mapZoom} />

        {filteredSites.map(site => {
          if (site.type === 'Siège' || !site.coords) return null;
          const isError = site.status === 'error';
          return (
            <Polyline
              key={`line-${site.id}`}
              positions={[HQ_COORDS, site.coords]}
              color={isError ? '#ff4560' : '#00b4ff'}
              weight={isError ? 1 : 2}
              className={isError ? 'data-flow-error' : 'data-flow-ok'}
            />
          );
        })}

        {filteredSites.map(site => {
          if (!site.coords) return null;
          return (
            <Marker
              key={site.id}
              position={site.coords}
              icon={createNodeIcon(site.status, activeSite?.id === site.id, site.type === 'Siège')}
              eventHandlers={{
                click: () => {
                  setActiveSite(site);
                  if (site.coords) { setMapCenter(site.coords); setMapZoom(12); }
                },
              }}
            />
          );
        })}
      </MapContainer>

      {/* Drawer */}
      <Drawer
        title={
          <Space>
            <EnvironmentOutlined />
            <span style={{ color: '#fff', fontFamily: 'monospace', fontSize: 14 }}>{activeSite?.name}</span>
          </Space>
        }
        placement="right"
        onClose={() => { setActiveSite(null); setMapCenter([28.98, -10.5]); setMapZoom(8); }}
        open={!!activeSite}
        mask={false}
        size="default"
        extra={
          <Tag color={activeSite?.status === 'error' ? 'red' : activeSite?.status === 'warning' ? 'orange' : 'green'}>
            {activeSite?.status?.toUpperCase()}
          </Tag>
        }
      >
        {activeSite && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', height: '100%' }}>
            <Card size="small" style={{ background: '#111827', borderColor: '#1e293b' }}>
              <Text type="secondary" style={{ fontSize: 11 }}>Santé du Parc Informatique & Incidents</Text>
              
              {/* ─── NOUVEAU : Affichage des tickets ─── */}
              <div style={{ marginTop: 8, marginBottom: 12, padding: '8px 12px', background: 'rgba(255,255,255,0.05)', borderRadius: 8 }}>
                <Text style={{ color: 'white', fontSize: 13 }}>
                  Tickets ouverts : <span style={{ 
                    color: activeSite.status === 'error' ? '#ff4560' : activeSite.status === 'warning' ? '#ffb347' : '#00e5a0',
                    fontWeight: 'bold', fontSize: 16 
                  }}>{activeSite.ticketCount}</span>
                </Text>
              </div>

              <Progress
                percent={Math.round((activeSite.stats.online / (activeSite.stats.total || 1)) * 100)}
                status={activeSite.stats.offline > 0 ? 'exception' : 'active'}
                strokeColor={{ '0%': '#00b4ff', '100%': '#00e5a0' }}
              />
              <Row style={{ marginTop: 10 }}>
                <Col span={12}><Badge status="success" text={<Text style={{ color: 'white', fontSize: 12 }}>En Ligne: {activeSite.stats.online}</Text>} /></Col>
                <Col span={12}><Badge status="error" text={<Text style={{ color: 'white', fontSize: 12 }}>Hors Ligne: {activeSite.stats.offline}</Text>} /></Col>
              </Row>
            </Card>

            <Card size="small" style={{ background: '#111827', borderColor: '#1e293b' }}>
              <Text type="secondary" style={{ fontSize: 11 }}>Télémétrie Réseau <ThunderboltOutlined style={{ color: '#ffb347', marginLeft: 4 }} /></Text>
              <div style={{ marginTop: 12, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                {[
                  { label: 'Sous-réseau', value: activeSite.network.ipRange, color: '#00b4ff' },
                  { label: 'Bande Passante', value: activeSite.network.bandwidth, color: '#fff' },
                  { label: 'Latence', value: `${activeSite.network.latency} ms`, color: activeSite.network.latency > 100 ? '#ff4560' : '#00e5a0' },
                  { label: 'Uptime', value: `${activeSite.network.uptime}%`, color: '#fff' },
                ].map(({ label, value, color }) => (
                  <div key={label}>
                    <Text type="secondary" style={{ fontSize: 11 }}>{label}</Text><br />
                    <Text strong style={{ color, fontFamily: 'monospace', fontSize: 13 }}>{value}</Text>
                  </div>
                ))}
              </div>
            </Card>

            <div>
              <Text type="secondary" style={{ marginBottom: 12, display: 'block', fontSize: 11 }}>Journaux Système</Text>
              <Timeline
                items={activeSite.logs.map((log, i) => ({
                  key: i,
                  color: log.type === 'danger' ? 'red' : log.type === 'warning' ? 'orange' : 'green',
                  children: (
                    <>
                      <Text style={{ color: '#475569', fontSize: 11 }}>[{log.time}]</Text><br />
                      <span style={{ color: '#e2e8f0', fontSize: 12 }}>{log.msg}</span>
                    </>
                  ),
                }))}
              />
            </div>

            <Button
              type="primary"
              icon={<DatabaseOutlined />}
              block
              size="large"
              style={{
                marginTop: 'auto',
                height: 48,
                borderRadius: 10,
                background: 'linear-gradient(135deg, #00b4ff, #0070f3)',
                border: 'none',
                fontWeight: 600,
                letterSpacing: '0.5px',
                boxShadow: '0 4px 24px rgba(0,180,255,0.35)',
                transition: 'all 0.3s',
              }}
              onClick={() => setIsMachineModalVisible(true)}
            >
              Voir le matériel du parc
            </Button>
          </div>
        )}
      </Drawer>

      <MachinesModal
        visible={isMachineModalVisible}
        onClose={() => setIsMachineModalVisible(false)}
        siteName={activeSite?.name ?? ''}
        siteId={activeSite?.id ?? ''}
        siteStatus={activeSite?.status ?? 'ok'}
      />
    </div>
  );
}