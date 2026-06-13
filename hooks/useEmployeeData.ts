// hooks/useEmployeeData.ts
"use client";
import { useState, useEffect, useCallback } from "react";

// ─── TYPES ────────────────────────────────────────────────────────────────────

export interface EquipementInfo {
  idEquipement: number;
  codeInventaire: string;
  nomReseau: string;
  type: string;
  marque: string | null;
  modele: string | null;
  numSerie: string | null;
  adresseIP: string | null;
  adresseMAC: string | null;
  etat: string;
  dateAchat: string | null;
  dateGarantie: string | null;
}

export interface UserProfile {
  idUtilisateur: number;
  nomComplet: string;
  email: string;
  role: string;
  telephone: string | null;
  site: { idSite: number; nom: string; typeSite: string } | null;
  equipements: EquipementInfo[];
}

export interface Ticket {
  idTicket: number;
  titre: string;
  description: string;
  statut: string;
  priorite: string;
  dateCreation: string;
  dateMiseAJour: string;
  dateResolution: string | null;
  equipement?: { codeInventaire: string; nomReseau: string; type: string } | null;
  technicien?: { nomComplet: string; email: string } | null;
  interventions?: Array<{
    message: string;
    dateCreation: string;
    estResolution: boolean;
    author: { nomComplet: string; role: string };
  }>;
}

export interface Stats {
  tickets: {
    total: number;
    open: number;
    resolvedThisMonth: number;
    critical: number;
    inProgress: number;
  };
  avgResolutionHours: number | null;
  recentTickets: Ticket[];
}

// ─── GENERIC FETCH HOOK ──────────────────────────────────────────────────────

function useFetch<T>(url: string, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetch_ = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(url, { credentials: "include" });
      if (res.status === 401) {
        window.location.href = "/login";
        return;
      }
      if (res.status === 403) {
        window.location.href = "/unauthorized";
        return;
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      setData(json);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unknown error");
    } finally {
      setLoading(false);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url, ...deps]);

  useEffect(() => { fetch_(); }, [fetch_]);

  return { data, loading, error, refetch: fetch_ };
}

// ─── SPECIFIC HOOKS ───────────────────────────────────────────────────────────

export function useCurrentUser() {
  return useFetch<UserProfile>("/api/employee/me");
}

export function useMyTickets(statut?: string) {
  const url = statut
    ? `/api/employee/tickets?statut=${statut}&limit=50`
    : "/api/employee/tickets?limit=50";
  return useFetch<{ tickets: Ticket[]; pagination: object }>(url);
}

export function useMyDevice() {
  return useFetch<{ equipements: EquipementInfo[] }>("/api/employee/device");
}

export function useMyStats() {
  return useFetch<Stats>("/api/employee/stats");
}

// ─── CREATE TICKET ────────────────────────────────────────────────────────────

export function useCreateTicket() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const createTicket = async (payload: {
    titre: string;
    description: string;
    priorite: string;
    equipementId?: number;
  }) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/employee/tickets", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Failed to create ticket");
        return null;
      }

      return data;
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Network error";
      setError(msg);
      return null;
    } finally {
      setLoading(false);
    }
  };

  return { createTicket, loading, error };
}

// ─── AUTH ─────────────────────────────────────────────────────────────────────

export async function logout() {
  await fetch("/api/auth/logout", { method: "POST", credentials: "include" });
  window.location.href = "/login";
}