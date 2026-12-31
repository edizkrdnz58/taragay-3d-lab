// Pin Rolleri, Sade Türkçe Açıklamalar, Uyumluluk Kuralları ve Kablo Sınıflandırması
import { CATALOG } from './catalog.js';

export const PIN_ROLE_INFO = {
  pwr_out:  { label: 'Güç Çıkışı (+V)', color: '#ef4444', cat: 'power',  hint: 'Diğer kartların +V / 5V / 24V güç girişine bağla' },
  buck_out: { label: '5V Regüle Çıkış', color: '#f97316', cat: 'power',  hint: '5V ile çalışan kart ve sensörlerin güç girişine bağla' },
  pwr_in:   { label: 'Güç Girişi (+V)', color: '#ef4444', cat: 'power',  hint: 'Uygun voltajlı (+) güç kaynağından besle' },
  buck_in:  { label: 'Güç Girişi (+V)', color: '#ef4444', cat: 'power',  hint: '24V veya 6S LiPo (+) hattından besle' },
  gnd_src:  { label: 'Toprak (GND -)',  color: '#64748b', cat: 'gnd',    hint: 'Devredeki tüm GND hatlarıyla birleştir' },
  gnd:      { label: 'Toprak (GND -)',  color: '#64748b', cat: 'gnd',    hint: 'Güç kaynağının ve MCU’nun GND hattına bağla' },
  gnd_pass: { label: 'Toprak (GND -)',  color: '#64748b', cat: 'gnd',    hint: 'Ortak toprak (GND) hattına bağla' },
  uart_tx:  { label: 'UART TX (Gönder)',color: '#f59e0b', cat: 'data',   hint: 'Karşı cihazın RX (Al) pinine çapraz bağla' },
  uart_rx:  { label: 'UART RX (Al)',    color: '#f59e0b', cat: 'data',   hint: 'Karşı cihazın TX (Gönder) pinine çapraz bağla' },
  i2c_sda:  { label: 'I2C SDA (Veri)',  color: '#10b981', cat: 'data',   hint: 'Diğer I2C cihazının SDA pinine bağla' },
  i2c_scl:  { label: 'I2C SCL (Saat)',  color: '#3b82f6', cat: 'data',   hint: 'Diğer I2C cihazının SCL pinine bağla' },
  gpio:     { label: 'GPIO / PWM',      color: '#a855f7', cat: 'signal', hint: 'Sensör sinyali, taret ekseni veya lazer/LED tetik için kullan' },
  sig_in:   { label: 'Sinyal Girişi',   color: '#a855f7', cat: 'signal', hint: 'MCU GPIO / PWM çıkışından veya sensör çıkışından bağla' },
  sig_out:  { label: 'Sinyal Çıkışı',   color: '#a855f7', cat: 'signal', hint: 'MCU GPIO / Analog giriş pinine bağla' },
  switch:   { label: 'Anahtar / Hat',   color: '#f97316', cat: 'power',  hint: 'Güç veya sinyal hattına seri olarak bağla' },
  passive:  { label: 'Pasif / Bara',    color: '#94a3b8', cat: 'signal', hint: 'Direnç, kondansatör veya breadboard bağlantısı' },
  diode_a:  { label: 'Diyot Anot (+)',  color: '#cbd5e1', cat: 'power',  hint: 'Akımın girdiği (+) taraf' },
  diode_k:  { label: 'Diyot Katot (−)', color: '#cbd5e1', cat: 'power',  hint: 'Akımın çıktığı (−) çizgili taraf' },
};

const GND_ROLES = new Set(['gnd', 'gnd_src', 'gnd_pass']);
const PWR_OUT_ROLES = new Set(['pwr_out', 'buck_out']);
const PWR_IN_ROLES = new Set(['pwr_in', 'buck_in']);
const PASS_ROLES = new Set(['switch', 'passive', 'diode_a', 'diode_k']);
const SIG_ROLES = new Set(['gpio', 'sig_in', 'sig_out']);

export function getPinRoleInfo(role) {
  return PIN_ROLE_INFO[role] || { label: role, color: '#94a3b8', cat: 'signal', hint: '' };
}

/**
 * İki pinin elektriksel ve mantıksal olarak uyumlu olup olmadığını döndürür.
 * @returns {{ compat: boolean, danger: boolean, reason: string }}
 */
export function checkPinCompatibility(partA, pinA, partB, pinB) {
  if (!partA || !pinA || !partB || !pinB) return { compat: false, danger: false, reason: '' };
  if (partA.id === partB.id && pinA.id === pinB.id) return { compat: false, danger: false, reason: 'Aynı pin' };

  const rA = pinA.role;
  const rB = pinB.role;

  // Tehlike kontrolü: doğrudan +Güç ile GND kısa devresi
  if ((PWR_OUT_ROLES.has(rA) && GND_ROLES.has(rB)) || (GND_ROLES.has(rA) && PWR_OUT_ROLES.has(rB))) {
    return { compat: false, danger: true, reason: 'Kısa devre (+V ↔ GND)!' };
  }
  if ((PWR_IN_ROLES.has(rA) && GND_ROLES.has(rB)) || (GND_ROLES.has(rA) && PWR_IN_ROLES.has(rB))) {
    return { compat: false, danger: true, reason: '+V ile GND birleşmez' };
  }

  // Aşırı voltaj kontrolü
  if (PWR_OUT_ROLES.has(rA) && PWR_IN_ROLES.has(rB) && pinA.outV && pinB.maxV && pinA.outV > pinB.maxV) {
    return { compat: false, danger: true, reason: `Aşırı voltaj (${pinA.outV}V > ${pinB.maxV}V)` };
  }
  if (PWR_OUT_ROLES.has(rB) && PWR_IN_ROLES.has(rA) && pinB.outV && pinA.maxV && pinB.outV > pinA.maxV) {
    return { compat: false, danger: true, reason: `Aşırı voltaj (${pinB.outV}V > ${pinA.maxV}V)` };
  }

  // GND <-> GND
  if (GND_ROLES.has(rA) && GND_ROLES.has(rB)) {
    return { compat: true, danger: false, reason: 'Ortak Toprak (GND)' };
  }

  // Güç çıkışı <-> Güç girişi
  if ((PWR_OUT_ROLES.has(rA) && PWR_IN_ROLES.has(rB)) || (PWR_OUT_ROLES.has(rB) && PWR_IN_ROLES.has(rA))) {
    return { compat: true, danger: false, reason: 'Güç Beslemesi' };
  }

  // UART TX <-> RX (çapraz)
  if ((rA === 'uart_tx' && rB === 'uart_rx') || (rA === 'uart_rx' && rB === 'uart_tx')) {
    return { compat: true, danger: false, reason: 'UART TX ↔ RX' };
  }

  // I2C SDA <-> SDA, SCL <-> SCL
  if (rA === 'i2c_sda' && rB === 'i2c_sda') return { compat: true, danger: false, reason: 'I2C Veri (SDA)' };
  if (rA === 'i2c_scl' && rB === 'i2c_scl') return { compat: true, danger: false, reason: 'I2C Saat (SCL)' };

  // CAN Bus (sig_in / sig_out veya aynı isimli CANH/CANL)
  if ((pinA.id === 'CANH' && pinB.id === 'CANH') || (pinA.id === 'CANL' && pinB.id === 'CANL')) {
    return { compat: true, danger: false, reason: `CAN Bus (${pinA.id})` };
  }

  // Sinyal / GPIO
  if (SIG_ROLES.has(rA) && SIG_ROLES.has(rB)) {
    if (rA === 'sig_in' && rB === 'sig_in') return { compat: false, danger: false, reason: 'İki giriş pini' };
    return { compat: true, danger: false, reason: 'Kontrol / Sinyal' };
  }

  // Anahtar / Pasif / Diyot elemanları her hatta araya girebilir
  if (PASS_ROLES.has(rA) || PASS_ROLES.has(rB)) {
    if (partA.id === partB.id) return { compat: false, danger: false, reason: 'Aynı parça' };
    return { compat: true, danger: false, reason: 'Seri / Anahtarlama' };
  }

  return { compat: false, danger: false, reason: '' };
}

export function classifyWireCategory(wire, engine) {
  const pA = engine.parts.get(wire.fromPart);
  const pB = engine.parts.get(wire.toPart);
  const dA = pA ? CATALOG[pA.type]?.pins?.find(p => p.id === wire.fromPin) : null;
  const dB = pB ? CATALOG[pB.type]?.pins?.find(p => p.id === wire.toPin) : null;
  const roles = [dA?.role, dB?.role];

  if (roles.some(r => GND_ROLES.has(r))) return 'gnd';
  if (roles.some(r => PWR_OUT_ROLES.has(r) || PWR_IN_ROLES.has(r))) return 'power';
  if (roles.some(r => r === 'uart_tx' || r === 'uart_rx' || r === 'i2c_sda' || r === 'i2c_scl')
    || wire.fromPin.startsWith('CAN') || wire.toPin.startsWith('CAN')) {
    return 'data';
  }
  return 'signal';
}
