"use client";

import React, { useState, useEffect } from 'react';
import Image from 'next/image';
import { 
  Layout, Menu, theme, ConfigProvider, Dropdown, Avatar, Badge, Space, Breadcrumb, Input, List, Typography, message, Modal 
} from 'antd';
import { 
  GlobalOutlined, 
  DesktopOutlined, 
  DashboardOutlined, 
  LogoutOutlined,
  UserOutlined,
  BellOutlined,
  SettingOutlined,
  SearchOutlined,
  WarningOutlined,
  CheckCircleOutlined,
  ExclamationCircleOutlined
} from '@ant-design/icons';
import { useRouter, usePathname } from 'next/navigation';

const { Header, Sider, Content } = Layout;
const { Text } = Typography;

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  const [currentTime, setCurrentTime] = useState<string>('');
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const router = useRouter();
  const pathname = usePathname();

  // --- ÉTATS DYNAMIQUES (Fonctionnalités) ---
  const [notifications, setNotifications] = useState([
    { id: 1, type: 'error', text: 'Perte de signal : Agence Assa', time: 'Il y a 2 min' },
    { id: 2, type: 'warning', text: 'Latence élevée : Sous-réseau Tan-Tan', time: 'Il y a 15 min' },
    { id: 3, type: 'success', text: 'Mise à jour firmware terminée', time: 'Il y a 1h' },
  ]);

  // --- HORLOGE TEMPS RÉEL ---
  useEffect(() => {
    const timer = setInterval(() => {
      const now = new Date();
      setCurrentTime(now.toLocaleTimeString('fr-FR', { hour: '2-digit', minute:'2-digit', second:'2-digit' }));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // --- LOGIQUE DE DÉCONNEXION (SÉCURITÉ) ---
  const handleLogout = () => {
    Modal.confirm({
      title: 'Confirmation de déconnexion',
      icon: <ExclamationCircleOutlined style={{ color: '#ff4d4f' }} />,
      content: 'Êtes-vous sûr de vouloir quitter le centre de pilotage ?',
      okText: 'Déconnexion',
      okType: 'danger',
      cancelText: 'Annuler',
      className: 'dark-modal',
      onOk: async () => {
        setIsLoggingOut(true);
        try {
          // Appel à l'API pour détruire le Cookie sécurisé
          await fetch('/api/auth/logout', { method: 'POST' });
          message.success("Session terminée avec succès.");
          router.push('/login');
        } catch (error) {
          message.error("Erreur lors de la déconnexion.");
          setIsLoggingOut(false);
        }
      }
    });
  };

  // --- GESTIONNAIRE DU MENU UTILISATEUR ---
  const handleUserMenuClick = ({ key }: { key: string }) => {
    if (key === 'profile') {
      message.info("Ouverture du profil de l'Administrateur...");
    } else if (key === 'settings') {
      message.info("Ouverture des préférences système...");
    } else if (key === 'logout') {
      handleLogout();
    }
  };

  const userMenuItems = [
    { key: 'profile', icon: <UserOutlined />, label: 'Mon Profil Professionnel' },
    { key: 'settings', icon: <SettingOutlined />, label: 'Préférences Système' },
    { type: 'divider' },
    { key: 'logout', icon: <LogoutOutlined style={{ color: '#ff4d4f' }} />, label: <span style={{ color: '#ff4d4f' }}>Déconnexion sécurisée</span> },
  ];

  // --- LOGIQUE DE RECHERCHE GLOBALE ---
  const handleSearch = (value: string) => {
    if (!value.trim()) return;
    message.loading({ content: `Recherche de "${value}" dans la base de données...`, key: 'search' });
    setTimeout(() => {
      message.warning({ content: `Aucun actif ou ticket trouvé pour "${value}".`, key: 'search', duration: 3 });
    }, 1500);
  };

  // --- MENU NOTIFICATIONS ACTIF ---
  const clearNotifications = () => {
    setNotifications([]);
    message.success("Toutes les alertes ont été marquées comme lues.");
  };

  const notificationMenu = (
    <div style={{ background: '#1e293b', border: '1px solid #334155', borderRadius: '8px', width: '320px', padding: '12px', boxShadow: '0 10px 25px rgba(0,0,0,0.5)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #334155', paddingBottom: '8px', marginBottom: '8px' }}>
        <Text style={{ color: '#f8fafc', fontWeight: 600 }}>Centre d'Alertes</Text>
        {notifications.length > 0 && (
          <a onClick={clearNotifications} style={{ color: '#1890ff', fontSize: '12px' }}>Tout marquer comme lu</a>
        )}
      </div>
      {notifications.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '20px 0', color: '#64748b' }}>Aucune alerte récente</div>
      ) : (
        <List
          itemLayout="horizontal"
          dataSource={notifications}
          renderItem={item => (
            <List.Item style={{ borderBottom: 'none', padding: '8px 0' }}>
              <List.Item.Meta
                avatar={
                  item.type === 'error' ? <Avatar style={{ background: '#ff4d4f22', color: '#ff4d4f' }} icon={<WarningOutlined />} /> :
                  item.type === 'warning' ? <Avatar style={{ background: '#faad1422', color: '#faad14' }} icon={<WarningOutlined />} /> :
                  <Avatar style={{ background: '#52c41a22', color: '#52c41a' }} icon={<CheckCircleOutlined />} />
                }
                title={<Text style={{ color: '#e2e8f0', fontSize: '13px' }}>{item.text}</Text>}
                description={<Text style={{ color: '#64748b', fontSize: '11px' }}>{item.time}</Text>}
              />
            </List.Item>
          )}
        />
      )}
    </div>
  );

  // --- NAVIGATION PRINCIPALE ---
  const navItems = [
    { key: '/admin', icon: <DashboardOutlined />, label: 'Pilotage & KPIs' },
    { key: '/map', icon: <GlobalOutlined />, label: 'Supervision Carte' },
  ];

  const getBreadcrumbName = () => {
    if (pathname.includes('/map')) return 'Supervision Carte Régionale';
    if (pathname.includes('/dashboard')) return 'Tableau de Bord Exécutif';
    if (pathname.includes('/inventory')) return 'Inventaire des Actifs IT';
    return 'Portail SRM';
  };

  return (
    <ConfigProvider
      theme={{
        algorithm: theme.darkAlgorithm,
        token: {
          colorPrimary: '#1890ff',
          colorBgBase: '#0b1120',
          colorBgContainer: '#1e293b',
          fontFamily: "'Inter', sans-serif",
        },
      }}
    >
      <Layout style={{ minHeight: '100vh', background: '#0b1120' }}>
        
        {/* --- BARRE LATÉRALE (SIDER) --- */}
        <Sider 
          collapsible 
          collapsed={collapsed} 
          onCollapse={(value) => setCollapsed(value)} 
          width={260}
          style={{ 
            background: '#0f172a',
            borderRight: '1px solid #1e293b',
            boxShadow: '4px 0 24px rgba(0,0,0,0.4)',
            zIndex: 100
          }}
        >
          {/* ── ZONE LOGO ULTRA PRO ── */}
          <div style={{ 
            height: 84,
            display: 'flex', 
            justifyContent: 'center',
            alignItems: 'center', 
            padding: collapsed ? '8px' : '12px 24px',
            borderBottom: '1px solid rgba(255, 255, 255, 0.05)',
            background: 'transparent',
            transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
            marginBottom: '16px'
          }}>
            <div style={{
              position: 'relative',
              display: 'flex',
              justifyContent: 'center',
              alignItems: 'center',
              background: collapsed ? 'transparent' : 'radial-gradient(circle at center, rgba(0, 195, 255, 0.08) 0%, rgba(0, 255, 170, 0.03) 60%, transparent 80%)',
              borderRadius: '12px',
              padding: collapsed ? '0' : '8px',
              width: '100%',
              height: '100%',
              transition: 'all 0.3s ease-in-out'
            }}>
              <Image 
                src="/logo-srm.png" 
                alt="SRM Guelmim Logo" 
                width={collapsed ? 40 : 160} 
                height={collapsed ? 40 : 55} 
                style={{ 
                  objectFit: 'contain',
                  filter: collapsed ? 'none' : 'drop-shadow(0px 4px 12px rgba(0, 195, 255, 0.25))',
                  transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)'
                }}
                priority 
              />
            </div>
          </div>
          
          <div style={{ padding: '0 8px' }}>
            <Menu
              theme="dark"
              selectedKeys={[pathname]}
              mode="inline"
              items={navItems}
              onClick={({ key }) => router.push(key)}
              style={{ background: 'transparent', border: 'none' }}
            />
          </div>
        </Sider>

        {/* --- ZONE PRINCIPALE --- */}
        <Layout style={{ background: 'transparent' }}>
          
          {/* ── HEADER GLASSMORPHISM ── */}
          <Header style={{ 
            padding: '0 32px', 
            background: 'rgba(15, 23, 42, 0.75)', 
            backdropFilter: 'blur(16px)',
            WebkitBackdropFilter: 'blur(16px)',
            borderBottom: '1px solid rgba(255,255,255,0.05)',
            display: 'flex', 
            justifyContent: 'space-between', 
            alignItems: 'center',
            position: 'sticky',
            top: 0,
            zIndex: 50,
            height: 72,
            lineHeight: '72px'
          }}>
            {/* Gauche : Fil d'Ariane */}
            <Space size="large" align="center">
              <Breadcrumb 
                items={[
                  { title: <Space><GlobalOutlined style={{ color: '#1890ff' }} /> <span style={{ color: '#94a3b8' }}>SRM/ITSM</span></Space> },
                  { title: <span style={{ color: '#f8fafc', fontWeight: 500 }}>{getBreadcrumbName()}</span> }
                ]}
              />
            </Space>

            {/* Centre : Recherche Globale Rapide ACTUELLE */}
            <div style={{ flex: 1, display: 'flex', justifyContent: 'center', padding: '0 40px' }}>
              <Input.Search 
                prefix={<SearchOutlined style={{ color: '#64748b' }} />} 
                placeholder="Rechercher une IP, un ticket, un actif..." 
                onSearch={handleSearch}
                style={{ maxWidth: '400px' }} 
                className="header-search"
                enterButton={false}
              />
            </div>

            {/* Droite : Horloge, Notifications, Profil */}
            <Space size={24} align="center">
              <div style={{ fontFamily: 'monospace', fontSize: '15px', color: '#1890ff', letterSpacing: '1px', background: '#0f172a', padding: '0 12px', borderRadius: '6px', border: '1px solid #1e293b', lineHeight: '32px', height: '32px' }}>
                {currentTime || '00:00:00'}
              </div>

              {/* Cloche de notifications avec Dropdown */}
<Dropdown 
  popupRender={() => notificationMenu} 
  trigger={['click']} 
  placement="bottomRight"
>
  <div style={{ display: 'inline-block', cursor: 'pointer' }}>
    <Badge 
      count={notifications.length} 
      size="small" 
      color="#ff4d4f" 
      style={{ boxShadow: '0 0 0 1px #141414' }}
    >
      <div style={{ 
        width: 40, 
        height: 40, 
        borderRadius: '50%', 
        background: 'rgba(255,255,255,0.05)',
        display: 'flex', 
        justifyContent: 'center', 
        alignItems: 'center', 
        transition: 'all 0.3s' 
      }}>
        <BellOutlined style={{ fontSize: '18px', color: 'white' }} />
      </div>
    </Badge>
  </div>
</Dropdown>

              {/* Menu Profil (Connecté à la logique) */}
              <Dropdown menu={{ items: userMenuItems as any, onClick: handleUserMenuClick }} trigger={['click']} placement="bottomRight">
                <div style={{ 
                  display: 'flex', alignItems: 'center', cursor: 'pointer', 
                  padding: '4px 12px 4px 4px', borderRadius: '24px', background: 'rgba(255,255,255,0.05)',
                  border: '1px solid rgba(255,255,255,0.1)', transition: 'all 0.2s'
                }} className="hover-border-blue">
                  <Avatar style={{ backgroundColor: '#1890ff' }} icon={<UserOutlined />} />
                  <div style={{ display: 'flex', flexDirection: 'column', marginLeft: 12, lineHeight: 1.2 }}>
                    <span style={{ color: '#fff', fontSize: '13px', fontWeight: 600 }}>Administrateur</span>
                    <span style={{ color: '#52c41a', fontSize: '11px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <div style={{ width: 6, height: 6, borderRadius: '50%', background: '#52c41a' }} /> En ligne
                    </span>
                  </div>
                </div>
              </Dropdown>
            </Space>
          </Header>
          
          {/* ── CONTENU DE LA PAGE ── */}
          <Content style={{ position: 'relative', display: 'flex', flexDirection: 'column' }}>
            <style>{`
              .hover-bg-light:hover { background: rgba(255,255,255,0.1) !important; }
              .hover-border-blue:hover { border-color: #1890ff !important; }
              /* Style spécifique pour Input.Search Ant Design en mode sombre */
              .header-search .ant-input-wrapper { background: rgba(30, 41, 59, 0.5); border-radius: 20px; overflow: hidden; border: 1px solid #334155; }
              .header-search:hover .ant-input-wrapper, .header-search:focus-within .ant-input-wrapper { border-color: #1890ff !important; background: rgba(30, 41, 59, 0.8) !important; }
              .header-search input { color: white !important; background: transparent !important; border: none !important; box-shadow: none !important; }
              .header-search input::placeholder { color: #64748b !important; }
              .header-search .ant-input-group-addon { display: none; } /* Cache le bouton de recherche par défaut d'AntD pour faire plus propre */
              /* Style pour le modal de déconnexion */
              .dark-modal .ant-modal-content { background-color: #1e293b !important; border: 1px solid #334155; }
              .dark-modal .ant-modal-confirm-title { color: #f8fafc !important; }
              .dark-modal .ant-modal-confirm-content { color: #94a3b8 !important; }
              .dark-modal .ant-btn-default { background: transparent; border-color: #475569; color: #f8fafc; }
            `}</style>
            
            <div style={{ flex: 1, padding: '24px', overflowY: 'auto' }}>
              {children}
            </div>
          </Content>
          
        </Layout>
      </Layout>
    </ConfigProvider>
  );
}