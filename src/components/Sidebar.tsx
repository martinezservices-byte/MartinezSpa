/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { ArrowLeft } from "lucide-react";

interface SidebarProps {
  moduleName: string;
  entityName: string;
  navItems: { id: string; label: string; icon: string }[];
  activeNavId: string;
  setActiveNavId: (id: string) => void;
  onBackToMenu: () => void;
}

export default function Sidebar({
  moduleName,
  entityName,
  navItems,
  activeNavId,
  setActiveNavId,
  onBackToMenu
}: SidebarProps) {
  return (
    <aside className="w-64 bg-[#0E0E11] border-r border-white/10 flex flex-col flex-shrink-0 h-[calc(100vh-4rem)] fixed top-16 left-0 z-40 select-none">
      {/* Module Title Section */}
      <div className="p-4 border-b border-white/10">
        <div className="text-[10px] font-bold text-slate-500 uppercase tracking-[0.2em] mb-1">
          Módulo Activo
        </div>
        <div className="text-sm font-semibold text-white truncate">
          {moduleName}
        </div>
        <div className="text-[11px] text-indigo-400 font-medium mt-0.5 truncate">
          {entityName}
        </div>
      </div>

      {/* Navigation List */}
      <nav className="flex-1 p-2 space-y-1 overflow-y-auto scrollbar-thin">
        {navItems.map((item) => {
          const isActive = item.id === activeNavId;
          return (
            <button
              key={item.id}
              onClick={() => setActiveNavId(item.id)}
              className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-semibold text-left transition-all ${
                isActive
                  ? "bg-indigo-600/15 text-indigo-400 border border-indigo-500/20"
                  : "text-slate-400 hover:bg-[#16161A] hover:text-white"
              }`}
            >
              <span className="text-sm">{item.icon}</span>
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Sidebar Footer Back Button */}
      <div className="p-3 border-t border-white/10">
        <button
          onClick={onBackToMenu}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 bg-transparent hover:bg-neutral-800 border border-white/10 hover:border-indigo-500/30 hover:text-indigo-400 text-slate-400 text-xs font-bold rounded-lg transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Volver al Menú</span>
        </button>
      </div>
    </aside>
  );
}
