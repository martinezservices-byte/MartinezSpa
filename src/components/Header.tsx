/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { LogOut, Settings, ShieldAlert, Sliders } from "lucide-react";
import { UserProfile, EntityConfig } from "../types";

interface HeaderProps {
  userProfile: UserProfile | null;
  entities: EntityConfig[];
  activeEntityId: string;
  setActiveEntityId: (id: string) => void;
  onLogout: () => void;
  onOpenSuperadmin: () => void;
  onOpenMisEmpresas: () => void;
  isSuperadmin: boolean;
  isInPortalTrabajador?: boolean;
  isInPortalResidente?: boolean;
}

export default function Header({
  userProfile,
  entities,
  activeEntityId,
  setActiveEntityId,
  onLogout,
  onOpenSuperadmin,
  onOpenMisEmpresas,
  isSuperadmin,
  isInPortalTrabajador = false,
  isInPortalResidente = false
}: HeaderProps) {
  const activeEntity = entities.find((e) => e.id === activeEntityId);
  const planLabel = userProfile?.plan
    ? userProfile.plan.charAt(0).toUpperCase() + userProfile.plan.slice(1)
    : "Demo";

  return (
    <header className="fixed top-0 left-0 right-0 h-16 bg-[#111114] border-b border-white/10 flex items-center justify-between px-6 z-50 shadow-md">
      {/* Brand & Burger toggle fallback */}
      <div className="flex items-center gap-3">
        <div className="w-8 h-8 bg-indigo-600 hover:bg-indigo-505 rounded-lg flex items-center justify-center font-extrabold text-lg text-white select-none transition-colors">
          M
        </div>
        <span className="text-white font-semibold text-lg tracking-tight select-none">
          MIRA SERVICES <span className="text-indigo-400 font-light text-xs uppercase ml-1 tracking-widest">ERP</span>
        </span>
      </div>

      {/* Middle Status Indicators (Hidden in Individual Portals to focus exactly on their workspace) */}
      {!isInPortalTrabajador && !isInPortalResidente ? (
        <div className="flex items-center gap-4 flex-1 justify-center md:flex hidden">
          {/* Active Company / Condo Dropdown */}
          <div className="relative">
            <select
              value={activeEntityId}
              onChange={(e) => setActiveEntityId(e.target.value)}
              className="bg-[#16161A] border border-white/10 text-slate-300 text-xs py-1.5 pl-3 pr-8 rounded-lg cursor-pointer outline-none focus:border-indigo-500 transition-all min-w-[190px] appearance-none animate-none"
            >
              {entities.length === 0 ? (
                <option value="">— Sin empresas —</option>
              ) : (
                entities.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.tipo === "condominio" ? "🏘️" : "🏢"} {e.nombre}
                  </option>
                ))
              )}
            </select>
            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 text-[10px] pointer-events-none select-none">
              ▼
            </span>
          </div>

          {/* License Badge */}
          <div className="text-[11px] font-semibold px-3 py-1 bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 rounded-full select-none animate-none">
            {activeEntity?.tipo === "condominio" ? "🏘️ Condominio" : `Plan ${planLabel}`}
          </div>

          {/* User Pillar */}
          <div className="flex items-center gap-2 bg-[#16161A] border border-white/10 rounded-full px-3 py-1 text-xs text-slate-400 select-none">
            <span className="w-1.5 h-1.5 rounded-full bg-indigo-400"></span>
            <span className="max-w-[150px] truncate">{userProfile?.correo || "invitado"}</span>
          </div>
        </div>
      ) : (
        <div className="flex items-center gap-2 select-none justify-center flex-1">
          <div className="text-[11.5px] font-semibold px-3 py-1 bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 rounded-full animate-none">
            {isInPortalTrabajador ? "👤 Portal del Colaborador" : "🏘️ Portal del Copropietario"}
          </div>
          <span className="text-xs text-slate-400 truncate max-w-[200px] md:block hidden">
            Sesión: {userProfile?.correo}
          </span>
        </div>
      )}

      {/* Right Controls */}
      <div className="flex items-center gap-2">
        {/* Mis Empresas button for normal customers renting the SaaS */}
        {!isInPortalTrabajador && !isInPortalResidente && !isSuperadmin && (
          <button
            onClick={onOpenMisEmpresas}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-[#16161A] border border-white/10 hover:border-indigo-500 text-indigo-400 font-semibold text-xs rounded-lg transition-colors cursor-pointer"
          >
            <Settings className="w-3.5 h-3.5" />
            <span>Mis Empresas</span>
          </button>
        )}

        {/* Superadmin Panel Trigger */}
        {isSuperadmin && !isInPortalTrabajador && !isInPortalResidente && (
          <button
            onClick={onOpenSuperadmin}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600/10 border border-indigo-500/20 hover:bg-indigo-600/20 text-indigo-400 font-bold text-xs rounded-lg transition-colors cursor-pointer"
          >
            <ShieldAlert className="w-3.5 h-3.5" />
            <span>⚙️ SA Panel</span>
          </button>
        )}

        {/* Session Log out */}
        <button
          onClick={onLogout}
          className="flex items-center gap-1 px-3 py-1.5 bg-transparent border border-white/10 hover:border-red-500/20 text-slate-400 hover:text-red-400 text-xs font-medium rounded-lg transition-all cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span className="md:inline hidden">Cerrar Sesión</span>
        </button>
      </div>
    </header>
  );
}
