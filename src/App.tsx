/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import { collection, getDocs, doc, getDoc, query, where } from "firebase/firestore";
import { db, auth } from "./firebase";
import Header from "./components/Header";
import Sidebar from "./components/Sidebar";
import Dashboard from "./components/Dashboard";
import CondoModule from "./components/CondoModule";
import EmpresaModule from "./components/EmpresaModule";
import PortalColaborador from "./components/PortalColaborador";
import PortalResidente from "./components/PortalResidente";
import SuperadminPanel from "./components/SuperadminPanel";
import { formatMoney, formatDate } from "./utils";
import { Building2, UserCircle2, Settings, ShieldCheck, LogOut, LayoutDashboard, KeyRound, HelpCircle } from "lucide-react";

export default function App() {
  // Authentication & Role Perspectives
  const [user, setUser] = useState<{ email: string; role: "superadmin" | "admin" | "residente" | "colaborador" } | null>(null);
  const [emailInput, setEmailInput] = useState("");
  const [perspChoice, setPerspChoice] = useState<"admin" | "residente" | "colaborador">("admin");
  const [passInput, setPassInput] = useState("");

  // Global Tenant configuration
  const [activeEntity, setActiveEntity] = useState<any>(null); // selected company or condo
  const [entities, setEntities] = useState<any[]>([]);
  const [currentModule, setCurrentModule] = useState("dashboard"); // dashboard, superadmin, etc.
  const [subtab, setSubtab] = useState("unidades");

  // Print overlays
  const [printLiquidOn, setPrintLiquidOn] = useState<any>(null);
  const [printGCOn, setPrintGCOn] = useState<any>(null);

  useEffect(() => {
    // Expose printing helpers globally for standard portals accessibility
    (window as any).imprimirLiquidacionPorId = async (id: string) => {
      try {
        const dDoc = await getDoc(doc(db, "remuneraciones", id));
        if (dDoc.exists()) {
          setPrintLiquidOn(dDoc.data());
        } else {
          alert("No se encontró el registro de liquidación solicitado.");
        }
      } catch (err) {
        console.error("Print error:", err);
      }
    };

    (window as any).imprimirColillaGC = async (id: string, condoId: string) => {
      try {
        const dDoc = await getDoc(doc(db, "condominios", condoId, "gastos_comunes", id));
        if (dDoc.exists()) {
          setPrintGCOn(dDoc.data());
        } else {
          alert("No se encontró la colilla de cobro solicitada.");
        }
      } catch (err) {
        console.error("Print error:", err);
      }
    };
  }, []);

  useEffect(() => {
    if (user && (user.role === "admin" || user.role === "superadmin")) {
      loadRegisteredEntities();
    }
  }, [user]);

  const loadRegisteredEntities = async () => {
    try {
      const [condosSnap, empresasSnap] = await Promise.all([
        getDocs(collection(db, "condominios")),
        getDocs(collection(db, "empresas"))
      ]);

      const list: any[] = [];
      condosSnap.forEach((d) => list.push({ id: d.id, type: "condominio", ...d.data() }));
      empresasSnap.forEach((d) => list.push({ id: d.id, type: "empresa", ...d.data() }));

      setEntities(list);
      if (list.length > 0) {
        setActiveEntity(list[0]);
      }
    } catch (e) {
      console.error("Error loading entities:", e);
    }
  };

  const handleLoginSimulate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!emailInput) return;

    // Direct credentials bypass for standard sandbox testing
    const email = emailInput.trim().toLowerCase();

    if (email === "gaudy1994.gm@gmail.com" || email === "aybserviciosg@gmail.com" || email === "admin@mss.cl") {
      setUser({ email, role: "superadmin" });
    } else if (perspChoice === "colaborador") {
      setUser({ email, role: "colaborador" });
    } else if (perspChoice === "residente") {
      setUser({ email, role: "residente" });
    } else {
      setUser({ email, role: "admin" });
    }
    setEmailInput("");
    setPassInput("");
  };

  const handleLogOut = () => {
    setUser(null);
    setActiveEntity(null);
    setEntities([]);
    setCurrentModule("dashboard");
  };

  // If user is not authenticated: Show professional, beautiful Portal Entry screen.
  if (!user) {
    return (
      <div className="min-h-screen bg-[#0A0A0B] text-slate-300 flex flex-col justify-between p-4 relative overflow-hidden font-sans">
        {/* Abstract back decorative effects */}
        <div className="absolute top-0 left-0 w-96 h-96 bg-indigo-900/10 rounded-full blur-3xl -z-10 pointer-events-none" />
        <div className="absolute bottom-0 right-0 w-96 h-96 bg-indigo-950/5 rounded-full blur-3xl -z-10 pointer-events-none" />

        <div className="max-w-md w-full mx-auto my-auto space-y-8 select-none">
          {/* Logo Brand Header */}
          <div className="text-center space-y-2">
            <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-indigo-600/10 border border-indigo-500/20 text-xl shadow mb-2">
              🛡️
            </div>
            <h1 className="text-2xl font-black text-white tracking-tight uppercase">
              MSS-ERP <span className="text-indigo-400 text-xs py-0.5 px-2 bg-indigo-950/40 rounded border border-indigo-500/20 ml-1">Chile</span>
            </h1>
            <p className="text-xs text-slate-400 leading-snug">
              Sistema ERP Unificado para Empresas, Condominios y Remuneraciones.
            </p>
          </div>

          {/* Selector Tab for login perspective */}
          <div className="bg-[#111114] border border-white/10 rounded-2xl p-5 space-y-4 shadow-2xl">
            <div className="grid grid-cols-3 gap-1 bg-[#0A0A0B] p-1 rounded-xl border border-white/10">
              <button
                type="button"
                onClick={() => setPerspChoice("admin")}
                className={`py-2 text-[11px] font-extrabold rounded-lg transition-all ${
                  perspChoice === "admin" ? "bg-indigo-600 text-white shadow" : "text-slate-400 hover:text-white"
                }`}
              >
                🏢 Admin / Dueña
              </button>
              <button
                type="button"
                onClick={() => setPerspChoice("residente")}
                className={`py-2 text-[11px] font-extrabold rounded-lg transition-all ${
                  perspChoice === "residente" ? "bg-indigo-600 text-white shadow" : "text-slate-400 hover:text-white"
                }`}
              >
                🏘️ Residente
              </button>
              <button
                type="button"
                onClick={() => setPerspChoice("colaborador")}
                className={`py-2 text-[11px] font-extrabold rounded-lg transition-all ${
                  perspChoice === "colaborador" ? "bg-indigo-600 text-white shadow" : "text-slate-400 hover:text-white"
                }`}
              >
                👔 Colaborador
              </button>
            </div>

            {/* Simulated Form */}
            <form onSubmit={handleLoginSimulate} className="space-y-4">
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                  Correo Electrónico Registrado
                </label>
                <input
                  type="email"
                  required
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  placeholder={
                    perspChoice === "admin" 
                      ? "dueña@mss-erp.cl (o tu cuenta)" 
                      : perspChoice === "residente" 
                        ? "copropietario@condominio.cl" 
                        : "colaborador@empresa.cl"
                  }
                  className="w-full bg-[#0A0A0B] border border-white/10 rounded-xl px-3.5 py-2.5 text-xs text-white outline-none focus:border-indigo-500 transition-colors"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                  Contraseña de Acceso Privado
                </label>
                <input
                  type="password"
                  value={passInput}
                  onChange={(e) => setPassInput(e.target.value)}
                  placeholder="••••••••"
                  className="w-full bg-[#0A0A0B] border border-white/10 rounded-xl px-3.5 py-2.5 text-xs text-white outline-none focus:border-indigo-500 transition-colors"
                />
              </div>

              <button
                type="submit"
                className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-xl cursor-pointer shadow transition-colors"
              >
                INGRESAR AL PORTAL OFICIAL
              </button>
            </form>

            {/* Informative Demo Hint Box */}
            <div className="bg-[#0A0A0B] border border-white/10 rounded-xl p-3 text-[10px] text-slate-400 leading-normal space-y-1">
              <span className="font-bold text-white block">💡 Instrucciones de Evaluación:</span>
              <p>
                - Para probar como <strong>Dueña / Superadmin</strong> escribe tu correo corporativo <strong>aybserviciosg@gmail.com</strong> (o gaudy1994.gm@gmail.com).
              </p>
              <p>
                - Para probar portales de auto-atención puedes registrar residentes o colaboradores en la administración y firmar usando tu email de enlace.
              </p>
            </div>
          </div>
        </div>

        {/* Footer Credit */}
        <div className="text-center text-[10px] text-slate-500 border-t border-white/10 pt-4 select-none">
          MSS-ERP Chile. Todos los derechos reservados bajo la Ley de Firma Digital Chilena N° 19.799.
        </div>
      </div>
    );
  }

  // PORTAL 1: RESIDENT PORTER SERVICE
  if (user.role === "residente") {
    return (
      <div className="min-h-screen bg-[#0A0A0B] flex flex-col">
        {/* Top Floating App Bar */}
        <div className="fixed top-0 inset-x-0 bg-[#111114] border-b border-white/10 h-14 flex items-center justify-between px-4 z-50 select-none">
          <div className="flex items-center gap-2">
            <span className="text-base">🏘️</span>
            <span className="font-extrabold text-slate-300 text-xs uppercase tracking-wider">Mi Vivienda Copropietario</span>
          </div>
          <button
            onClick={handleLogOut}
            className="flex items-center gap-1.5 px-3 py-1 bg-transparent hover:bg-neutral-800 text-red-500 text-xs font-bold rounded-lg cursor-pointer transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" /> Salir
          </button>
        </div>
        <PortalResidente userEmail={user.email} />
      </div>
    );
  }

  // PORTAL 2: COLLABORATOR/WORKER
  if (user.role === "colaborador") {
    return (
      <div className="min-h-screen bg-[#0A0A0B] flex flex-col">
        <div className="fixed top-0 inset-x-0 bg-[#111114] border-b border-white/10 h-14 flex items-center justify-between px-4 z-50 select-none">
          <div className="flex items-center gap-2">
            <span className="text-base">👔</span>
            <span className="font-extrabold text-[#e6edf3] text-xs uppercase tracking-wider">Mi Ficha de Colaborador</span>
          </div>
          <button
            onClick={handleLogOut}
            className="flex items-center gap-1.5 px-3 py-1 bg-transparent hover:bg-neutral-800 text-red-500 text-xs font-bold rounded-lg cursor-pointer transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" /> Salir
          </button>
        </div>
        <PortalColaborador userEmail={user.email} />
      </div>
    );
  }

  // PORTAL 3: OWNER/ADMIN CENTRAL ERP CONSOLE
  const entityType = activeEntity?.type || "empresa";

  return (
    <div className="min-h-screen bg-[#0A0A0B] text-slate-300 flex flex-col font-sans">
      {/* Dynamic Header */}
      <Header
        activeEntityId={activeEntity?.id || ""}
        entities={entities}
        setActiveEntityId={(id) => {
          const ent = entities.find((x) => x.id === id);
          if (ent) {
            setActiveEntity(ent);
            setCurrentModule("dashboard");
          }
        }}
        userProfile={{ correo: user.email, plan: user.role } as any}
        isSuperadmin={user.role === "superadmin"}
        onOpenMisEmpresas={() => {}}
        onOpenSuperadmin={() => {
          setCurrentModule("superadmin");
        }}
        onLogout={handleLogOut}
      />

      <div className="flex-grow flex pt-16">
        {/* Modular collateral Sidebar only when not in superadmin view */}
        {currentModule !== "superadmin" && (() => {
          const navItems = entityType === "condominio"
            ? [
                { id: "dashboard", label: "Dashboard", icon: "📊" },
                { id: "unidades", label: "Copropietarios", icon: "🏘️" },
                { id: "egresos", label: "Gastos Edificio", icon: "💸" },
                { id: "gastos", label: "G. Común Mensual", icon: "💵" },
                { id: "conserje", label: "Paquetes Conserje", icon: "📦" },
                { id: "contabilidad", label: "Sincro Contable", icon: "📒" }
              ]
            : [
                { id: "dashboard", label: "Dashboard", icon: "📊" },
                { id: "dte", label: "Facturas DTE", icon: "⚡" },
                { id: "compras", label: "Doc. Recibidos", icon: "📥" },
                { id: "personal", label: "Fichas Trabajador", icon: "👔" },
                { id: "remun", label: "Sueldos Previred", icon: "💵" },
                { id: "contabilidad", label: "Sincro Contable", icon: "📒" }
              ];
          return (
            <Sidebar
              moduleName={entityType === "condominio" ? "Gastos e Inmobiliaria" : "Comercial & PyME"}
              entityName={activeEntity?.nombre || "Sin Entidad"}
              navItems={navItems}
              activeNavId={currentModule === "dashboard" ? "dashboard" : subtab}
              setActiveNavId={(id) => {
                if (id === "dashboard") {
                  setCurrentModule("dashboard");
                  setSubtab("dashboard");
                } else {
                  setCurrentModule("module");
                  setSubtab(id);
                }
              }}
              onBackToMenu={() => {
                setCurrentModule("dashboard");
              }}
            />
          );
        })()}

        {/* Core panel window wrapper */}
        <div className="flex-grow p-6 overflow-x-hidden md:ml-64">
          {currentModule === "superadmin" ? (
            <SuperadminPanel
              onClose={() => {
                setCurrentModule("dashboard");
                loadRegisteredEntities();
              }}
              userEmail={user.email}
            />
          ) : currentModule === "dashboard" ? (
            activeEntity ? (
              <Dashboard entityId={activeEntity.id} entityType={activeEntity.type} />
            ) : (
              <div className="text-center py-20 text-xs text-[#8b949e]">
                Por favor, selecciona una entidad comercial o condominio del menú de cabecera.
              </div>
            )
          ) : (
            activeEntity && (
              entityType === "condominio" ? (
                <CondoModule condoId={activeEntity.id} subtab={subtab} />
              ) : (
                <EmpresaModule entityId={activeEntity.id} subtab={subtab} />
              )
            )
          )}
        </div>
      </div>

      {/* RENDER DYNAMIC PRINT OVERLAY FOR SUELDO LIQUIDATION */}
      {printLiquidOn && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-[4000] overflow-y-auto print:p-0 print:bg-white">
          <div className="bg-[#16161A] border border-white/10 w-full max-w-xl rounded-2xl overflow-hidden p-6 space-y-6 text-xs text-slate-300 print:text-black print:bg-white print:border-none print:shadow-none">
            
            {/* Liquidación header */}
            <div className="flex justify-between items-start border-b border-white/10 pb-4">
              <div>
                <h2 className="text-sm font-bold uppercase text-white print:text-black">
                  LIQUIDACIÓN DE SUELDO MENSUAL
                </h2>
                <div className="text-[10px] text-slate-500">
                  Periodo Procesamiento: <strong className="text-white print:text-black font-mono">{printLiquidOn.periodo}</strong>
                </div>
              </div>
              <button
                onClick={() => setPrintLiquidOn(null)}
                className="text-xs bg-transparent hover:bg-neutral-800 text-slate-400 px-2 py-1 rounded print:hidden whitespace-nowrap"
              >
                ✕ Cerrar Hoja
              </button>
            </div>

            {/* Worker identifiers */}
            <div className="grid grid-cols-2 gap-4 bg-[#0A0A0B] p-3 rounded-xl border border-white/10 print:bg-stone-50 print:border-stone-200">
              <div>
                <span className="block text-[10px] text-[#8b949e]">Nombre Completo</span>
                <strong className="text-white print:text-black">{printLiquidOn.nombre}</strong>
              </div>
              <div>
                <span className="block text-[10px] text-[#8b949e]">RUT de Identificación</span>
                <strong className="text-white print:text-black font-mono">{printLiquidOn.rut}</strong>
              </div>
              <div>
                <span className="block text-[10px] text-[#8b949e]">Cargo en el Contrato</span>
                <strong className="text-white print:text-black capitalize">{printLiquidOn.cargo}</strong>
              </div>
              <div>
                <span className="block text-[10px] text-[#8b949e]">Sueldo Base Mensual</span>
                <strong className="text-white print:text-black font-mono">{formatMoney(printLiquidOn.sueldo_base)}</strong>
              </div>
            </div>

            {/* Breakdown haberes / descuentos */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* HABERES */}
              <div className="border border-white/10 rounded-xl p-3.5 space-y-2">
                <h4 className="text-[10px] font-bold uppercase tracking-wider text-emerald-500 border-b border-white/10 pb-1.5">
                  I. Detalle Haberes (Ingresos)
                </h4>
                <div className="flex justify-between font-mono">
                  <span>Sueldo Base Pactado</span>
                  <strong>{formatMoney(printLiquidOn.sueldo_base)}</strong>
                </div>
                <div className="flex justify-between font-mono">
                  <span>Horas Extras ({printLiquidOn.horas_extras} hrs)</span>
                  <strong>{formatMoney(printLiquidOn.horas_extras_monto)}</strong>
                </div>
                <div className="flex justify-between font-mono border-t border-white/10 pt-1 pt-0.5 text-emerald-500">
                  <span>Total Imponibles</span>
                  <strong>{formatMoney(printLiquidOn.haberes_imponibles)}</strong>
                </div>
                <div className="flex justify-between font-mono">
                  <span>Sueldo Colación</span>
                  <strong>{formatMoney(printLiquidOn.colacion)}</strong>
                </div>
                <div className="flex justify-between font-mono">
                  <span>Asignación de Movilización</span>
                  <strong>{formatMoney(printLiquidOn.movilizacion)}</strong>
                </div>
                <div className="flex justify-between font-mono border-t-2 border-dashed border-white/10 pt-1.5 font-bold">
                  <span>TOTAL HABERES</span>
                  <strong>{formatMoney(printLiquidOn.total_haberes)}</strong>
                </div>
              </div>

              {/* DESCUENTOS */}
              <div className="border border-white/10 rounded-xl p-3.5 space-y-2">
                <h4 className="text-[10px] font-bold uppercase tracking-wider text-red-500 border-b border-white/10 pb-1.5">
                  II. Detalle Descuentos Legales
                </h4>
                <div className="flex justify-between font-mono">
                  <span>Cotización Previsional AFP</span>
                  <strong>{formatMoney(printLiquidOn.descuento_afp)}</strong>
                </div>
                <div className="flex justify-between font-mono">
                  <span>Cotización de Salud (7% o Plan)</span>
                  <strong>{formatMoney(printLiquidOn.descuento_salud)}</strong>
                </div>
                <div className="flex justify-between font-mono">
                  <span>Seguro de Cesantía Trabajador</span>
                  <strong>{formatMoney(printLiquidOn.descuento_cesantia)}</strong>
                </div>
                <div className="flex justify-between font-mono">
                  <span>Impuesto Único 2da Categoría (IUSC)</span>
                  <strong>{formatMoney(printLiquidOn.impuesto_unico || 0)}</strong>
                </div>
                <div className="flex justify-between font-mono border-t-2 border-dashed border-white/10 pt-1.5 text-red-500 font-bold">
                  <span>TOTAL DESCUENTOS</span>
                  <strong>{formatMoney(printLiquidOn.total_descuentos)}</strong>
                </div>
              </div>
            </div>

            {/* General Settle sum */}
            <div className="bg-[#1b4332]/50 border-2 border-emerald-500/30 p-4 rounded-xl flex flex-wrap justify-between items-center text-xs print:bg-emerald-50 print:border-emerald-200">
              <div>
                <span className="block text-[9px] text-slate-500">Sueldo Líquido Recibido a Consecuencia</span>
                <span className="font-mono text-xl font-bold text-emerald-500 print:text-emerald-700">{formatMoney(printLiquidOn.liquido_pagar)}</span>
              </div>
              <button
                onClick={() => window.print()}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-lg shadow select-none print:hidden cursor-pointer"
              >
                🖨️ Mandar a Impresión
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
