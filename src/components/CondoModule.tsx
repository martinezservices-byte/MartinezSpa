/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import { 
  collection, 
  getDocs, 
  getDoc,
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
import { db } from "../firebase";
import { formatMoney, formatDate, validateRUT, formatRUT, downloadCSV } from "../utils";
import { Copy, PlusCircle, Trash, Edit, RefreshCw, FileSpreadsheet, FileText, CheckCircle2, DollarSign } from "lucide-react";
import ContabilidadModule from "./ContabilidadModule";

interface CondoModuleProps {
  condoId: string;
  subtab: string;
}

export default function CondoModule({ condoId, subtab }: CondoModuleProps) {
  const [unidades, setUnidades] = useState<any[]>([]);
  const [egresos, setEgresos] = useState<any[]>([]);
  const [morosos, setMorosos] = useState<any[]>([]);
  const [mantenimiento, setMantenimiento] = useState<any[]>([]);
  const [filtradoTorre, setFiltradoTorre] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState("");
  const [isSuccess, setIsSuccess] = useState(true);

  // Forms
  const [uTorre, setUTorre] = useState("");
  const [uNumero, setUNumero] = useState("");
  const [uNombre, setUNombre] = useState("");
  const [uRut, setURut] = useState("");
  const [uCorreo, setUCorreo] = useState("");
  const [uTel, setUTel] = useState("");
  const [uRol, setURol] = useState("propietario");
  const [uM2, setUM2] = useState<number>(50);
  const [uAlicuota, setUAlicuota] = useState<number>(1.2);
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  // Egreso Form
  const [egCat, setEgCat] = useState("Administración");
  const [egPeriodo, setEgPeriodo] = useState(new Date().toISOString().slice(0, 7));
  const [egConcepto, setEgConcepto] = useState("");
  const [egProveedor, setEgProveedor] = useState("");
  const [egNDoc, setEgNDoc] = useState("");
  const [egFecha, setEgFecha] = useState("");
  const [egMonto, setEgMonto] = useState("");

  const [pctFondo, setPctFondo] = useState(5);

  const [conserjeLogs, setConserjeLogs] = useState<any[]>([]);

  // Configuración de modalidad de cobro Chilenas (Prorrateo vs Cuota Fija)
  const [modalidadCobro, setModalidadCobro] = useState<"prorrateo" | "cuota_fija" >("prorrateo");
  const [cuotaFijaValor, setCuotaFijaValor] = useState<number>(50000);

  const loadCondoConfig = async () => {
    if (!condoId) return;
    try {
      const cDoc = await getDoc(doc(db, "condominios", condoId));
      if (cDoc.exists()) {
        const data = cDoc.data();
        setModalidadCobro(data.modalidad_cobro || "prorrateo");
        setCuotaFijaValor(data.cuota_fija || 50000);
      }
    } catch (e) {
      console.error("Error loading condo config", e);
    }
  };

  useEffect(() => {
    if (condoId) {
      loadCondoConfig();
      if (subtab === "unidades") loadUnidades();
      if (subtab === "egresos") loadEgresos();
      if (subtab === "morosidad") loadMorosos();
      if (subtab === "mant") loadMantenimiento();
      if (subtab === "conserje") loadConserjeLogs();
    }
  }, [condoId, subtab]);

  const loadUnidades = async () => {
    setLoading(true);
    try {
      const snap = await getDocs(collection(db, "condominios", condoId, "unidades"));
      setUnidades(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const loadEgresos = async () => {
    setLoading(true);
    try {
      const snap = await getDocs(collection(db, "condominios", condoId, "egresos"));
      setEgresos(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const loadMorosos = async () => {
    setLoading(true);
    try {
      const snap = await getDocs(collection(db, "condominios", condoId, "morosidad"));
      setMorosos(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const loadMantenimiento = async () => {
    setLoading(true);
    try {
      const snap = await getDocs(collection(db, "condominios", condoId, "mantenimiento"));
      setMantenimiento(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    } catch(e) {}
    setLoading(false);
  };

  const loadConserjeLogs = async () => {
    setLoading(true);
    try {
      const snap = await getDocs(collection(db, "condominios", condoId, "accesos_qr"));
      setConserjeLogs(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    } catch(e) {}
    setLoading(false);
  };

  const handleCreateUnidad = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uNumero || !uNombre) return;
    if (uRut && !validateRUT(uRut)) {
      triggerStatus("RUT de copropietario inválido", false);
      return;
    }
    setLoading(true);
    try {
      const rutForm = uRut ? formatRUT(uRut) : "";
      const display = `${uTorre ? uTorre + " - " : ""}${uNumero}`;
      const data = {
        torre: uTorre,
        numero_unidad: uNumero,
        display_unidad: display,
        nombre_propietario: uNombre,
        rut: rutForm,
        correo: uCorreo.toLowerCase().trim(),
        telefono: uTel,
        rol: uRol,
        m2: parseFloat(String(uM2)) || 0,
        alicuota_pct: parseFloat(String(uAlicuota)) || 0,
        estado: "activo",
        creado: serverTimestamp()
      };

      if (editingId) {
        await updateDoc(doc(db, "condominios", condoId, "unidades", editingId), data);
        triggerStatus("✓ Unidad modificada con éxito", true);
      } else {
        await addDoc(collection(db, "condominios", condoId, "unidades"), data);
        triggerStatus("✓ Nueva unidad agregada con éxito", true);
      }

      setUTorre("");
      setUNumero("");
      setUNombre("");
      setURut("");
      setUCorreo("");
      setUTel("");
      setEditingId(null);
      setShowAddModal(false);
      loadUnidades();
    } catch (err: any) {
      triggerStatus("Error: " + err.message, false);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateEgreso = async (e: React.FormEvent) => {
    e.preventDefault();
    const monto = parseFloat(egMonto) || 0;
    if (!egConcepto || monto <= 0) return;
    setLoading(true);
    try {
      await addDoc(collection(db, "condominios", condoId, "egresos"), {
        categoria: egCat,
        periodo: egPeriodo,
        concepto: egConcepto,
        proveedor: egProveedor,
        n_doc: egNDoc,
        fecha: egFecha || new Date().toISOString().slice(0, 10),
        monto,
        creado: serverTimestamp()
      });
      triggerStatus(`✓ Egreso por ${formatMoney(monto)} registrado en la cuenta.`, true);
      setEgConcepto("");
      setEgProveedor("");
      setEgNDoc("");
      setEgMonto("");
      loadEgresos();
    } catch (err: any) {
      triggerStatus("Error: " + err.message, false);
    } finally {
      setLoading(false);
    }
  };

  const deleteRecord = async (col: string, id: string) => {
    if (!confirm("¿Estás seguro de que deseas eliminar este registro?")) return;
    try {
      await deleteDoc(doc(db, "condominios", condoId, col, id));
      triggerStatus("✓ Registro eliminado con éxito", true);
      if (col === "unidades") loadUnidades();
      if (col === "egresos") loadEgresos();
      if (col === "morosidad") loadMorosos();
    } catch (e: any) {
      triggerStatus("Error: " + e.message, false);
    }
  };

  const handleEmitirGastosComunes = async () => {
    const periodo = prompt("Escribe el período de cobro (AAAA-MM):", new Date().toISOString().slice(0, 7));
    if (!periodo) return;
    const desc = prompt("Ingresa la glosa de cobro:", `Gasto Común Ordinario Período ${periodo}`);
    if (!desc) return;
    const venceStr = prompt("Fecha vencimiento del pago (AAAA-MM-DD):", new Date(Date.now() + 10 * 86400000).toISOString().slice(0, 10));
    if (!venceStr) return;

    setLoading(true);
    try {
      // 1) Sumar egresos de la comunidad en este mes
      const egSnap = await getDocs(query(collection(db, "condominios", condoId, "egresos"), where("periodo", "==", periodo)));
      let totalComunidad = 0;
      egSnap.forEach(d => { totalComunidad += d.data().monto || 0; });

      if (totalComunidad === 0) {
        if (!confirm("⚠️ Se detectaron $0 egresos registrados en este período. ¿Deseas continuar con cuota fija base?")) {
           setLoading(false);
           return;
        }
      }

      // 2) Sincronizar y actualizar configuración en base de datos
      await updateDoc(doc(db, "condominios", condoId), {
        modalidad_cobro: modalidadCobro,
        cuota_fija: cuotaFijaValor
      });

      const esProrrateo = modalidadCobro === "prorrateo";

      // 3) Obtener unidades copropietarios activas
      const uSnap = await getDocs(query(collection(db, "condominios", condoId, "unidades"), where("estado", "==", "activo")));
      const batch = writeBatch(db);

      uSnap.forEach(uDoc => {
        const u = uDoc.data();
        let base = esProrrateo 
          ? Math.round(totalComunidad * (u.alicuota_pct || 0) / 100)
          : cuotaFijaValor;

        const fondoReserva = Math.round(base * (pctFondo / 100));
        const totalAbonado = base + fondoReserva;

        const gcRef = doc(collection(db, "condominios", condoId, "gastos_comunes"));
        batch.set(gcRef, {
          periodo,
          unidad_id: uDoc.id,
          torre: u.torre || "",
          numero_unidad: u.numero_unidad || "",
          display_unidad: u.display_unidad || u.numero_unidad,
          nombre_propietario: u.nombre_propietario || "",
          rut: u.rut || "",
          correo: u.correo || "",
          monto_base: base,
          monto_fondo_reserva: fondoReserva,
          deuda_anterior: 0, // se cruza de morosidades
          monto_total: totalAbonado,
          fecha_vencimiento: venceStr,
          modalidad: esProrrateo ? "prorrateo" : "cuota_fija",
          alicuota_pct: u.alicuota_pct || 0,
          estado: "emitido",
          fecha: serverTimestamp()
        });
      });

      // 4) Guardar fondo reserva acumulado
      const frRef = doc(collection(db, "condominios", condoId, "fondo_reserva"));
      batch.set(frRef, {
        periodo,
        concepto: `Aporte Fondo Reserva Ordinaria period ${periodo}`,
        monto: Math.round(totalComunidad * (pctFondo / 100)),
        tipo: "ingreso",
        saldo_acumulado: 120000, // placeholder para saldo acumulado
        fecha: new Date().toISOString().slice(0,10),
        creado: serverTimestamp()
      });

      await batch.commit();
      triggerStatus(`✓ Gastos Comunes del período ${periodo} emitidos con éxito para ${uSnap.size} departamentos.`, true);
    } catch(err: any) {
      triggerStatus("Error en remisión: " + err.message, false);
    } finally {
      setLoading(false);
    }
  };

  const triggerStatus = (m: string, s: boolean) => {
    setIsSuccess(s);
    setStatus(m);
    setTimeout(() => setStatus(""), 5000);
  };

  const handleExportUnidadesCSV = () => {
    let csv = "Torre,Unidad,Copropietario,RUT,Correo,Telefono,m2,Alicuota,Rol,Estado\n";
    unidades.forEach((u) => {
      csv += `"${u.torre || ""}","${u.numero_unidad}","${u.nombre_propietario}","${u.rut || ""}","${u.correo || ""}","${u.telefono || ""}",${u.m2 || 0},${u.alicuota_pct || 0},"${u.rol}","${u.estado}"\n`;
    });
    downloadCSV(`Copropietarios_${condoId}.csv`, csv);
  };

  const handleEditUnidad = (u: any) => {
    setEditingId(u.id);
    setUTorre(u.torre || "");
    setUNumero(u.numero_unidad);
    setUNombre(u.nombre_propietario);
    setURut(u.rut || "");
    setUCorreo(u.correo || "");
    setUTel(u.telefono || "");
    setURol(u.rol || "propietario");
    setUM2(u.m2 || 50);
    setUAlicuota(u.alicuota_pct || 1.2);
    setShowAddModal(true);
  };

  // Filter lists
  const torresDisponibles = [...new Set(unidades.map(u => u.torre).filter(Boolean))];
  const filteredUnidades = unidades.filter(u => {
    const matchesTorre = !filtradoTorre || u.torre === filtradoTorre;
    const matchesSearch = !searchQuery || 
      [u.nombre_propietario, u.rut, u.numero_unidad, u.correo]
        .some(field => (field || "").toLowerCase().includes(searchQuery.toLowerCase()));
    return matchesTorre && matchesSearch;
  });

  return (
    <div className="space-y-6">
      {/* Tab Header Actions */}
      {status && (
        <div className={`p-3.5 rounded-xl text-xs font-semibold border ${
          isSuccess 
            ? "bg-emerald-950/20 text-emerald-400 border-emerald-800/30" 
            : "bg-red-950/20 text-red-400 border-red-800/30"
        }`}>
          {status}
        </div>
      )}

      {/* SUBTAB CONTENT: UNIDADES */}
      {subtab === "unidades" && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-3 items-center justify-between">
            <div className="flex gap-2.5">
              <button
                onClick={() => { setEditingId(null); setShowAddModal(true); }}
                className="flex items-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-lg cursor-pointer transition-all shadow-md shadow-indigo-600/10"
              >
                <PlusCircle className="w-4 h-4" /> Agregar Unidad
              </button>
              <button
                onClick={handleExportUnidadesCSV}
                className="flex items-center gap-1.5 px-4 py-2 bg-[#16161A] border border-white/10 text-slate-400 hover:text-white text-xs font-bold rounded-lg cursor-pointer transition-all"
              >
                <FileSpreadsheet className="w-4 h-4" /> Exportar Planilla (CSV)
              </button>
            </div>

            <div className="flex gap-2.5 flex-grow max-w-md">
              <select
                value={filtradoTorre}
                onChange={(e) => setFiltradoTorre(e.target.value)}
                className="bg-[#16161A] border border-white/10 text-slate-200 text-xs py-2 px-3.5 rounded-lg outline-none cursor-pointer focus:border-indigo-500"
              >
                <option value="">Todas las Torres</option>
                {torresDisponibles.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
              <input
                type="text"
                placeholder="Buscar por departamento, RUT o nombre..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="flex-1 bg-[#16161A] border border-white/10 text-slate-100 text-xs py-2 px-3.5 rounded-lg outline-none focus:border-indigo-500 transition-colors"
              />
            </div>
          </div>

          {/* Grid visual */}
          {loading ? (
            <div className="text-center py-10 text-xs text-slate-400">Cargando departamentos de la copropiedad...</div>
          ) : filteredUnidades.length === 0 ? (
            <div className="text-center py-10 bg-[#16161A] border border-white/5 rounded-2xl text-xs text-slate-400">
              Sin copropietarios registrados que coincidan con la búsqueda.
            </div>
          ) : (
            <div className="bg-[#16161A] border border-white/10 rounded-2xl overflow-hidden shadow-xl shadow-black/30">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#0A0A0B]/60 border-b border-white/5">
                    <th className="p-3.5 font-bold text-slate-400 uppercase tracking-wider text-[10px]">Torre / Sector</th>
                    <th className="p-3.5 font-bold text-slate-400 uppercase tracking-wider text-[10px]">Unidad</th>
                    <th className="p-3.5 font-bold text-slate-400 uppercase tracking-wider text-[10px]">Copropietario</th>
                    <th className="p-3.5 font-bold text-slate-400 uppercase tracking-wider text-[10px]">RUT</th>
                    <th className="p-3.5 font-bold text-slate-400 uppercase tracking-wider text-[10px]">Contacto</th>
                    <th className="p-3.5 font-bold text-slate-400 uppercase tracking-wider text-[10px] text-center">m²</th>
                    <th className="p-3.5 font-bold text-slate-400 uppercase tracking-wider text-[10px] text-center">Alícuota</th>
                    <th className="p-3.5 font-bold text-slate-400 uppercase tracking-wider text-[10px] text-right">Ficha</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredUnidades.map((u) => (
                    <tr key={u.id} className="border-b border-white/5 hover:bg-white/[0.02] transition-colors">
                      <td className="p-3.5">
                        <span className="bg-[#0A0A0B] text-slate-300 px-2.5 py-1 rounded border border-white/5 font-bold font-mono">
                          {u.torre || "—"}
                        </span>
                      </td>
                      <td className="p-3.5 font-bold text-white">{u.numero_unidad}</td>
                      <td className="p-3.5 text-slate-200">{u.nombre_propietario}</td>
                      <td className="p-3.5 font-mono text-slate-400">{u.rut || "—"}</td>
                      <td className="p-3.5">
                        <div className="text-white font-medium">{u.correo || "—"}</div>
                        <div className="text-[10px] text-slate-400">{u.telefono || "—"}</div>
                      </td>
                      <td className="p-3.5 text-center font-mono text-slate-300">{u.m2 || 0}</td>
                      <td className="p-3.5 text-center font-mono text-indigo-400 font-bold">
                        {u.alicuota_pct ? `${u.alicuota_pct}%` : "—"}
                      </td>
                      <td className="p-3.5 text-right space-x-2">
                        <button
                          onClick={() => handleEditUnidad(u)}
                          className="p-1.5 px-2.5 border border-white/10 hover:border-indigo-500 text-slate-400 hover:text-indigo-400 rounded-lg transition-colors cursor-pointer inline-flex items-center"
                        >
                          <Edit className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => deleteRecord("unidades", u.id)}
                          className="p-1.5 px-2.5 border border-white/10 hover:border-red-500 text-slate-400 hover:text-red-400 rounded-lg transition-colors cursor-pointer inline-flex items-center"
                        >
                          <Trash className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* SUBTAB CONTENT: GASTOS EMISSION */}
      {subtab === "gastos" && (
        <div className="max-w-xl mx-auto bg-[#16161A] border border-white/10 rounded-2xl p-6 space-y-4 shadow-xl">
          <h2 className="text-base font-extrabold text-white border-b border-white/5 pb-2.5 flex items-center gap-2 select-none">
            <DollarSign className="w-5 h-5 text-indigo-400" /> Sincronizar & Emitir Gastos Comunes del Mes en Chile
          </h2>
          <p className="text-xs text-slate-400 leading-relaxed">
            Puedes configurar la modalidad de cobros según el reglamento de copropiedad de tu condominio. El sistema calculará el cobro respectivo y sumará el fondo de reserva de mantención a cada colilla de pago.
          </p>
          <div className="space-y-4">
            {/* Modalidad Selector */}
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                Modalidad de Asignación de Cobro
              </label>
              <div className="grid grid-cols-2 gap-2 p-1 bg-[#0A0A0B] border border-white/10 rounded-xl">
                <button
                  type="button"
                  onClick={() => setModalidadCobro("prorrateo")}
                  className={`py-2 text-[11px] font-extrabold rounded-lg transition-all cursor-pointer ${
                    modalidadCobro === "prorrateo" ? "bg-indigo-600 text-white shadow" : "text-slate-400 hover:text-white"
                  }`}
                >
                  📊 Prorrateo por Alícuota
                </button>
                <button
                  type="button"
                  onClick={() => setModalidadCobro("cuota_fija")}
                  className={`py-2 text-[11px] font-extrabold rounded-lg transition-all cursor-pointer ${
                    modalidadCobro === "cuota_fija" ? "bg-indigo-600 text-white shadow" : "text-slate-400 hover:text-white"
                  }`}
                >
                  💵 Cuota Fija Mensual
                </button>
              </div>
            </div>

            {/* Custom Fixed value conditional input */}
            {modalidadCobro === "cuota_fija" && (
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                  Valor de la Cuota Fija ($ CLP)
                </label>
                <input
                  type="number"
                  min={1}
                  required
                  value={cuotaFijaValor}
                  onChange={(e) => setCuotaFijaValor(parseInt(e.target.value) || 0)}
                  className="bg-[#0A0A0B] border border-white/10 text-white text-xs py-2.5 px-3.5 rounded-lg outline-none w-full focus:border-indigo-500 transition-colors"
                />
                <span className="text-[10px] text-slate-500 mt-1 block">Cada departamento recibirá este cobro exacto de forma fija.</span>
              </div>
            )}

            {modalidadCobro === "prorrateo" && (
              <div className="bg-[#0A0A0B] p-3 rounded-xl border border-white/5 text-[10px] text-slate-400 leading-normal">
                💡 <strong>Modalidad Prorrateo:</strong> El procesador sumará todos los egresos del condominio del mes y distribuirá el costo exacto a cada departamento de acuerdo al porcentaje de copropiedad (alícuota catastral).
              </div>
            )}

            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                Fondo Reserva Ordinaria (%)
              </label>
              <input
                type="number"
                min={0}
                max={100}
                value={pctFondo}
                onChange={(e) => setPctFondo(parseInt(e.target.value) || 0)}
                className="bg-[#0A0A0B] border border-white/10 text-white text-xs py-2.5 px-3.5 rounded-lg outline-none w-full focus:border-indigo-500 transition-colors"
              />
            </div>
            <button
              onClick={handleEmitirGastosComunes}
              disabled={loading}
              className="w-full py-3 bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold text-xs rounded-lg transition-colors select-none shadow hover:bg-indigo-500 cursor-pointer text-center"
            >
              🚀 Ejecutar Generación & Enviar Cobranzas
            </button>
          </div>
        </div>
      )}

      {/* SUBTAB CONTENT: EGRESOS TAB */}
      {subtab === "egresos" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-4">
            <h2 className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-2">
              Historial de Gastos y Egresos Comunidad de Copropietarios
            </h2>
            {loading ? (
              <div className="text-center py-10 text-xs text-slate-400">Cargando egresos...</div>
            ) : egresos.length === 0 ? (
              <div className="text-center py-10 bg-[#16161A] border border-white/5 rounded-2xl text-xs text-slate-400">
                No hay egresos registrados. Ingresa el primer egreso usando el panel lateral.
              </div>
            ) : (
              <div className="bg-[#16161A] border border-white/10 rounded-2xl overflow-hidden shadow-xl">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#0A0A0B]/60 border-b border-white/5">
                      <th className="p-3.5 font-bold text-slate-400 uppercase tracking-wider text-[10px]">Periodo</th>
                      <th className="p-3.5 font-bold text-slate-400 uppercase tracking-wider text-[10px]">Categoría</th>
                      <th className="p-3.5 font-bold text-slate-400 uppercase tracking-wider text-[10px]">Concepto</th>
                      <th className="p-3.5 font-bold text-slate-400 uppercase tracking-wider text-[10px]">Proveedor/Doc</th>
                      <th className="p-3.5 font-bold text-slate-400 uppercase tracking-wider text-[10px] text-right">Monto</th>
                      <th className="p-3.5 font-bold text-slate-400 uppercase tracking-wider text-[10px] text-right">Acción</th>
                    </tr>
                  </thead>
                  <tbody>
                    {egresos.map((eg) => (
                      <tr key={eg.id} className="border-b border-white/5 hover:bg-white/[0.02] transition-colors">
                        <td className="p-3.5 font-mono font-bold text-white">{eg.periodo}</td>
                        <td className="p-3.5">
                          <span className="bg-[#0A0A0B] border border-white/5 px-2.5 py-1 rounded text-[10px] text-indigo-400 font-bold">
                            {eg.categoria}
                          </span>
                        </td>
                        <td className="p-3.5 font-bold text-white">{eg.concepto}</td>
                        <td className="p-3.5 text-slate-300">
                          <div className="text-white font-medium">{eg.proveedor || "—"}</div>
                          <div className="text-[10px] text-slate-400 font-mono">N° Doc: {eg.n_doc || "—"}</div>
                        </td>
                        <td className="p-3.5 text-right font-bold text-indigo-400 font-mono">
                          {formatMoney(eg.monto)}
                        </td>
                        <td className="p-3.5 text-right">
                          <button
                            onClick={() => deleteRecord("egresos", eg.id)}
                            className="p-1 px-2 border border-white/10 hover:border-red-500 text-slate-400 hover:text-red-400 rounded transition-colors cursor-pointer"
                          >
                            <Trash className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div style={{ maxWidth: "520px" }}>
            <div className="bg-[#16161A] border border-white/10 rounded-2xl p-5 space-y-4 h-fit shadow-xl">
              <h2 className="text-sm font-bold text-white flex items-center gap-1.5 border-b border-white/5 pb-2">
                <PlusCircle className="w-4 h-4 text-indigo-400" /> Registrar Egreso de la Comunidad
              </h2>
              <form onSubmit={handleCreateEgreso} className="space-y-3">
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                      Categoría Gasto
                    </label>
                    <select
                      value={egCat}
                      onChange={(e) => setEgCat(e.target.value)}
                      className="w-full bg-[#0A0A0B] border border-white/10 rounded-lg px-2 py-2 text-xs text-white focus:border-indigo-500 outline-none cursor-pointer"
                    >
                      <option value="Administración">💼 Administración</option>
                      <option value="Remuneraciones">👔 Sueldos / Previred</option>
                      <option value="Servicios Básicos">⚡ Electricidad / Agua / Gas</option>
                      <option value="Mantenciones">🔧 Mantenciones Elevadores</option>
                      <option value="Gastos Generales">📦 Insumos / Aseo</option>
                      <option value="Caja Chica">💰 Caja Chica</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                      Período Gasto
                    </label>
                    <input
                      type="month"
                      required
                      value={egPeriodo}
                      onChange={(e) => setEgPeriodo(e.target.value)}
                      className="w-full bg-[#0A0A0B] border border-white/10 rounded-lg px-2 py-2 text-xs text-white focus:border-indigo-500 outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                    Concepto / Glosa *
                  </label>
                  <input
                    type="text"
                    required
                    value={egConcepto}
                    onChange={(e) => setEgConcepto(e.target.value)}
                    placeholder="Ej: Consumo de agua sector áreas comunes"
                    className="w-full bg-[#0A0A0B] border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:border-indigo-500 outline-none"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                      Proveedor
                    </label>
                    <input
                      type="text"
                      value={egProveedor}
                      onChange={(e) => setEgProveedor(e.target.value)}
                      placeholder="Ej: Aguas del Altiplano"
                      className="w-full bg-[#0A0A0B] border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:border-indigo-500 outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                      N° Factura o Boleta
                    </label>
                    <input
                      type="text"
                      value={egNDoc}
                      onChange={(e) => setEgNDoc(e.target.value)}
                      placeholder="Ej: 1102930"
                      className="w-full bg-[#0A0A0B] border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:border-indigo-500 outline-none"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                      Fecha de Facturación
                    </label>
                    <input
                      type="date"
                      value={egFecha}
                      onChange={(e) => setEgFecha(e.target.value)}
                      className="w-full bg-[#0A0A0B] border border-white/10 rounded-lg px-2 py-2 text-xs text-white focus:border-indigo-500 outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                      Monto Total Gasto ($) *
                    </label>
                    <input
                      type="number"
                      required
                      min={1}
                      value={egMonto}
                      onChange={(e) => setEgMonto(e.target.value)}
                      placeholder="Ej: 145000"
                      className="w-full bg-[#0A0A0B] border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:border-indigo-500 outline-none"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs rounded-lg transition-colors cursor-pointer select-none"
                >
                  💾 Registrar Egreso
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* SUBTAB CONTENT: MOROSIDAD */}
      {subtab === "morosidad" && (
        <div className="space-y-4">
          <h2 className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-2">
            Registro General de Morosidades Activas del Condominio
          </h2>
          {loading ? (
            <div className="text-center py-10 text-xs text-slate-400">Cargando cartera morosa...</div>
          ) : morosos.length === 0 ? (
            <div className="text-center py-10 bg-[#16161A] border border-white/5 rounded-2xl text-xs text-slate-400">
              ¡Excelente transparencia! Sin unidades reportando morosidades de arrastre de momento.
            </div>
          ) : (
            <div className="bg-[#16161A] border border-white/10 rounded-2xl overflow-hidden shadow-xl">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#0A0A0B]/60 border-b border-white/5">
                    <th className="p-3.5 font-bold text-slate-400 uppercase tracking-wider text-[10px]">N° Depto/Casa</th>
                    <th className="p-3.5 font-bold text-slate-400 uppercase tracking-wider text-[10px]">Propietario / Arrendatario</th>
                    <th className="p-3.5 font-bold text-slate-400 uppercase tracking-wider text-[10px] text-center">Meses Atraso</th>
                    <th className="p-3.5 font-bold text-slate-400 uppercase tracking-wider text-[10px] text-right">Monto Deuda</th>
                    <th className="p-3.5 font-bold text-slate-400 uppercase tracking-wider text-[10px] text-center">Riesgo</th>
                    <th className="p-3.5 font-bold text-slate-400 uppercase tracking-wider text-[10px] text-right">Acción</th>
                  </tr>
                </thead>
                <tbody>
                  {morosos.map((m) => {
                    const esCritico = m.meses_atraso >= 3;
                    return (
                      <tr key={m.id} className="border-b border-white/5 hover:bg-white/[0.02] transition-colors">
                        <td className="p-3.5 font-bold text-white">{m.numero_unidad}</td>
                        <td className="p-3.5 text-slate-200">{m.nombre_residente || "—"}</td>
                        <td className="p-3.5 text-center font-mono text-slate-300">{m.meses_atraso} meses</td>
                        <td className="p-3.5 text-right font-bold text-red-400 font-mono">
                          {formatMoney(m.monto_adeudado)}
                        </td>
                        <td className="p-3.5 text-center">
                          <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full ${
                            esCritico 
                              ? "bg-red-950/20 text-red-400 border border-red-800/20" 
                              : "bg-amber-950/20 text-amber-500 border border-amber-800/20"
                          }`}>
                            {esCritico ? "🔴 Crítico" : "🟡 Alerta"}
                          </span>
                        </td>
                        <td className="p-3.5 text-right">
                          <button
                            onClick={() => deleteRecord("morosidad", m.id)}
                            className="p-1 px-2 border border-white/10 hover:border-red-500 text-slate-400 hover:text-red-400 rounded transition-colors cursor-pointer"
                          >
                            <Trash className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* SUBTAB CONTENT: MANTENIMIENTO */}
      {subtab === "mant" && (
        <div className="space-y-4">
          <h2 className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-2">
            Órdenes de Mantenimiento de Servicios e Infraestructura
          </h2>
          {loading ? (
            <div className="text-center py-10 text-xs text-slate-400">Cargando preventivos...</div>
          ) : mantenimiento.length === 0 ? (
            <div className="text-center py-10 bg-[#16161A] border border-white/5 rounded-2xl text-xs text-slate-400">
              No hay órdenes de mantenimiento preventivo catalogadas de momento.
            </div>
          ) : (
            <div className="bg-[#16161A] border border-white/10 rounded-2xl overflow-hidden shadow-xl">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#0A0A0B]/60 border-b border-white/5">
                    <th className="p-3.5 font-bold text-slate-400 uppercase tracking-wider text-[10px]">Fecha</th>
                    <th className="p-3.5 font-bold text-slate-400 uppercase tracking-wider text-[10px]">Área / Sector</th>
                    <th className="p-3.5 font-bold text-slate-400 uppercase tracking-wider text-[10px]">Descripción Falla / Trabajo</th>
                    <th className="p-3.5 font-bold text-slate-400 uppercase tracking-wider text-[10px]">Técnico Proveedor</th>
                    <th className="p-3.5 font-bold text-slate-400 uppercase tracking-wider text-[10px] text-center">Estado</th>
                  </tr>
                </thead>
                <tbody>
                  {mantenimiento.map((m) => (
                    <tr key={m.id} className="border-b border-white/5 hover:bg-white/[0.02] transition-colors">
                      <td className="p-3.5 font-mono text-slate-400">{m.fecha}</td>
                      <td className="p-3.5 font-bold text-white">{m.area}</td>
                      <td className="p-3.5 text-slate-300">{m.descripcion}</td>
                      <td className="p-3.5 text-slate-300">{m.responsable || "—"}</td>
                      <td className="p-3.5 text-center">
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          m.estado === "completado" ? "bg-emerald-950/20 text-emerald-400" : "bg-amber-950/20 text-amber-500"
                        }`}>
                          {m.estado}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* SUBTAB CONTENT: CONSERJE DELIVERIES */}
      {subtab === "conserje" && (
        <div className="space-y-4">
          <h2 className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-2">
            Registro Integrado de Consejería & Encomiendas
          </h2>
          {loading ? (
            <div className="text-center py-10 text-xs text-slate-400">Cargando bitácora de portería...</div>
          ) : conserjeLogs.length === 0 ? (
            <div className="text-center py-10 bg-[#16161A] border border-white/5 rounded-2xl text-xs text-slate-400">
              Sin registros en la bitácora de encomiendas de momento.
            </div>
          ) : (
            <div className="bg-[#16161A] border border-white/10 rounded-2xl overflow-hidden shadow-xl">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#0A0A0B]/60 border-b border-white/5">
                    <th className="p-3.5 font-bold text-slate-400 uppercase tracking-wider text-[10px]">Fecha / Hora</th>
                    <th className="p-3.5 font-bold text-slate-400 uppercase tracking-wider text-[10px]">Concepto Registro</th>
                    <th className="p-3.5 font-bold text-slate-400 uppercase tracking-wider text-[10px]">Depto</th>
                    <th className="p-3.5 font-bold text-slate-400 uppercase tracking-wider text-[10px]">Nombre Destinatario/Visita</th>
                    <th className="p-3.5 font-bold text-slate-400 uppercase tracking-wider text-[10px] text-center">Pase QR</th>
                    <th className="p-3.5 font-bold text-slate-400 uppercase tracking-wider text-[10px]">Estado</th>
                  </tr>
                </thead>
                <tbody>
                  {conserjeLogs.map((l) => {
                    return (
                      <tr key={l.id} className="border-b border-white/5 hover:bg-white/[0.02] transition-colors">
                        <td className="p-3.5 font-mono text-slate-400">{l.fecha_hora || formatDate(l.fecha)}</td>
                        <td className="p-3.5 font-semibold text-indigo-400">
                          {l.tipo === "visita_autorizada" ? "🔑 Visita Programada" : l.tipo === "encomienda" ? "📦 Encomienda" : l.tipo || "Control Acceso"}
                        </td>
                        <td className="p-3.5 font-bold text-white">{l.numero_unidad || "—"}</td>
                        <td className="p-3.5 text-slate-300">
                          <div className="font-medium text-white">{l.nombre || "—"}</div>
                          <span className="text-[10px] text-slate-400 font-mono">{l.rut || ""}</span>
                        </td>
                        <td className="p-3.5 text-center font-mono text-indigo-400 font-bold">{l.codigo_qr || "—"}</td>
                        <td className="p-3.5">
                          <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                            l.estado === "ingresó" || l.estado === "entregado" 
                              ? "bg-emerald-950/20 text-emerald-400" 
                              : "bg-amber-950/20 text-amber-500"
                          }`}>
                            {l.estado}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* SUBTAB CONTENT: CONTABILIDAD / SINCRO CONTABLE */}
      {subtab === "contabilidad" && (
        <ContabilidadModule entityId={condoId} entityType="condominio" />
      )}

      {/* POPUP MODAL: AGREGAR UNIDAD */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-[3000] select-none">
          <div className="bg-[#16161A] border border-white/10 rounded-2xl w-full max-w-md overflow-hidden shadow-2xl">
            <div className="p-4 border-b border-white/5 flex justify-between items-center bg-[#0A0A0B]/80">
              <h3 className="font-extrabold text-sm text-white">
                {editingId ? "✏️ Modificar Unidad de Copropiedad" : "🏠 Registrar Nueva Unidad"}
              </h3>
              <button
                onClick={() => { setEditingId(null); setShowAddModal(false); }}
                className="text-slate-400 hover:text-white text-sm cursor-pointer"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleCreateUnidad} className="p-5 space-y-4">
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                    Torre / Etapa / Bloque
                  </label>
                  <input
                    type="text"
                    value={uTorre}
                    onChange={(e) => setUTorre(e.target.value)}
                    placeholder="Ej: Torre A"
                    className="w-full bg-[#0A0A0B] border border-white/10 rounded-lg px-3 py-2 text-xs text-white outline-none focus:border-indigo-500 transition-colors"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                    Número Unidad / Depto *
                  </label>
                  <input
                    type="text"
                    required
                    value={uNumero}
                    onChange={(e) => setUNumero(e.target.value)}
                    placeholder="Ej: 402"
                    className="w-full bg-[#0A0A0B] border border-white/10 rounded-lg px-3 py-2 text-xs text-white outline-none focus:border-indigo-500 transition-colors"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                  Nombre Completo Copropietario *
                </label>
                <input
                  type="text"
                  required
                  value={uNombre}
                  onChange={(e) => setUNombre(e.target.value)}
                  placeholder="Ej: Gaudy Martínez"
                  className="w-full bg-[#0A0A0B] border border-white/10 rounded-lg px-3 py-2 text-xs text-white outline-none focus:border-indigo-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                    RUT
                  </label>
                  <input
                    type="text"
                    value={uRut}
                    onChange={(e) => setURut(e.target.value)}
                    placeholder="12.345.678-9"
                    className="w-full bg-[#0A0A0B] border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:border-indigo-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                    Celular Contacto
                  </label>
                  <input
                    type="tel"
                    value={uTel}
                    onChange={(e) => setUTel(e.target.value)}
                    placeholder="+56 9 xxxx xxxx"
                    className="w-full bg-[#0A0A0B] border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:border-indigo-500 outline-none"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                    Correo Notificación
                  </label>
                  <input
                    type="email"
                    value={uCorreo}
                    onChange={(e) => setUCorreo(e.target.value)}
                    placeholder="residente@mail.cl"
                    className="w-full bg-[#0A0A0B] border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:border-indigo-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                    Prorrateo / Alícuota (%)
                  </label>
                  <input
                    type="number"
                    step="0.0001"
                    min={0.0001}
                    max={100}
                    value={uAlicuota}
                    onChange={(e) => setUAlicuota(parseFloat(e.target.value) || 0)}
                    className="w-full bg-[#0A0A0B] border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:border-indigo-500 outline-none"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs rounded-lg transition-colors cursor-pointer"
              >
                {editingId ? "Guardar Modificaciones" : "💾 Guardar Unidad de Copropiedad"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
