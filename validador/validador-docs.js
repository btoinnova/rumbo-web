/* Validador de documentos y verificación de identidad: parte de DISEÑO (18-dic-2026).
 * Módulo autónomo (ES5, sin dependencias): funciones puras + pantallas como texto HTML + dos montadores de DOM.
 * No toca servidor ni imágenes reales. El teléfono solo captura y decide si la foto sirve; el administrador autoriza;
 * al usuario solo vuelven su estado, la foto de perfil y la silueta del vehículo (SVG, cero imágenes).
 * Contrato con Algoritmo: calidadFoto(...) devuelve un código (o lista) de AVISOS; aquí solo se traduce a texto y se decide repetir.
 * Las validaciones de RUT/patente/fechas de aquí son AYUDA VISIBLE para quien tipea; la autoridad es la base (docs_aprobar).
 */
(function (raiz, fabrica) {
  var VD = fabrica();
  if (typeof module === "object" && module.exports) module.exports = VD;
  else raiz.VD = VD;
})(this, function () {
  "use strict";
  var VD = {};

  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function primerNombre(n) { return String(n || "").trim().split(/\s+/)[0] || ""; }
  VD.esc = esc;

  var IC = {
    check: '<svg class="vd-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    reloj: '<svg class="vd-ic" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>',
    alerta: '<svg class="vd-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4.5l8.5 15h-17z"/><path d="M12 10v4.2M12 17v.1"/></svg>',
    x: '<svg class="vd-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/></svg>',
    camara: '<svg class="vd-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h3l1.5-2h7L17 8h3v10H4z"/><circle cx="12" cy="13" r="3.2"/></svg>'
  };

  // ---------- 1) Avisos de calidad de la foto ----------
  // Orden = gravedad: si llegan varios se muestra SOLO el primero (un aviso a la vez).
  var AVISOS = [
    ["CORTADO", "Incompleto. Que se vea todo el documento."],
    ["LEJOS", "Acércate: el documento debe llenar el marco."],
    ["BORROSA", "Borrosa. Mantén quieto el teléfono."],
    ["CLARA", "Hay un reflejo. Inclina el documento."],
    ["OSCURA", "Muy oscura. Busca más luz."],
    ["BAJA_RES", "Poca nitidez. Acércate un poco."],
    ["DESCENTRADO", "Centra tu cara en el óvalo."],
    ["POCA_LUZ", "Poca luz. Ponte frente a una ventana."],
    ["SOMBRA", "Sombra en tu cara. Busca luz de frente."],
    ["FONDO_OSCURO", "Fondo oscuro. Ponte frente a una pared clara."]
  ];
  var AVISO_TXT = {}; AVISOS.forEach(function (a) { AVISO_TXT[a[0]] = a[1]; });
  VD.AVISOS = AVISO_TXT;
  var ALIAS = { INCOMPLETA: "CORTADO", REFLEJO: "CLARA", ROSTRO_CENTRAR: "DESCENTRADO", ROSTRO_LUZ: "POCA_LUZ", ROSTRO_SOMBRA: "SOMBRA", ROSTRO_FONDO: "FONDO_OSCURO" };

  // Acepta: null | "" | código | texto libre (docsLuzRostro de hoy) | lista | {ok, avisos}. Devuelve {codigo, texto} o null.
  VD.avisoDe = function (res) {
    if (res == null || res === "" || res === false) return null;
    if (Array.isArray(res)) {
      if (!res.length) return null;
      for (var i = 0; i < AVISOS.length; i++) if (res.indexOf(AVISOS[i][0]) >= 0) return { codigo: AVISOS[i][0], texto: AVISOS[i][1] };
      return VD.avisoDe(res[0]);
    }
    if (typeof res === "object") { var lis = res.codigos || res.avisos; if (lis && lis.length) return VD.avisoDe(lis); return res.ok === true && !res.aviso ? null : VD.avisoDe(res.aviso || null); }
    var s = ALIAS[String(res)] || String(res);
    return AVISO_TXT[s] ? { codigo: s, texto: AVISO_TXT[s] } : { codigo: "LIBRE", texto: s };
  };

  // ---------- 2) Pasos de captura y la regla «un aviso, repetir una vez, si insiste pasa» ----------
  var T = "Pon el documento dentro del marco. Que se lea todo y sin reflejos.";
  VD.PASOS = {
    CEDULA: [
      { tipo: "CEDULA_FRENTE", titulo: "Cédula: lado de la foto", marco: "tarjeta", texto: "Pon la cédula dentro del marco, por el lado de tu foto." },
      { tipo: "CEDULA_REVERSO", titulo: "Cédula: lado de atrás", marco: "tarjeta", texto: "Ahora el lado de atrás, dentro del marco." }
    ],
    LICENCIA: [
      { tipo: "LICENCIA_FRENTE", titulo: "Licencia: lado de la foto", marco: "tarjeta", texto: "Pon la licencia dentro del marco, por el lado de tu foto." },
      { tipo: "LICENCIA_REVERSO", titulo: "Licencia: lado de atrás", marco: "tarjeta", texto: "Ahora el lado de atrás, dentro del marco." }
    ],
    PADRON: [{ tipo: "PADRON", titulo: "Padrón del vehículo", marco: "hoja", texto: T }],
    PERMISO_CIRCULACION: [{ tipo: "PERMISO_CIRCULACION", titulo: "Permiso de circulación", marco: "hoja", texto: T }],
    SOAP: [{ tipo: "SOAP", titulo: "Seguro obligatorio (SOAP)", marco: "hoja", texto: T }],
    REVISION_TECNICA: [{ tipo: "REVISION_TECNICA", titulo: "Revisión técnica", marco: "hoja", texto: T }],
    ROSTRO: [
      { tipo: "SELFIE", titulo: "Tu rostro: de frente", marco: "rostro", texto: "Mira de frente a la cámara." },
      { tipo: "SELFIE_IZQ", titulo: "Tu rostro: a tu izquierda", marco: "rostro", texto: "Gira la cara a tu izquierda, sin exagerar." },
      { tipo: "SELFIE_DER", titulo: "Tu rostro: a tu derecha", marco: "rostro", texto: "Gira la cara a tu derecha, sin exagerar." }
    ]
  };

  VD.nuevaCaptura = function (pasos) { return { pasos: pasos, i: 0, intentos: {}, conAviso: {} }; };
  function copia(o) { var r = {}; for (var k in o) r[k] = o[k]; return r; }
  // No muta. Devuelve {accion: "repetir"|"siguiente"|"fin", texto, aviso, estado}.
  VD.resolverToma = function (e, res) {
    var paso = e.pasos[e.i], aviso = VD.avisoDe(res), intentos = copia(e.intentos), conAviso = copia(e.conAviso);
    if (aviso && !intentos[paso.tipo]) {
      intentos[paso.tipo] = 1;
      return { accion: "repetir", texto: aviso.texto, aviso: aviso, estado: { pasos: e.pasos, i: e.i, intentos: intentos, conAviso: conAviso } };
    }
    if (aviso) conAviso[paso.tipo] = aviso.codigo;   // insistió: pasa, y el revisor ve que llegó con aviso
    var i = e.i + 1;
    return { accion: i >= e.pasos.length ? "fin" : "siguiente", texto: "", aviso: null, estado: { pasos: e.pasos, i: i, intentos: intentos, conAviso: conAviso } };
  };

  // ---------- 3) Estados visibles al usuario (nunca datos del documento) ----------
  VD.MOTIVOS_COD = ["ILEGIBLE", "INCOMPLETO", "VENCIDO", "NO_COINCIDE_RUT", "NO_COINCIDE_PATENTE", "TIPO_ERRONEO", "SOSPECHA", "OTRO"];
  var MOTIVO_ADMIN = { ILEGIBLE: "Ilegible", INCOMPLETO: "Incompleto", VENCIDO: "Vencido", NO_COINCIDE_RUT: "RUT no coincide con la cuenta", NO_COINCIDE_PATENTE: "Patente no coincide con el vehículo", TIPO_ERRONEO: "No es el documento pedido", SOSPECHA: "Sospecha (escalar)", OTRO: "Otro" };
  var MOTIVO_USUARIO = {
    ILEGIBLE: "La foto no se lee bien. Tómala de nuevo con más luz y sin reflejos.",
    INCOMPLETO: "Falta una parte del documento. Que se vea completo, con los cuatro bordes.",
    VENCIDO: "El documento está vencido. Sube uno vigente.",
    NO_COINCIDE_RUT: "Los datos no coinciden con tu cuenta. Sube tu propio documento.",
    NO_COINCIDE_PATENTE: "El documento no corresponde al vehículo de tu cuenta. Sube el del vehículo inscrito.",
    TIPO_ERRONEO: "Este no es el documento pedido. Sube el que se indica.",
    SOSPECHA: "Necesitamos verlo de nuevo. Súbelo otra vez, directo con la cámara.",
    OTRO: "Rumbo necesita que lo envíes otra vez."
  };
  VD.motivoAdmin = function (c) { return MOTIVO_ADMIN[c] || c; };
  VD.textoMotivoUsuario = function (c) { return MOTIVO_USUARIO[c] || MOTIVO_USUARIO.OTRO; };

  // mis_documentos() de Supabase trae el texto del motivo (docs_motivo_texto o la nota del admin) y no el código: se usa ese texto si no hay código.
  function detalleMotivo(d) { return d.motivo_cod ? VD.textoMotivoUsuario(d.motivo_cod) : (String(d.motivo || "").trim() || VD.textoMotivoUsuario("OTRO")); }
  VD.estadoUsuario = function (d) {
    var e = String((d && d.estado) || "FALTA").toUpperCase();
    if (e === "VALIDADO" || e === "APROBADO") return { etiqueta: "Aprobado", tono: "verde", icono: "check", detalle: "", accion: "" };
    if (e === "EN_REVISION" || e === "PENDIENTE_OCR") return { etiqueta: "En revisión", tono: "azul", icono: "reloj", detalle: "Rumbo lo está revisando.", accion: "" };
    if (e === "OBSERVADO") return { etiqueta: "Observado", tono: "ambar", icono: "alerta", detalle: detalleMotivo(d), accion: "Volver a enviar" };
    if (e === "RECHAZADO") return { etiqueta: "Rechazado", tono: "rojo", icono: "x", detalle: detalleMotivo(d), accion: "Volver a enviar" };
    if (e === "VENCIDO") return { etiqueta: "Vencido", tono: "rojo", icono: "x", detalle: VD.textoMotivoUsuario("VENCIDO"), accion: "Volver a enviar" };
    if (e === "POR_VENCER") return { etiqueta: "Por vencer", tono: "ambar", icono: "alerta", detalle: "Pronto vence. Súbelo vigente cuando lo tengas.", accion: "Volver a enviar" };
    return { etiqueta: "Falta", tono: "gris", icono: "camara", detalle: "", accion: "Tomar foto" };
  };

  VD.htmlEstadoDoc = function (d) {
    var u = VD.estadoUsuario(d);
    return '<div class="vd-doc vd-t-' + u.tono + '" data-vd-doc="' + esc(d.tipo || "") + '">' +
      '<div class="vd-doc-tope"><span class="vd-doc-nombre">' + esc(d.nombre) + '</span><span class="vd-chip vd-chip-' + u.tono + '">' + IC[u.icono] + esc(u.etiqueta) + '</span></div>' +
      (u.detalle ? '<p class="vd-doc-detalle">' + (d.estado === "OBSERVADO" ? '<strong>Qué corregir:</strong> ' : "") + esc(u.detalle) + '</p>' : "") +
      (u.accion ? '<button type="button" class="vd-btn ' + (u.accion === "Tomar foto" ? "vd-btn-pri" : "vd-btn-sec") + '" data-vd-abrir="' + esc(d.tipo || "") + '">' + esc(u.accion) + '</button>' : "") +
      '</div>';
  };

  // ---------- 4) Validación visible de campos ----------
  function digitoRut(cuerpo) { var s = 0, m = 2; for (var i = cuerpo.length - 1; i >= 0; i--) { s += +cuerpo.charAt(i) * m; m = m === 7 ? 2 : m + 1; } var r = 11 - (s % 11); return r === 11 ? "0" : r === 10 ? "K" : String(r); }
  function puntos(n) { return n.replace(/\B(?=(\d{3})+(?!\d))/g, "."); }
  VD.validarRut = function (s) {
    var c = String(s == null ? "" : s).replace(/[.\-\s]/g, "").toUpperCase();
    if (!c) return { ok: false, vacio: true, msg: "Falta el RUT" };
    if (!/^\d{7,8}[\dK]$/.test(c)) return { ok: false, msg: "El RUT no tiene el formato correcto" };
    var cuerpo = c.slice(0, -1), dv = c.slice(-1), normal = puntos(cuerpo) + "-" + dv;
    if (digitoRut(cuerpo) !== dv) return { ok: false, normal: normal, msg: "El dígito verificador no corresponde" };
    return { ok: true, normal: normal, msg: "RUT válido" };
  };
  VD.validarPatente = function (s) {
    var c = String(s == null ? "" : s).toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (!c) return { ok: false, vacio: true, msg: "Falta la patente" };
    if (/^[BCDFGHJKLPRSTVWXYZ]{4}\d{2}$/.test(c)) return { ok: true, normal: c, msg: "Patente válida" };
    if (/^[A-Z]{2}\d{4}$/.test(c)) return { ok: true, normal: c, msg: "Patente válida (formato antiguo)" };
    return { ok: false, normal: c, msg: "La patente no tiene el formato de Chile" };
  };
  function fechaISO(s) {
    var t = String(s == null ? "" : s).trim(), m;
    if ((m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(t))) { var a = +m[1], me = +m[2], d = +m[3]; }
    else if ((m = /^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4})$/.exec(t))) { d = +m[1]; me = +m[2]; a = +m[3]; }
    else return null;
    var f = new Date(Date.UTC(a, me - 1, d));
    if (f.getUTCFullYear() !== a || f.getUTCMonth() !== me - 1 || f.getUTCDate() !== d) return null;
    return (a < 1000 ? "0" + a : a) + "-" + ("0" + me).slice(-2) + "-" + ("0" + d).slice(-2);
  }
  function fechaLarga(iso) { return iso.slice(8, 10) + "-" + iso.slice(5, 7) + "-" + iso.slice(0, 4); }
  VD.validarVence = function (s, hoy, emision) {
    if (!String(s == null ? "" : s).trim()) return { ok: false, vacio: true, msg: "Falta el vencimiento" };
    var f = fechaISO(s);
    if (!f) return { ok: false, msg: "La fecha no existe o no se entiende" };
    var e = emision ? fechaISO(emision) : null;
    if (e && f < e) return { ok: false, normal: f, msg: "Vence antes de la fecha de emisión" };
    if (hoy && f < hoy) return { ok: false, normal: f, vencido: true, msg: "Ya venció el " + fechaLarga(f) };
    return { ok: true, normal: f, msg: "Vigente hasta " + fechaLarga(f) };
  };

  // Campos que el admin tipea por tipo de documento (los obligatorios bloquean Aprobar; el folio es opcional).
  VD.CAMPOS_TIPO = {
    CEDULA_FRENTE: ["rut", "vence"], CEDULA_REVERSO: [], LICENCIA_FRENTE: ["rut", "clase", "vence"], LICENCIA_REVERSO: [],
    PADRON: ["patente"], PERMISO_CIRCULACION: ["patente", "vence"], SOAP: ["patente", "vence"], REVISION_TECNICA: ["patente", "vence"],
    SELFIE: [], SELFIE_IZQ: [], SELFIE_DER: [], ANTECEDENTES: ["rut", "emitido", "folio", "codigo"]
  };
  VD.CAMPOS_OPCIONALES = { CEDULA_FRENTE: ["folio"], LICENCIA_FRENTE: ["folio"], PADRON: ["folio"], PERMISO_CIRCULACION: ["folio"], SOAP: ["folio"], REVISION_TECNICA: ["folio"] };
  VD.CLASES = ["B", "A1", "A2", "A3", "A4", "A5", "C", "D", "E", "F"];
  var ROT = { rut: "RUT", clase: "Clase", vence: "Vencimiento", patente: "Patente", folio: "Folio", emitido: "Fecha de emisión", codigo: "Código de verificación" };
  VD.etiquetaCampo = function (c) { return ROT[c] || c; };

  // Devuelve {campos:{c:{ok,msg,vacio,normal,cod}}, puedeAprobar, propuesta: APROBAR|OBSERVAR|PENDIENTE, motivo_cod, resumen}
  VD.dictaminar = function (tipo, valores, cuenta, hoy) {
    valores = valores || {}; cuenta = cuenta || {};
    var req = VD.CAMPOS_TIPO[tipo] || [], opc = VD.CAMPOS_OPCIONALES[tipo] || [], campos = {}, falta = false, cruce = "", motivo = "";
    req.forEach(function (c) {
      var r;
      if (c === "rut") {
        r = VD.validarRut(valores.rut);
        if (r.ok) {
          var cu = cuenta.rut ? VD.validarRut(cuenta.rut) : null;
          if (cuenta.sinCruce) r = { ok: true, aviso: true, normal: r.normal, msg: "RUT válido (esta lista no trae el RUT de la cuenta: compáralo tú)" };
          else if (!cu || !cu.ok) r = { ok: false, normal: r.normal, msg: "La cuenta no tiene un RUT para cruzar" };
          else if (cu.normal !== r.normal) r = { ok: false, normal: r.normal, cod: "NO_COINCIDE_RUT", msg: "No coincide con el RUT de la cuenta (" + cu.normal + ")" };
          else r = { ok: true, normal: r.normal, msg: "RUT válido y coincide con la cuenta" };
        }
      } else if (c === "patente") {
        r = VD.validarPatente(valores.patente);
        if (r.ok) {
          var pc = cuenta.patente ? VD.validarPatente(cuenta.patente) : null;
          if (cuenta.sinCruce) r = { ok: true, aviso: true, normal: r.normal, msg: "Patente válida (esta lista no trae la patente inscrita: compárala tú)" };
          else if (!pc || !pc.ok) r = { ok: false, normal: r.normal, msg: "La cuenta no tiene una patente para cruzar" };
          else if (pc.normal !== r.normal) r = { ok: false, normal: r.normal, cod: "NO_COINCIDE_PATENTE", msg: "No coincide con la patente inscrita (" + pc.normal + ")" };
          else r = { ok: true, normal: r.normal, msg: "Patente válida y coincide con el vehículo" };
        }
      } else if (c === "vence") {
        r = VD.validarVence(valores.vence, hoy);
        if (r.vencido) r.cod = "VENCIDO";
      } else if (c === "emitido") {
        var em = fechaISO(valores.emitido);
        r = !String(valores.emitido || "").trim() ? { ok: false, vacio: true, msg: "Falta la fecha de emisión" } : !em ? { ok: false, msg: "La fecha no existe o no se entiende" } : hoy && em > hoy ? { ok: false, normal: em, msg: "La emisión no puede ser futura" } : { ok: true, normal: em, msg: "Emitido el " + fechaLarga(em) };
        if (r.ok && hoy) { var lim = new Date(Date.UTC(+em.slice(0, 4), +em.slice(5, 7) - 1 + 6, +em.slice(8, 10))).toISOString().slice(0, 10); if (lim < hoy) r = { ok: false, normal: em, cod: "VENCIDO", msg: "Tiene más de 6 meses" }; }
      } else if (c === "folio" || c === "codigo") {
        var vv = String(valores[c] || "").replace(/\s/g, "");
        r = !vv ? { ok: false, vacio: true, msg: "Falta " + (c === "folio" ? "el folio" : "el código") } : { ok: true, normal: vv, msg: "Listo" };
      } else if (c === "clase") {
        var k = String(valores.clase || "").toUpperCase();
        r = !k ? { ok: false, vacio: true, msg: "Falta la clase" } : VD.CLASES.indexOf(k) >= 0 ? { ok: true, normal: k, msg: "Clase " + k } : { ok: false, msg: "Clase desconocida" };
      } else r = { ok: !!valores[c], vacio: !valores[c], msg: valores[c] ? "Listo" : "Falta" };
      campos[c] = r;
      if (!r.ok) { if (r.cod && !cruce) { cruce = r.cod; } else if (!r.cod) falta = true; }
    });
    opc.forEach(function (c) {
      var v = String(valores[c] || "").trim();
      campos[c] = !v ? { ok: true, opcional: true, vacio: true, msg: "Opcional" } : /^[A-Za-z0-9\-]{4,24}$/.test(v) ? { ok: true, opcional: true, msg: "Folio anotado" } : { ok: true, opcional: true, aviso: true, msg: "El folio se ve raro; revísalo" };
    });
    var puede = req.every(function (c) { return campos[c].ok; });
    var propuesta = puede ? "APROBAR" : cruce ? "OBSERVAR" : "PENDIENTE";
    motivo = puede ? "" : cruce;
    var hayMal = req.some(function (c) { return !campos[c].ok && !campos[c].vacio; });
    var resumen = puede ? (req.length ? "Todo coincide. Puedes aprobar." : "Mira la imagen y decide.") : cruce ? "Hay un dato que no cuadra. Observa o rechaza con su motivo." : hayMal ? "Revisa el dato marcado en rojo." : "Completa los datos que faltan.";
    return { campos: campos, puedeAprobar: puede, propuesta: propuesta, motivo_cod: motivo, resumen: resumen };
  };

  // ---------- 5) Revisión del administrador ----------
  var ACCION_BIT = { SUBIO: "Subió el documento", ABRIO_IMAGEN: "Abrió la imagen", APROBO: "Aprobó", OBSERVO: "Observó", RECHAZO: "Rechazó", BORRO: "Borró la imagen" };
  function hace(iso, ahora) {
    var a = Date.parse(iso), b = Date.parse(ahora || new Date().toISOString());
    if (isNaN(a) || isNaN(b)) return "";
    var m = Math.max(0, Math.round((b - a) / 60000));
    if (m < 60) return "hace " + (m < 1 ? "un momento" : m + " min");
    if (m < 1440) return "hace " + Math.round(m / 60) + " h";
    var d = Math.round(m / 1440); return "hace " + d + (d === 1 ? " día" : " días");
  }
  function fechaHora(iso) {
    var f = new Date(iso); if (isNaN(f)) return "";
    var o = f.toLocaleString("es-CL", { timeZone: "America/Santiago", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false });
    return o.replace(",", "");
  }
  function srcSeguro(u) { return /^(data:image\/|https:\/\/)/i.test(String(u || "")) ? String(u) : ""; }
  VD.etiquetaAviso = function (cod) { return cod ? (AVISO_TXT[cod] || String(cod)).split(/[.:]/)[0] : ""; };

  function htmlValidacion(c, r) {
    var cls = r.ok ? (r.aviso ? "aviso" : "ok") : r.vacio ? "falta" : "mal";
    return '<p class="vd-val vd-val-' + cls + '" data-vd-val="' + c + '" aria-live="polite">' + (r.ok ? (r.aviso ? IC.alerta : (r.vacio ? "" : IC.check)) : r.vacio ? IC.reloj : IC.x) + '<span>' + esc(r.msg) + '</span></p>';
  }
  function htmlCampo(c, valor, r) {
    var id = "vd-c-" + c;
    var entrada = c === "clase"
      ? '<select id="' + id + '" data-vd-campo="clase"><option value="">Elige la clase</option>' + VD.CLASES.map(function (k) { return '<option value="' + k + '"' + (String(valor).toUpperCase() === k ? " selected" : "") + '>' + k + '</option>'; }).join("") + '</select>'
      : '<input id="' + id + '" data-vd-campo="' + c + '" name="' + c + '" type="text" autocomplete="off" autocapitalize="characters" inputmode="' + (c === "vence" ? "numeric" : "text") + '" placeholder="' + (c === "rut" ? "12.345.678-5" : c === "patente" ? "BCDF12" : c === "vence" ? "31-03-2027" : "Opcional") + '" value="' + esc(valor || "") + '">';
    return '<div class="vd-campo"><label for="' + id + '">' + esc(ROT[c] || c) + '</label>' + entrada + htmlValidacion(c, r) + '</div>';
  }
  function opcionesMotivo(sel) {
    return '<option value=""' + (sel ? "" : " selected") + '>Elige un motivo</option>' + VD.MOTIVOS_COD.map(function (c) { return '<option value="' + c + '"' + (sel === c ? " selected" : "") + '>' + esc(MOTIVO_ADMIN[c]) + '</option>'; }).join("");
  }

  VD.htmlRevision = function (doc, ctx) {
    ctx = ctx || {}; var valores = ctx.valores || {}, cuenta = ctx.cuenta || {};
    var din = VD.dictaminar(doc.tipo, valores, cuenta, ctx.hoy);
    var campos = (VD.CAMPOS_TIPO[doc.tipo] || []).concat(VD.CAMPOS_OPCIONALES[doc.tipo] || []);
    var src = srcSeguro(doc.imagen);
    var bit = (doc.bitacora || []).slice().sort(function (a, b) { return Date.parse(b.cuando) - Date.parse(a.cuando); });
    var motivoSel = ctx.motivoInicial || din.motivo_cod, sinMotivo = !motivoSel || motivoSel === "OTRO";
    return '<section class="vd-rev" data-vd-rev="' + esc(doc.id) + '" data-vd-tipo="' + esc(doc.tipo) + '">' +
      '<header class="vd-rev-cab"><h3>' + esc(doc.nombre) + '</h3><p>' + esc(doc.persona) + ' · ' + esc(doc.rol) + (doc.enviado ? ' · enviado ' + esc(hace(doc.enviado, ctx.ahora)) : "") + '</p>' +
      (doc.conAviso ? '<p class="vd-chip vd-chip-ambar vd-chip-aviso">' + IC.alerta + 'La foto llegó con aviso: ' + esc(VD.etiquetaAviso(doc.conAviso)).toLowerCase() + '</p>' : "") + '</header>' +
      '<div class="vd-rev-cols">' +
      '<figure class="vd-rev-img">' + (src ? '<img src="' + esc(src) + '" alt="Imagen del documento enviado" data-vd-ampliar>' : '<div class="vd-sin-img">Sin imagen</div>') + '<figcaption>Toca la imagen para ampliarla</figcaption></figure>' +
      '<div class="vd-rev-datos">' +
      '<p class="vd-ayuda">' + (campos.length ? "Escribe lo que ves en la imagen." : "Mira la imagen y decide.") + '</p>' +
      campos.map(function (c) { return htmlCampo(c, valores[c], din.campos[c]); }).join("") +
      '<p class="vd-resumen vd-resumen-' + (din.puedeAprobar ? "ok" : "no") + '" data-vd-resumen aria-live="polite">' + esc(din.resumen) + '</p>' +
      '<div class="vd-campo"><label for="vd-motivo">Motivo (para observar o rechazar)</label><select id="vd-motivo" data-vd-motivo>' + opcionesMotivo(motivoSel) + '</select></div>' +
      '<div class="vd-campo"><label for="vd-nota">Nota para ' + esc(primerNombre(doc.persona)) + ' (opcional)</label><input id="vd-nota" data-vd-nota type="text" maxlength="140" autocomplete="off" placeholder="Qué debe corregir"></div>' +
      '<div class="vd-acciones">' +
      '<button type="button" class="vd-btn vd-btn-ok" data-vd-accion="APROBAR"' + (din.puedeAprobar ? "" : ' disabled aria-disabled="true"') + '>Aprobar</button>' +
      '<button type="button" class="vd-btn vd-btn-sec" data-vd-accion="OBSERVAR"' + (sinMotivo ? ' disabled aria-disabled="true"' : "") + '>Observar</button>' +
      '<button type="button" class="vd-btn vd-btn-mal" data-vd-accion="RECHAZAR"' + (sinMotivo ? ' disabled aria-disabled="true"' : "") + '>Rechazar</button>' +
      '</div>' +
      '<details class="vd-bit"><summary>Bitácora (' + bit.length + ')</summary><ul>' + bit.map(function (b) { return '<li><span>' + esc(ACCION_BIT[b.accion] || b.accion) + '</span> · ' + esc(b.quien) + ' · ' + esc(fechaHora(b.cuando)) + '</li>'; }).join("") + '</ul></details>' +
      '</div></div></section>';
  };

  VD.htmlCola = function (items, ahora) {
    if (!items || !items.length) return '<p class="vd-vacio">No hay documentos por revisar.</p>';
    var o = items.slice().sort(function (a, b) { return Date.parse(a.enviado) - Date.parse(b.enviado); });
    return '<ul class="vd-cola">' + o.map(function (d) {
      return '<li><button type="button" class="vd-cola-item" data-vd-abrir-rev="' + esc(d.id) + '"><span class="vd-cola-nombre">' + esc(d.nombre) + '</span>' +
        '<span class="vd-cola-sub">' + esc(d.persona) + ' · ' + esc(d.rol) + ' · ' + esc(hace(d.enviado, ahora)) + '</span>' +
        (d.conAviso ? '<span class="vd-chip vd-chip-ambar">' + IC.alerta + 'Con aviso: ' + esc(VD.etiquetaAviso(d.conAviso).toLowerCase()) + '</span>' : "") + '</button></li>';
    }).join("") + '</ul>';
  };

  // ---------- 5b) Adaptadores a Migración (docs_cola / docs_aprobar) ----------
  // docs_cola() → ítem de VD.htmlCola/htmlRevision.
  VD.desdeCola = function (c) {
    return { id: c.id, tipo: c.tipo, nombre: c.nombre_tipo || c.tipo, persona: c.nombre, rol: String(c.sujeto || c.rol || "CONDUCTOR").toLowerCase(), sujeto: String(c.sujeto || "CONDUCTOR").toUpperCase(), sujeto_id: c.sujeto_id || c.conductor_id || null, enviado: c.subido_at, subido_at: c.subido_at, conAviso: c.con_aviso || "",
      cuenta: { rut: c.rut_cuenta || "", patente: c.patente_cuenta || "" }, valoresIniciales: { folio: c.folio || "", clase: c.clase || "", vence: c.vence_en || "" }, imagen: "", bitacora: c.bitacora || [] };
  };
  // Qué RPC decide el documento: conductores y pasajeros comparten cola, no función.
  VD.rpcDecidir = function (item) { return item && item.sujeto === "PASAJERO" ? "docs_aprobar_pasajero" : "docs_aprobar"; };
  // Decisión del montador → p_datos de docs_aprobar(p_documento, p_datos).
  VD.paraDocsAprobar = function (d, subidoAt) {
    var v = d.valores || {}, o = { decision: d.accion, subido_at: subidoAt };
    if (d.accion === "APROBAR") {
      var rut = VD.validarRut(v.rut), pat = VD.validarPatente(v.patente), ven = VD.validarVence(v.vence, null);
      if (rut.ok) o.rut = rut.normal; if (pat.ok) o.patente = pat.normal; if (ven.normal) o.vence_en = ven.normal;
      var emi = fechaISO(v.emitido); if (emi) o.emitido_en = emi; if (String(v.codigo || "").trim()) o.codigo = String(v.codigo).trim();
      if (v.clase) o.clase = String(v.clase).toUpperCase(); if (String(v.folio || "").trim()) o.folio = String(v.folio).trim();
    } else { o.motivo_cod = d.motivo_cod; if (String(d.nota || "").trim()) o.motivo = String(d.nota).trim().slice(0, 300); }
    return o;
  };

  // ---------- 6) Silueta del vehículo (SVG, cero imágenes) ----------
  var COLORES = [
    ["blanc", "#F4F6F7"], ["negr", "#1B1F23"], ["plat", "#C3C9CE"], ["gris", "#8A939B"], ["burdeos|vino|granate", "#6E1F2E"], ["rojo", "#B3261E"],
    ["celest", "#7FB5D8"], ["azul", "#1F4E9C"], ["verde", "#2F7D4F"], ["amarill", "#E8B923"], ["naranj", "#E5701B"], ["cafe|marron|chocolate", "#6B4A2F"], ["beige|crema", "#CDB68E"], ["dorad", "#B8923A"]
  ];
  VD.colorHex = function (nombre) {
    var n = String(nombre || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
    for (var i = 0; i < COLORES.length; i++) if (new RegExp(COLORES[i][0]).test(n)) return { hex: COLORES[i][1], conocido: true };
    return { hex: "#9AA5AE", conocido: false };
  };
  var FORMAS = {
    sedan: { cuerpo: "M14 84 L14 70 Q14 63 22 61 L58 55 L82 33 Q86 29 94 29 L148 29 Q156 29 162 34 L186 55 L216 61 Q226 63 226 71 L226 84 Z", vidrios: ["M66 53 L86 36 L120 36 L120 53 Z", "M126 36 L148 36 L168 53 L126 53 Z"] },
    hatchback: { cuerpo: "M36 84 L36 46 Q36 31 50 29 L148 29 Q157 29 163 35 L187 55 L218 61 Q226 63 226 72 L226 84 Z", vidrios: ["M45 48 L52 35 L110 35 L110 50 Z", "M116 35 L147 35 L169 50 L116 50 Z"] },
    suv: { cuerpo: "M16 88 L16 56 Q16 50 24 48 L42 45 L52 18 Q54 14 60 14 L166 14 Q174 14 180 20 L206 48 L222 53 Q230 55 230 66 L230 88 Z", vidrios: ["M46 45 L55 22 L104 22 L104 45 Z", "M110 22 L166 22 L192 45 L110 45 Z"], rueda: 18, ry: 88 },
    camioneta: { cuerpo: "M12 84 L12 56 L78 56 L78 50 L96 26 Q99 22 106 22 L152 22 Q160 22 166 28 L188 52 L218 58 Q228 60 228 70 L228 84 Z", vidrios: ["M100 50 L112 30 L148 30 L148 50 Z", "M154 30 L162 30 L180 50 L154 50 Z"], caja: true },
    van: { cuerpo: "M14 86 L14 30 Q14 22 22 22 L170 22 Q178 22 184 28 L216 58 Q226 60 226 70 L226 86 Z", vidrios: ["M28 34 L66 34 L66 54 L28 54 Z", "M72 34 L110 34 L110 54 L72 54 Z", "M116 34 L168 34 L196 54 L116 54 Z"] }
  };
  VD.TIPOS_VEHICULO = ["sedan", "hatchback", "suv", "camioneta", "van"];
  function normTipo(t) {
    var n = String(t || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
    if (/hatch/.test(n)) return "hatchback"; if (/suv|crossover|todo ?terreno/.test(n)) return "suv"; if (/camioneta|pick|pickup/.test(n)) return "camioneta"; if (/van|minivan|furgon/.test(n)) return "van";
    return "sedan";
  }
  function rueda(x, f) { var r = f.rueda || 16, y = f.ry || 86; return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="#1B1F23"/><circle cx="' + x + '" cy="' + y + '" r="7" fill="#AEB6BD"/>'; }
  VD.siluetaVehiculo = function (v) {
    v = v || {};
    var f = FORMAS[normTipo(v.tipo)], col = VD.colorHex(v.color), pat = VD.validarPatente(v.patente);
    var placa = pat.ok ? pat.normal : "· · · · · ·";
    var desc = "Vehículo " + (v.marca ? v.marca + " " : "") + (v.modelo ? v.modelo + " " : "") + String(v.color || "").trim() + (pat.ok ? ", patente " + pat.normal : "");
    return '<svg class="vd-silueta" viewBox="0 0 240 128" role="img" xmlns="http://www.w3.org/2000/svg"><title>' + esc(desc.replace(/\s+/g, " ").trim()) + '</title>' +
      '<ellipse cx="120" cy="103" rx="108" ry="5" fill="#0A2236" opacity=".12"/>' +
      '<path d="' + f.cuerpo + '" fill="' + col.hex + '" stroke="#0A2236" stroke-opacity=".55" stroke-width="2" stroke-linejoin="round"/>' +
      (f.caja ? '<rect x="18" y="58" width="56" height="10" rx="2" fill="#000" opacity=".28"/>' : "") +
      f.vidrios.map(function (d) { return '<path d="' + d + '" fill="#1F2D3A" opacity=".88"/>'; }).join("") +
      rueda(62, f) + rueda(178, f) +
      '<rect x="82" y="106" width="76" height="19" rx="3" fill="#fff" stroke="#11304A" stroke-width="1.5"/>' +
      '<text x="120" y="120" text-anchor="middle" font-family="IBM Plex Sans, Montserrat, system-ui, sans-serif" font-size="15" font-weight="700" letter-spacing="1.5" fill="#11304A">' + esc(placa) + '</text></svg>';
  };

  VD.htmlFotoPerfil = function (p) {
    p = p || {}; var u = String(p.url || ""), nom = primerNombre(p.nombre);
    var segura = /^https:\/\//i.test(u) || /^data:image\/(png|jpe?g|webp)/i.test(u);
    return segura ? '<img class="vd-perfil" src="' + esc(u) + '" alt="Foto de ' + esc(nom) + '">'
      : '<span class="vd-perfil vd-perfil-ini" role="img" aria-label="' + esc(nom) + '">' + esc(nom.charAt(0).toUpperCase()) + '</span>';
  };
  // Lo que ve el pasajero del vehículo: texto + silueta dibujada + foto de perfil; solo el primer nombre del conductor.
  VD.htmlVehiculoPasajero = function (v) {
    var nom = primerNombre(v.conductor);
    return '<div class="vd-veh">' + VD.siluetaVehiculo(v) +
      '<div class="vd-veh-fila">' + VD.htmlFotoPerfil({ nombre: v.conductor, url: v.foto }) +
      '<div class="vd-veh-txt"><strong>' + esc(nom) + '</strong><span>' + esc(((v.marca || "") + " " + (v.modelo || "")).trim()) + ' · ' + esc(String(v.color || "")) + '</span></div>' +
      '</div></div>';
  };

  // ---------- 7) Captura: visor con marco guía ----------
  VD.htmlCaptura = function (o) {
    var p = o.paso;
    return '<div class="vd-cam" role="dialog" aria-modal="true" aria-label="' + esc(p.titulo) + '">' +
      '<p class="vd-cam-paso">Paso ' + (o.i + 1) + ' de ' + o.total + '</p><h2 class="vd-cam-titulo">' + esc(p.titulo) + '</h2>' +
      '<div class="vd-visor"><div class="vd-video" data-vd-video></div><div class="vd-marco ' + esc(p.marco) + '"><i class="vd-esq a"></i><i class="vd-esq b"></i><i class="vd-esq c"></i><i class="vd-esq d"></i></div></div>' +
      '<p class="vd-cam-texto" aria-live="polite">' + esc(p.texto) + '</p>' +
      (o.aviso ? '<p class="vd-aviso" role="alert">' + IC.alerta + '<span>' + esc(o.aviso.texto) + '</span></p>' : "") +
      '<div class="vd-cam-botones"><button type="button" class="vd-btn vd-btn-sec vd-oscuro" data-vd-cam="no">Cancelar</button><button type="button" class="vd-btn vd-btn-pri" data-vd-cam="si">' + (o.aviso ? "Tomar de nuevo" : "Tomar foto") + '</button></div></div>';
  };

  // ---------- 7b) Reducir en el teléfono antes de enviar (costo cero: lo que sube pesa poco) ----------
  VD.LIMITE_BYTES = 250 * 1024; VD.LIMITE_LADO = 1200; VD.CALIDADES = [0.85, 0.75, 0.65, 0.55];
  VD.planReduccion = function (ancho, alto) {
    var a = Math.max(1, Math.round(+ancho || 1)), h = Math.max(1, Math.round(+alto || 1)), e = Math.min(1, VD.LIMITE_LADO / Math.max(a, h));
    return { w: Math.max(1, Math.round(a * e)), h: Math.max(1, Math.round(h * e)), escala: e, reducida: e < 1 };
  };
  // codificar(calidad) → Promise<{size, blob?}>. Prueba de mayor a menor calidad; si ninguna entra, devuelve la más baja con ok=false (no bloquea).
  VD.reducirHasta = function (codificar, maxBytes) {
    var i = 0;
    function paso() {
      var q = VD.CALIDADES[i];
      return Promise.resolve(codificar(q)).then(function (r) {
        if (r.size <= maxBytes) return { ok: true, calidad: q, size: r.size, blob: r.blob };
        if (++i >= VD.CALIDADES.length) return { ok: false, calidad: q, size: r.size, blob: r.blob };
        return paso();
      });
    }
    return paso();
  };
  // Navegador: fuente = canvas | img | video. Devuelve Promise<{blob, ok, size, w, h}>.
  VD.reducirFoto = function (fuente) {
    var fw = fuente.videoWidth || fuente.naturalWidth || fuente.width, fh = fuente.videoHeight || fuente.naturalHeight || fuente.height, pl = VD.planReduccion(fw, fh);
    var c = document.createElement("canvas"); c.width = pl.w; c.height = pl.h;
    c.getContext("2d").drawImage(fuente, 0, 0, pl.w, pl.h);
    return VD.reducirHasta(function (q) { return new Promise(function (ok) { c.toBlob(function (b) { ok({ size: b ? b.size : Infinity, blob: b }); }, "image/jpeg", q); }); }, VD.LIMITE_BYTES)
      .then(function (r) { r.w = pl.w; r.h = pl.h; return r; });
  };
  VD.htmlVistaPrevia = function (o) {
    var p = o.paso, u = /^(blob:|data:image\/|https:\/\/)/i.test(String(o.url || "")) ? o.url : "";
    return '<div class="vd-cam" role="dialog" aria-modal="true" aria-label="Revisa la foto"><p class="vd-cam-paso">Paso ' + (o.i + 1) + ' de ' + o.total + '</p><h2 class="vd-cam-titulo">' + esc(p.titulo) + '</h2>' +
      '<div class="vd-visor vd-previa">' + (u ? '<img src="' + esc(u) + '" alt="Foto tomada">' : "") + '</div>' +
      '<p class="vd-cam-texto">Revisa que se lea todo. ' + (o.kb ? '<span class="vd-peso">' + esc(Math.round(o.kb)) + ' KB</span>' : "") + '</p>' +
      '<div class="vd-cam-botones"><button type="button" class="vd-btn vd-btn-sec vd-oscuro" data-vd-prev="otra">Tomar otra</button><button type="button" class="vd-btn vd-btn-pri" data-vd-prev="usar">Usar esta foto</button></div></div>';
  };

  // ---------- 8) Montadores de DOM (solo navegador) ----------
  // opts.tomar(paso) → Promise<{foto, calidad}> | null si cancela. opts.alTerminar(fotos, conAviso) | opts.alCancelar().
  VD.montarCaptura = function (host, pasos, opts) {
    var e = VD.nuevaCaptura(pasos), fotos = {}, aviso = null, ocupado = false, pend = null;
    function url(f) { try { return opts.urlVista ? opts.urlVista(f) : (typeof URL !== "undefined" && f && f.size != null ? URL.createObjectURL(f) : ""); } catch (x) { return ""; } }
    function pintar() {
      if (e.i >= pasos.length) return;
      host.innerHTML = VD.htmlCaptura({ paso: pasos[e.i], i: e.i, total: pasos.length, aviso: aviso });
      var b = host.querySelector('[data-vd-cam="si"]'); if (b) b.focus();
    }
    function aceptar() {
      var res = pend.res; fotos[pasos[e.i].tipo] = pend.foto; e = res.estado; aviso = null; pend = null;
      if (res.accion === "fin") { host.innerHTML = ""; if (opts.alTerminar) opts.alTerminar(fotos, e.conAviso); return; }
      pintar();
    }
    host.onclick = function (ev) {
      var p = ev.target.closest && ev.target.closest("[data-vd-prev]");
      if (p && pend) { if (p.dataset.vdPrev === "usar") aceptar(); else { pend = null; pintar(); } return; }
      var b = ev.target.closest && ev.target.closest("[data-vd-cam]"); if (!b || ocupado) return;
      if (b.dataset.vdCam === "no") { host.innerHTML = ""; if (opts.alCancelar) opts.alCancelar(); return; }
      ocupado = true; b.disabled = true;
      Promise.resolve(opts.tomar(pasos[e.i])).then(function (r) {
        ocupado = false;
        if (!r) { pintar(); return; }
        var res = VD.resolverToma(e, r.calidad);
        if (res.accion === "repetir") { e = res.estado; aviso = res.aviso; pintar(); return; }
        pend = { res: res, foto: r.foto };   // la foto sirve: se muestra siempre antes de enviarla
        host.innerHTML = VD.htmlVistaPrevia({ paso: pasos[e.i], i: e.i, total: pasos.length, url: url(r.foto), kb: r.foto && r.foto.size ? r.foto.size / 1024 : 0 });
        var u = host.querySelector('[data-vd-prev="usar"]'); if (u) u.focus();
      }, function () { ocupado = false; pintar(); });
    };
    pintar();
  };

  // Revisión: pinta, valida en vivo mientras el admin tipea y entrega la decisión por opts.alDecidir({accion, valores, motivo_cod, nota}).
  VD.montarRevision = function (host, doc, ctx, opts) {
    ctx = ctx || {}; opts = opts || {};
    var motivoTocado = false;
    host.innerHTML = VD.htmlRevision(doc, ctx);
    var q = function (s) { return host.querySelector(s); };
    function valores() { var v = {}; [].forEach.call(host.querySelectorAll("[data-vd-campo]"), function (el) { v[el.dataset.vdCampo] = el.value; }); return v; }
    function actualizar() {
      var din = VD.dictaminar(doc.tipo, valores(), ctx.cuenta, ctx.hoy), sel = q("[data-vd-motivo]");
      Object.keys(din.campos).forEach(function (c) { var p = q('[data-vd-val="' + c + '"]'); if (p) p.outerHTML = htmlValidacion(c, din.campos[c]); });
      var rs = q("[data-vd-resumen]"); rs.textContent = din.resumen; rs.className = "vd-resumen vd-resumen-" + (din.puedeAprobar ? "ok" : "no");
      if (!motivoTocado) sel.value = din.motivo_cod || "";
      function fijar(a, off) { var b = q('[data-vd-accion="' + a + '"]'); b.disabled = off; if (off) b.setAttribute("aria-disabled", "true"); else b.removeAttribute("aria-disabled"); }
      var sinM = !sel.value || (sel.value === "OTRO" && q("[data-vd-nota]").value.trim().length < 3);
      fijar("APROBAR", !din.puedeAprobar); fijar("OBSERVAR", sinM); fijar("RECHAZAR", sinM);
    }
    host.addEventListener("input", function (ev) { if (ev.target.hasAttribute("data-vd-motivo")) motivoTocado = true; actualizar(); });
    host.addEventListener("change", function (ev) { if (ev.target.hasAttribute("data-vd-motivo")) motivoTocado = true; actualizar(); });
    host.addEventListener("click", function (ev) {
      var im = ev.target.closest && ev.target.closest("[data-vd-ampliar]");
      if (im) { im.classList.toggle("vd-ampliada"); return; }
      var b = ev.target.closest && ev.target.closest("[data-vd-accion]");
      if (!b || b.disabled) return;
      if (opts.alDecidir) opts.alDecidir({ accion: b.dataset.vdAccion, valores: valores(), motivo_cod: q("[data-vd-motivo]").value, nota: q("[data-vd-nota]").value });
    });
    return { actualizar: actualizar };
  };

  return VD;
});
