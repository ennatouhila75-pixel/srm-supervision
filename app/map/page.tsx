"use client";

import dynamic from 'next/dynamic';
import AppLayout from '@/components/Layout/AppLayout';

// Import dynamique obligatoire pour Leaflet
const MapComponent = dynamic(
  () => import('@/components/Map/RegionalMap'),
  { 
    ssr: false,
    loading: () => <div style={{ height: '100%', display: 'flex', justifyContent: 'center', alignItems: 'center' }}>Chargement du module cartographique...</div>
  }
);

export default function MapPage() {
  return (
    // On englobe la page dans notre nouveau composant AppLayout
    <AppLayout>
      <div style={{ height: '100%', minHeight: '650px' }}>
        <MapComponent />
      </div>
    </AppLayout>
  );
}