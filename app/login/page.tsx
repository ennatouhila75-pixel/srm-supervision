"use client";

import React, { useState } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation'; // Ajout du routeur Next.js
import { Form, Input, Button, Card, Typography, message, Divider } from 'antd';
import { UserOutlined, LockOutlined, LoginOutlined, SafetyCertificateOutlined } from '@ant-design/icons';

const { Text } = Typography;

export default function LoginPage() {
  const [loading, setLoading] = useState(false);
  const router = useRouter(); // Initialisation du routeur

 // La fonction qui appelle l'API d'authentification
  const onFinish = async (values: any) => {
    setLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: values.email, password: values.password }),
      });
      
      const data = await res.json();
      
      if (res.ok) {
        message.success({
          content: `Accès autorisé. Bienvenue ${data.user.nom}`,
          icon: <SafetyCertificateOutlined style={{ color: '#52c41a' }} />,
          duration: 3,
        });

        // 🛡️ SÉCURITÉ : On s'assure que le texte est bien en MAJUSCULES et sans espaces
        const userRole = String(data.user.role).toUpperCase().trim();
        
        // 🐛 DÉBOGAGE : Affiche le rôle exact dans la console (F12) pour vérifier
        console.log("Rôle détecté par le système :", userRole);

        // 🧠 ROUTAGE INTELLIGENT
        switch (userRole) {
          case 'EMPLOYEE':
            router.push('/employee');
            break;
          case 'TECHNICIAN':
            router.push('/technician');
            break;
          case 'PARK_RESPONSIBLE':
            router.push('/ParkResponsible');
            break;
          case 'MANAGER':
            router.push('/manager');
            break;
          case 'ADMINISTRATOR':
            router.push('/admin'); // Ou le nom du dossier admin
            break;
          default:
            console.warn("ATTENTION: Rôle non reconnu ->", userRole);
        }
  
        router.refresh();

      } else {
        message.error(data.error || "Identifiants incorrects");
      }
    } catch (error) {
      message.error("Impossible de joindre le serveur d'authentification");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-container">
      <style>{`
        /* Fond d'écran animé type "Cybersécurité / NOC" */
        .login-container {
          min-height: 100vh;
          display: flex;
          justify-content: center;
          align-items: center;
          background: radial-gradient(circle at 50% 50%, #0f172a 0%, #020617 100%);
          position: relative;
          overflow: hidden;
        }

        /* Effet de grille en arrière-plan */
        .login-container::before {
          content: '';
          position: absolute;
          width: 200%;
          height: 200%;
          background-image: 
            linear-gradient(rgba(24, 144, 255, 0.05) 1px, transparent 1px),
            linear-gradient(90deg, rgba(24, 144, 255, 0.05) 1px, transparent 1px);
          background-size: 40px 40px;
          transform: perspective(500px) rotateX(60deg) translateY(-100px) translateZ(-200px);
          animation: grid-move 20s linear infinite;
          z-index: 0;
        }

        @keyframes grid-move {
          0% { transform: perspective(500px) rotateX(60deg) translateY(0) translateZ(-200px); }
          100% { transform: perspective(500px) rotateX(60deg) translateY(40px) translateZ(-200px); }
        }

        /* La carte avec effet "Verre" (Glassmorphism) */
        .glass-login-card {
          width: 420px;
          background: rgba(30, 41, 59, 0.65) !important;
          backdrop-filter: blur(16px);
          -webkit-backdrop-filter: blur(16px);
          border: 1px solid rgba(255, 255, 255, 0.1) !important;
          border-radius: 16px;
          box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.7);
          z-index: 1;
        }

        /* Styles personnalisés pour les inputs sombres */
        .dark-input .ant-input-affix-wrapper {
          background-color: rgba(15, 23, 42, 0.8) !important;
          border-color: #334155 !important;
          padding: 10px 14px;
        }
        .dark-input .ant-input-affix-wrapper:hover, .dark-input .ant-input-affix-wrapper-focused {
          border-color: #1890ff !important;
          box-shadow: 0 0 0 2px rgba(24, 144, 255, 0.2) !important;
        }
        .dark-input input {
          background-color: transparent !important;
          color: #f8fafc !important;
        }
        .dark-input .ant-input-prefix {
          color: #64748b;
          margin-right: 10px;
        }
      `}</style>

<Card className="glass-login-card" variant="borderless">        
        {/* ── ZONE LOGO ULTRA PRO ── */}
        <div style={{ textAlign: 'center', marginBottom: 40 }}>
          <div style={{ 
            display: 'inline-block',
            position: 'relative',
            padding: '10px',
            // Halo lumineux Cyan/Vert
            background: 'radial-gradient(circle at center, rgba(0, 195, 255, 0.1) 0%, rgba(0, 255, 170, 0.05) 40%, transparent 70%)',
            borderRadius: '50%'
          }}>
            <Image 
              src="/logo-srm.png" 
              alt="SRM Guelmim Logo" 
              width={240} 
              height={30} 
              style={{ 
                objectFit: 'contain',
                filter: 'drop-shadow(0px 0px 30px rgba(0, 255, 180, 0.4))' 
              }}
              priority
            />
          </div>
          
          <div style={{ marginTop: '8px' }}>
            <Text style={{ 
              color: '#64748b', 
              letterSpacing: '3px', 
              fontSize: '11px', 
              textTransform: 'uppercase',
              fontWeight: 600
            }}>
              Network Operations Center
            </Text>
          </div>
        </div>

        <Form
          name="srm_login"
          layout="vertical"
          onFinish={onFinish}
          requiredMark={false}
          className="dark-input"
        >
          <Form.Item
            name="email"
            rules={[
              { required: true, message: 'Veuillez saisir votre adresse email' },
              { type: 'email', message: 'Format d\'email invalide' }
            ]}
          >
            <Input 
              prefix={<UserOutlined />} 
              placeholder="Adresse email professionnelle" 
              size="large"
            />
          </Form.Item>

          <Form.Item
            name="password"
            rules={[{ required: true, message: 'Veuillez saisir votre mot de passe' }]}
          >
            <Input.Password
              prefix={<LockOutlined />}
              placeholder="Mot de passe"
              size="large"
            />
          </Form.Item>

          <Form.Item style={{ marginTop: 32, marginBottom: 0 }}>
            <Button 
              type="primary" 
              htmlType="submit" 
              size="large" 
              block 
              loading={loading}
              icon={<LoginOutlined />}
              style={{ 
                height: '48px', 
                fontSize: '16px', 
                fontWeight: 600,
                background: 'linear-gradient(90deg, #1890ff 0%, #0958d9 100%)',
                border: 'none',
                boxShadow: '0 4px 14px rgba(24, 144, 255, 0.4)'
              }}
            >
              Accéder au système
            </Button>
          </Form.Item>
        </Form>

        <Divider style={{ borderColor: '#334155', margin: '24px 0 16px 0' }} />
        
        <div style={{ textAlign: 'center' }}>
          <Text style={{ color: '#64748b', fontSize: '12px' }}>
            Accès restreint au personnel habilité de la<br/>
            Société Régionale Multiservices Guelmim - Oued Noun S.A
          </Text>
        </div>
      </Card>
    </div>
  );
}