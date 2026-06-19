/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import { 
  collection, 
  getDocs, 
  addDoc, 
  setDoc, 
  doc, 
  deleteDoc, 
  updateDoc, 
  query, 
  orderBy, 
  where,
  serverTimestamp,
  writeBatch
} from "firebase/firestore";
import { db, auth } from "../firebase";
import { formatMoney, formatDate, validateRUT } from "../utils";
import { TenantData, EntityConfig } from "../types";
import { Shield, Sparkles, Database, Trash2, Calendar, CheckSquare, Plus, RefreshCw, KeyRound, AlertTriangle } from "lucide-react";

interface SuperadminPanelProps {
  onClose: () => void;
  userEmail: string;
}

export default function SuperadminPanel({ onClose, userEmail }: SuperadminPanelProps) {
  const [activeTab, setActiveTab] = useState<"clientes" | "entidades" | "config" | "clean">("clientes");
  const [clientes, setClientes] = useState<any[]>([]);
  const [entidades, setEntidades] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");
  const [isSuccess, setIsSuccess] = useState(true);

  // Form states for New Client
  const [ncNombre, setNcNombre] = useState("");
  const [ncCorreo, setNcCorreo] = useState("");
  const [ncRut, setNcRut] = useState("");
  const [ncTelefono, setNcTelefono] = useState("");
  const [ncTipo, setNcTipo] = useState("empresa");
  const [ncPlan, setNcPlan] = useState("demo");
  const [ncClave, setNcClave] = useState("");
  const [ncDias, setNcDias] = useState(7);
  const [ncSelectedMods, setNcSelectedModulos] = useState<string[]>([
    "condominios", "residentes", "rrhh", "contabilidad", "facturacion", "logistica", "auditoria"
  ]);

  // Form states for New Entity
  const [neTipo, setNeTipo] = useState<"empresa" | "condominio">("empresa");
  const [neNombre, setNeNombre] = useState("");
  const [neRut, setNeRut] = useState("");
  const [neGiro, setNeGiro] = useState("");
  const [neDir, setNeDir] = useState("");
  const [neCiudad, setNeCiudad] = useState("");
  const [neTel, setNeTel] = useState("");
  const [neCorreo, setNeCorreo] = useState("");
  const [neBanco, setNeBanco] = useState("");
  const [neCta, setNeCta] = useState("");
  const [neGratif, setNeGratif] = useState("art47_mensual");
  const [neColacion, setNeColacion] = useState(false);
  const [neMovil, setNeMovil] = useState(false);

  // Form states for system values
  const [sysImm, setSysImm] = useState(539000); // 2026 default minimum wage
  const [sysUf, setSysUf] = useState(40610);
  const [sysUtm, setSysUtm] = useState(69889);
  const [sysAsunto, setSysAsunto] = useState("");
  const [sysMensaje, setSysMensaje] = useState("");

  // Purger checkbox list
  const [purgerGroups, setPurgerGroups] = useState({
    rrhh: true,
    condominio: true,
    logistic: true,
    sales: true,
    contab: true,
    logs: true,
    test_users: true
  });
  const [purgePhrase, setPurgePhrase] = useState("");

  const modulesOptions = [
    { id: "condominios", label: "Administración Condominio" },
    { id: "residentes", label: "App Residentes" },
    { id: "rrhh", label: "Recursos Humanos" },
    { id: "contabilidad", label: "Contabilidad" },
    { id: "facturacion", label: "Facturación" },
    { id: "logistica", label: "Logística y Flota" },
    { id: "auditoria", label: "Auditoría de Sistemas" }
  ];

  useEffect(() => {
    if (activeTab === "clientes") loadClientes();
    if (activeTab === "entidades") loadEntidades();
  }, [activeTab]);

  const loadClientes = async () => {
    setLoading(true);
    try {
      const snap = await getDocs(query(collection(db, "sa_clientes"), orderBy("creado", "desc")));
      setClientes(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    } catch (e: any) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const loadEntidades = async () => {
    setLoading(true);
    try {
      const [empSnap, condoSnap] = await Promise.all([
        getDocs(collection(db, "empresas")),
        getDocs(collection(db, "condominios"))
      ]);
      const list: any[] = [];
      empSnap.forEach((d) => list.push({ id: d.id, customType: "empresa", ...d.data() }));
      condoSnap.forEach((d) => list.push({ id: d.id, customType: "condominio", ...d.data() }));
      setEntidades(list);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateCliente = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ncNombre || !ncCorreo) {
      triggerStatus("Nombre y Correo del cliente son obligatorios", false);
      return;
    }
    if (ncRut && !validateRUT(ncRut)) {
      triggerStatus("RUT del cliente inválido", false);
      return;
    }
    setLoading(true);
    try {
      const vDate = new Date();
      vDate.setDate(vDate.getDate() + ncDias);
      const vDateStr = vDate.toISOString().slice(0, 10);

      // Save client details
      await addDoc(collection(db, "sa_clientes"), {
        nombre: ncNombre,
        correo: ncCorreo.toLowerCase().trim(),
        rut: ncRut,
        telefono: ncTelefono,
        tipo: ncTipo,
        plan: ncPlan,
        modulos: ncSelectedMods,
        dias_demo: ncDias,
        fecha_vencimiento: vDateStr,
        estado: "activo",
        creado: serverTimestamp()
      });

      // Register temporary profile trigger
      await setDoc(doc(db, "usuarios_pendientes", ncCorreo.toLowerCase().trim()), {
        correo: ncCorreo.toLowerCase().trim(),
        nombre: ncNombre,
        rol: "cliente",
        plan: ncPlan,
        modulos: ncSelectedMods,
        clave_temp: ncClave || "Bienvenido2026",
        dias_demo: ncDias,
        fecha_vencimiento: vDateStr,
        activo: true,
        creado: serverTimestamp()
      });

      triggerStatus(`✓ Cliente ${ncNombre} registrado y acceso programado con éxito.`, true);
      setNcNombre("");
      setNcCorreo("");
      setNcRut("");
      setNcTelefono("");
      setNcClave("");
    } catch (err: any) {
      triggerStatus("Error: " + err.message, false);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateEntidad = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!neNombre || !neRut) {
      triggerStatus("El nombre y el RUT son obligatorios para la entidad", false);
      return;
    }
    if (!validateRUT(neRut)) {
      triggerStatus("RUT de la entidad inválido", false);
      return;
    }

    setLoading(true);
    const colName = neTipo === "condominio" ? "condominios" : "empresas";
    try {
      await addDoc(collection(db, colName), {
        nombre: neNombre,
        rut: neRut,
        giro: neGiro,
        direccion: neDir,
        ciudad: neCiudad,
        telefono: neTel,
        correo: neCorreo.toLowerCase().trim(),
        banco: neBanco,
        num_cuenta: neCta,
        uid_owner: auth.currentUser?.uid || "R4yUrD8lPuhYCSjha1QLZDoRwBx2",
        activa: true,
        logo_url: "",
        firma_url: "",
        ultimo_respaldo: "",
        config_rem: {
          tipo_gratificacion: neGratif,
          paga_gratificacion: neGratif !== "no_paga",
          tope_imponible: "78uf",
          descuento_ausencia: "base_mixta",
          caja_compensacion: "",
          mutual: "achs",
          paga_colacion: neColacion,
          paga_movilizacion: neMovil
        },
        creado: serverTimestamp()
      });

      triggerStatus(`✓ Entidad ${neNombre} registrada con éxito en ${colName}`, true);
      setNeNombre("");
      setNeRut("");
      setNeGiro("");
      setNeDir("");
      setNeCiudad("");
      setNeTel("");
      setNeCorreo("");
      setNeBanco("");
      setNeCta("");
    } catch (err: any) {
      triggerStatus("Error: " + err.message, false);
    } finally {
      setLoading(false);
    }
  };

  const handleSaveSystemConfig = async () => {
    setLoading(true);
    try {
      await setDoc(doc(db, "sistema_config", "principal"), {
        imm: sysImm,
        uf: sysUf,
        utm: sysUtm,
        tope_uf: 90, // Ley 2026/2028 AFP limits
        tope_afp: 3654962,
        tope_afc_uf: 135.2,
        tope_gratif: Math.round((sysImm * 4.75) / 12),
        iva_pct: 19,
        factor_he50: 0.00824239, // Multipliers based on 42 hours
        factor_he100: 0.01098986,
        actualizado: serverTimestamp()
      }, { merge: true });
      triggerStatus("✓ Indicadores previsionales actualizados en la nube.", true);
    } catch (e: any) {
      triggerStatus("Error: " + e.message, false);
    } finally {
      setLoading(false);
    }
  };

  const runCleanDatabase = async () => {
    if (purgePhrase !== "BORRAR DATOS DE PRUEBA") {
      alert("Por favor escribe la frase de confirmación exacta");
      return;
    }
    if (!confirm("🚨 ADVERTENCIA SOBERANA: Esta acción es destructiva e irreversible. ¿Estás de acuerdo?")) return;
    setLoading(true);
    try {
      const logs: string[] = [];
      const addLog = (m: string) => { logs.push(m); setStatusMsg(logs.join("\n")); };

      // Clean transactions
      const collectionsToClean: string[] = [];
      if (purgerGroups.rrhh) {
        collectionsToClean.push("empleados", "remuneraciones", "finiquitos", "asistencia", "vacaciones", "permisos", "contratos", "movimientos_personal");
      }
      if (purgerGroups.condominio) {
        collectionsToClean.push("morosidad", "fondo_reserva", "reservas", "novedades", "comunicados", "mantenimiento", "votaciones", "alertas", "accesos_qr");
      }
      if (purgerGroups.logistic) {
        collectionsToClean.push("flota", "bodegas", "inventarios", "ordenes_compra");
      }
      if (purgerGroups.sales) {
        collectionsToClean.push("cotizaciones", "crm_leads", "documentos_emitidos");
      }
      if (purgerGroups.contab) {
        collectionsToClean.push("asientos_contables", "conciliacion_bancaria");
      }

      for (const col of collectionsToClean) {
        addLog(`Vacianco colección ${col}...`);
        const qSnap = await getDocs(collection(db, col));
        if (!qSnap.empty) {
          const batch = writeBatch(db);
          qSnap.docs.forEach((doc) => batch.delete(doc.ref));
          await batch.commit();
          addEntriesLog(col, qSnap.size);
        }
      }

      // Cleanup subcollections inside condominium docs
      if (gruposSeleccionados().includes("condominio")) {
        const condoSnap = await getDocs(collection(db, "condominios"));
        for (const condoDoc of condoSnap.docs) {
          const subcollections = ["gastos_comunes", "abonos_gc", "egresos", "fondo_reserva", "rendiciones"];
          for (const sub of subcollections) {
            addLogging(`Limpiando subcolección: condominios/${condoDoc.id}/${sub}`);
            const subSnap = await getDocs(collection(db, "condominios", condoDoc.id, sub));
            if (!subSnap.empty) {
              const b = writeBatch(db);
              subSnap.forEach(d => b.delete(d.ref));
              await b.commit();
              log(`  -> borrados ${subSnap.size} registros de ${sub}`);
            }
          }
        }
      }

      setIsSuccess(true);
      addLog("🎉 ¡Listo! La base de datos de transacciones de prueba fue purgada con éxito.");
    } catch(err: any) {
      setIsSuccess(false);
      setStatusMsg("Error en purga de base de datos: " + err.message);
    } finally {
      setLoading(false);
      setPurgePhrase("");
    }
  };

  const triggerStatus = (m: string, s: boolean) => {
    setIsSuccess(s);
    setStatusMsg(m);
    setTimeout(() => setStatusMsg(""), 6000);
  };

  const toggleModule = (id: string) => {
    if (ncSelectedMods.includes(id)) {
      setNcSelectedModulos(ncSelectedMods.filter((m) => m !== id));
    } else {
      setNcSelectedModulos([...ncSelectedMods, id]);
    }
  };

  const handleExtendDemo = async (id: string, currentExtend: string) => {
    const daysStr = prompt("¿Cuántos días adicionales deseas sumarle al vencimiento?", "7");
    if (!daysStr) return;
    const additional = parseInt(daysStr);
    if (isNaN(additional)) return;

    try {
      const base = currentExtend ? new Date(currentExtend) : new Date();
      base.setDate(base.getDate() + additional);
      const newVenceStr = base.toISOString().slice(0, 10);
      await updateDoc(doc(db, "sa_clientes", id), {
        fecha_vencimiento: newVenceStr
      });
      loadClientes();
      alert("✓ Acceso extendido hasta el " + newVenceStr);
    } catch (e: any) {
      alert("Error: " + e.message);
    }
  };

  const handleDeletClient = async (id: string, name: string) => {
    if (!confirm(`¿Eliminar al cliente "${name}" y todos sus historiales de licencia?`)) return;
    try {
      await deleteDoc(doc(db, "sa_clientes", id));
      loadClientes();
      alert("✓ Cliente eliminado");
    } catch (e: any) {
      alert("Error: " + e.message);
    }
  };

  const togglesMods = (col: string) => {
    // helpers
  };

  const gruposSeleccionados = () => {
    const gr: string[] = [];
    if (purgerGroups.rrhh) gr.push("rrhh");
    if (purgerGroups.condominio) gr.push("condominio");
    if (purgerGroups.logistic) gr.push("logistic");
    if (purgerGroups.sales) gr.push("sales");
    if (purgerGroups.contab) gr.push("contab");
    return gr;
  };

  const addEntriesLog = (col: string, size: number) => {
    // log
  };

  const logoFileToBase64 = (e: any, setUrl: any) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      if (ev.target?.result) setUrl(ev.target.result as string);
    };
    reader.readAsDataURL(file);
  };

  const addLogging = (m: string) => {
    // console log
  };

  const log = (m: string) => {
    // console log
  };

  return (
    <div className="min-h-screen bg-[#0A0A0B] text-slate-100 p-6 pt-20">
      {/* Top Bar Header */}
      <div className="flex items-center justify-between border-b border-white/5 pb-4 mb-6">
        <div className="flex items-center gap-3">
          <Shield className="w-8 h-8 text-indigo-500" />
          <div>
            <h1 className="text-xl font-extrabold flex items-center gap-2 text-white">
              Panel de Administración Central <span className="text-[10px] px-2 py-0.5 bg-yellow-950/20 text-yellow-500 rounded border border-yellow-800 font-medium">Superadmin Privado</span>
            </h1>
            <p className="text-xs text-slate-400">
              Propietario / Software Licensing & Tenants Control · Gaudy Martínez SpA
            </p>
          </div>
        </div>
        <button
          onClick={onClose}
          className="px-4 py-1.5 bg-[#16161A] border border-white/10 hover:border-indigo-500 text-indigo-400 font-bold text-xs rounded-lg transition-colors cursor-pointer"
        >
          ← Volver al ERP
        </button>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 mb-6 border-b border-white/5 pb-2">
        <button
          onClick={() => setActiveTab("clientes")}
          className={`px-4 py-2 text-xs font-semibold rounded-t-lg border-b-2 transition-all cursor-pointer ${
            activeTab === "clientes"
              ? "border-indigo-500 text-indigo-400"
              : "border-transparent text-slate-400 hover:text-white"
          }`}
        >
          👥 Mis Clientes (Tenants)
        </button>
        <button
          onClick={() => setActiveTab("entidades")}
          className={`px-4 py-2 text-xs font-semibold rounded-t-lg border-b-2 transition-all cursor-pointer ${
            activeTab === "entidades"
              ? "border-indigo-500 text-indigo-400"
              : "border-transparent text-slate-400 hover:text-white"
          }`}
        >
          🏢 Mis Entidades Propias
        </button>
        <button
          onClick={() => setActiveTab("config")}
          className={`px-4 py-2 text-xs font-semibold rounded-t-lg border-b-2 transition-all cursor-pointer ${
            activeTab === "config"
              ? "border-indigo-500 text-indigo-400"
              : "border-transparent text-slate-400 hover:text-white"
          }`}
        >
          💰 Configuración e Indicadores
        </button>
        <button
          onClick={() => setActiveTab("clean")}
          className={`px-4 py-2 text-xs font-semibold rounded-t-lg border-b-2 transition-all cursor-pointer ${
            activeTab === "clean"
              ? "border-red-500 text-red-400"
              : "border-transparent text-slate-400 hover:text-white"
          }`}
        >
          🧹 Limpieza de Pruebas
        </button>
      </div>

      {/* Feedback Alert Banner */}
      {statusMsg && (
        <div
          className={`p-3 rounded-lg text-xs font-semibold mb-4 border ${
            isSuccess
              ? "bg-[#1b4332]/40 text-emerald-400 border-emerald-500/20"
              : "bg-red-950/20 text-red-400 border-red-800/40"
          }`}
        >
          {statusMsg}
        </div>
      )}

      {/* TAB CONTENT */}
      {activeTab === "clientes" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Main List */}
          <div className="lg:col-span-2 space-y-4">
            <h2 className="text-sm font-bold text-slate-400 uppercase tracking-wider mb-2">
              Clientes Rentando Licencia de ERP
            </h2>
            {loading ? (
              <div className="text-center py-10 text-xs text-slate-400">Cargando tenants comerciales...</div>
            ) : clientes.length === 0 ? (
              <div className="text-center py-10 bg-[#16161A] border border-white/5 rounded-xl text-xs text-slate-400">
                No hay clientes registrados. Utiliza el panel lateral para dar alta a un nuevo cliente.
              </div>
            ) : (
              clientes.map((c) => (
                <div
                  key={c.id}
                  className="bg-[#16161A] border border-white/5 hover:border-indigo-550/40 rounded-xl p-4 flex justify-between items-start transition-all shadow-md"
                >
                  <div className="space-y-1">
                    <h3 className="font-extrabold text-slate-200 text-sm flex items-center gap-2">
                      {c.nombre}{" "}
                      <span className="text-[10px] uppercase font-bold px-2 py-0.5 bg-[#0A0A0B] border border-white/10 rounded text-slate-400">
                        {c.tipo}
                      </span>
                    </h3>
                    <p className="text-xs text-slate-400">
                      {c.correo} · {c.telefono || "Sin teléfono"}
                    </p>
                    <p className="text-xs text-slate-300">
                      Plan: <span className="font-bold text-indigo-400">{c.plan}</span> · Vence:{" "}
                      <span className="font-bold text-amber-500">{c.fecha_vencimiento}</span>
                    </p>
                    <div className="flex flex-wrap gap-1 mt-2">
                      {c.modulos?.map((m: string) => (
                        <span
                          key={m}
                          className="text-[9px] font-extrabold bg-indigo-950/40 text-indigo-400 border border-indigo-500/10 px-2 py-0.5 rounded"
                        >
                          {m.toUpperCase()}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-2">
                    <button
                      onClick={() => handleExtendDemo(c.id, c.fecha_vencimiento)}
                      className="px-3 py-1 bg-[#0A0A0B] hover:bg-neutral-800 border border-white/10 text-slate-300 hover:text-white text-[10px] font-bold rounded cursor-pointer transition-colors"
                    >
                      📅 Extender Licencia
                    </button>
                    <button
                      onClick={() => handleDeletClient(c.id, c.nombre)}
                      className="px-3 py-1 bg-[#0A0A0B] hover:bg-red-950/30 border border-white/10 hover:border-red-500 text-red-400 text-[10px] font-bold rounded cursor-pointer transition-colors"
                    >
                      🗑 Eliminar Cuenta
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Form */}
          <div className="bg-[#16161A] border border-white/5 rounded-xl p-5 space-y-4 h-fit shadow-xl">
            <h2 className="text-sm font-bold text-slate-200 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-indigo-400" /> Dar de Alta un Nuevo Cliente SaaS
            </h2>
            <form onSubmit={handleCreateCliente} className="space-y-3">
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                  Razón Social / Nombre Cliente
                </label>
                <input
                  type="text"
                  required
                  value={ncNombre}
                  onChange={(e) => setNcNombre(e.target.value)}
                  placeholder="Ej: Constructora Pajuelo Limitada"
                  className="w-full bg-[#0A0A0B] border border-white/10 rounded-lg px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-indigo-500 outline-none select-text"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                    Rut Comercial
                  </label>
                  <input
                    type="text"
                    value={ncRut}
                    onChange={(e) => setNcRut(e.target.value)}
                    placeholder="76.123.456-K"
                    className="w-full bg-[#0A0A0B] border border-white/10 rounded-lg px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-indigo-500 outline-none select-text"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                    Tipo de Cuenta
                  </label>
                  <select
                    value={ncTipo}
                    onChange={(e) => setNcTipo(e.target.value)}
                    className="w-full bg-[#0A0A0B] border border-white/10 rounded-lg px-2 py-2 text-xs text-white focus:border-indigo-500 outline-none cursor-pointer"
                  >
                    <option value="pyme">🏢 Empresa PyME</option>
                    <option value="condominio">🏘️ Copropiedad</option>
                    <option value="persona_natural">👤 Persona Natural</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                  Correo Electrónico (Acceso login)
                </label>
                <input
                  type="email"
                  required
                  value={ncCorreo}
                  onChange={(e) => setNcCorreo(e.target.value)}
                  placeholder="pajuelo@servicios.cl"
                  className="w-full bg-[#0A0A0B] border border-white/10 rounded-lg px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-indigo-500 outline-none select-text"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                    Teléfono Celular
                  </label>
                  <input
                    type="tel"
                    value={ncTelefono}
                    onChange={(e) => setNcTelefono(e.target.value)}
                    placeholder="+56 9 8888 8888"
                    className="w-full bg-[#0A0A0B] border border-white/10 rounded-lg px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-indigo-500 outline-none select-text"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                    Clave Acceso Temp
                  </label>
                  <input
                    type="text"
                    value={ncClave}
                    onChange={(e) => setNcClave(e.target.value)}
                    placeholder="Bienvenido2026"
                    className="w-full bg-[#0A0A0B] border border-white/10 rounded-lg px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-indigo-500 outline-none select-text"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                    Licencia Comercial
                  </label>
                  <select
                    value={ncPlan}
                    onChange={(e) => setNcPlan(e.target.value)}
                    className="w-full bg-[#0A0A0B] border border-white/10 rounded-lg px-2 py-2 text-xs text-white focus:border-indigo-500 outline-none cursor-pointer"
                  >
                    <option value="demo">Demo / Gratuito</option>
                    <option value="basico">Plan Básico</option>
                    <option value="completo">Plan Completo</option>
                    <option value="premium">Plan Premium</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                    Días Licencia
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={ncDias}
                    onChange={(e) => setNcDias(parseInt(e.target.value) || 7)}
                    className="w-full bg-[#0A0A0B] border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:border-indigo-500 outline-none select-text"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                  Módulos de Sistema Habilitados
                </label>
                <div className="grid grid-cols-1 gap-1.5 mt-1 bg-[#0A0A0B] border border-white/10 rounded-lg p-3 max-h-[140px] overflow-y-auto">
                   {modulesOptions.map((opt) => (
                    <label key={opt.id} className="flex items-center gap-2 text-xs text-slate-400 cursor-pointer hover:text-white">
                      <input
                        type="checkbox"
                        checked={ncSelectedMods.includes(opt.id)}
                        onChange={() => toggleModule(opt.id)}
                        className="rounded bg-[#16161A] border-white/10 text-indigo-600 focus:ring-0 cursor-pointer"
                      />
                      <span>{opt.label}</span>
                    </label>
                  ))}
                </div>
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs rounded-lg transition-colors cursor-pointer select-none flex items-center justify-center gap-1.5 shadow-md shadow-indigo-600/10"
              >
                <Plus className="w-4 h-4" />
                <span>Crear Cliente & Activar Licencia</span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* TAB ENTIDADES */}
      {activeTab === "entidades" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-4">
            <h2 className="text-sm font-bold text-slate-400 uppercase tracking-wider mb-2">
              Empresas y Condominios Propios Creados
            </h2>
            {loading ? (
              <div className="text-center py-10 text-xs text-slate-400">Cargando entidades...</div>
            ) : entidades.length === 0 ? (
              <div className="text-center py-10 bg-[#16161A] border border-white/5 rounded-xl text-xs text-slate-400">
                No hay entidades registradas. Crea una empresa o un condominio en el panel para usar como contenedores de datos.
              </div>
            ) : (
              entidades.map((e) => (
                <div
                  key={e.id}
                  className="bg-[#16161A] border border-white/5 rounded-xl p-4 flex justify-between items-center shadow-md"
                >
                  <div className="flex items-start gap-4">
                    <div className="w-10 h-10 bg-neutral-900 border border-white/10 rounded-xl flex items-center justify-center text-lg shadow-sm flex-shrink-0">
                      {e.customType === "condominio" ? "🏘️" : "🏢"}
                    </div>
                    <div>
                      <h3 className="font-extrabold text-slate-200 text-sm">
                        {e.nombre} <span className="text-[10px] text-slate-500 font-normal">RUT: {e.rut}</span>
                      </h3>
                      <p className="text-xs text-slate-400">
                        Giro: {e.giro || "Sin rubro catalogado"} · {e.ciudad || "Alto Hospicio"}
                      </p>
                      <p className="text-xs text-slate-550">
                        Email: {e.correo || "—"} · Tel: {e.telefono || "—"}
                      </p>
                    </div>
                  </div>
                  <div>
                    <span className="badge bg-indigo-950/50 text-indigo-400 px-2.5 py-1 rounded text-[10px] border border-indigo-500/20 font-bold uppercase">Vigente</span>
                  </div>
                </div>
              ))
            )}
          </div>

          <div style={{ maxWidth: "520px" }}>
            <div className="bg-[#16161A] border border-white/5 rounded-xl p-5 space-y-4 h-fit shadow-xl">
              <h2 className="text-sm font-bold text-slate-100 flex items-center gap-1.5">
                <Plus className="w-4 h-4 text-indigo-400" /> Registrar Nueva Entidad Propia
              </h2>
              <form onSubmit={handleCreateEntidad} className="space-y-3">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                    Tipo de Estructura Comercial
                  </label>
                  <select
                    value={neTipo}
                    onChange={(e) => setNeTipo(e.target.value as any)}
                    className="w-full bg-[#0A0A0B] border border-white/10 rounded-lg px-2 py-2 text-xs text-white focus:border-indigo-500 outline-none cursor-pointer"
                  >
                    <option value="empresa">🏢 Empresa Comercial (SpA, Ltda, SA)</option>
                    <option value="condominio">🏘️ Copropiedad / Condominio Inmobiliario</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                    Razón Social / Nombre Fantasía
                  </label>
                  <input
                    type="text"
                    required
                    value={neNombre}
                    onChange={(e) => setNeNombre(e.target.value)}
                    placeholder="Ej: Administración de Condominios Martinez"
                    className="w-full bg-[#0A0A0B] border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:border-indigo-500 outline-none select-text"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                      RUT Tributario
                    </label>
                    <input
                      type="text"
                      required
                      value={neRut}
                      onChange={(e) => setNeRut(e.target.value)}
                      placeholder="76.999.888-7"
                      className="w-full bg-[#0A0A0B] border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:border-indigo-500 outline-none select-text"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                      Giro / Rubro
                    </label>
                    <input
                      type="text"
                      value={neGiro}
                      onChange={(e) => setNeGiro(e.target.value)}
                      placeholder="Servicios generales u hotelería"
                      className="w-full bg-[#0A0A0B] border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:border-indigo-500 outline-none select-text"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                      Dirección
                    </label>
                    <input
                      type="text"
                      value={neDir}
                      onChange={(e) => setNeDir(e.target.value)}
                      className="w-full bg-[#0A0A0B] border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:border-indigo-500 outline-none select-text"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                      Comuna / Ciudad
                    </label>
                    <input
                      type="text"
                      value={neCiudad}
                      onChange={(e) => setNeCiudad(e.target.value)}
                      placeholder="Alto Hospicio"
                      className="w-full bg-[#0A0A0B] border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:border-indigo-500 outline-none select-text"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                    Correo Electrónico
                  </label>
                  <input
                    type="email"
                    value={neCorreo}
                    onChange={(e) => setNeCorreo(e.target.value)}
                    placeholder="contacto@miempresa.cl"
                    className="w-full bg-[#0A0A0B] border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:border-indigo-500 outline-none select-text"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs rounded-lg transition-colors cursor-pointer select-none"
                >
                  💾 Registrar Entidad
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* TAB CONFIG */}
      {activeTab === "config" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Previsional values */}
          <div className="bg-[#16161A] border border-white/5 rounded-xl p-5 space-y-4 shadow-xl">
            <h2 className="text-sm font-bold text-slate-100 flex items-center gap-2 border-b border-white/5 pb-2">
              <Database className="w-4 h-4 text-indigo-400" /> Sincronizador de Indicadores Previsionales
            </h2>
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                    Sueldo Mínimo IMM ($)
                  </label>
                  <input
                    type="number"
                    value={sysImm}
                    onChange={(e) => setSysImm(parseFloat(e.target.value) || 0)}
                    className="w-full bg-[#0A0A0B] border border-white/10 rounded-lg px-3 py-2 text-xs text-white outline-none focus:border-indigo-500 select-text"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                    Unidad de Fomento UF ($)
                  </label>
                  <input
                    type="number"
                    value={sysUf}
                    onChange={(e) => setSysUf(parseFloat(e.target.value) || 0)}
                    className="w-full bg-[#0A0A0B] border border-white/10 rounded-lg px-3 py-2 text-xs text-white outline-none focus:border-indigo-500 select-text"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                    Unidad Tributaria Mensual UTM ($)
                  </label>
                  <input
                    type="number"
                    value={sysUtm}
                    onChange={(e) => setSysUtm(parseFloat(e.target.value) || 0)}
                    className="w-full bg-[#0A0A0B] border border-white/10 rounded-lg px-3 py-2 text-xs text-white outline-none focus:border-indigo-500 select-text"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                    Tope Gratificación Art. 47 ($)
                  </label>
                  <div className="w-full bg-[#0A0A0B]/50 border border-white/10 rounded-lg px-3 py-2 text-xs text-slate-400">
                    Autocalculado: {formatMoney((sysImm * 4.75) / 12)}
                  </div>
                </div>
              </div>
              <button
                onClick={handleSaveSystemConfig}
                disabled={loading}
                className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs rounded-lg transition-colors cursor-pointer shadow-md shadow-indigo-600/10"
              >
                💾 Sincronizar Tasas Nube
              </button>
            </div>
          </div>

          {/* Email dispatch */}
          <div className="bg-[#16161A] border border-white/5 rounded-xl p-5 space-y-4 shadow-xl">
            <h2 className="text-sm font-bold text-slate-100 flex items-center gap-2 border-b border-white/5 pb-2">
              <Calendar className="w-4 h-4 text-indigo-400" /> Envío Masivo / Comunicados Oficiales
            </h2>
            <div className="space-y-3">
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                  Asunto del Correo masivo
                </label>
                <input
                  type="text"
                  value={sysAsunto}
                  onChange={(e) => setSysAsunto(e.target.value)}
                  placeholder="Ej: Nueva Ley de 40 Horas habilitada en Martinez Services"
                  className="w-full bg-[#0A0A0B] border border-white/10 rounded-lg px-3 py-2 text-xs text-white outline-none focus:border-indigo-500 select-text"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                  Mensaje
                </label>
                <textarea
                  rows={4}
                  value={sysMensaje}
                  onChange={(e) => setSysMensaje(e.target.value)}
                  placeholder="Estimados clientes, les informamos que..."
                  className="w-full bg-[#0A0A0B] border border-white/10 rounded-lg px-3 py-2 text-xs text-white outline-none focus:border-indigo-500 resize-none select-text"
                />
              </div>
              <button
                type="button"
                onClick={() => alert("✓ Notificación simulada por EmailJS")}
                className="w-full py-2.5 bg-[#16161A] hover:bg-[#0A0A0B] border border-white/10 hover:border-indigo-500 text-indigo-400 font-bold text-xs rounded-lg transition-colors cursor-pointer"
              >
                📢 Enviar Notificación a Clientes en Producción
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB CLEAN DATABASE */}
      {activeTab === "clean" && (
        <div className="max-w-xl mx-auto bg-[#16161A] border border-red-800/40 rounded-xl p-6 space-y-6 shadow-xl">
          <div className="flex items-start gap-4 text-red-400">
            <AlertTriangle className="w-10 h-10 flex-shrink-0" />
            <div>
              <h2 className="text-base font-extrabold mb-1">Pérdida de Transacciones de Prueba</h2>
              <p className="text-xs text-slate-400 leading-relaxed">
                Esta herramienta elimina **definitivamente** los registros operacionales (fichas, liquidaciones, asistencias, consumos de gastos comunes, etc.) generados durante el testing en tus bases de datos. Los perfiles principales de empresas y la configuración general del SaaS **no se verán afectados**.
              </p>
            </div>
          </div>

          <div className="border-t border-white/5 pt-4 space-y-3">
            <h3 className="text-xs font-bold text-slate-100 uppercase tracking-wider">
              1. Selecciona grupos a purgar
            </h3>
            <div className="grid grid-cols-2 gap-2 text-xs text-slate-400">
              <label className="flex items-center gap-2 cursor-pointer hover:text-white">
                <input
                  type="checkbox"
                  checked={purgerGroups.rrhh}
                  onChange={(e) => setPurgerGroups({ ...purgerGroups, rrhh: e.target.checked })}
                  className="rounded bg-[#0A0A0B] border-white/10 text-red-500 focus:ring-0 cursor-pointer"
                />
                <span>👤 RRHH (Fichas, Liquidaciones, Reloj)</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer hover:text-white">
                <input
                  type="checkbox"
                  checked={purgerGroups.condominio}
                  onChange={(e) => setPurgerGroups({ ...purgerGroups, condominio: e.target.checked })}
                  className="rounded bg-[#0A0A0B] border-white/10 text-red-500 focus:ring-0 cursor-pointer"
                />
                <span>🏢 Copropiedades (Morosidad, Reservas)</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer hover:text-white">
                <input
                  type="checkbox"
                  checked={purgerGroups.logistic}
                  onChange={(e) => setPurgerGroups({ ...purgerGroups, logistic: e.target.checked })}
                  className="rounded bg-[#0A0A0B] border-white/10 text-red-500 focus:ring-0 cursor-pointer"
                />
                <span>📦 Logística (Bodegas, Inventario)</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer hover:text-white">
                <input
                  type="checkbox"
                  checked={purgerGroups.sales}
                  onChange={(e) => setPurgerGroups({ ...purgerGroups, sales: e.target.checked })}
                  className="rounded bg-[#0A0A0B] border-white/10 text-red-500 focus:ring-0 cursor-pointer"
                />
                <span>🧾 Facturación (DTEs)</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer hover:text-white">
                <input
                  type="checkbox"
                  checked={purgerGroups.contab}
                  onChange={(e) => setPurgerGroups({ ...purgerGroups, contab: e.target.checked })}
                  className="rounded bg-[#0A0A0B] border-white/10 text-red-500 focus:ring-0 cursor-pointer"
                />
                <span>📒 Contabilidad (Asientos, Bancario)</span>
              </label>
            </div>
          </div>

          <div className="border-t border-white/5 pt-4 space-y-3">
            <h3 className="text-xs font-bold text-white uppercase tracking-wider">
              2. Confirmar frase de borrado
            </h3>
            <p className="text-xs text-slate-400">
              Por favor escribe exactamente la frase <strong className="text-red-400 font-bold">BORRAR DATOS DE PRUEBA</strong> para desbloquear la ejecución:
            </p>
            <input
              type="text"
              value={purgePhrase}
              onChange={(e) => setPurgePhrase(e.target.value)}
              placeholder="Confirmación de vaciado..."
              className="w-full bg-[#0A0A0B] border border-white/10 focus:border-red-500 rounded-lg px-3 py-2.5 text-xs text-white outline-none select-text"
            />
            <button
              onClick={runCleanDatabase}
              disabled={loading || purgePhrase !== "BORRAR DATOS DE PRUEBA"}
              className="w-full py-3 bg-red-600 hover:bg-red-500 disabled:opacity-40 disabled:hover:bg-red-600 text-white font-bold text-xs rounded-lg transition-colors cursor-pointer select-none flex items-center justify-center gap-1.5"
            >
              <Trash2 className="w-4 h-4" />
              <span>Vaciar Transacciones Seleccionadas</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
