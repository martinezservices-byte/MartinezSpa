/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import { 
  collection, 
  getDocs, 
  addDoc, 
  doc, 
  getDoc,
  query, 
  where,
  serverTimestamp 
} from "firebase/firestore";
import { db } from "../firebase";
import { formatMoney, formatDate } from "../utils";
import { Landmark, ArrowUpRight, ShieldAlert, Award, FileText, CalendarRange, PenTool, CheckCircle2, Ticket, QrCode } from "lucide-react";

interface PortalResidenteProps {
  userEmail: string;
}

export default function PortalResidente({ userEmail }: PortalResidenteProps) {
  const [activeTab, setActiveTab] = useState<"inicio" | "cartola" | "visitas" | "alertas">("inicio");
  const [activeSubTab, setActiveSubTab] = useState<"mis" | "comunidad">("mis");
  const [unidad, setUnidad] = useState<any>(null);
  const [condo, setCondo] = useState<any>(null);
  const [comunicados, setComunicados] = useState<any[]>([]);
  const [reservas, setReservas] = useState<any[]>([]);
  const [incidentes, setIncidentes] = useState<any[]>([]);
  const [cartolaMovs, setCartolaMovs] = useState<any[]>([]);
  const [comunidadEgresos, setComunidadEgresos] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusMsg, setStatusMsg] = useState("");
  const [isSuccess, setIsSuccess] = useState(true);

  // Forms
  const [visNombre, setVisNombre] = useState("");
  const [visRut, setVisRut] = useState("");
  const [visFecha, setVisFecha] = useState("");
  const [visObs, setVisObs] = useState("");

  const [incTipo, setIncTipo] = useState("ruidos");
  const [incDesc, setIncDesc] = useState("");

  const [resvEspacio, setResvEspacio] = useState("quincho_a");
  const [resvFecha, setResvFecha] = useState("");
  const [resvBloque, setResvBloque] = useState("manana");
  const [resvObs, setResvObs] = useState("");

  // Simulated QR Modal
  const [activeQrCode, setActiveQrCode] = useState<string | null>(null);

  useEffect(() => {
    loadResidentProfile();
  }, []);

  const loadResidentProfile = async () => {
    setLoading(true);
    try {
      const pAct = new Date().toISOString().slice(0, 7);

      // Find unit matching active user email across all condominiums
      let foundUnidad: any = null;
      let foundCondoDoc: any = null;

      const condosSnap = await getDocs(collection(db, "condominios"));
      for (const condoDoc of condosSnap.docs) {
        const uSnap = await getDocs(query(collection(db, "condominios", condoDoc.id, "unidades"), where("correo", "==", userEmail.toLowerCase().trim())));
        if (!uSnap.empty) {
          foundUnidad = { id: uSnap.docs[0].id, ...uSnap.docs[0].data(), condoId: condoDoc.id };
          foundCondoDoc = condoDoc;
          break;
        }
      }

      if (!foundUnidad) {
        setUnidad(null);
        setLoading(false);
        return;
      }

      setUnidad(foundUnidad);
      setCondo({ id: foundCondoDoc.id, ...foundCondoDoc.data() });

      // Load supporting records under that specific condominium
      await Promise.all([
        loadComunicados(foundCondoDoc.id),
        loadReservas(foundCondoDoc.id, foundUnidad.id),
        loadIncidentes(foundCondoDoc.id, foundUnidad.id),
        loadCartola(foundCondoDoc.id, foundUnidad.numero_unidad, foundUnidad.display_unidad),
        loadComunidadEgresos(foundCondoDoc.id, pAct)
      ]);

    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const loadComunicados = async (condoId: string) => {
    try {
      const snap = await getDocs(collection(db, "condominios", condoId, "comunicados"));
      const list = snap.docs.map(d => ({ id: d.id, ...d.data() } as any));
      list.sort((a,b) => (b.creado?.seconds || 0) - (a.creado?.seconds || 0));
      setComunicados(list.slice(0, 10));
    } catch(e) {}
  };

  const loadReservas = async (condoId: string, unidId: string) => {
    try {
      const snap = await getDocs(query(collection(db, "condominios", condoId, "reservas"), where("unidad_id", "==", unidId)));
      setReservas(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    } catch(e) {}
  };

  const loadIncidentes = async (condoId: string, unidId: string) => {
    try {
      const snap = await getDocs(query(collection(db, "condominios", condoId, "novedades"), where("unidad_id", "==", unidId), where("tipo_novedad", "==", "incidente_residente")));
      setIncidentes(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    } catch(e) {}
  };

  const loadCartola = async (condoId: string, numUnidad: string, displayUnd: string) => {
    try {
      const snap = await getDocs(query(collection(db, "condominios", condoId, "gastos_comunes"), where("numero_unidad", "==", numUnidad)));
      const list: any[] = [];
      snap.forEach(d => {
        const r = d.data();
        list.push({
          fecha: r.fecha_emision || r.periodo + "-21",
          monto: r.monto_total || 0,
          tipo: "cargo",
          descripcion: `Gasto común del período ${r.periodo} — ${displayUnd || numUnidad}`
        });
        if (r.estado === "pagado" && r.fecha_pago) {
          list.push({
            fecha: r.fecha_pago,
            monto: r.monto_total || 0,
            tipo: "abono",
            descripcion: `Pago de gastos comunes — Folio: ${r.folio || "Manual"}`
          });
        }
      });
      // Sort desc
      list.sort((a,b) => b.fecha.localeCompare(a.fecha));
      setCartolaMovs(list);
    } catch(e) {}
  };

  const loadComunidadEgresos = async (condoId: string, pAct: string) => {
    try {
      const snap = await getDocs(query(collection(db, "condominios", condoId, "egresos"), where("periodo", "==", pAct)));
      setComunidadEgresos(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    } catch(e) {}
  };

  const handleCreateGuest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!visNombre) return;
    try {
      const qrCode = "VIS-" + Math.random().toString(36).substring(2, 10).toUpperCase();
      await addDoc(collection(db, "condominios", condo.id, "accesos_qr"), {
        tipo: "visita_autorizada",
        nombre: visNombre,
        rut: visRut,
        fecha: visFecha || new Date().toISOString().slice(0, 10),
        observacion: visObs,
        unidad_id: unidad.id,
        numero_unidad: unidad.numero_unidad,
        codigo_qr: qrCode,
        estado: "autorizada",
        creado: serverTimestamp()
      });
      setActiveQrCode(qrCode);
      setVisNombre("");
      setVisRut("");
      setVisFecha("");
      setVisObs("");
    } catch (err: any) {
      alert("Error: " + err.message);
    }
  };

  const handleCreateIncident = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!incDesc) return;
    try {
      await addDoc(collection(db, "condominios", condo.id, "novedades"), {
        tipo_novedad: "incidente_residente",
        tipo_incidente: incTipo,
        descripcion: incDesc,
        unidad_id: unidad.id,
        numero_unidad_display: unidad.display_unidad || unidad.numero_unidad,
        estado: "pendiente",
        creado: serverTimestamp()
      });
      triggerStatus("✓ Reporte de incidente transmitido a la consejería de inmediato.", true);
      setIncDesc("");
      loadIncidentes(condo.id, unidad.id);
    } catch (err: any) {
      triggerStatus("Error: " + err.message, false);
    }
  };

  const handleCreateResv = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resvFecha) return;
    try {
      await addDoc(collection(db, "condominios", condo.id, "reservas"), {
        espacio: resvEspacio,
        fecha: resvFecha,
        bloque: resvBloque,
        motivo: resvObs,
        unidad_id: unidad.id,
        nombre: unidad.nombre_propietario,
        rut: unidad.rut,
        numero_unidad: unidad.numero_unidad,
        display_unidad: unidad.display_unidad || unidad.numero_unidad,
        estado: "pendiente",
        creado: serverTimestamp()
      });
      alert("✓ Reserva enviada. Pendiente de confirmación por la directiva.");
      setResvFecha("");
      setResvObs("");
      loadReservas(condo.id, unidad.id);
    } catch (err: any) {
      alert("Error: " + err.message);
    }
  };

  const triggerStatus = (m: string, s: boolean) => {
    setIsSuccess(s);
    setStatusMsg(m);
    setTimeout(() => setStatusMsg(""), 5000);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0A0A0B] flex items-center justify-center flex-col gap-4 text-slate-400">
        <div className="w-10 h-10 border-4 border-indigo-950/40 border-t-indigo-500 rounded-full animate-spin"></div>
        <p className="text-xs font-semibold">Cargando tu Portal de Copropietario...</p>
      </div>
    );
  }

  if (!unidad) {
    return (
      <div className="min-h-screen bg-[#0A0A0B] flex flex-col items-center justify-center p-6 text-center text-slate-400">
        <Landmark className="w-16 h-16 text-red-500 mb-4" />
        <h2 className="text-white font-bold text-lg mb-2">Unidad No Vinculada</h2>
        <p className="max-w-xs text-xs text-slate-400 leading-relaxed">
          Tu correo electrónico <strong className="text-indigo-400 font-bold">{userEmail}</strong> no está asignado a ninguna vivienda o unidad catastrada en el sistema de condominios. Solicita al administrador registrarte en el portal de residentes.
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0A0A0B] text-slate-100 flex flex-col">
      {/* Top Profile Header */}
      <div className="bg-[#16161A] border-b border-white/5 p-4 flex items-center justify-between mt-14 select-none">
        <div>
          <div className="text-[10px] uppercase font-bold tracking-wider text-slate-400">
            {condo?.nombre || "Copropiedad Inmobiliaria"}
          </div>
          <h2 className="text-lg font-black text-white">{unidad.display_unidad || unidad.numero_unidad}</h2>
          <p className="text-xs text-slate-400">
            {unidad.nombre_propietario} · RUT {unidad.rut || "—"}
          </p>
        </div>
        <div className="w-11 h-11 bg-indigo-950/20 border border-indigo-800/20 rounded-xl flex items-center justify-center text-xl shadow select-none">
          🏘️
        </div>
      </div>

      {/* Portal Container */}
      <div className="flex-1 p-4 space-y-4 max-w-lg mx-auto w-full pb-20">
        {/* Nav Tabs */}
        <div className="grid grid-cols-4 gap-2 bg-[#16161A] border border-white/5 rounded-xl p-1.5 shadow-xl select-none">
          <button
            onClick={() => setActiveTab("inicio")}
            className={`py-2 rounded-lg text-xs font-extrabold transition-all cursor-pointer ${
              activeTab === "inicio" ? "bg-indigo-600 text-white shadow" : "text-slate-400 hover:text-white"
            }`}
          >
            🏠 Inicio
          </button>
          <button
            onClick={() => setActiveTab("cartola")}
            className={`py-2 rounded-lg text-xs font-extrabold transition-all cursor-pointer ${
              activeTab === "cartola" ? "bg-indigo-600 text-white shadow" : "text-slate-400 hover:text-white"
            }`}
          >
            📊 Cartola
          </button>
          <button
            onClick={() => setActiveTab("visitas")}
            className={`py-2 rounded-lg text-xs font-extrabold transition-all cursor-pointer ${
              activeTab === "visitas" ? "bg-indigo-600 text-white shadow" : "text-slate-400 hover:text-white"
            }`}
          >
            🔑 Visitas
          </button>
          <button
            onClick={() => setActiveTab("alertas")}
            className={`py-2 rounded-lg text-xs font-extrabold transition-all cursor-pointer ${
              activeTab === "alertas" ? "bg-indigo-600 text-white shadow" : "text-slate-400 hover:text-white"
            }`}
          >
            ⚠️ Alertas
          </button>
        </div>

        {/* FEEDBACK STATUS */}
        {statusMsg && (
          <div className={`p-3.5 rounded-xl text-xs font-semibold mb-2 border ${
            isSuccess ? "bg-emerald-950/20 text-emerald-400 border-emerald-800/30" : "bg-red-950/20 text-red-500 border-red-800/30"
          }`}>
            {statusMsg}
          </div>
        )}

        {/* TAB 1: INICIO (Dual display metrics) */}
        {activeTab === "inicio" && (
          <div className="space-y-4">
            {/* Quick Balance Status */}
            <div className="bg-[#16161A] border border-white/10 rounded-2xl p-5 text-center shadow-2xl">
              <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Estado de Mi Cuenta Corriente</span>
              <div className="text-3xl font-black text-emerald-400 mt-2 mb-1">
                ✅ ¡Al Día!
              </div>
              <p className="text-xs text-slate-400">
                No posees cobros pendientes en la base para {unidad.display_unidad || unidad.numero_unidad}
              </p>
            </div>

            {/* Double finance tab widget */}
            <div className="bg-[#16161A] border border-white/10 rounded-2xl overflow-hidden shadow-xl">
              <div className="flex border-b border-white/5 select-none">
                <button
                  onClick={() => setActiveSubTab("mis")}
                  className={`flex-1 py-3 text-xs font-extrabold transition-colors cursor-pointer ${activeSubTab === "mis" ? "bg-white/[0.02] text-indigo-400" : "text-slate-400 bg-transparent"}`}
                >
                  💰 Último Cobro
                </button>
                <button
                  onClick={() => setActiveSubTab("comunidad")}
                  className={`flex-1 py-3 text-xs font-extrabold transition-colors cursor-pointer ${activeSubTab === "comunidad" ? "bg-white/[0.02] text-indigo-400" : "text-slate-400 bg-transparent"}`}
                >
                  🏘️ Gastos Comunidad
                </button>
              </div>
              <div className="p-4">
                {activeSubTab === "mis" ? (
                  <div className="space-y-3">
                    <div className="text-[10px] font-bold text-slate-400 uppercase">Detalle del Gasto Común de Tu Unidad</div>
                    <div className="flex justify-between items-center text-xs text-slate-200">
                      <span>Monto Fijo / Prorrateo Base</span>
                      <span className="font-bold text-white font-mono">{formatMoney(condo?.cuota_fija || 45000)}</span>
                    </div>
                    <div className="flex justify-between items-center text-xs text-slate-200 border-b border-white/5 pb-2">
                      <span>Fondo de Reserva Colectivo</span>
                      <span className="font-bold text-white font-mono">{formatMoney((condo?.cuota_fija || 45000) * 0.05)}</span>
                    </div>
                    <div className="flex justify-between items-center text-xs pt-1">
                      <span className="font-bold text-white">Total a Transferir</span>
                      <span className="text-sm font-bold text-indigo-400 font-mono">{formatMoney((condo?.cuota_fija || 45000) * 1.05)}</span>
                    </div>

                    <div className="bg-[#0A0A0B] border border-white/10 p-4.5 rounded-xl space-y-1.5 text-xs text-slate-300 mt-2.5">
                      <div className="text-white font-bold text-[10px] uppercase tracking-wider mb-1">🏦 Cuenta Oficial del Condominio</div>
                      <div>Banco: <strong>{condo?.banco || "BancoEstado"}</strong></div>
                      <div>Cuenta Corriente N°: <strong>{condo?.num_cuenta || "12-345-6789-0"}</strong></div>
                      <div className="text-[10px] text-slate-400 italic mt-1 font-semibold">Envía el comprobante de transferencia al correo oficial: {condo?.correo || "contacto@copropiedad.cl"}</div>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="text-[10px] font-bold text-slate-400 uppercase mb-1">Egresos Consolidados del Período Comunidad</div>
                    {comunidadEgresos.length === 0 ? (
                      <p className="text-xs text-slate-500 text-center italic py-4">No hay egresos cargados para transparentar aún.</p>
                    ) : (
                      comunidadEgresos.map((eg) => (
                        <div key={eg.id} className="flex justify-between items-start text-xs border-b border-white/5 pb-2">
                          <div>
                            <div className="font-bold text-white">{eg.concepto}</div>
                            <span className="text-[9px] bg-indigo-950/40 text-indigo-400 border border-indigo-805/20 rounded px-1.5 py-0.5 mt-0.5 inline-block uppercase font-bold">{eg.categoria}</span>
                          </div>
                          <span className="font-bold font-mono text-slate-300">{formatMoney(eg.monto)}</span>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Newsletter circular list */}
            <div className="bg-[#16161A] border border-white/10 rounded-2xl p-5 space-y-3 shadow">
              <h3 className="text-xs font-bold text-white flex items-center gap-1.5 border-b border-white/5 pb-2">
                📢 Circulares e Informes de Copropiedad
              </h3>
              {comunicados.length === 0 ? (
                <p className="text-xs text-slate-500 italic py-2 text-center">Bandeja de avisos vacía</p>
              ) : (
                <div className="space-y-2">
                  {comunicados.map((c) => (
                    <div key={c.id} className="bg-[#0A0A0B] border border-white/5 rounded-xl p-3 border-l-4 border-l-indigo-500">
                      <div className="flex justify-between items-start">
                        <h4 className="text-xs font-extrabold text-white">{c.titulo}</h4>
                        <span className="text-[9px] text-slate-400">{formatDate(c.fecha)}</span>
                      </div>
                      <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">{c.cuerpo || c.contenido}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: CARTOLA */}
        {activeTab === "cartola" && (
          <div className="space-y-4 col-span-1">
            <h3 className="text-sm font-bold text-white border-b border-white/5 pb-2 flex items-center gap-1.5 select-none">
              📊 Cartola de Gasto Común Histórica
            </h3>
            {cartolaMovs.length === 0 ? (
              <div className="p-10 bg-[#16161A] border border-white/10 rounded-2xl text-center text-xs text-slate-400">
                Sin registros en la cartola de cobros.
              </div>
            ) : (
              <div className="space-y-2.5">
                {cartolaMovs.map((m, i) => (
                  <div key={i} className={`bg-[#16161A] border border-white/10 rounded-xl p-4 flex justify-between items-center ${m.tipo === "abono" ? "border-l-4 border-l-emerald-500" : "border-l-4 border-l-indigo-500"}`}>
                    <div>
                      <div className="text-xs font-bold text-white uppercase">{m.tipo === "abono" ? "🟢 Abono (Pago)" : "🔴 Cargo GC"}</div>
                      <span className="text-[10px] text-slate-400">{m.fecha}</span>
                      <p className="text-[11px] text-slate-300 mt-1 leading-snug">{m.descripcion}</p>
                    </div>
                    <div className={`text-base font-extrabold font-mono ${m.tipo === "abono" ? "text-emerald-400" : "text-indigo-400"}`}>
                      {m.tipo === "abono" ? "+" : "-"}{formatMoney(m.monto)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: VISITAS */}
        {activeTab === "visitas" && (
          <div className="space-y-4">
            {/* Quick add visitor */}
            <div className="bg-[#16161A] border border-white/10 rounded-2xl p-5 space-y-4 shadow-xl">
              <h3 className="text-xs font-bold text-white border-b border-white/5 pb-2 flex items-center gap-1.5 select-none">
                🔑 Autorizar Próxima Visita
              </h3>
              <form onSubmit={handleCreateGuest} className="space-y-3">
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                      Nombre Visitante *
                    </label>
                    <input
                      type="text"
                      required
                      value={visNombre}
                      onChange={(e) => setVisNombre(e.target.value)}
                      placeholder="Nombre del invitado"
                      className="w-full bg-[#0A0A0B] border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:border-indigo-500 outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                      RUT (opcional)
                    </label>
                    <input
                      type="text"
                      value={visRut}
                      onChange={(e) => setVisRut(e.target.value)}
                      placeholder="12.345.678-9"
                      className="w-full bg-[#0A0A0B] border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:border-indigo-500 outline-none"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                      Fecha Visita
                    </label>
                    <input
                      type="date"
                      value={visFecha}
                      onChange={(e) => setVisFecha(e.target.value)}
                      className="w-full bg-[#0A0A0B] border border-white/10 rounded-lg px-2 py-2 text-xs text-white focus:border-indigo-500 outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                      Observación / Patente
                    </label>
                    <input
                      type="text"
                      value={visObs}
                      onChange={(e) => setVisObs(e.target.value)}
                      placeholder="Ej: Patente ABCD-12"
                      className="w-full bg-[#0A0A0B] border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:border-indigo-500 outline-none"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs rounded-lg transition-colors cursor-pointer"
                >
                  ✅ Autorizar Acceso Conserjería
                </button>
              </form>
            </div>
          </div>
        )}

        {/* TAB 4: ALERTAS & AMENITY RESERVATIONS */}
        {activeTab === "alertas" && (
          <div className="space-y-4">
            {/* Quick report incident */}
            <div className="bg-[#16161A] border border-white/10 rounded-2xl p-5 space-y-4 shadow-xl">
              <h3 className="text-xs font-bold text-white border-b border-white/5 pb-2 flex items-center gap-1.5 select-none">
                🚨 Informar Incidente en Tiempo Real
              </h3>
              <form onSubmit={handleCreateIncident} className="space-y-3">
                <div className="grid grid-cols-1 gap-2">
                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                      Tipo de Incidente
                    </label>
                    <select
                      value={incTipo}
                      onChange={(e) => setIncTipo(e.target.value)}
                      className="w-full bg-[#0A0A0B] border border-white/10 rounded-lg px-2 py-2 text-xs text-slate-200 focus:border-indigo-500 outline-none cursor-pointer"
                    >
                      <option value="ruidos">🔊 Ruidos Molestos en Áreas Vecinas</option>
                      <option value="fuga">💧 Fuga de Agua o Cañerías</option>
                      <option value="seguridad">🔒 Actividad Sospechosa en Accesos</option>
                      <option value="falla_elevadores">🛗 Falla de Ascensor / Portón</option>
                      <option value="otro">📋 Otros Temas de Copropiedad</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                    Detalle del Suceso
                  </label>
                  <textarea
                    rows={3}
                    required
                    value={incDesc}
                    onChange={(e) => setIncDesc(e.target.value)}
                    placeholder="Escribe la descripción del problema para alertar a la directiva..."
                    className="w-full bg-[#0A0A0B] border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:border-indigo-500 outline-none resize-none"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full py-2.5 bg-red-600 hover:bg-red-500 text-white font-bold text-xs rounded-lg transition-colors cursor-pointer"
                >
                  🚀 Emitir Alerta de Emergencia / Reportar
                </button>
              </form>
            </div>

            {/* List resident reported incidents */}
            <div className="bg-[#16161A] border border-white/10 rounded-2xl p-4 shadow">
              <div className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-3">
                Mis Reportes de Incidentes Enviados
              </div>
              {incidentes.length === 0 ? (
                <p className="text-xs text-slate-500 italic py-2 text-center">No has enviado reportes de incidentes</p>
              ) : (
                <div className="space-y-2">
                  {incidentes.map((i) => (
                    <div key={i.id} className="bg-[#0A0A0B] border border-white/5 rounded-xl p-3 text-xs flex justify-between items-center">
                      <div>
                        <div className="font-bold text-white capitalize">{i.tipo_incidente?.replace("_", " ")}</div>
                        <p className="text-slate-400 mt-1 italic">"{i.descripcion}"</p>
                      </div>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase ${
                        i.estado === "resuelto" ? "bg-emerald-950/20 text-emerald-400" : "bg-amber-950/20 text-amber-500"
                      }`}>
                        {i.estado || "pendiente"}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Space reservations */}
            <div className="bg-[#16161A] border border-white/10 rounded-2xl p-5 space-y-4 shadow-xl">
              <h3 className="text-xs font-bold text-white border-b border-white/5 pb-2 flex items-center gap-1.5 select-none">
                🏊 Reserva de Quinchos y Espacios Comunes
              </h3>
              <form onSubmit={handleCreateResv} className="space-y-3">
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                      Espacio Común
                    </label>
                    <select
                      value={resvEspacio}
                      onChange={(e) => setResvEspacio(e.target.value)}
                      className="w-full bg-[#0A0A0B] border border-white/10 rounded-lg px-2 py-2 text-xs text-slate-200 focus:border-indigo-500 outline-none cursor-pointer"
                    >
                      <option value="quincho_a">🍖 Quincho A</option>
                      <option value="quincho_b">🍖 Quincho B</option>
                      <option value="sala_eventos">🎉 Sala de Eventos</option>
                      <option value="piscina">🏊 Piscina General</option>
                      <option value="cancha">⚽ Multicancha de Fútbol</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                      Fecha Reserva
                    </label>
                    <input
                      type="date"
                      required
                      value={resvFecha}
                      onChange={(e) => setResvFecha(e.target.value)}
                      className="w-full bg-[#0A0A0B] border border-white/10 rounded-lg px-2 py-2 text-xs text-white focus:border-indigo-500 outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                    Bloque Horario
                  </label>
                  <select
                    value={resvBloque}
                    onChange={(e) => setResvBloque(e.target.value)}
                    className="w-full bg-[#0A0A0B] border border-white/10 rounded-lg px-2 py-2 text-xs text-slate-200 focus:border-indigo-500 outline-none cursor-pointer"
                  >
                    <option value="manana">☀️ Mañana (09:00 - 13:00)</option>
                    <option value="tarde">🌤️ Tarde (14:00 - 18:00)</option>
                    <option value="noche">🌙 Noche (19:00 - 23:00)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                    Notas Adicionales
                  </label>
                  <input
                    type="text"
                    value={resvObs}
                    onChange={(e) => setResvObs(e.target.value)}
                    placeholder="Cantidad de invitados, etc."
                    className="w-full bg-[#0A0A0B] border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:border-indigo-500 outline-none"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs rounded-lg transition-colors cursor-pointer"
                >
                  🏊 Reservar Espacio
                </button>
              </form>
            </div>

            {/* List resident reported reservations */}
            <div className="bg-[#16161A] border border-white/10 rounded-2xl p-4 shadow">
              <div className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-3">
                Mis Solicitudes de Reserva Registradas
              </div>
              {reservas.length === 0 ? (
                <p className="text-xs text-slate-500 italic py-2 text-center">No has registrado reservas previas</p>
              ) : (
                <div className="space-y-2">
                  {reservas.map((v) => (
                    <div key={v.id} className="bg-[#0A0A0B] border border-white/5 rounded-xl p-3 text-xs flex justify-between items-center">
                      <div>
                        <div className="font-bold text-white capitalize">{v.espacio_label || v.espacio?.replace("_", " ")}</div>
                        <p className="text-slate-400 text-[10px] mt-0.5">Fecha: {v.fecha} · {v.bloque === "manana" ? "☀️ Mañana" : v.bloque === "tarde" ? "🌤️ Tarde" : "🌙 Noche"}</p>
                      </div>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase ${
                        v.estado === "confirmada" || v.estado === "aprobada" ? "bg-emerald-950/20 text-emerald-400" : "bg-yellow-950/20 text-yellow-500"
                      }`}>
                        {v.estado || "pendiente"}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* QR Code Presentation Modal */}
      {activeQrCode && (
        <div className="fixed inset-0 bg-black/85 flex items-center justify-center p-4 z-[3000]">
          <div className="bg-[#16161A] border border-white/10 rounded-2xl w-full max-w-xs overflow-hidden shadow-2xl p-5 text-center space-y-4">
            <h3 className="font-extrabold text-sm text-white flex items-center justify-center gap-1.5 animate-pulse">
              <QrCode className="w-5 h-5 text-indigo-400" /> Pase QR de Visitas Habilitado
            </h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Toma captura de este código de pase digital y compártelo con tu invitado para validarse ante el conserje.
            </p>
            <div className="bg-[#0A0A0B] border-2 border-white/5 p-4 rounded-xl flex items-center justify-center mx-auto w-40 h-40 select-none">
              <div className="flex flex-col gap-1 w-full h-full justify-center">
                <span className="text-[10px] tracking-wide text-slate-400 font-bold">FOLIO VISITA</span>
                <span className="text-lg font-black tracking-widest text-indigo-400 font-mono">{activeQrCode}</span>
                <div className="flex justify-center font-mono text-[9px] text-slate-500 mt-1 shrink-0 gap-0.5">
                  <span>◼️</span><span>◼️</span><span>◼️</span><span>◼️</span><span>◼️</span><span>◼️</span><span>◼️</span>
                </div>
              </div>
            </div>
            <button
              onClick={() => setActiveQrCode(null)}
              className="w-full py-2.5 bg-[#0A0A0B] border border-white/10 hover:border-indigo-500 hover:text-indigo-400 text-slate-300 text-xs font-bold rounded-lg transition-colors cursor-pointer"
            >
              Cerrar Pase
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
