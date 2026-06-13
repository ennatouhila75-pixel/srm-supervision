"use client";

import React, { useEffect, useState } from 'react';
import AppLayout from '@/components/Layout/AppLayout';
import { 
  Table, Tag, Button, Space, Card, Typography, message, 
  Drawer, Statistic, Row, Col, Badge, Divider, Tooltip, Empty 
} from 'antd';
import { 
  ToolOutlined, CheckCircleOutlined, UserAddOutlined, 
  WarningOutlined, ClockCircleOutlined, DesktopOutlined,
  FilterOutlined, SyncOutlined
} from '@ant-design/icons';

const { Title, Text } = Typography;

export default function ReclamationsProPage() {
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedTicket, setSelectedTicket] = useState<any>(null);

  const fetchTickets = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/reclamations');
      const data = await res.json();
      setTickets(data);
    } catch (err) {
      message.error("Erreur de connexion au serveur");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchTickets(); }, []);

  const handleAction = async (id: number, status: string) => {
    const res = await fetch('/api/reclamations', {
      method: 'PATCH',
      body: JSON.stringify({ id, statut: status })
    });
    if (res.ok) {
      message.success(`Action validée : ${status}`);
      fetchTickets();
      if(selectedTicket) setSelectedTicket(null);
    }
  };

  // Configuration des colonnes
  const columns = [
    {
      title: 'URGENCE',
      dataIndex: 'priorite',
      width: 120,
      render: (p: string) => (
        <div className={`priority-badge ${p.toLowerCase()}`}>
          {p.toUpperCase()}
        </div>
      ),
    },
    {
      title: 'DÉTAILS INCIDENT',
      key: 'details',
      render: (record: any) => (
        <div style={{ cursor: 'pointer' }} onClick={() => setSelectedTicket(record)}>
          <Text strong style={{ color: '#fff', fontSize: '15px' }}>{record.titre}</Text>
          <div style={{ marginTop: '4px' }}>
            <Tag icon={<DesktopOutlined />} color="blue">{record.pc?.nomMachine}</Tag>
            <Text type="secondary" style={{ fontSize: '12px' }}>{record.pc?.adresseIP}</Text>
          </div>
        </div>
      ),
    },
    {
      title: 'TEMPS ÉCOULÉ',
      dataIndex: 'dateCreation',
      render: (date: string) => (
        <Space style={{ color: '#94a3b8' }}>
          <ClockCircleOutlined />
          {new Date(date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
        </Space>
      ),
    },
    {
      title: 'TECHNICIEN',
      key: 'tech',
      render: (record: any) => (
        record.technicien ? (
          <Badge status="processing" text={<Text style={{ color: '#e2e8f0' }}>{record.technicien.nomComplet}</Text>} />
        ) : (
          <Tag color="default" style={{ borderStyle: 'dashed', background: 'transparent' }}>Non assigné</Tag>
        )
      ),
    },
    {
      title: 'STATUT',
      dataIndex: 'statut',
      render: (s: string) => {
        const colors: any = { Ouverte: 'magenta', Assignee: 'blue', EnCours: 'orange', Resolue: 'green', Cloturee: 'default' };
        return <Badge color={colors[s]} text={<span style={{ color: '#94a3b8' }}>{s.toUpperCase()}</span>} />;
      }
    },
    {
      title: 'ACTIONS',
      key: 'actions',
      align: 'right' as const,
      render: (record: any) => (
        <Space>
          {record.statut === 'Ouverte' && (
            <Tooltip title="S'assigner la tâche">
              <Button type="primary" ghost icon={<UserAddOutlined />} onClick={() => handleAction(record.idReclamation, 'Assignee')} />
            </Tooltip>
          )}
          {['Assignee', 'EnCours'].includes(record.statut) && (
            <Button type="primary" icon={<CheckCircleOutlined />} onClick={() => handleAction(record.idReclamation, 'Resolue')}>
              Résoudre
            </Button>
          )}
        </Space>
      ),
    },
  ];

  return (
    <AppLayout>
      <style>{`
        .glass-card { background: rgba(30, 41, 59, 0.7) !important; backdrop-filter: blur(12px); border: 1px solid #334155 !important; border-radius: 12px; }
        .ant-table { background: transparent !important; }
        .ant-table-thead > tr > th { background: #0f172a !important; color: #64748b !important; border-bottom: 1px solid #1e293b !important; text-transform: uppercase; font-size: 11px; letter-spacing: 1px; }
        .ant-table-tbody > tr > td { border-bottom: 1px solid #1e293b !important; padding: 16px !important; }
        .ant-table-tbody > tr:hover > td { background: rgba(30, 41, 59, 0.9) !important; }
        
        /* Badges de priorité Neon */
        .priority-badge { padding: 4px 10px; border-radius: 4px; font-weight: 800; font-size: 10px; text-align: center; border: 1px solid transparent; }
        .priority-badge.critique { color: #ff4d4f; border-color: #ff4d4f; box-shadow: 0 0 10px rgba(255, 77, 79, 0.3); animation: pulse 2s infinite; }
        .priority-badge.haute { color: #faad14; border-color: #faad14; }
        .priority-badge.moyenne { color: #1890ff; border-color: #1890ff; }
        
        @keyframes pulse { 0% { opacity: 1; } 50% { opacity: 0.6; } 100% { opacity: 1; } }
      `}</style>

      {/* --- HEADER STATS --- */}
      <Row gutter={20} style={{ marginBottom: 24 }}>
        <Col span={6}>
          <Card size="small" className="glass-card">
            <Statistic title={<span style={{color: '#64748b'}}>Total Incidents</span>} value={tickets.length} valueStyle={{color: '#fff'}} prefix={<WarningOutlined />} />
          </Card>
        </Col>
        <Col span={6}>
          <Card size="small" className="glass-card">
            <Statistic title={<span style={{color: '#64748b'}}>En Attente</span>} value={tickets.filter((t:any) => t.statut === 'Ouverte').length} valueStyle={{color: '#ff4d4f'}} />
          </Card>
        </Col>
        <Col span={6}>
          <Card size="small" className="glass-card">
            <Statistic title={<span style={{color: '#64748b'}}>En Résolution</span>} value={tickets.filter((t:any) => ['Assignee', 'EnCours'].includes(t.statut)).length} valueStyle={{color: '#1890ff'}} />
          </Card>
        </Col>
        <Col span={6}>
          <Card size="small" className="glass-card">
            <Statistic title={<span style={{color: '#64748b'}}>SLA Respecté</span>} value={98} suffix="%" valueStyle={{color: '#52c41a'}} />
          </Card>
        </Col>
      </Row>

      {/* --- MAIN TABLE --- */}
      <Card 
        className="glass-card" 
        title={<Title level={4} style={{color: '#fff', margin: 0}}>Console de Maintenance SRM</Title>}
        extra={<Button icon={<SyncOutlined />} onClick={fetchTickets} ghost>Actualiser</Button>}
      >
        <Table 
          columns={columns} 
          dataSource={tickets} 
          rowKey="idReclamation" 
          loading={loading}
          pagination={{ pageSize: 8 }}
          locale={{ emptyText: <Empty description={<span style={{color: '#64748b'}}>Aucun incident signalé</span>} /> }}
        />
      </Card>

      {/* --- QUICK VIEW DRAWER --- */}
      <Drawer
        title={<span style={{color: '#fff'}}>Détails de l'Intervention</span>}
        placement="right"
        width={450}
        onClose={() => setSelectedTicket(null)}
        open={!!selectedTicket}
        className="dark-drawer"
      >
        {selectedTicket && (
          <div style={{ color: '#fff' }}>
            <Tag color="red" style={{ marginBottom: 16 }}>{selectedTicket.priorite.toUpperCase()}</Tag>
            <Title level={3} style={{ color: '#fff', marginTop: 0 }}>{selectedTicket.titre}</Title>
            <Text style={{ color: '#94a3b8' }}>{selectedTicket.description}</Text>
            
            <Divider style={{ borderColor: '#334155' }} />
            
            <Title level={5} style={{ color: '#1890ff' }}><DesktopOutlined /> Actif Concerné</Title>
            <div style={{ background: '#0f172a', padding: 16, borderRadius: 8 }}>
              <Row gutter={[16, 16]}>
                <Col span={12}><Text type="secondary">Nom:</Text><br/><Text strong style={{color: '#fff'}}>{selectedTicket.pc?.nomMachine}</Text></Col>
                <Col span={12}><Text type="secondary">IP:</Text><br/><Text strong style={{color: '#fff'}}>{selectedTicket.pc?.adresseIP}</Text></Col>
                <Col span={12}><Text type="secondary">Marque:</Text><br/><Text strong style={{color: '#fff'}}>{selectedTicket.pc?.marque}</Text></Col>
                <Col span={12}><Text type="secondary">Site:</Text><br/><Text strong style={{color: '#fff'}}>{selectedTicket.pc?.site?.nom || 'N/A'}</Text></Col>
              </Row>
            </div>

            <Divider style={{ borderColor: '#334155' }} />
            
            <Title level={5} style={{ color: '#1890ff' }}><ClockCircleOutlined /> Historique</Title>
            <div style={{ paddingLeft: 10, borderLeft: '2px solid #1890ff' }}>
              <div style={{ marginBottom: 12 }}>
                <Text style={{ color: '#fff', fontSize: '12px' }}>Signalé par: <b>{selectedTicket.declareur?.nomComplet}</b></Text><br/>
                <Text type="secondary" style={{ fontSize: '10px' }}>{new Date(selectedTicket.dateCreation).toLocaleString()}</Text>
              </div>
            </div>

            <div style={{ marginTop: 40 }}>
              <Button type="primary" block size="large" onClick={() => handleAction(selectedTicket.idReclamation, 'Resolue')}>
                Valider la Résolution
              </Button>
            </div>
          </div>
        )}
      </Drawer>
    </AppLayout>
  );
}