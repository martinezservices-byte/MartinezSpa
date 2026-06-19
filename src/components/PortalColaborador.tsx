/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from "react";
import { 
  collection, 
  getDocs, 
  addDoc, 
  doc, 
  updateDoc, 
  query, 
  where,
  getDoc,
  serverTimestamp 
} from "firebase/firestore";
import { db } from "../firebase";
import { formatMoney, formatDate } from "../utils";
import { UserSquare2, Stamp, MapPin, Receipt, Landmark, CalendarDays, Award, PenTool } from "lucide-react";

interface PortalColaboradorProps {
  userEmail: string;
}

export default function PortalColaborador({ userEmail }: PortalColaboradorProps) {
  const [activeTab, setActiveTab] = useState<"inicio" | "remun" | "vacaciones" | "perfil">("inicio");
  const [empleado, setEmpleado] = useState<any>(null);
  const [empresa, setEmpresa] = useState<any>(null);
  const [liquidaciones, setLiquidaciones] = useState<any[]>([]);
  const [vacaciones, setVacaciones] = useState<any[]>([]);
  const [docsFirma, setDocsFirma] = useState<any[]>([]);
  const [asistenciaHoy, setAsistenciaHoy] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [timeStr, setTimeStr] = useState("");
  const [statusMsg, setStatusMsg] = useState("");

  // Forms
  const [vacDesde, setVacDesde] = useState("");
  const [vacHasta, setVacHasta] = useState("");
  const [vacObs, setVacObs] = useState("");
  const [solPconGoce, setSolPconGoce] = useState("vacaciones");
  const [antMonto, setAntMonto] = useState("");
  const [antMotivo, setAntMotivo] = useState("");

  // Signature states
  const [activeSignDoc, setActiveSignDoc] = useState<any>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);

  useEffect(() => {
    loadWorkerProfile();
    const interval = setInterval(() => {
      setTimeStr(new Date().toLocaleTimeString("es-CL"));
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  const loadWorkerProfile = async () => {
    setLoading(true);
    try {
      // Find employee file matching email active
      let empSnap = await getDocs(query(collection(db, "empleados"), where("correo_portal", "==", userEmail.toLowerCase().trim())));
      if (empSnap.empty) {
        empSnap = await getDocs(query(collection(db, "empleados"), where("correo", "==", userEmail.toLowerCase().trim())));
      }

      if (empSnap.empty) {
        setEmpleado(null);
        setLoading(false);
        return;
      }

      const empData: any = { id: empSnap.docs[0].id, ...empSnap.docs[0].data() };
      setEmpleado(empData);

      // Load employer configuration
      const empId = empData.entityId;
      if (empId) {
        const empDoc = await getDoc(doc(db, "empresas", empId));
        if (empDoc.exists()) {
          setEmpresa(empDoc.data());
        } else {
          const condoDoc = await getDoc(doc(db, "condominios", empId));
          if (condoDoc.exists()) setEmpresa(condoDoc.data());
        }
      }

      // Load additional modules in parallel
      await Promise.all([
        loadLiquidaciones(empData.id),
        loadVacaciones(empData.id),
        loadAsistenciaHoy(empData.id),
        loadDocsFirma(empData.id)
      ]);

    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const loadLiquidaciones = async (id: string) => {
    const qSnap = await getDocs(query(collection(db, "remuneraciones"), where("empleado_id", "==", id), where("visible_portal", "==", true)));
    setLiquidaciones(qSnap.docs.map(d => ({ id: d.id, ...d.data() })));
  };

  const loadVacaciones = async (id: string) => {
    const qSnap = await getDocs(query(collection(db, "vacaciones"), where("empleado_id", "==", id)));
    setVacaciones(qSnap.docs.map(d => ({ id: d.id, ...d.data() } as any)).filter(x => (x as any).estado !== "eliminada"));
  };

  const loadAsistenciaHoy = async (id: string) => {
    const pAct = new Date().toISOString().slice(0, 10);
    const qSnap = await getDocs(query(collection(db, "asistencia"), where("empleado_id", "==", id), where("fecha", "==", pAct)));
    setAsistenciaHoy(qSnap.docs.map(d => ({ id: d.id, ...d.data() })));
  };

  const loadDocsFirma = async (id: string) => {
    const qSnap = await getDocs(query(collection(db, "contratos"), where("empleado_id", "==", id), where("requiere_firma_trab", "==", true)));
    setDocsFirma(qSnap.docs.map(d => ({ id: d.id, ...d.data() } as any)).filter(x => !(x as any).firmado_trab));
  };

  const calculateChileanDays = (start: string, end: string) => {
    if (!start || !end) return 0;
    const s = new Date(start + "T12:00:00");
    const e = new Date(end + "T12:00:00");
    let count = 0;
    while (s <= e) {
      const day = s.getDay();
      if (day !== 0 && day !== 6) count++; // Monday to Friday
      s.setDate(s.getDate() + 1);
    }
    return count;
  };

  const handleMarkAttendance = async (type: "entrada" | "salida") => {
    if (!empleado) return;
    setGpsLoading(true);
    setStatusMsg("Obteniendo geolocalización GPS…");

    const saveRecord = async (lat: number | null, lng: number | null, accuracy: number | null, sinGps: boolean) => {
      try {
        const now = new Date();
        const hour = now.toLocaleTimeString("es-CL", { timeZone: "America/Santiago" });
        const dateStr = now.toISOString().slice(0, 10);
        const randHex = Math.random().toString(16).slice(2, 10).toUpperCase();

        let esAtraso = false;
        let minsAtraso = 0;

        if (type === "entrada" && empleado.hora_entrada) {
          const [hE, mE] = empleado.hora_entrada.split(":").map(Number);
          const minutesReceived = now.getHours() * 60 + now.getMinutes();
          const minutesExpected = hE * 60 + mE;
          const tolerance = empleado.tolerancia_atraso_min || 10;
          if (minutesReceived > minutesExpected + tolerance) {
            esAtraso = true;
            minsAtraso = minutesReceived - minutesExpected;
          }
        }

        await addDoc(collection(db, "asistencia"), {
          entityId: empleado.entityId,
          empleado_id: empleado.id,
          rut: empleado.rut,
          nombre: empleado.nombre,
          tipo: type,
          fecha: dateStr,
          hora: hour,
          lat,
          lng,
          precision: accuracy,
          sin_gps: sinGps,
          es_atraso: esAtraso,
          minutos_atraso: minsAtraso,
          csv_registro: randHex,
          periodo: now.toISOString().slice(0, 7),
          creado: serverTimestamp()
        });

        setStatusMsg(`✓ Marcación de ${type.toUpperCase()} registrada con éxito (${hour})`);
        loadAsistenciaHoy(empleado.id);
      } catch (err: any) {
        setStatusMsg("Error: " + err.message);
      } finally {
        setGpsLoading(false);
      }
    };

    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => saveRecord(pos.coords.latitude, pos.coords.longitude, pos.coords.accuracy, false),
        () => saveRecord(null, null, null, true),
        { enableHighAccuracy: true, timeout: 5000 }
      );
    } else {
      saveRecord(null, null, null, true);
    }
  };

  const handleCreateVacReq = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vacDesde || !vacHasta) return;
    const requested = calculateChileanDays(vacDesde, vacHasta);
    try {
      await addDoc(collection(db, "vacaciones"), {
        entityId: empleado.entityId,
        empleado_id: empleado.id,
        rut: empleado.rut,
        nombre: empleado.nombre,
        tipo: solPconGoce,
        desde: vacDesde,
        hasta: vacHasta,
        dias_solicitados: requested,
        observacion: vacObs,
        estado: "pendiente",
        creado: serverTimestamp()
      });
      alert(`✓ Solicitud de ${requested} días enviada al área de administración`);
      setVacDesde("");
      setVacHasta("");
      setVacObs("");
      loadVacaciones(empleado.id);
    } catch (err: any) {
      alert("Error: " + err.message);
    }
  };

  const handleCreateAntReq = async (e: React.FormEvent) => {
    e.preventDefault();
    const monto = parseFloat(antMonto) || 0;
    if (monto <= 0) return;
    try {
      await addDoc(collection(db, "anticipos"), {
        entityId: empleado.entityId,
        empleado_id: empleado.id,
        nombre: empleado.nombre,
        monto,
        motivo: antMotivo,
        estado: "pendiente",
        creado: serverTimestamp()
      });
      alert(`✓ Solicitud por ${formatMoney(monto)} registrada de forma conforme.`);
      setAntMonto("");
      setAntMotivo("");
    } catch (err: any) {
      alert("Error: " + err.message);
    }
  };

  // Professional digital signature handlers
  const handleOpenFirmaModal = (doc: any) => {
    setActiveSignDoc(doc);
    setTimeout(() => {
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.strokeStyle = "#1b4332";
          ctx.lineWidth = 3;
          ctx.lineCap = "round";
        }
      }
    }, 100);
  };

  const startDrawSign = (e: React.MouseEvent) => {
    setIsDrawing(true);
    const canvas = canvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext("2d");
      const rect = canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      ctx?.beginPath();
      ctx?.moveTo(x, y);
    }
  };

  const drawSign = (e: React.MouseEvent) => {
    if (!isDrawing) return;
    const canvas = canvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext("2d");
      const rect = canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      ctx?.lineTo(x, y);
      ctx?.stroke();
    }
  };

  const confirmDigitalSign = async () => {
    if (!activeSignDoc || !empleado) return;
    try {
      const randHex = Math.random().toString(36).substring(2, 10).toUpperCase();
      const stampStr = new Date().toISOString().replace("T", " ").slice(0, 19) + " UTC";

      await updateDoc(doc(db, "contratos", activeSignDoc.id), {
        firmado_trab: true,
        firma_trab_csv: randHex,
        firma_trab_txid: Math.random().toString(16).substring(2, 18).toUpperCase(),
        firma_trab_utc: stampStr,
        firma_trab_email: userEmail.toLowerCase().trim(),
        firma_trab_nombre: empleado.nombre,
        firma_trab_rut: empleado.rut
      });

      alert(`✓ Documento firmado digitalmente en conformidad.
Código de Verificación Único (CSV): ${randHex}`);
      setActiveSignDoc(null);
      loadDocsFirma(empleado.id);
    } catch (e: any) {
      alert("Error al firmar: " + e.message);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0A0A0B] flex items-center justify-center flex-col gap-4 text-slate-400">
        <div className="w-10 h-10 border-4 border-indigo-950/40 border-t-indigo-500 rounded-full animate-spin"></div>
        <p className="text-xs font-semibold">Cargando tu Portal de Colaborador...</p>
      </div>
    );
  }

  if (!empleado) {
    return (
      <div className="min-h-screen bg-[#0A0A0B] flex flex-col items-center justify-center p-6 text-center text-slate-400">
        <UserSquare2 className="w-16 h-16 text-indigo-500 mb-4" />
        <h2 className="text-white font-bold text-lg mb-2">Acceso No Vinculado</h2>
        <p className="max-w-xs text-xs text-slate-400 leading-relaxed">
          Tu correo <strong className="text-indigo-400 font-bold">{userEmail}</strong> existe en la cuenta pero aún no ha sido vinculado a una ficha de personal de Recursos Humanos. Contacta a tu administrador para habilitarlo.
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0A0A0B] text-slate-100 flex flex-col">
      {/* Mini top profile */}
      <div className="bg-[#16161A] border-b border-white/5 p-4 flex items-center justify-between mt-14 select-none">
        <div>
          <div className="text-[10px] uppercase font-bold tracking-wider text-slate-400">
            {empresa?.nombre || "Compañía"}
          </div>
          <h2 className="text-lg font-black text-white">{empleado.nombre}</h2>
          <p className="text-xs text-slate-400">
            RUT: {empleado.rut} · {empleado.cargo}
          </p>
        </div>
        <div className="w-12 h-12 rounded-full bg-indigo-950/20 text-xs font-bold text-indigo-400 flex items-center justify-center select-none border border-indigo-800/20 shadow">
          {empleado.nombre.charAt(0).toUpperCase()}
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 p-4 space-y-4 max-w-lg mx-auto w-full pb-20">
        {/* Navigation bar */}
        <div className="grid grid-cols-4 gap-2 bg-[#16161A] border border-white/5 rounded-xl p-1.5 shadow select-none">
          <button
            onClick={() => setActiveTab("inicio")}
            className={`py-2 rounded-lg text-xs font-extrabold transition-all cursor-pointer ${
              activeTab === "inicio" ? "bg-indigo-600 text-white shadow" : "text-slate-400 hover:text-white"
            }`}
          >
            🏠 Inicio
          </button>
          <button
            onClick={() => setActiveTab("remun")}
            className={`py-2 rounded-lg text-xs font-extrabold transition-all cursor-pointer ${
              activeTab === "remun" ? "bg-indigo-600 text-white shadow" : "text-slate-400 hover:text-white"
            }`}
          >
            💰 Liquidación
          </button>
          <button
            onClick={() => setActiveTab("vacaciones")}
            className={`py-2 rounded-lg text-xs font-extrabold transition-all cursor-pointer ${
              activeTab === "vacaciones" ? "bg-indigo-600 text-white shadow" : "text-slate-400 hover:text-white"
            }`}
          >
            🏖️ Vacaciones
          </button>
          <button
            onClick={() => setActiveTab("perfil")}
            className={`py-2 rounded-lg text-xs font-extrabold transition-all cursor-pointer ${
              activeTab === "perfil" ? "bg-indigo-600 text-white shadow" : "text-slate-400 hover:text-white"
            }`}
          >
            👤 Mi Perfil
          </button>
        </div>

        {/* TAB 1: INICIO */}
        {activeTab === "inicio" && (
          <div className="space-y-4">
            {/* Clock-in GPS Card */}
            <div className="bg-[#16161A] border border-white/5 rounded-xl p-5 text-center space-y-4 shadow-xl">
              <div className="text-[10px] uppercase font-bold tracking-wider text-slate-400">
                Reloj Control de Asistencia Oficial
              </div>
              <div className="text-4xl font-black font-mono tracking-widest text-indigo-400 leading-none mb-1">
                {timeStr || "00:00:00"}
              </div>
              <div className="text-xs text-slate-400 font-semibold border-b border-white/5 pb-4">
                {new Date().toLocaleDateString("es-CL", { weekday: "long", day: "numeric", month: "long" })}
              </div>

              {/* Status today */}
              {asistenciaHoy.length > 0 ? (
                <div className="bg-[#0A0A0B] border border-white/5 rounded-xl p-3 text-left space-y-2 text-xs">
                  <div className="text-slate-400 text-[10px] font-bold uppercase">Registros de Hoy:</div>
                  {asistenciaHoy.map((a) => (
                    <div key={a.id} className="flex justify-between items-center text-xs">
                      <span className="font-bold text-white">
                        {a.tipo === "entrada" ? "🟢 Entrada" : "🔴 Salida"}
                      </span>
                      <span className="font-mono text-slate-400">
                        {a.hora} {a.es_atraso && "⚠️ atraso"}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-xs text-slate-500 italic py-2">
                  No has registrado marcas de asistencia hoy
                </div>
              )}

              {/* Clock Buttons */}
              <div className="grid grid-cols-2 gap-3">
                <button
                  onClick={() => handleMarkAttendance("entrada")}
                  disabled={gpsLoading}
                  className="py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs rounded-xl transition-all shadow select-none cursor-pointer"
                >
                  🟢 ENTRADA
                </button>
                <button
                  onClick={() => handleMarkAttendance("salida")}
                  disabled={gpsLoading}
                  className="py-3 bg-transparent border-2 border-rose-500 hover:border-rose-400 hover:bg-rose-950/20 text-rose-400 font-black text-xs rounded-xl transition-all select-none cursor-pointer"
                >
                  🔴 SALIDA
                </button>
              </div>

              {statusMsg && (
                <div className="text-[11px] text-indigo-400 font-semibold select-none animate-pulse">
                  {statusMsg}
                </div>
              )}
            </div>

            {/* Quick Summary values */}
            <div className="bg-[#16161A] border border-white/5 rounded-xl p-4 space-y-3 shadow-xl">
              <div className="text-xs font-bold text-white flex items-center gap-1.5 border-b border-white/5 pb-2">
                <Landmark className="w-4 h-4 text-indigo-400" /> Resumen de Remuneraciones
              </div>
              <div className="flex justify-between items-center text-xs">
                <span className="text-slate-400">Sueldo Pactado Fijo</span>
                <span className="font-bold text-white font-mono">{formatMoney(empleado.sueldo_base)}</span>
              </div>
              <div className="flex justify-between items-center text-xs">
                <span className="text-slate-400 font-medium">AFP Asociada</span>
                <span className="font-bold text-white uppercase">{empleado.afp}</span>
              </div>
              <div className="flex justify-between items-center text-xs">
                <span className="text-slate-400">Salud</span>
                <span className="font-bold text-white uppercase">{empleado.tipo_salud} ({empleado.salud})</span>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: REMUN */}
        {activeTab === "remun" && (
          <div className="space-y-4 col-span-1">
            <h3 className="text-sm font-bold text-white border-b border-white/5 pb-2 flex items-center gap-1.5 select-none">
              <Receipt className="w-4 h-4 text-indigo-400" /> Liquidaciones de Sueldo Históricas
            </h3>
            {liquidaciones.length === 0 ? (
              <div className="p-10 bg-[#16161A] border border-white/5 rounded-xl text-center text-xs text-slate-400">
                No hay liquidaciones publicadas para revisión en tu portal.
              </div>
            ) : (
              liquidaciones.map((l) => (
                <div
                  key={l.id}
                  className="bg-[#16161A] border border-white/5 rounded-xl p-4 flex justify-between items-center shadow"
                >
                  <div>
                    <div className="text-xs font-bold text-white uppercase">{l.periodo}</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">Cargo: {l.cargo}</div>
                    <div className="text-[11px] text-slate-450 text-slate-400">Haberes: {formatMoney(l.total_haberes)}</div>
                  </div>
                  <div className="flex flex-col items-end gap-2">
                    <div className="text-sm font-bold text-indigo-400 font-mono">{formatMoney(l.liquido_pagar)}</div>
                    <button
                      onClick={() => (window as any).imprimirLiquidacionPorId ? (window as any).imprimirLiquidacionPorId(l.id) : alert("No disponible en pruebas")}
                      className="text-[11px] px-3 py-1.5 bg-[#0A0A0B] hover:bg-white/[0.02] border border-white/10 text-slate-300 hover:text-white rounded-lg transition-all cursor-pointer"
                    >
                      📄 Descargar PDF
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* TAB 3: VACACIONES */}
        {activeTab === "vacaciones" && (() => {
          const diasAcum = empleado?.vacaciones_acumuladas || 15;
          const diasUsados = empleado?.vacaciones_tomadas || 0;
          const diasDisp = Math.max(0, diasAcum - diasUsados);
          return (
            <div className="space-y-4">
              {/* Vacations Counters */}
              <div className="bg-[#16161A] border border-white/5 rounded-2xl p-5 text-center flex flex-col justify-center items-center relative overflow-hidden select-none shadow">
                <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 z-10">
                  Días de Vacaciones Disponibles
                </span>
                <div className="text-5xl font-black text-indigo-400 font-mono leading-none my-3 z-10">
                  {diasDisp}
                </div>
                <div className="text-xs text-slate-400 z-10 leading-snug">
                  Días acumulados: <strong className="text-white">{diasAcum}</strong> · Tomados: <strong className="text-amber-500">{diasUsados}</strong>
                </div>
              </div>

              {/* Application Request form */}
              <div className="bg-[#16161A] border border-white/10 rounded-2xl p-5 space-y-4 shadow-xl">
                <div className="text-xs font-bold text-white flex items-center gap-1.5 border-b border-white/5 pb-2">
                  <CalendarDays className="w-4 h-4 text-indigo-400" /> Enviar Solicitud de Descanso / Feriado
                </div>
              <form onSubmit={handleCreateVacReq} className="space-y-3">
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                      Fecha Desde
                    </label>
                    <input
                      type="date"
                      required
                      value={vacDesde}
                      onChange={(e) => setVacDesde(e.target.value)}
                      className="w-full bg-[#0A0A0B] border border-white/10 rounded-lg px-2 py-2 text-xs text-white focus:border-indigo-500 outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                      Fecha Hasta
                    </label>
                    <input
                      type="date"
                      required
                      value={vacHasta}
                      onChange={(e) => setVacHasta(e.target.value)}
                      className="w-full bg-[#0A0A0B] border border-white/10 rounded-lg px-2 py-2 text-xs text-white focus:border-indigo-500 outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                    Tipo de Solicitud o Justificativo
                  </label>
                  <select
                    value={solPconGoce}
                    onChange={(e) => setSolPconGoce(e.target.value)}
                    className="w-full bg-[#0A0A0B] border border-white/10 rounded-lg px-2 py-2 text-xs text-slate-200 focus:border-indigo-500 outline-none cursor-pointer"
                  >
                    <option value="vacaciones">🏖️ Vacaciones Legales (Días hábiles)</option>
                    <option value="con_goce">✅ Permiso Familiar Con Goce de Sueldo</option>
                    <option value="sin_goce">⚠️ Permiso Administrativo Sin Goce</option>
                    <option value="licencia">🏥 Licencia Médica (Presentar licencia)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                    Descripción / Observaciones
                  </label>
                  <input
                    type="text"
                    value={vacObs}
                    onChange={(e) => setVacObs(e.target.value)}
                    placeholder="Descripción del motivo de solicitud"
                    className="w-full bg-[#0A0A0B] border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:border-indigo-500 outline-none"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs rounded-lg transition-colors cursor-pointer"
                >
                  🚀 Enviar Solicitud a RRHH
                </button>
              </form>
            </div>

            {/* List historic requests */}
            <div className="bg-[#16161A] border border-white/5 rounded-2xl p-4 shadow">
              <div className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">
                Historial de Solicitudes Realizadas
              </div>
              {vacaciones.length === 0 ? (
                <div className="text-xs text-slate-500 italic py-2 text-center">No has enviado solicitudes previas</div>
              ) : (
                <div className="space-y-2">
                  {vacaciones.map((v) => (
                    <div key={v.id} className="bg-[#0A0A0B] border border-white/5 rounded-xl p-3 text-xs flex justify-between items-center">
                      <div>
                        <div className="font-bold text-white capitalize">{v.tipo.replace("_", " ")}</div>
                        <div className="text-slate-400 text-[10px] mt-0.5">{formatDate(v.desde)} al {formatDate(v.hasta)} · {v.dias_solicitados} días</div>
                        {v.observacion && <div className="text-slate-500 text-[10px] italic mt-0.5">"{v.observacion}"</div>}
                      </div>
                      <span className={`text-[10px] uppercase font-bold px-2.5 py-1 rounded-full ${
                        v.estado === "aprobada" ? "bg-emerald-950/20 text-[#2ea84f]" : v.estado === "rechazada" ? "bg-red-950/20 text-red-500" : "bg-amber-950/20 text-amber-500"
                      }`}>
                        {v.estado || "pendiente"}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        );
      })()}

        {/* TAB 4: PERFIL */}
        {activeTab === "perfil" && (
          <div className="space-y-4">
            {/* Profile info cards */}
            <div className="bg-[#16161A] border border-white/10 rounded-2xl p-5 space-y-4 shadow-xl">
              <div className="text-xs font-bold text-white flex items-center gap-1.5 border-b border-white/5 pb-2">
                <Award className="w-4 h-4 text-indigo-400" /> Antecedentes en la Ficha del Trabajador
              </div>
              <div className="space-y-2.5 text-xs text-slate-400">
                <div className="flex justify-between border-b border-white/5 pb-1.5"><span>RUT del Trabajador</span><strong className="text-white font-mono">{empleado.rut}</strong></div>
                <div className="flex justify-between border-b border-white/5 pb-1.5"><span>Fecha de Ingreso</span><strong className="text-white">{formatDate(empleado.fecha_ingreso)}</strong></div>
                <div className="flex justify-between border-b border-white/5 pb-1.5"><span>Tipo de Contrato</span><strong className="text-white capitalize">{empleado.tipo_contrato?.replace("_", " ")}</strong></div>
                <div className="flex justify-between border-b border-white/5 pb-1.5"><span>Sueldo Base Mensual</span><strong className="text-white font-mono">{formatMoney(empleado.sueldo_base)}</strong></div>
                <div className="flex justify-between border-b border-white/5 pb-1.5"><span>AFP Previsional</span><strong className="text-white uppercase">{empleado.afp}</strong></div>
                <div className="flex justify-between border-b border-white/5 pb-1.5"><span>Sistema de Salud</span><strong className="text-white uppercase">{empleado.tipo_salud || "Fonasa"}</strong></div>
                <div className="flex justify-between border-b border-white/5 pb-1.5"><span>Banco</span><strong className="text-white capitalize">{empleado.banco || "—"}</strong></div>
                <div className="flex justify-between border-b border-white/5 pb-1.5"><span>Cuenta</span><strong className="text-white font-mono">{empleado.num_cuenta || "—"} ({empleado.tipo_cuenta})</strong></div>
              </div>
            </div>

            {/* Signature Area: Enlaza directamente con las firmas pendientes */}
            <div className="bg-[#16161A] border border-white/10 rounded-2xl p-5 space-y-4 shadow-xl">
              <div className="text-xs font-bold text-white flex items-center gap-1.5 border-b border-white/5 pb-2">
                <Stamp className="w-4 h-4 text-indigo-400" /> Firma Digital de Documentos Contractuales
              </div>
              {docsFirma.length === 0 ? (
                <div className="text-xs text-slate-400 italic py-2 text-center">
                  ✅ No tienes contratos, anexos o finiquitos pendientes de firmar digitalmente.
                </div>
              ) : (
                <div className="space-y-3">
                  {docsFirma.map((d) => (
                    <div
                      key={d.id}
                      className="bg-[#0A0A0B] border border-white/5 rounded-xl p-3 flex justify-between items-center"
                    >
                      <div className="space-y-1">
                        <div className="text-xs font-bold text-white uppercase">{d.tipo_label || d.tipo}</div>
                        <div className="text-[10px] text-slate-500 font-mono">Monto: {formatMoney(d.sueldo_pactado)}</div>
                      </div>
                      <button
                        onClick={() => handleOpenFirmaModal(d)}
                        className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold text-[11px] rounded-lg transition-colors cursor-pointer flex items-center gap-1"
                      >
                        <PenTool className="w-3.5 h-3.5" />
                        <span>Firmar Doc</span>
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Advance Allowance Requests */}
            <div className="bg-[#16161A] border border-white/10 rounded-2xl p-5 space-y-4 shadow-xl">
              <div className="text-xs font-bold text-white flex items-center gap-1.5 border-b border-white/5 pb-2">
                <Landmark className="w-4 h-4 text-indigo-400" /> Solicitar Anticipo de Sueldo
              </div>
              <form onSubmit={handleCreateAntReq} className="space-y-3">
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                      Monto Solicitado ($)
                    </label>
                    <input
                      type="number"
                      required
                      value={antMonto}
                      onChange={(e) => setAntMonto(e.target.value)}
                      placeholder="Ej: 50000"
                      className="w-full bg-[#0A0A0B] border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:border-indigo-500 outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                      Motivo / Razón
                    </label>
                    <input
                      type="text"
                      required
                      value={antMotivo}
                      onChange={(e) => setAntMotivo(e.target.value)}
                      placeholder="Gastos médicos, transporte..."
                      className="w-full bg-[#0A0A0B] border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:border-indigo-500 outline-none"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  className="w-full py-2.5 bg-[#0A0A0B] border border-white/10 hover:border-indigo-500 hover:text-indigo-455 text-slate-400 font-bold text-xs rounded-lg transition-colors cursor-pointer"
                >
                  🚀 Enviar Solicitud de Anticipo
                </button>
              </form>
            </div>
          </div>
        )}
      </div>

      {/* Signature Modal */}
      {activeSignDoc && (
        <div className="fixed inset-0 bg-black/85 flex items-center justify-center p-4 z-[3000]">
          <div className="bg-[#16161A] border border-white/10 rounded-2xl w-full max-w-sm overflow-hidden shadow-2xl">
            <div className="p-4 border-b border-white/5 flex justify-between items-center bg-[#0A0A0B]/60">
              <h3 className="font-extrabold text-sm flex items-center gap-1.5 text-white">
                <PenTool className="w-4 h-4 text-indigo-400" /> Firmar: {activeSignDoc.tipo_label || activeSignDoc.tipo}
              </h3>
              <button
                onClick={() => setActiveSignDoc(null)}
                className="text-slate-450 hover:text-white text-sm cursor-pointer"
              >
                ✕
              </button>
            </div>
            <div className="p-5 space-y-4">
              <p className="text-xs text-slate-400 leading-relaxed">
                Dibuja tu firma en el recuadro con el dedo o mouse. Al continuar, firmas digitalmente bajo la Ley 19.799 Chilena.
              </p>
              
              {/* Canvas signature pad */}
              <div className="border-2 border-dashed border-white/10 bg-[#0A0A0B] rounded-xl overflow-hidden cursor-crosshair relative">
                <canvas
                  ref={canvasRef}
                  width={340}
                  height={150}
                  onMouseDown={startDrawSign}
                  onMouseMove={drawSign}
                  onMouseUp={() => setIsDrawing(false)}
                  onMouseLeave={() => setIsDrawing(false)}
                  className="block h-[150px] w-full"
                />
              </div>

              {/* Action Buttons */}
              <div className="flex gap-2 select-none pt-2">
                <button
                  type="button"
                  onClick={() => {
                    const canvas = canvasRef.current;
                    if (canvas) {
                      const ctx = canvas.getContext("2d");
                      ctx?.clearRect(0, 0, canvas.width, canvas.height);
                    }
                  }}
                  className="flex-1 py-2.5 bg-transparent border border-white/10 hover:border-red-500 text-red-500 text-xs font-bold rounded-lg cursor-pointer transition-colors"
                >
                  Limpiar
                </button>
                <button
                  type="button"
                  onClick={confirmDigitalSign}
                  className="flex-1 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-lg cursor-pointer transition-colors shadow"
                >
                  Aceptar Firma
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
