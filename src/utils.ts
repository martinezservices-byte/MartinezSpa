/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

// RUT Chileno Formatter: 123456789 -> 12.345.678-9
export function formatRUT(rut: string): string {
  const clean = rut.replace(/[^0-9kK]/g, "").toUpperCase();
  if (clean.length < 2) return clean;
  const body = clean.slice(0, -1);
  const dv = clean.slice(-1);
  const formattedCuerpo = body.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${formattedCuerpo}-${dv}`;
}

// RUT Chileno Validator
export function validateRUT(rut: string): boolean {
  if (!rut || typeof rut !== "string") return false;
  const clean = rut.replace(/[\.\-]/g, "").toUpperCase().trim();
  if (clean.length < 2) return false;
  const body = clean.slice(0, -1);
  const dv = clean.slice(-1);
  if (!/^[0-9]+$/.test(body)) return false;

  let sum = 0;
  let multiplier = 2;
  for (let i = body.length - 1; i >= 0; i--) {
    sum += parseInt(body[i]) * multiplier;
    multiplier = multiplier === 7 ? 2 : multiplier + 1;
  }
  const dvExpected = 11 - (sum % 11);
  const dvCalc = dvExpected === 11 ? "0" : dvExpected === 10 ? "K" : String(dvExpected);
  return dv === dvCalc;
}

// Money Formatter (e.g. 500000 -> "$500.000")
export function formatMoney(amount: number): string {
  return "$" + Math.round(amount || 0).toLocaleString("es-CL");
}

// Date Formatter: YYYY-MM-DD -> DD/MM/YYYY
export function formatDate(dateStr: string): string {
  if (!dateStr) return "—";
  const parts = dateStr.split("-");
  if (parts.length === 3) return `${parts[2]}/${parts[1]}/${parts[0]}`;
  return dateStr;
}

// Convert Number to Spanish Words (required for printing legal contracts in Chile)
export function numberToWords(n: number): string {
  if (!n || n <= 0) return "cero";
  const un = ["", "un", "dos", "tres", "cuatro", "cinco", "seis", "siete", "ocho", "nueve", "diez", "once", "doce", "trece", "catorce", "quince", "diecisiete", "dieciocho", "diecinueve", "veinte", "veintiún", "veintidós", "veintitrés", "veinticuatro", "veinticinco", "veintiséis", "veintisiete", "veintiocho", "veintinueve"];
  const dec = ["", "", "veinti", "treinta", "cuarenta", "cincuenta", "sesenta", "setenta", "ochenta", "noventa"];
  const cent = ["", "cien", "doscientos", "trescientos", "cuarenta", "quinientos", "seiscientos", "setecientos", "ochocientos", "novecientos"];
  
  n = Math.round(n);
  if (n >= 1000000) {
    const mill = Math.floor(n / 1000000);
    return `${mill === 1 ? "un millón" : numberToWords(mill) + " millones"} ${n % 1000000 > 0 ? " " + numberToWords(n % 1000000) : ""}`;
  }
  if (n >= 1000) {
    const miles = Math.floor(n / 1000);
    return `${miles === 1 ? "mil" : numberToWords(miles) + " mil"} ${n % 1000 > 0 ? " " + numberToWords(n % 1000) : ""}`;
  }
  if (n >= 100) {
    const cientos = Math.floor(n / 100);
    return `${cientos === 1 && n === 100 ? "cien" : cent[cientos]} ${n % 100 > 0 ? " " + numberToWords(n % 100) : ""}`;
  }
  if (n >= 30) {
    const decenas = Math.floor(n / 10);
    return `${dec[decenas]} ${n % 10 > 0 ? " y " + un[n % 10] : ""}`;
  }
  return un[n] || "";
}

// Download dynamic CSV file correctly in browser with UTF-8 BOM
export function downloadCSV(filename: string, content: string): void {
  const blob = new Blob(["\uFEFF" + content], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// Calcular Impuesto Único de Segunda Categoría (Chile UTM-tiered)
export function calcularImpuestoUnico(sueldoTributable: number, utmValue: number): number {
  if (!sueldoTributable || sueldoTributable <= 0 || !utmValue || utmValue <= 0) return 0;
  const tributableEnUtm = sueldoTributable / utmValue;

  let factor = 0;
  let rebajaUtm = 0;

  if (tributableEnUtm <= 13.5) {
    factor = 0;
    rebajaUtm = 0;
  } else if (tributableEnUtm <= 30) {
    factor = 0.04;
    rebajaUtm = 0.54;
  } else if (tributableEnUtm <= 50) {
    factor = 0.08;
    rebajaUtm = 1.74;
  } else if (tributableEnUtm <= 70) {
    factor = 0.135;
    rebajaUtm = 4.49;
  } else if (tributableEnUtm <= 90) {
    factor = 0.23;
    rebajaUtm = 11.14;
  } else if (tributableEnUtm <= 120) {
    factor = 0.304;
    rebajaUtm = 17.80;
  } else if (tributableEnUtm <= 150) {
    factor = 0.35;
    rebajaUtm = 23.32;
  } else {
    factor = 0.40;
    rebajaUtm = 30.82;
  }

  const impuestoUtm = (tributableEnUtm * factor) - rebajaUtm;
  const impuestoPesos = Math.round(impuestoUtm * utmValue);
  return impuestoPesos > 0 ? impuestoPesos : 0;
}

// Alias for numberToWords as requested by EmpresaModule
export function convertirNumeroALetras(n: number): string {
  return numberToWords(n);
}
