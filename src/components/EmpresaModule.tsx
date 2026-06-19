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
  deleteDoc, 
  updateDoc, 
  getDoc,
  serverTimestamp 
} from "firebase/firestore";
import { db } from "../firebase";
import { 
  formatMoney, 
  formatDate, 
  validateRUT, 
  formatRUT, 
  calcularImpuestoUnico, 
  convertirNumeroALetras,
  downloadCSV
} from "../utils";
import { FileSpreadsheet, PlusCircle, Trash, Edit, CheckCircle, Calculator, FileText, Download } from "lucide-react";
import ContabilidadModule from "./ContabilidadModule";

interface EmpresaModuleProps {
  entityId: string;
  subtab: string;
}

export default function EmpresaModule({ entityId, subtab }: EmpresaModuleProps) {
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState("");
  const [isSuccess, setIsSuccess] = useState(true);

  // States list
  const [dtes, setDtes] = useState<any[]>([]);
  const [compras, setCompras] = useState<any[]>([]);
  const [empleados, setEmpleados] = useState<any[]>([]);
  const [contratos, setContratos] = useState<any[]>([]);
  const [liquidaciones, setLiquidaciones] = useState<any[]>([]);

  // DTE form
  const [dteTipo, setDteTipo] = useState("33"); // 33 Factura Electronica, 39 Boleta Electronica, 61 Nota Credito
  const [dteRut, setDteRut] = useState("");
  const [dteRazon, setDteRazon] = useState("");
  const [dteConcepto, setDteConcepto] = useState("");
  const [dteNeto, setDteNeto] = useState("");

  // Compras Form
  const [compRut, setCompRut] = useState("");
  const [compRazon, setCompRazon] = useState("");
  const [compTotal, setCompTotal] = useState("");
  const [compGlosa, setCompGlosa] = useState("");

  // Empleados Form
  const [empNom, setEmpNom] = useState("");
  const [empRut, setEmpRut] = useState("");
  const [empCorreo, setEmpCorreo] = useState("");
  const [empCargo, setEmpCargo] = useState("");
  const [empIngreso, setEmpIngreso] = useState("");
  const [empSueldo, setEmpSueldo] = useState("");
  const [empAfp, setEmpAfp] = useState("provida");
  const [empSalud, setEmpSalud] = useState("fonasa");
  const [empCotSalud, setEmpCotSalud] = useState("7.0"); // % or UF
  const [showAddEmp, setShowAddEmp] = useState(false);

  // Overtime Form / S12
  const [selEmp, setSelEmp] = useState("");
  const [horasExt, setHorasExt] = useState("");
  const [liqColacion, setLiqColacion] = useState("45000");
  const [liqMovil, setLiqMovil] = useState("35000");

  useEffect(() => {
    if (entityId) {
      if (subtab === "dte") loadDtes();
      if (subtab === "compras") loadCompras();
      if (subtab === "personal") loadPersonal();
      if (subtab === "remun") loadRemuneraciones();
    }
  }, [entityId, subtab]);

  const loadDtes = async () => {
    setLoading(true);
    try {
      const snap = await getDocs(collection(db, "documentos_emitidos"));
      setDtes(snap.docs.map(d => ({ id: d.id, ...d.data() })).filter((x: any) => x.entityId === entityId));
    } catch(e) {}
    setLoading(false);
  };

  const loadCompras = async () => {
    setLoading(true);
    try {
      const snap = await getDocs(collection(db, "libro_compras"));
      setCompras(snap.docs.map(d => ({ id: d.id, ...d.data() })).filter((x: any) => x.entityId === entityId));
    } catch(e) {}
    setLoading(false);
  };

  const loadPersonal = async () => {
    setLoading(true);
    try {
      const snap = await getDocs(collection(db, "empleados"));
      const list = snap.docs.map(d => ({ id: d.id, ...d.data() })).filter((x: any) => x.entityId === entityId);
      setEmpleados(list);
      if (list.length > 0 && !selEmp) setSelEmp(list[0].id);
    } catch(e) {}
    setLoading(false);
  };

  const loadRemuneraciones = async () => {
    setLoading(true);
    try {
      const snap = await getDocs(collection(db, "remuneraciones"));
      setLiquidaciones(snap.docs.map(d => ({ id: d.id, ...d.data() })).filter((x: any) => x.entityId === entityId));
    } catch(e) {}
    setLoading(false);
  };

  const triggerStatus = (m: string, s: boolean) => {
    setIsSuccess(s);
    setStatus(m);
    setTimeout(() => setStatus(""), 5000);
  };

  const handleEmitirDTE = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dteRut || !dteRazon || !dteNeto) return;
    if (!validateRUT(dteRut)) {
      triggerStatus("RUT de cliente DTE inválido", false);
      return;
    }
    const neto = Math.round(parseFloat(dteNeto)) || 0;
    const iva = Math.round(neto * 0.19);
    const total = neto + iva;
    const folioStr = "DTE-" + Math.floor(1000 + Math.random() * 9000);

    setLoading(true);
    try {
      await addDoc(collection(db, "documentos_emitidos"), {
        entityId,
        tipo_dte: dteTipo,
        folio: folioStr,
        rut_receptor: formatRUT(dteRut),
        razon_social: dteRazon,
        concepto: dteConcepto,
        neto,
        iva,
        total,
        total_letras: convertirNumeroALetras(total) + " PESOS CHILENOS",
        fecha: new Date().toISOString().slice(0, 10),
        creado: serverTimestamp()
      });
      triggerStatus(`✓ DTE ${folioStr} emitido de forma conforme. IVA registrado: ${formatMoney(iva)}`, true);
      setDteRut("");
      setDteRazon("");
      setDteConcepto("");
      setDteNeto("");
      loadDtes();
    } catch(err: any) {
      triggerStatus("Error DTE: " + err.message, false);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateCompra = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!compRut || !compTotal) return;
    if (!validateRUT(compRut)) {
      triggerStatus("RUT de proveedor inválido", false);
      return;
    }
    const totalVal = Math.round(parseFloat(compTotal)) || 0;
    const neto = Math.round(totalVal / 1.19);
    const iva = totalVal - neto;

    setLoading(true);
    try {
      await addDoc(collection(db, "libro_compras"), {
        entityId,
        rut_proveedor: formatRUT(compRut),
        razon_social: compRazon,
        glosa: compGlosa,
        total: totalVal,
        neto,
        iva,
        fecha: new Date().toISOString().slice(0, 10),
        creado: serverTimestamp()
      });
      triggerStatus(`✓ Factura ingresada. IVA Crédito Fiscal: ${formatMoney(iva)}`, true);
      setCompRut("");
      setCompRazon("");
      setCompTotal("");
      setCompGlosa("");
      loadCompras();
    } catch(err: any) {
      triggerStatus("Error: " + err.message, false);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateEmpRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!empNom || !empRut || !empSueldo) return;
    if (!validateRUT(empRut)) {
      triggerStatus("RUT de empleado inválido", false);
      return;
    }
    setLoading(true);
    try {
      const cleanMail = empCorreo.toLowerCase().trim();
      await addDoc(collection(db, "empleados"), {
        entityId,
        nombre: empNom,
        rut: formatRUT(empRut),
        correo_portal: cleanMail,
        correo: cleanMail,
        cargo: empCargo,
        fecha_ingreso: empIngreso || new Date().toISOString().slice(0, 10),
        sueldo_base: parseFloat(empSueldo) || 0,
        afp: empAfp,
        tipo_salud: empSalud,
        salud: empCotSalud, // can be % or contract UF
        estado: "activo",
        creado: serverTimestamp()
      });
      triggerStatus("✓ Nuevo empleado enrolado con éxito", true);
      setEmpNom("");
      setEmpRut("");
      setEmpCorreo("");
      setEmpCargo("");
      setEmpSueldo("");
      setShowAddEmp(false);
      loadPersonal();
    } catch (err: any) {
      triggerStatus("Error: " + err.message, false);
    } finally {
      setLoading(false);
    }
  };

  // Chilean Legal Salary Engine -- 42 hours progressive factor & UTM steps
  const handleCalcularLiquidacion = async (e: React.FormEvent) => {
    e.preventDefault();
    const w = empleados.find(x => x.id === selEmp);
    if (!w) return;

    setLoading(true);
    try {
      const sueldoBase = w.sueldo_base || 0;
      const horasVal = parseFloat(horasExt) || 0;

      // progressive 42-hour Chilean weekly surcharge multiplier factor
      // Base Hourly rate calculation: (Sueldo Base / 30) * (7 / 42) * 1.5
      // 7 / 42 ratio translates to 1/180 historically, but is precisely 0.1666 under 42 hours rules.
      // 0.1666 * 1.5 surcharge = 0.0059523 factor!
      const hourlyRate = (sueldoBase / 30) * (7 / 42);
      const overtimeRate = hourlyRate * 1.5;
      const overtimeMonto = Math.round(horasVal * overtimeRate);

      const colacion = Math.round(parseFloat(liqColacion)) || 0;
      const movil = Math.round(parseFloat(liqMovil)) || 0;

      const totalHaberesImponibles = sueldoBase + overtimeMonto;
      const totalHaberesNoImponibles = colacion + movil;
      const totalHaberes = totalHaberesImponibles + totalHaberesNoImponibles;

      // AFP rates based on select indicators (provida 11.45, capital 11.44, habitat 11.27, modelo 10.58)
      let afpPct = 11.45;
      if (w.afp === "habitat") afpPct = 11.27;
      if (w.afp === "modelo") afpPct = 10.58;
      if (w.afp === "capital") afpPct = 11.44;

      const descAfp = Math.round((totalHaberesImponibles * afpPct) / 100);

      // Previred Split: 7% Health minimum
      let descSalud = Math.round(totalHaberesImponibles * 0.07);
      if (w.tipo_salud === "isapre") {
        const ufRateVal = parseFloat(w.salud) || 0;
        // Assuming April/May 2026 UF value of ~38,200 chilean pesos
         descSalud = Math.round(ufRateVal * 38200);
      }

      // Seguro de cesantia (0.6% worker charge by contracts)
      const descCesantia = Math.round(totalHaberesImponibles * 0.006);

      const totalLeyesSociales = descAfp + descSalud + descCesantia;
      const baseTributable = totalHaberesImponibles - totalLeyesSociales;

      // Second Category UTM Unique Income Tax
      const UTMValue = 66000; // estimated 2026 CLP
      const descImpuestoUnico = calcularImpuestoUnico(baseTributable, UTMValue);

      const totalDescuentos = totalLeyesSociales + descImpuestoUnico;
      const liquidoRecibido = totalHaberes - totalDescuentos;

      const periodoStr = new Date().toISOString().slice(0, 7);

      await addDoc(collection(db, "remuneraciones"), {
        entityId,
        empleado_id: w.id,
        nombre: w.nombre,
        rut: w.rut,
        cargo: w.cargo || "Colaborador",
        periodo: periodoStr,
        horas_extras: horasVal,
        colacion,
        movilizacion: movil,
        sueldo_base: sueldoBase,
        haberes_imponibles: totalHaberesImponibles,
        haberes_no_imponibles: totalHaberesNoImponibles,
        total_haberes: totalHaberes,
        horas_extras_monto: overtimeMonto,
        descuento_afp: descAfp,
        descuento_salud: descSalud,
        descuento_cesantia: descCesantia,
        descuento_leyes_sociales: totalLeyesSociales,
        base_tributable: baseTributable,
        impuesto_unico: descImpuestoUnico,
        total_descuentos: totalDescuentos,
        liquido_pagar: liquidoRecibido,
        visible_portal: true,
        creado: serverTimestamp()
      });

      triggerStatus(`✓ Liquidación del período procesada en conformidad para ${w.nombre}. Líquido: ${formatMoney(liquidoRecibido)}`, true);
      setHorasExt("");
      loadRemuneraciones();
    } catch(err: any) {
      triggerStatus("Error en cálculo: " + err.message, false);
    } finally {
      setLoading(false);
    }
  };

  const deleteRow = async (col: string, id: string) => {
    if (!confirm("¿Seguro que deseas eliminar este registro histórico?")) return;
    try {
      await deleteDoc(doc(db, col, id));
      triggerStatus("✓ Registro eliminado con éxito", true);
      if (col === "documentos_emitidos") loadDtes();
      if (col === "libro_compras") loadCompras();
      if (col === "empleados") loadPersonal();
      if (col === "remuneraciones") loadRemuneraciones();
    } catch(e: any) {
      triggerStatus("Error: " + e.message, false);
    }
  };

  const handleExportDtenCSV = () => {
    let csv = "Folio,Tipo DTE,Receptor RUT,Razon Social,Fianza/Concepto,Neto,IVA,Total,Fecha\n";
    dtes.forEach((d) => {
      csv += `"${d.folio}","${d.tipo_dte}","${d.rut_receptor}","${d.razon_social}","${d.concepto || ""}",${d.neto},${d.iva},${d.total},"${d.fecha}"\n`;
    });
    downloadCSV(`Libro_Ventas_${entityId}.csv`, csv);
  };

  return (
    <div className="space-y-6">
      {status && (
        <div className={`p-3 rounded-lg text-xs font-semibold border ${
          isSuccess ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20" : "bg-red-500/10 text-red-400 border-red-500/20"
        }`}>
          {status}
        </div>
      )}

      {/* SUBTAB CONTENT: DOCUMENTOS EMITIDOS (LIBRO VENTAS) */}
      {subtab === "dte" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-4">
            <div className="flex justify-between items-center mb-2 select-none">
              <h2 className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                Libro de Ventas y DTEs Emitidos Electrónicamente
              </h2>
              <button
                onClick={handleExportDtenCSV}
                className="flex items-center gap-1 px-3 py-1 bg-transparent border border-white/10 text-slate-400 hover:text-white text-xs font-bold rounded-lg cursor-pointer transition-colors"
              >
                <Download className="w-3.5 h-3.5" /> CSV Libro
              </button>
            </div>

            {loading ? (
              <div className="text-center py-10 text-xs text-slate-400">Cargando DTEs...</div>
            ) : dtes.length === 0 ? (
              <div className="text-center py-10 bg-[#16161A] border border-white/5 rounded-xl text-xs text-slate-400">
                Sin facturas o boletas emitidas registradas para esta empresa.
              </div>
            ) : (
              <div className="bg-[#16161A] border border-white/5 rounded-xl overflow-hidden shadow-xl">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#0A0A0B] border-b border-white/5">
                      <th className="p-3 font-semibold text-slate-400">Fecha</th>
                      <th className="p-3 font-semibold text-slate-400">Folio</th>
                      <th className="p-3 font-semibold text-slate-400">Receptor RUT/Nombre</th>
                      <th className="p-3 font-semibold text-slate-400 text-right">Neto</th>
                      <th className="p-3 font-semibold text-slate-400 text-right">IVA (19%)</th>
                      <th className="p-3 font-semibold text-slate-400 text-right">Total</th>
                      <th className="p-3 font-semibold text-slate-400 text-right">Acción</th>
                    </tr>
                  </thead>
                  <tbody>
                    {dtes.map((d) => (
                      <tr key={d.id} className="border-b border-white/5 hover:bg-[#1f242c]/50 transition-colors">
                        <td className="p-3 font-mono">{d.fecha}</td>
                        <td className="p-3 font-bold text-emerald-500 font-mono">
                          {d.folio}
                          <span className="block text-[9px] text-slate-500 uppercase">
                            DTE {d.tipo_dte === "33" ? "Factura" : "Boleta"}
                          </span>
                        </td>
                        <td className="p-3">
                          <span className="font-bold text-slate-200">{d.razon_social}</span>
                          <span className="block font-mono text-[10px] text-neutral-500">{d.rut_receptor}</span>
                        </td>
                        <td className="p-3 text-right font-mono">{formatMoney(d.neto)}</td>
                        <td className="p-3 text-right font-mono text-indigo-400">{formatMoney(d.iva)}</td>
                        <td className="p-3 text-right font-bold font-mono text-slate-200">
                          {formatMoney(d.total)}
                        </td>
                        <td className="p-3 text-right">
                          <button
                            onClick={() => deleteRow("documentos_emitidos", d.id)}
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

          <div style={{ maxWidth: "420px" }}>
            <div className="bg-[#16161A] border border-white/5 rounded-xl p-5 space-y-4 shadow-xl">
              <h2 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-1.5 border-b border-white/5 pb-2">
                <PlusCircle className="w-4 h-4 text-indigo-400" /> Emitir Nuevo DTE Electrónico
              </h2>
              <form onSubmit={handleEmitirDTE} className="space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                      Tipo DTE
                    </label>
                    <select
                      value={dteTipo}
                      onChange={(e) => setDteTipo(e.target.value)}
                      className="w-full bg-[#0A0A0B] border border-white/10 rounded-lg px-2 py-2 text-xs text-slate-300 focus:border-indigo-500 outline-none"
                    >
                      <option value="33">📄 Factura Electrónica (33)</option>
                      <option value="39">🎫 Boleta Electrónica (39)</option>
                      <option value="61">⚠️ Nota de Crédito (61)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                      RUT Receptor *
                    </label>
                    <input
                      type="text"
                      required
                      value={dteRut}
                      onChange={(e) => setDteRut(e.target.value)}
                      placeholder="Ej: 76.123.456-K"
                      className="w-full bg-[#0A0A0B] border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:border-indigo-500 outline-none select-text"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                    Giro o Razón Social Cliente *
                  </label>
                  <input
                    type="text"
                    required
                    value={dteRazon}
                    onChange={(e) => setDteRazon(e.target.value)}
                    placeholder="Ej: Inversiones Los Lagos SpA"
                    className="w-full bg-[#0A0A0B] border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:border-indigo-500 outline-none select-text"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                    Descripción Ítem / Glosa
                  </label>
                  <input
                    type="text"
                    value={dteConcepto}
                    onChange={(e) => setDteConcepto(e.target.value)}
                    placeholder="Ej: Servicios de asesoría contable integral"
                    className="w-full bg-[#0A0A0B] border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:border-indigo-500 outline-none select-text"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                    Monto Neto ($) *
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={dteNeto}
                    onChange={(e) => setDteNeto(e.target.value)}
                    placeholder="Ej: 50000"
                    className="w-full bg-[#0A0A0B] border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:border-indigo-500 outline-none select-text"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs rounded-lg transition-colors cursor-pointer select-none shadow-md shadow-indigo-600/10"
                >
                  ⚡ Certificar & Emitir DTE
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* SUBTAB CONTENT: LIBRO COMPRAS */}
      {subtab === "compras" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-4">
            <h2 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">
              Libro de Compras, Gastos e IVA Crédito Fiscal
            </h2>
            {loading ? (
              <div className="text-center py-10 text-xs text-slate-400">Cargando compras...</div>
            ) : compras.length === 0 ? (
              <div className="text-center py-10 bg-[#16161A] border border-white/5 rounded-xl text-xs text-slate-400">
                Sin egresos de compras registrados en el libro.
              </div>
            ) : (
              <div className="bg-[#16161A] border border-white/5 rounded-xl overflow-hidden shadow max-w-full overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#0A0A0B] border-b border-white/5">
                      <th className="p-3 font-semibold text-slate-400">Fecha</th>
                      <th className="p-3 font-semibold text-slate-400">Proveedor</th>
                      <th className="p-3 font-semibold text-slate-400">Glosa / Detalle</th>
                      <th className="p-3 font-semibold text-slate-400 text-right">IVA Crédito</th>
                      <th className="p-3 font-semibold text-slate-400 text-right">Monto Total</th>
                      <th className="p-3 font-semibold text-slate-400 text-right">Acción</th>
                    </tr>
                  </thead>
                  <tbody>
                    {compras.map((c) => (
                      <tr key={c.id} className="border-b border-white/5 hover:bg-neutral-850/50">
                        <td className="p-3 font-mono">{c.fecha}</td>
                        <td className="p-3">
                          <span className="font-bold text-slate-200">{c.razon_social}</span>
                          <span className="block font-mono text-[9px] text-slate-500">RUT: {c.rut_proveedor}</span>
                        </td>
                        <td className="p-3 text-slate-400">{c.glosa}</td>
                        <td className="p-3 text-right font-mono text-indigo-400">{formatMoney(c.iva)}</td>
                        <td className="p-3 text-right font-bold font-mono text-red-400">
                          {formatMoney(c.total)}
                        </td>
                        <td className="p-3 text-right">
                          <button
                            onClick={() => deleteRow("libro_compras", c.id)}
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

          <div style={{ maxWidth: "420px" }}>
            <div className="bg-[#16161A] border border-white/5 rounded-xl p-5 space-y-4 shadow-xl">
              <h2 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-1.5 border-b border-white/5 pb-2">
                <PlusCircle className="w-4 h-4 text-indigo-400" /> Registrar Compra Proveedor (Libro)
              </h2>
              <form onSubmit={handleCreateCompra} className="space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                      RUT Proveedor *
                    </label>
                    <input
                      type="text"
                      required
                      value={compRut}
                      onChange={(e) => setCompRut(e.target.value)}
                      placeholder="Ej: 77.409.210-9"
                      className="w-full bg-[#0A0A0B] border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:border-indigo-500 outline-none select-text"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                      Razón Social Proveedor
                    </label>
                    <input
                      type="text"
                      value={compRazon}
                      onChange={(e) => setCompRazon(e.target.value)}
                      placeholder="Ej: Mayorista Limitada"
                      className="w-full bg-[#0A0A0B] border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:border-indigo-500 outline-none select-text"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                    Concepto / Glosa de Compra
                  </label>
                  <input
                    type="text"
                    value={compGlosa}
                    onChange={(e) => setCompGlosa(e.target.value)}
                    placeholder="Ej: Adquisición de materiales operativos"
                    className="w-full bg-[#0A0A0B] border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:border-indigo-500 outline-none select-text"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                    Monto Bruto Total ($) *
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={compTotal}
                    onChange={(e) => setCompTotal(e.target.value)}
                    placeholder="Ej: 119000 (Iva Incluido)"
                    className="w-full bg-[#0A0A0B] border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:border-indigo-500 outline-none select-text"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs rounded-lg transition-colors cursor-pointer select-none shadow-lg shadow-indigo-600/10"
                >
                  Save Factura Compra
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* SUBTAB CONTENT: PERSONAL / RRHH */}
      {subtab === "personal" && (
        <div className="space-y-4">
          <div className="flex justify-between items-center select-none">
            <h2 className="text-xs font-bold text-slate-400 uppercase tracking-wider">
              Fichas de Personal & Enrolamiento Laboral de Recursos Humanos
            </h2>
            <button
              onClick={() => setShowAddEmp(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-lg cursor-pointer transition-all shadow-md shadow-indigo-600/10"
            >
              <PlusCircle className="w-4 h-4" /> Enrolar Trabajador
            </button>
          </div>

          {loading ? (
            <div className="text-center py-10 text-xs text-slate-400">Cargando personal...</div>
          ) : empleados.length === 0 ? (
            <div className="text-center py-10 bg-[#16161A] border border-white/5 rounded-xl text-xs text-slate-400">
              Sin fichas en el maestro de personal. Enrola a tu primer colaborador para emitir liquidaciones de sueldo.
            </div>
          ) : (
            <div className="bg-[#16161A] border border-white/5 rounded-xl overflow-hidden shadow-xl">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#0A0A0B] border-b border-white/5">
                    <th className="p-3 font-semibold text-slate-400">Nombre Colaborador</th>
                    <th className="p-3 font-semibold text-slate-400">RUT</th>
                    <th className="p-3 font-semibold text-slate-400">Correo / Portal</th>
                    <th className="p-3 font-semibold text-slate-400">Cargo</th>
                    <th className="p-3 font-semibold text-slate-400 text-right">Sueldo Pactado</th>
                    <th className="p-3 font-semibold text-slate-400 text-center">AFP / Isapre</th>
                    <th className="p-3 font-semibold text-slate-400 text-right">Ficha</th>
                  </tr>
                </thead>
                <tbody>
                  {empleados.map((w) => (
                    <tr key={w.id} className="border-b border-white/5 hover:bg-neutral-850/50">
                      <td className="p-3 font-bold text-slate-200">{w.nombre}</td>
                      <td className="p-3 font-mono text-slate-400">{w.rut}</td>
                      <td className="p-3 font-mono text-slate-300">{w.correo_portal}</td>
                      <td className="p-3 text-slate-300">{w.cargo || "—"}</td>
                      <td className="p-3 text-right font-mono font-bold text-slate-200">{formatMoney(w.sueldo_base)}</td>
                      <td className="p-3 text-center">
                        <span className="text-[10px] uppercase font-bold tracking-wider text-indigo-400 bg-indigo-950/20 border border-indigo-900/40 px-2 py-0.5 rounded">
                          {w.afp} / {w.tipo_salud}
                        </span>
                      </td>
                      <td className="p-3 text-right">
                        <button
                          onClick={() => deleteRow("empleados", w.id)}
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

          {/* ADD EMPLOYEE MODAL */}
          {showAddEmp && (
            <div className="fixed inset-0 bg-black/75 flex items-center justify-center p-4 z-[3000] select-none">
              <div className="bg-[#16161A] border border-white/10 rounded-2xl w-full max-w-md overflow-hidden shadow-2xl">
                <div className="p-4 border-b border-white/10 flex justify-between items-center bg-[#09090B]">
                  <h3 className="font-extrabold text-sm text-white">⚙️ Enrutar Nuevo Trabajador en Nómina</h3>
                  <button onClick={() => setShowAddEmp(false)} className="text-zinc-500 hover:text-white transition-colors">✕</button>
                </div>
                <form onSubmit={handleCreateEmpRecord} className="p-5 space-y-4">
                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                      Nombre Completo *
                    </label>
                    <input
                      type="text"
                      required
                      value={empNom}
                      onChange={(e) => setEmpNom(e.target.value)}
                      placeholder="Ej: Carlos Silva Tapia"
                      className="w-full bg-[#0A0A0B] border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:border-indigo-500 outline-none select-text"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                        RUT Trabajador *
                      </label>
                      <input
                        type="text"
                        required
                        value={empRut}
                        onChange={(e) => setEmpRut(e.target.value)}
                        placeholder="Ej: 19.340.210-2"
                        className="w-full bg-[#0A0A0B] border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:border-indigo-500 outline-none select-text"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                        Correo Portal Colaborador *
                      </label>
                      <input
                        type="email"
                        required
                        value={empCorreo}
                        onChange={(e) => setEmpCorreo(e.target.value)}
                        placeholder="personal@erp.cl"
                        className="w-full bg-[#0A0A0B] border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:border-indigo-500 outline-none select-text"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                        Cargo Desempeñado
                      </label>
                      <input
                        type="text"
                        value={empCargo}
                        onChange={(e) => setEmpCargo(e.target.value)}
                        placeholder="Ej: Analista de Procesos"
                        className="w-full bg-[#0A0A0B] border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:border-indigo-500 outline-none select-text"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                        Sueldo Base Mensual Pautado ($) *
                      </label>
                      <input
                        type="number"
                        required
                        min={1}
                        value={empSueldo}
                        onChange={(e) => setEmpSueldo(e.target.value)}
                        placeholder="Ej: 850000"
                        className="w-full bg-[#0A0A0B] border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:border-indigo-500 outline-none select-text"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                        AFP Previsional
                      </label>
                      <select
                        value={empAfp}
                        onChange={(e) => setEmpAfp(e.target.value)}
                        className="w-full bg-[#0A0A0B] border border-white/10 text-xs text-slate-200 py-2 px-2 rounded-lg focus:border-indigo-500 outline-none"
                      >
                        <option value="provida">Provida (11.45%)</option>
                        <option value="capital">Capital (11.44%)</option>
                        <option value="habitat">Habitat (11.27%)</option>
                        <option value="modelo">Modelo (10.58%)</option>
                        <option value="cuprum">Cuprum (11.44%)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                        Salud
                      </label>
                      <select
                        value={empSalud}
                        onChange={(e) => setEmpSalud(e.target.value)}
                        className="w-full bg-[#0A0A0B] border border-white/10 text-xs text-slate-200 py-2 px-2 rounded-lg focus:border-indigo-500 outline-none"
                      >
                        <option value="fonasa">Fonasa (7.0%)</option>
                        <option value="isapre">Isapre (UF pactado)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                        Cotz Salud (UF / %)
                      </label>
                      <input
                        type="text"
                        value={empCotSalud}
                        onChange={(e) => setEmpCotSalud(e.target.value)}
                        placeholder="7.0 o UF (ej: 4.5)"
                        className="w-full bg-[#0A0A0B] border border-white/10 text-xs text-white py-2 px-2 rounded-lg outline-none select-text"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs rounded-lg transition-colors cursor-pointer select-none shadow-md shadow-indigo-600/10"
                  >
                    💾 Guardar Ficha Trabajador
                  </button>
                </form>
              </div>
            </div>
          )}
        </div>
      )}

      {/* SUBTAB CONTENT: REMUNERACIONES / LIQUIDACIONES PROCESS */}
      {subtab === "remun" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-4">
            <h2 className="text-xs font-bold text-slate-400 uppercase tracking-wider">
              Liquidaciones de Sueldo Calculadas e Historial Mensual (PDF)
            </h2>
            {loading ? (
              <div className="text-center py-10 text-xs text-slate-400">Procesando liquidaciones...</div>
            ) : liquidaciones.length === 0 ? (
              <div className="text-center py-10 bg-[#16161A] border border-white/5 rounded-xl text-xs text-slate-400">
                No hay liquidaciones del período procesadas para esta empresa de momento.
              </div>
            ) : (
              <div className="bg-[#16161A] border border-white/5 rounded-xl overflow-hidden shadow-xl overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#0A0A0B] border-b border-white/5">
                      <th className="p-3 font-semibold text-slate-400">Periodo</th>
                      <th className="p-3 font-semibold text-slate-400">Colaborador</th>
                      <th className="p-3 font-semibold text-slate-400 text-right">Base Fijo</th>
                      <th className="p-3 font-semibold text-slate-400 text-right">Horas Extras</th>
                      <th className="p-3 font-semibold text-slate-400 text-right">Leyes Sociales</th>
                      <th className="p-3 font-semibold text-slate-400 text-right">Líquido a Pagar</th>
                      <th className="p-3 font-semibold text-slate-400 text-right">Descartar</th>
                    </tr>
                  </thead>
                  <tbody>
                    {liquidaciones.map((l) => (
                      <tr key={l.id} className="border-b border-white/5 hover:bg-neutral-850/50">
                        <td className="p-3 font-mono font-bold text-slate-350">{l.periodo}</td>
                        <td className="p-3">
                          <span className="font-bold text-slate-200">{l.nombre}</span>
                          <span className="block font-mono text-[9px] text-slate-500">{l.rut}</span>
                        </td>
                        <td className="p-3 text-right font-mono text-slate-400">{formatMoney(l.sueldo_base)}</td>
                        <td className="p-3 text-right font-mono text-emerald-400">{formatMoney(l.horas_extras_monto)} ({l.horas_extras}h)</td>
                        <td className="p-3 text-right font-mono text-indigo-400">{formatMoney(l.descuento_leyes_sociales)}</td>
                        <td className="p-3 text-right font-bold text-emerald-400 font-mono">
                          {formatMoney(l.liquido_pagar)}
                        </td>
                        <td className="p-3 text-right">
                          <button
                            onClick={() => deleteRow("remuneraciones", l.id)}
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

          <div style={{ maxWidth: "420px" }}>
            <div className="bg-[#16161A] border border-white/5 rounded-xl p-5 space-y-4 shadow-xl">
              <h2 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-1.5 border-b border-white/5 pb-2">
                <Calculator className="w-4 h-4 text-indigo-450" /> Procesador Previsional Laboral
              </h2>
              {empleados.length === 0 ? (
                <p className="text-xs text-neutral-500 py-4 italic text-center">Registra trabajadores en Personal primero</p>
              ) : (
                <form onSubmit={handleCalcularLiquidacion} className="space-y-3">
                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                      Seleccionar Colaborador En Ficha
                    </label>
                    <select
                      value={selEmp}
                      onChange={(e) => setSelEmp(e.target.value)}
                      className="w-full bg-[#0A0A0B] border border-white/10 rounded-lg px-2 py-2 text-xs text-slate-200 outline-none focus:border-indigo-500"
                    >
                      {empleados.map((em) => (
                        <option key={em.id} value={em.id}>
                          {em.nombre} ({em.rut})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                      Horas Extras (Surcharged 50% Factor)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={horasExt}
                      onChange={(e) => setHorasExt(e.target.value)}
                      placeholder="Ej: 8 horas realizadas"
                      className="w-full bg-[#0A0A0B] border border-white/10 rounded-lg px-3 py-2 text-xs text-white outline-none focus:border-indigo-500 select-text"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                        Sueldo Colación
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={liqColacion}
                        onChange={(e) => setLiqColacion(e.target.value)}
                        className="w-full bg-[#0A0A0B] border border-white/10 rounded-lg px-3 py-2 text-xs text-white outline-none focus:border-indigo-500 select-text"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                        Asignación Movilidad
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={liqMovil}
                        onChange={(e) => setLiqMovil(e.target.value)}
                        className="w-full bg-[#0A0A0B] border border-white/10 rounded-lg px-3 py-2 text-xs text-white outline-none focus:border-indigo-500 select-text"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs rounded-lg transition-colors cursor-pointer select-none shadow-md shadow-indigo-600/10"
                  >
                    🚀 Calcular & Generar Liquidación
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      )}

      {subtab === "contabilidad" && (
        <ContabilidadModule entityId={entityId} entityType="empresa" />
      )}
    </div>
  );
}
