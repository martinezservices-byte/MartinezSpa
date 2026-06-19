/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import { 
  collection, 
  getDocs, 
  addDoc, 
  query, 
  where, 
  doc, 
  deleteDoc,
  serverTimestamp,
  getDoc
} from "firebase/firestore";
import { db } from "../firebase";
import { formatMoney, formatDate } from "../utils";
import { 
  BookOpen, 
  RefreshCw, 
  PiggyBank, 
  FileText, 
  Plus, 
  Trash2, 
  Scale, 
  TrendingUp, 
  Download,
  CheckCircle,
  FileBarChart2
} from "lucide-react";

interface ContabilidadModuleProps {
  entityId: string;
  entityType: "empresa" | "condominio";
}

export default function ContabilidadModule({ entityId, entityType }: ContabilidadModuleProps) {
  const [asientos, setAsientos] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [periodoActive, setPeriodoActive] = useState(new Date().toISOString().slice(0, 7));
  const [statusMsg, setStatusMsg] = useState("");
  const [isSuccess, setIsSuccess] = useState(true);

  // Manual Adjust Form
  const [showManualForm, setShowManualForm] = useState(false);
  const [glosaManual, setGlosaManual] = useState("");
  const [fechaManual, setFechaManual] = useState(new Date().toISOString().slice(0, 10));
  
  const [cuenta1, setCuenta1] = useState("");
  const [tipoCuenta1, setTipoCuenta1] = useState<"debe" | "haber">("debe");
  const [monto1, setMonto1] = useState("");

  const [cuenta2, setCuenta2] = useState("");
  const [tipoCuenta2, setTipoCuenta2] = useState<"debe" | "haber">("haber");
  const [monto2, setMonto2] = useState("");

  useEffect(() => {
    if (entityId) {
      loadAsientos();
    }
  }, [entityId, periodoActive]);

  const triggerStatus = (msg: string, success: boolean) => {
    setStatusMsg(msg);
    setIsSuccess(success);
    setTimeout(() => setStatusMsg(""), 4500);
  };

  const loadAsientos = async () => {
    setLoading(true);
    try {
      const snap = await getDocs(
        query(
          collection(db, "asientos_contables"),
          where("entityId", "==", entityId),
          where("periodo", "==", periodoActive)
        )
      );
      const list = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      // Sort by date / timestamp
      list.sort((a, b) => {
        const da = a.fecha || "";
        const dbVal = b.fecha || "";
        return da.localeCompare(dbVal);
      });
      setAsientos(list);
    } catch (e: any) {
      console.error(e);
      triggerStatus("Error al cargar asientos: " + e.message, false);
    } finally {
      setLoading(false);
    }
  };

  // Automatic scanned synchronization & centralization trigger
  const handleAutoCentralize = async () => {
    setLoading(true);
    try {
      let createdCount = 0;

      if (entityType === "empresa") {
        // --- 1. Remuneraciones Centralization ---
        const remSnap = await getDocs(
          query(
            collection(db, "remuneraciones"),
            where("entityId", "==", entityId),
            where("periodo", "==", periodoActive)
          )
        );

        if (!remSnap.empty) {
          // Check if salary entry already generated for this period
          const exists = asientos.some(a => a.tipo_centralizacion === "remuneraciones");
          if (!exists) {
            let sumSueldoBase = 0;
            let sumHaberes = 0;
            let sumLeyesSociales = 0;
            let sumLeyesImponibles = 0;
            let sumNoImponibles = 0;
            let sumLiquido = 0;
            let sumAfp = 0;
            let sumSalud = 0;
            let sumCesantia = 0;
            let sumImpuesto = 0;

            remSnap.forEach(d => {
              const r = d.data();
              sumSueldoBase += r.sueldo_base || 0;
              sumHaberes += r.total_haberes || 0;
              sumLeyesImponibles += r.haberes_imponibles || 0;
              sumNoImponibles += r.haberes_no_imponibles || 0;
              sumLiquido += r.liquido_pagar || 0;
              sumAfp += r.descuento_afp || 0;
              sumSalud += r.descuento_salud || 0;
              sumCesantia += r.descuento_cesantia || 0;
              sumImpuesto += r.impuesto_unico || 0;
            });
            sumLeyesSociales = sumAfp + sumSalud + sumCesantia;

            // Generate beautifully detailed double entry
            const entries = [
              { c_nombre: "Remuneraciones y Sueldos (Gasto)", tipo: "debe", monto: sumLeyesImponibles, balance_cat: "pérdida" },
              { c_nombre: "Asignación Colación / Movilización (Gasto)", tipo: "debe", monto: sumNoImponibles, balance_cat: "pérdida" },
              { c_nombre: "Sueldos por Pagar (Pasivo)", tipo: "haber", monto: sumLiquido, balance_cat: "pasivo" },
              { c_nombre: "Leyes Sociales Retenidas Previred (Pasivo)", tipo: "haber", monto: sumLeyesSociales, balance_cat: "pasivo" }
            ];

            if (sumImpuesto > 0) {
              entries.push({ c_nombre: "Retención Impuesto Único (Pasivo)", tipo: "haber", monto: sumImpuesto, balance_cat: "pasivo" });
            }

            await addDoc(collection(db, "asientos_contables"), {
              entityId,
              periodo: periodoActive,
              glosa: `Centralización de Remuneraciones correspondientes al período ${periodoActive}`,
              fecha: `${periodoActive}-28`,
              tipo_centralizacion: "remuneraciones",
              lineas: entries,
              creado: serverTimestamp()
            });
            createdCount++;
          }
        }

        // --- 2. Ventas DTE Centralization ---
        const dteSnap = await getDocs(
          query(
            collection(db, "dtes"),
            where("entityId", "==", entityId),
            where("periodo", "==", periodoActive),
            where("tipo", "==", "emitido")
          )
        );

        if (!dteSnap.empty) {
          const exists = asientos.some(a => a.tipo_centralizacion === "ventas_dte");
          if (!exists) {
            let sumNeto = 0;
            let sumIva = 0;
            let sumTotal = 0;

            dteSnap.forEach(d => {
              const dt = d.data();
              sumNeto += dt.neto || 0;
              sumIva += dt.iva || 0;
              sumTotal += dt.total || 0;
            });

            const entries = [
              { c_nombre: "Clientes Nacionales por Cobrar (Activo)", tipo: "debe", monto: sumTotal, balance_cat: "activo" },
              { c_nombre: "Venta de Servicios / Mercancías (Ingreso)", tipo: "haber", monto: sumNeto, balance_cat: "ganancia" },
              { c_nombre: "Débito Fiscal IVA 19% (Pasivo)", tipo: "haber", monto: sumIva, balance_cat: "pasivo" }
            ];

            await addDoc(collection(db, "asientos_contables"), {
              entityId,
              periodo: periodoActive,
              glosa: `Centralización Libro Ventas Facturas Emitidas DTE período ${periodoActive}`,
              fecha: `${periodoActive}-30`,
              tipo_centralizacion: "ventas_dte",
              lineas: entries,
              creado: serverTimestamp()
            });
            createdCount++;
          }
        }

        // --- 3. Compras DTE Centralization ---
        const compSnap = await getDocs(
          query(
            collection(db, "compras"),
            where("entityId", "==", entityId),
            where("periodo", "==", periodoActive)
          )
        );

        if (!compSnap.empty) {
          const exists = asientos.some(a => a.tipo_centralizacion === "compras_dte");
          if (!exists) {
            let sumNeto = 0;
            let sumIva = 0;
            let sumTotal = 0;

            compSnap.forEach(d => {
              const cp = d.data();
              // Compute estimated 19% tax if not present explicitly
              const totalVal = cp.monto || 0;
              const netoVal = Math.round(totalVal / 1.19);
              const ivaVal = totalVal - netoVal;

              sumNeto += netoVal;
              sumIva += ivaVal;
              sumTotal += totalVal;
            });

            const entries = [
              { c_nombre: "Gastos de Operación / Compra (Gasto)", tipo: "debe", monto: sumNeto, balance_cat: "pérdida" },
              { c_nombre: "Crédito Fiscal IVA 19% (Activo)", tipo: "debe", monto: sumIva, balance_cat: "activo" },
              { c_nombre: "Proveedores por Pagar (Pasivo)", tipo: "haber", monto: sumTotal, balance_cat: "pasivo" }
            ];

            await addDoc(collection(db, "asientos_contables"), {
              entityId,
              periodo: periodoActive,
              glosa: `Centralización Libro Compras Facturas Recibidas período ${periodoActive}`,
              fecha: `${periodoActive}-30`,
              tipo_centralizacion: "compras_dte",
              lineas: entries,
              creado: serverTimestamp()
            });
            createdCount++;
          }
        }

      } else {
        // --- CONDOMINIO CENTRALIZATION ---

        // --- 1. Gastos Comunes Emitted Centralization ---
        const gcSnap = await getDocs(
          query(
            collection(db, "condominios", entityId, "gastos_comunes"),
            where("periodo", "==", periodoActive)
          )
        );

        if (!gcSnap.empty) {
          const exists = asientos.some(a => a.tipo_centralizacion === "gastos_comunes_emision");
          if (!exists) {
            let sumBase = 0;
            let sumFondo = 0;
            let sumTotal = 0;

            gcSnap.forEach(d => {
              const g = d.data();
              sumBase += g.monto_base || 0;
              sumFondo += g.monto_fondo_reserva || 0;
              sumTotal += g.monto_total || 0;
            });

            const entries = [
              { c_nombre: "Cuentas por Cobrar Copropietarios (Activo)", tipo: "debe", monto: sumTotal, balance_cat: "activo" },
              { c_nombre: "Ingreso Recaudación por Prorrateo GC (Ingreso)", tipo: "haber", monto: sumBase, balance_cat: "ganancia" },
              { c_nombre: "Fondo de Reserva Acumulado (Pasivo)", tipo: "haber", monto: sumFondo, balance_cat: "pasivo" }
            ];

            await addDoc(collection(db, "asientos_contables"), {
              entityId,
              periodo: periodoActive,
              glosa: `Centralización de Emisión Gastos Comunes ordinarios emitidos en ${periodoActive}`,
              fecha: `${periodoActive}-05`,
              tipo_centralizacion: "gastos_comunes_emision",
              lineas: entries,
              creado: serverTimestamp()
            });
            createdCount++;
          }
        }

        // --- 2. Egresos / Gastos Comunidad Centralization ---
        const egSnap = await getDocs(
          collection(db, "condominios", entityId, "egresos")
        );

        const currentEgresos = egSnap.docs
          .map(d => d.data())
          .filter(e => e.periodo === periodoActive);

        if (currentEgresos.length > 0) {
          const exists = asientos.some(a => a.tipo_centralizacion === "egresos_comunidad");
          if (!exists) {
            let sumGasto = 0;
            currentEgresos.forEach(e => {
              sumGasto += e.monto || 0;
            });

            const entries = [
              { c_nombre: "Gasto Operacional por Proveedor Comunidad (Gasto)", tipo: "debe", monto: sumGasto, balance_cat: "pérdida" },
              { c_nombre: "Banco / Caja de la Comunidad (Activo)", tipo: "haber", monto: sumGasto, balance_cat: "activo" }
            ];

            await addDoc(collection(db, "asientos_contables"), {
              entityId,
              periodo: periodoActive,
              glosa: `Centralización de Egresos y Gastos Cancelados en Comunidad, período ${periodoActive}`,
              fecha: `${periodoActive}-25`,
              tipo_centralizacion: "egresos_comunidad",
              lineas: entries,
              creado: serverTimestamp()
            });
            createdCount++;
          }
        }
      }

      await loadAsientos();
      if (createdCount > 0) {
        triggerStatus(`✓ ¡Centralización procesada! Se generaron ${createdCount} asientos contables automatizados para el ciclo legal de Chile.`, true);
      } else {
        triggerStatus("✓ Las centralizaciones ya se encuentran al día para este período.", true);
      }
    } catch (err: any) {
      console.error(err);
      triggerStatus("Error en centralización: " + err.message, false);
    } finally {
      setLoading(false);
    }
  };

  const handleManualEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!glosaManual || !cuenta1 || !monto1 || !cuenta2 || !monto2) {
      triggerStatus("Por favor complete todos los campos de partida doble.", false);
      return;
    }

    const value1 = Math.round(parseFloat(monto1) || 0);
    const value2 = Math.round(parseFloat(monto2) || 0);

    if (value1 <= 0 || value2 <= 0) {
      triggerStatus("Los montos del debe o haber deben ser mayores a cero.", false);
      return;
    }

    if (value1 !== value2) {
      triggerStatus("Cuadrado Contable Inválido: La partida doble exige que el DEBE sea igual al HABER.", false);
      return;
    }

    setLoading(true);
    try {
      const lineas = [
        {
          c_nombre: cuenta1,
          tipo: tipoCuenta1,
          monto: value1,
          balance_cat: tipoCuenta1 === "debe" ? "activo" : "pasivo"
        },
        {
          c_nombre: cuenta2,
          tipo: tipoCuenta2,
          monto: value2,
          balance_cat: tipoCuenta2 === "debe" ? "activo" : "pasivo"
        }
      ];

      await addDoc(collection(db, "asientos_contables"), {
        entityId,
        periodo: periodoActive,
        glosa: glosaManual,
        fecha: fechaManual,
        tipo_centralizacion: "ajuste_manual",
        lineas,
        creado: serverTimestamp()
      });

      triggerStatus("✓ Asiento contable manual ingresado de forma conforme.", true);
      setGlosaManual("");
      setCuenta1("");
      setMonto1("");
      setCuenta2("");
      setMonto2("");
      setShowManualForm(false);
      loadAsientos();
    } catch (err: any) {
      triggerStatus("Error de grabado: " + err.message, false);
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteAsiento = async (id: string) => {
    if (!confirm("¿Seguro que deseas revertir/eliminar este asiento de centralización?")) return;
    setLoading(true);
    try {
      await deleteDoc(doc(db, "asientos_contables", id));
      triggerStatus("✓ Asiento revertido correctamente.", true);
      loadAsientos();
    } catch (e: any) {
      triggerStatus("Error al eliminar: " + e.message, false);
    } finally {
      setLoading(false);
    }
  };

  // Balance of 8 columns calculator helper based on current active entries in the cycle
  const calculateBalanceOchoColumnas = () => {
    const records: { [key: string]: { debit: number; credit: number; cat: string } } = {};

    asientos.forEach(a => {
      if (a.lineas && Array.isArray(a.lineas)) {
        a.lineas.forEach((ln: any) => {
          const name = ln.c_nombre;
          if (!records[name]) {
            records[name] = { debit: 0, credit: 0, cat: ln.balance_cat || "activo" };
          }
          if (ln.tipo === "debe") {
            records[name].debit += ln.monto || 0;
          } else {
            records[name].credit += ln.monto || 0;
          }
        });
      }
    });

    // Populate rows mapping 8 columns: 
    // 1. Debe, 2. Haber, 3. Deudor, 4. Acreedor, 5. Activo, 6. Pasivo, 7. Pérdida, 8. Ganancia
    const lines = Object.keys(records).map(name => {
      const rec = records[name];
      const debe = rec.debit;
      const haber = rec.credit;
      
      const deudor = debe > haber ? debe - haber : 0;
      const acreedor = haber > debe ? haber - debe : 0;

      let activo = 0, pasivo = 0, perdida = 0, ganancia = 0;

      if (rec.cat === "activo") {
        activo = deudor;
      } else if (rec.cat === "pasivo") {
        pasivo = acreedor;
      } else if (rec.cat === "pérdida") {
        perdida = deudor;
      } else if (rec.cat === "ganancia") {
        ganancia = acreedor;
      }

      return {
        cuenta: name,
        cat: rec.cat,
        debe,
        haber,
        deudor,
        acreedor,
        activo,
        pasivo,
        perdida,
        ganancia
      };
    });

    let totalDebe = 0, totalHaber = 0, totalDeudor = 0, totalAcreedor = 0;
    let totalActivo = 0, totalPasivo = 0, totalPerdida = 0, totalGanancia = 0;

    lines.forEach(l => {
      totalDebe += l.debe;
      totalHaber += l.haber;
      totalDeudor += l.deudor;
      totalAcreedor += l.acreedor;
      totalActivo += l.activo;
      totalPasivo += l.pasivo;
      totalPerdida += l.perdida;
      totalGanancia += l.ganancia;
    });

    const utilidadBcia = (totalGanancia > totalPerdida) ? (totalGanancia - totalPerdida) : 0;
    const utilidadPatr = (totalActivo > totalPasivo) ? (totalActivo - totalPasivo) : 0;

    return {
      lines,
      totals: {
        debe: totalDebe,
        haber: totalHaber,
        deudor: totalDeudor,
        acreedor: totalAcreedor,
        activo: totalActivo,
        pasivo: totalPasivo,
        perdida: totalPerdida,
        ganancia: totalGanancia,
        utilidadBcia,
        utilidadPatr
      }
    };
  };

  const balanceData = calculateBalanceOchoColumnas();

  return (
    <div className="space-y-6">
      {/* Upper Filters Card */}
      <div className="bg-[#111114] border border-white/5 rounded-2xl p-5 flex flex-col md:flex-row justify-between items-center gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-indigo-600/10 rounded-xl border border-indigo-500/20 text-indigo-400">
            <BookOpen className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-base font-black text-white flex items-center gap-2">
              Centralización Contable Unificada (Defontana-Style)
            </h1>
            <p className="text-xs text-slate-400">
              Período Contable: <span className="font-mono text-indigo-400 font-bold">{periodoActive}</span> · Tipo: <span className="capitalize text-slate-100 font-semibold">{entityType}</span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <input
            type="month"
            value={periodoActive}
            onChange={(e) => setPeriodoActive(e.target.value)}
            className="bg-[#0A0A0B] border border-white/10 text-white text-xs px-3 py-2 rounded-lg outline-none focus:border-indigo-500 cursor-pointer"
          />

          <button
            onClick={handleAutoCentralize}
            disabled={loading}
            className="px-4 py-2 bg-indigo-650 hover:bg-indigo-600 border border-indigo-500/30 text-white font-bold text-xs rounded-lg transition-all flex items-center gap-1.5 cursor-pointer shadow"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>Centralizar Mes</span>
          </button>

          <button
            onClick={() => setShowManualForm(!showManualForm)}
            className="px-4 py-2 bg-[#1C1C22]/80 hover:bg-white/[0.03] border border-white/10 text-slate-300 font-bold text-xs rounded-lg transition-all flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Ajuste Contable (Partida Doble)</span>
          </button>
        </div>
      </div>

      {statusMsg && (
        <div className={`p-3.5 rounded-xl text-xs font-bold transition-all border ${
          isSuccess 
            ? "bg-emerald-950/20 text-emerald-400 border-emerald-500/20" 
            : "bg-red-950/20 text-red-400 border-red-500/20"
        }`}>
          {statusMsg}
        </div>
      )}

      {/* Manual Entry Form */}
      {showManualForm && (
        <form onSubmit={handleManualEntry} className="bg-[#16161A] border border-indigo-500/20 rounded-2xl p-5 space-y-4 shadow-xl">
          <div className="border-b border-white/5 pb-2.5">
            <h3 className="text-xs font-bold text-white uppercase tracking-wider">Crear Asiento Contable Manual (Regla Partida Doble)</h3>
            <p className="text-[10px] text-slate-400">Todo movimiento registrado en el Debe requiere una contrapartida equivalente en el Haber.</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            <div>
              <label className="block text-[10px] uppercase font-semibold text-slate-400 mb-1">Concepto o Glosa</label>
              <input
                type="text"
                required
                placeholder="Ej: Traspaso de fondos, regularización cobro..."
                value={glosaManual}
                onChange={(e) => setGlosaManual(e.target.value)}
                className="w-full bg-[#0A0A0B] border border-white/10 rounded-lg px-3 py-2 text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-[10px] uppercase font-semibold text-slate-400 mb-1">Fecha Registro</label>
              <input
                type="date"
                required
                value={fechaManual}
                onChange={(e) => setFechaManual(e.target.value)}
                className="w-full bg-[#0A0A0B] border border-white/10 rounded-lg px-3 py-2 text-xs text-white cursor-pointer"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
            <div className="bg-[#0A0A0B] p-4 rounded-xl border border-white/5 space-y-3">
              <span className="text-[11px] font-black text-indigo-400 block uppercase">1° Movimiento (S Cargo)</span>
              <div className="space-y-2">
                <input
                  type="text"
                  required
                  placeholder="Cuenta Debe (Ej: Caja, Gastos Oficina)"
                  value={cuenta1}
                  onChange={(e) => setCuenta1(e.target.value)}
                  className="w-full bg-[#111114] border border-white/10 rounded-lg px-3 py-2 text-xs text-white"
                />
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={tipoCuenta1}
                    onChange={(e) => setTipoCuenta1(e.target.value as any)}
                    className="bg-[#111114] border border-white/10 rounded-lg text-xs text-slate-300 px-2 py-1.5"
                  >
                    <option value="debe">DEBE</option>
                    <option value="haber">HABER</option>
                  </select>
                  <input
                    type="number"
                    required
                    placeholder="Monto ($)"
                    value={monto1}
                    onChange={(e) => setMonto1(e.target.value)}
                    className="w-full bg-[#111114] border border-white/10 rounded-lg px-3 py-1.5 text-xs text-white"
                  />
                </div>
              </div>
            </div>

            <div className="bg-[#0A0A0B] p-4 rounded-xl border border-white/5 space-y-3">
              <span className="text-[11px] font-black text-[#e28743] block uppercase">2° Movimiento (A Abono)</span>
              <div className="space-y-2">
                <input
                  type="text"
                  required
                  placeholder="Cuenta Haber (Ej: Proveedores, Banco)"
                  value={cuenta2}
                  onChange={(e) => setCuenta2(e.target.value)}
                  className="w-full bg-[#111114] border border-white/10 rounded-lg px-3 py-2 text-xs text-white"
                />
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={tipoCuenta2}
                    onChange={(e) => setTipoCuenta2(e.target.value as any)}
                    className="bg-[#111114] border border-white/10 rounded-lg text-xs text-slate-300 px-2 py-1.5"
                  >
                    <option value="debe">DEBE</option>
                    <option value="haber">HABER</option>
                  </select>
                  <input
                    type="number"
                    required
                    placeholder="Monto ($)"
                    value={monto2}
                    onChange={(e) => setMonto2(e.target.value)}
                    className="w-full bg-[#111114] border border-white/10 rounded-lg px-3 py-1.5 text-xs text-white"
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2.5">
            <button
              type="button"
              onClick={() => setShowManualForm(false)}
              className="px-3.5 py-2 hover:bg-neutral-800 text-slate-400 hover:text-white text-xs font-bold rounded-lg cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-5 py-2 bg-indigo-650 hover:bg-indigo-600 text-white text-xs font-bold rounded-lg cursor-pointer transition-colors"
            >
              Confirmar Asiento Cuadrado
            </button>
          </div>
        </form>
      )}

      {/* Main Tab Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Left column: Journal entry cards (Libro Diario) */}
        <div className="lg:col-span-2 space-y-4">
          <div className="flex justify-between items-center bg-[#111114] p-4 border border-white/5 rounded-xl">
            <h2 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-1.5 select-none">
              <TrendingUp className="w-4 h-4 text-indigo-400" /> Libro Diario de Operaciones
            </h2>
            <span className="text-[10px] font-mono text-slate-500">{asientos.length} Asientos Registrados</span>
          </div>

          {asientos.length === 0 ? (
            <div className="bg-[#16161A] border border-white/10 rounded-2xl p-12 text-center space-y-3">
              <p className="text-xs text-slate-400 italic">No se han centralizado transacciones para el período {periodoActive}.</p>
              <button
                onClick={handleAutoCentralize}
                className="mx-auto px-4 py-2 bg-indigo-600/15 hover:bg-indigo-600/30 text-indigo-400 border border-indigo-550/20 text-xs font-extrabold rounded-lg cursor-pointer flex items-center gap-1.5"
              >
                ⚡ Ejecutar Sincronización Automática
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {asientos.map((a) => (
                <div key={a.id} className="bg-[#16161A] border border-white/5 rounded-2xl p-4 space-y-3 relative shadow-md">
                  <div className="flex justify-between items-start border-b border-white/5 pb-2.5">
                    <div>
                      <span className="text-[10px] font-bold text-indigo-400 bg-indigo-950/40 border border-indigo-800/30 px-2 py-0.5 rounded uppercase">
                        {a.tipo_centralizacion?.replace("_", " ")}
                      </span>
                      <h4 className="text-xs font-bold text-white mt-1.5">{a.glosa}</h4>
                      <p className="text-[10px] text-slate-500 font-mono mt-0.5">Fecha Comprobante: {formatDate(a.fecha)}</p>
                    </div>
                    
                    <button
                      onClick={() => handleDeleteAsiento(a.id)}
                      className="p-1 px-1.5 text-slate-500 hover:text-red-500 hover:bg-red-950/20 rounded transition-colors cursor-pointer"
                      title="Revertir Asiento"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Asiento Line-items list */}
                  <div className="divide-y divide-white/[0.03] text-xs">
                    <div className="grid grid-cols-12 gap-1.5 text-[10px] font-bold text-slate-400 uppercase pb-1 tracking-wider">
                      <span className="col-span-6">Cuenta / Clasificación Chilena</span>
                      <span className="col-span-3 text-right">Debe (+)</span>
                      <span className="col-span-3 text-right">Haber (-)</span>
                    </div>

                    {a.lineas && Array.isArray(a.lineas) && a.lineas.map((ln, idx) => (
                      <div key={idx} className="grid grid-cols-12 gap-1.5 py-2.5">
                        <span className={`col-span-6 font-semibold ${ln.tipo === "haber" ? "pl-5 text-slate-400" : "text-white"}`}>
                          {ln.tipo === "haber" ? "— " : ""}{ln.c_nombre}
                        </span>
                        <span className="col-span-3 text-right font-mono font-bold text-indigo-400">
                          {ln.tipo === "debe" ? formatMoney(ln.monto) : ""}
                        </span>
                        <span className="col-span-3 text-right font-mono font-bold text-amber-500">
                          {ln.tipo === "haber" ? formatMoney(ln.monto) : ""}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right column: Balance de 8 Columnas (Trial balance & Results) */}
        <div className="space-y-4">
          <div className="bg-[#111114] p-4 border border-white/5 rounded-xl flex items-center gap-1.5">
            <Scale className="w-4 h-4 text-indigo-400" />
            <h2 className="text-xs font-bold text-white uppercase tracking-wider select-none">
              Balance Tributario de 8 Columnas
            </h2>
          </div>

          <div className="bg-[#16161A] border border-white/15 rounded-2xl p-4 space-y-4 shadow-xl">
            <h3 className="text-xs font-bold text-slate-200">Balance Pre-cómputo Tributario</h3>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              Consolidado de saldos activos, pasivos, pérdidas y ganancias para reportes del SII o asambleas.
            </p>

            <div className="space-y-3 pt-2 text-xs">
              <div className="flex justify-between items-center border-b border-white/5 pb-2">
                <span className="text-slate-400">Total Suma Debe</span>
                <span className="font-bold text-white font-mono">{formatMoney(balanceData.totals.debe)}</span>
              </div>
              <div className="flex justify-between items-center border-b border-white/5 pb-2">
                <span className="text-slate-400">Total Suma Haber</span>
                <span className="font-bold text-white font-mono">{formatMoney(balanceData.totals.haber)}</span>
              </div>
              <div className="flex justify-between items-center border-b border-white/5 pb-2">
                <span className="text-indigo-400 font-bold">Activo Consolidado</span>
                <span className="font-bold text-white font-mono">{formatMoney(balanceData.totals.activo)}</span>
              </div>
              <div className="flex justify-between items-center border-b border-white/5 pb-2">
                <span className="text-slate-400">Pasivo Consolidado</span>
                <span className="font-bold text-white font-mono">{formatMoney(balanceData.totals.pasivo)}</span>
              </div>
              <div className="flex justify-between items-center border-b border-white/5 pb-2">
                <span className="text-rose-455 text-rose-400">Pérdidas Totales (Costos)</span>
                <span className="font-bold text-white font-mono">{formatMoney(balanceData.totals.perdida)}</span>
              </div>
              <div className="flex justify-between items-center border-b border-white/5 pb-2">
                <span className="text-emerald-450 text-emerald-400 font-medium">Ganancias Totales (Ingreso)</span>
                <span className="font-bold text-white font-mono">{formatMoney(balanceData.totals.ganancia)}</span>
              </div>

              {/* Utility calculation */}
              <div className="pt-3 border-t-2 border-dashed border-white/10">
                <div className="bg-[#0A0A0B] p-3 rounded-xl border border-indigo-950 flex justify-between items-center">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Utilidad del Período</span>
                    <span className="text-[9px] text-slate-500 block">Sincronización SII legal</span>
                  </div>
                  <span className="text-sm font-black font-mono text-emerald-400">
                    {formatMoney(balanceData.totals.utilidadBcia || balanceData.totals.utilidadPatr || 0)}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Export card helper */}
          <div className="bg-indigo-950/10 border border-indigo-500/20 rounded-2xl p-4 text-center space-y-3">
            <span className="text-base">📁</span>
            <h4 className="text-xs font-bold text-white">Reporte de Auditoría</h4>
            <p className="text-[10px] text-slate-400 leading-snug">
              Puedes descargar el balance oficial centralizado en formato CSV listo para importar en Defontana o presentar ante asamblea.
            </p>
            <button
               onClick={() => {
                 let csvContent = "data:text/csv;charset=utf-8,";
                 csvContent += "Cuenta,Debe,Haber,Deudor,Acreedor,Activo,Pasivo,Perdida,Ganancia\r\n";
                 balanceData.lines.forEach(l => {
                   csvContent += `${l.cuenta},${l.debe},${l.haber},${l.deudor},${l.acreedor},${l.activo},${l.pasivo},${l.perdida},${l.ganancia}\r\n`;
                 });
                 const encodedUri = encodeURI(csvContent);
                 const link = document.createElement("a");
                 link.setAttribute("href", encodedUri);
                 link.setAttribute("download", `Balance_Centralizado_Ocho_Columnas_${periodoActive}.csv`);
                 document.body.appendChild(link);
                 link.click();
                 document.body.removeChild(link);
               }}
               className="w-full py-2 bg-indigo-650 hover:bg-indigo-600 text-white font-extrabold text-[11px] rounded-lg cursor-pointer transition-colors"
            >
              ⬇️ Descargar Archivo Contabilidad (.CSV)
            </button>
          </div>
        </div>

      </div>
    </div>
  );
}
