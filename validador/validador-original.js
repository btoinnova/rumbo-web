/* Validador de documentos de Alberto (código propio, LICENSE BTo Innova SpA) integrado a Rumbo con SU formato.
 * Las pantallas reproducen el HTML y las clases del original (ScanReview, DocCard, DocPreviewModal, scan/page, StatusBadge, Dashboard)
 * y se pintan dentro de un Shadow DOM con el CSS compilado del original (validador-original.css): cero choques con los estilos de Rumbo.
 * Lo único que cambia respecto del original: la conexión a Rumbo (estados, personas, privacidad: el usuario nunca ve datos de documentos),
 * la puerta de calidad de la foto (avisos con .notice warn, repetir una vez) y la reducción de la foto en el teléfono.
 * Requiere: validador-docs.js (VD: lógica pura) y validador-original-iconos.js (VO_ICONOS).
 */
(function (raiz, fabrica) {
  var VO = fabrica(raiz.VO_PROPS, raiz.VD || (typeof require === "function" ? require("./validador-docs.js") : null), raiz.VO_ICONOS || (typeof require === "function" ? (function () { try { return require("./validador-original-iconos.js"); } catch (e) { return {}; } })() : {}));
  if (typeof module === "object" && module.exports) module.exports = VO; else raiz.VO = VO;
})(this, function (PROPS, VD, ICONOS) {
  "use strict";
  var VO = {}, esc = VD.esc;
  function ic(n, cls) { var s = (ICONOS && ICONOS[n]) || ""; return cls ? s.replace('class="', 'class="' + cls + " ") : s; }

  // ---- Estado visible (StatusBadge del original con los estados de Rumbo) ----
  var CLASE_ESTADO = { APROBADO: ["aldia", "CircleCheck"], VALIDADO: ["aldia", "CircleCheck"], POR_VENCER: ["proximo", "Clock3"], EN_REVISION: ["pendiente", "CircleDashed"], PENDIENTE_OCR: ["pendiente", "CircleDashed"],
    OBSERVADO: ["observado", "CircleAlert"], RECHAZADO: ["vencido", "CircleAlert"], VENCIDO: ["vencido", "CircleAlert"], FALTA: ["pendiente", "CircleDashed"] };
  VO.statusBadge = function (estado) {
    var e = String(estado || "FALTA").toUpperCase(), c = CLASE_ESTADO[e] || CLASE_ESTADO.FALTA, u = VD.estadoUsuario({ estado: e });
    return '<span class="status ' + c[0] + '">' + ic(c[1]) + esc(u.etiqueta) + '</span>';
  };
  var ICONO_TIPO = { CEDULA_FRENTE: ["CreditCard", "licencia"], CEDULA_REVERSO: ["CreditCard", "licencia"], LICENCIA_FRENTE: ["CreditCard", "licencia"], LICENCIA_REVERSO: ["CreditCard", "licencia"],
    PADRON: ["ScrollText", "padron"], PERMISO_CIRCULACION: ["FileText", "permiso_circulacion"], SOAP: ["ShieldCheck", "soap"], REVISION_TECNICA: ["BadgeCheck", "revision_tecnica"],
    ANTECEDENTES: ["ClipboardList", "antecedentes"], SELFIE: ["UserRound", "hoja_vida"], SELFIE_IZQ: ["UserRound", "hoja_vida"], SELFIE_DER: ["UserRound", "hoja_vida"] };
  function simbolo(tipo, cls) { var t = ICONO_TIPO[tipo] || ["FileText", "permiso_circulacion"]; return '<span class="file-symbol file-' + t[1] + '">' + ic(t[0], cls || "size-[22px]") + '</span>'; }
  function srcSeguro(u) { return /^(data:image\/|blob:|https:\/\/)/i.test(String(u || "")) ? String(u) : ""; }
  function hace(iso, ahora) { var a = Date.parse(iso), b = Date.parse(ahora || new Date().toISOString()); if (isNaN(a) || isNaN(b)) return ""; var m = Math.max(0, Math.round((b - a) / 60000)); if (m < 60) return "hace " + (m < 1 ? "un momento" : m + " min"); if (m < 1440) return "hace " + Math.round(m / 60) + " h"; var d = Math.round(m / 1440); return "hace " + d + (d === 1 ? " día" : " días"); }

  // ---- Envoltorio de página (Shell: .main-wrap > main.workspace.compact + .page-heading) ----
  VO.pagina = function (titulo, cuerpo) {
    return '<div class="vo"><div class="main-wrap"><main class="workspace compact"><div class="page-heading"><div><h1 class="page-title">' + esc(titulo) + '</h1></div></div>' + cuerpo + '</main></div></div>';
  };

  // Marco de página sin título (el contenido trae el suyo): Shell → .main-wrap > main.workspace.compact
  VO.marco = function (cuerpo) { return '<div class="vo"><div class="main-wrap"><main class="workspace compact">' + cuerpo + '</main></div></div>'; };

  // ---- Lista de documentos del usuario (Dashboard .doc-table + DocCard). Sin datos del documento: solo estado y qué corregir ----
  VO.listaDocumentos = function (docs) {
    return '<section class="vault-documents panel" aria-label="Mis documentos"><div class="doc-table" role="table" aria-label="Mis documentos">' + docs.map(function (d) {
      var u = VD.estadoUsuario(d), pide = u.accion, hay = (u.detalle && d.estado !== "EN_REVISION") || pide;
      var sub = d.estado === "OBSERVADO" ? "Revisa lo que falta" : u.etiqueta === "Aprobado" ? "Listo" : u.etiqueta === "En revisión" ? "Rumbo lo está revisando" : u.etiqueta === "Falta" ? "Pendiente de enviar" : u.etiqueta;
      return '<article class="doc-row grid-doc" role="row" data-vo-doc="' + esc(d.tipo) + '"><div class="doc-summary" role="presentation"><div class="doc-name-cell" role="cell"><span class="doc-label">' + simbolo(d.tipo) +
        '<span class="doc-label-text"><strong>' + esc(d.nombre) + '</strong><span class="doc-code">' + esc(sub) + '</span></span></span></div>' +
        '<div role="cell" class="row-state">' + VO.statusBadge(d.estado) + '</div></div>' +
        (hay ? '<div class="doc-details" role="presentation"><div class="doc-validity" role="presentation">' + (u.detalle && d.estado !== "EN_REVISION" ? '<div role="cell" class="valid-until">' + ic("CircleAlert") + '<span><b>Qué corregir:</b> ' + esc(u.detalle) + '</span></div>' : "") + '</div>' +
          (pide ? '<div class="doc-actions" role="cell"><button type="button" class="btn ' + (pide === "Tomar foto" ? "btn-primary" : "btn-secondary") + '" style="min-height:38px;padding:6px 12px" data-vo-abrir="' + esc(d.tipo) + '">' + ic("Camera") + esc(pide) + '</button></div>' : "") + '</div>' : "") +
        '</article>';
    }).join("") + '</div></section>';
  };

  // ---- Escanear o subir (scan/page.tsx, paso "choose"): sin ingreso manual ni OCR: la persona solo toma o sube la foto ----
  VO.escanear = function (o) {
    return '<div class="scan-start">' + (o.aviso ? '<p role="alert" class="notice fail">' + esc(o.aviso) + '</p>' : "") +
      '<div class="notice">' + ic("Info") + '<span><b>' + esc(o.titulo) + '</b><span class="block mt-1">Se envía a Rumbo reducida, para que pese poco. Una persona la revisa; tú no escribes nada.</span></span></div>' +
      '<section class="scan-choices"><button type="button" class="scan-choice scan-camera" data-vo="camara">' + ic("Camera") + '<span><strong>Usar cámara</strong><span>Fotografía el documento dentro del marco.</span></span>' + ic("ChevronRight") + '</button>' +
      '<button type="button" class="scan-choice scan-upload" data-vo="archivo">' + ic("Upload") + '<span><strong>Subir imagen</strong><span>JPG, PNG o WebP · se reduce en tu teléfono.</span></span>' + ic("ChevronRight") + '</button>' +
      '<input aria-label="Elegir archivo" type="file" hidden accept=".jpg,.jpeg,.png,.webp" data-vo-input></section></div>';
  };

  // ---- Cámara (CameraView del original) con el marco guía y el aviso de calidad ----
  VO.camara = function (o) {
    var p = o.paso, ins = p.marco === "rostro" ? "inset:7% 20%;border-radius:50%" : p.marco === "hoja" ? "inset:7% 14%" : "inset:7%";
    return '<div class="panel mx-auto max-w-xl p-4"><p class="meta" style="font-weight:600;margin-bottom:8px">Paso ' + (o.i + 1) + ' de ' + o.total + ' · ' + esc(p.titulo) + '</p>' +
      '<div class="relative overflow-hidden rounded-xl bg-petrol-950"><div data-vo-video class="min-h-48 w-full" style="aspect-ratio:3/4;max-height:55vh"></div>' +
      '<div class="pointer-events-none absolute rounded-xl border-2 border-turq" style="' + ins + ';border-radius:' + (p.marco === "rostro" ? "50%" : "12px") + '"></div></div>' +
      '<p class="meta mt-2 text-center">' + esc(p.texto) + '</p>' +
      (o.aviso ? '<p role="alert" class="notice warn mt-4">' + ic("CircleAlert") + '<span>' + esc(o.aviso.texto) + '</span></p>' : "") +
      '<div class="mt-4 flex gap-2"><button type="button" class="btn btn-secondary flex-1" data-vo-cam="no">' + ic("X") + 'Cancelar</button><button type="button" class="btn btn-primary flex-1" data-vo-cam="si">' + ic("Camera") + (o.aviso ? "Tomar de nuevo" : "Capturar") + '</button></div></div>';
  };

  // ---- Vista previa antes de enviar (LocalFile del original + botón «Ver foto») ----
  VO.vistaPrevia = function (o) {
    var u = srcSeguro(o.url);
    return '<div class="space-y-4"><div class="panel p-4"><div class="flex flex-wrap items-center gap-3"><span class="min-w-0 flex-1 text-sm"><strong class="block truncate">' + esc(o.paso.titulo) + '</strong>' +
      (o.kb ? Math.ceil(o.kb) + ' KB · lista para enviar' : 'lista para enviar') + '</span></div>' +
      (u ? '<img class="mt-3 h-auto max-h-[65dvh] w-full rounded-xl object-contain" src="' + esc(u) + '" alt="Foto tomada">' : "") +
      '<p class="meta mt-2">Revisa que se lea todo antes de enviarla.</p></div>' +
      '<div class="flex flex-wrap justify-end gap-2"><button type="button" class="btn btn-secondary sm:mr-auto" data-vo-prev="otra">Tomar otra</button><button type="button" class="btn btn-primary max-sm:w-full" data-vo-prev="usar">' + ic("Save") + 'Usar esta foto</button></div></div>';
  };

  // ---- Administración: cola (filas doc-row) ----
  VO.cola = function (items, ahora) {
    if (!items || !items.length) return '<div class="panel px-4 py-10 text-center text-sm text-muted">No hay documentos por revisar.</div>';
    var o = items.slice().sort(function (a, b) { return Date.parse(a.enviado) - Date.parse(b.enviado); });
    return '<section class="vault-documents panel"><div class="doc-table" role="table" aria-label="Documentos por revisar">' + o.map(function (d) {
      return '<article class="doc-row grid-doc" role="row"><div class="doc-summary" role="presentation"><div class="doc-name-cell" role="cell"><button type="button" class="doc-label" data-vo-abrir-rev="' + esc(d.id) + '">' + simbolo(d.tipo) +
        '<span class="doc-label-text"><strong>' + esc(d.nombre) + '</strong><span class="doc-code">' + esc(d.persona) + ' · ' + esc(d.rol) + ' · ' + esc(hace(d.enviado, ahora)) + '</span></span></button></div>' +
        '<div role="cell" class="row-state">' + (d.conAviso ? '<span class="status proximo">' + ic("CircleAlert") + 'Con aviso</span>' : VO.statusBadge("EN_REVISION")) + '</div></div></article>';
    }).join("") + '</div></section>';
  };

  // ---- Administración: revisar documento (ScanReview del original) ----
  var HINT_TIPO = { rut: "Se comprueba el dígito verificador y que sea el de la cuenta.", patente: "Debe coincidir con el vehículo inscrito.", vence: "Sin fecha confirmada no acredita cumplimiento.", clase: "Operación de pasajeros: A1, A2 o A3.", folio: "", emitido: "", codigo: "" };
  var PH = { rut: "RUT con dígito verificador", patente: "ABCD·12", vence: "31-03-2027", folio: "", emitido: "15-12-2026", codigo: "" };
  function campo(c, valor, r) {
    var etq = VD.etiquetaCampo(c), tipo = c === "clase" ? "select" : "input";
    var control = tipo === "select"
      ? '<select class="input" data-vo-campo="clase"><option value="">Selecciona…</option>' + VD.CLASES.map(function (k) { return '<option' + (String(valor).toUpperCase() === k ? " selected" : "") + '>' + k + '</option>'; }).join("") + '</select>'
      : '<input class="input' + (c === "rut" || c === "patente" || c === "folio" || c === "codigo" ? " font-mono" : "") + '" data-vo-campo="' + c + '" maxlength="40" autocomplete="off" placeholder="' + esc(PH[c] || "") + '" value="' + esc(valor || "") + '">';
    return '<label class="block min-w-0"><span class="mb-1.5 block text-[13px] font-semibold text-petrol">' + esc(etq) + (r && r.opcional ? " (opcional)" : "") + '</span>' + control + hint(c, r) + '</label>';
  }
  function hint(c, r) {
    var cls = !r ? "text-muted" : r.vacio ? "text-muted" : r.ok ? (r.aviso ? "text-alert" : "text-ok") : "text-bad";
    var txt = r && !r.vacio ? r.msg : (HINT_TIPO[c] || "");
    return '<span class="mt-1 block text-xs ' + cls + '" data-vo-hint="' + c + '" style="' + (r && !r.vacio ? "font-weight:600" : "") + '">' + esc(txt) + '</span>';
  }
  var ACCION_BIT = { SUBIO: "Subió el documento", ABRIO_IMAGEN: "Abrió la imagen", APROBO: "Aprobó", OBSERVO: "Observó", RECHAZO: "Rechazó", BORRO: "Borró la imagen" };
  function fh(iso) { var f = new Date(iso); return isNaN(f) ? "" : f.toLocaleString("es-CL", { timeZone: "America/Santiago", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }).replace(",", ""); }
  VO.revision = function (doc, ctx) {
    ctx = ctx || {}; var v = ctx.valores || {}, din = VD.dictaminar(doc.tipo, v, ctx.cuenta, ctx.hoy), campos = (VD.CAMPOS_TIPO[doc.tipo] || []).concat(VD.CAMPOS_OPCIONALES[doc.tipo] || []);
    var src = srcSeguro(doc.imagen), motivo = ctx.motivoInicial || din.motivo_cod, bit = (doc.bitacora || []).slice().sort(function (a, b) { return Date.parse(b.cuando) - Date.parse(a.cuando); });
    var sinM = !motivo || motivo === "OTRO";
    return '<form class="space-y-4" data-vo-rev="' + esc(doc.id) + '" data-vo-tipo="' + esc(doc.tipo) + '" onsubmit="return false">' +
      (doc.conAviso ? '<div class="notice warn">' + ic("CircleAlert") + '<div><b>La foto llegó con aviso: ' + esc(VD.etiquetaAviso(doc.conAviso)).toLowerCase() + '</b><p class="mt-1">La persona insistió y se envió así. Míralo con cuidado.</p></div></div>'
        : '<div class="notice">' + ic("Info") + '<div><b>Foto enviada ' + esc(hace(doc.enviado, ctx.ahora)) + '</b></div></div>') +
      '<div class="panel flex flex-wrap items-center gap-3 p-4"><label class="flex min-w-36 flex-1 items-center gap-3 text-sm">' + ic("FileText", "text-turq-700") + '<span class="min-w-0 flex-1"><strong class="block truncate">' + esc(doc.nombre) + '</strong>' + esc(doc.persona) + ' · ' + esc(doc.rol) + '</span></label>' +
      (src ? '<button type="button" class="btn btn-secondary" data-vo="ver-foto">' + ic("Eye") + 'Ver foto</button>' : '<span class="meta">Sin imagen</span>') + '</div>' +
      (src ? '<div class="panel p-3"><img class="h-auto max-h-[65dvh] w-full rounded-xl object-contain" src="' + esc(src) + '" alt="Imagen del documento enviado" data-vo="ver-foto" style="cursor:zoom-in"></div>' : "") +
      '<section class="panel p-5 sm:p-6"><h2 class="mb-5 text-lg font-semibold">Datos del documento</h2><p class="meta" style="margin:-8px 0 16px">' + (campos.length ? (ctx.textoDatos || "Escribe lo que ves en la imagen. Cada dato se comprueba contra la cuenta.") : "Mira la imagen y decide.") + '</p><div class="grid gap-4 sm:grid-cols-2">' +
      campos.map(function (c) { return campo(c, v[c], din.campos[c]); }).join("") + '</div>' +
      '<p class="notice ' + (din.puedeAprobar ? "good" : "") + ' mt-4" data-vo-resumen aria-live="polite">' + ic(din.puedeAprobar ? "CircleCheck" : "Info") + '<span>' + esc(din.resumen) + '</span></p>' +
      '<label class="mt-6 flex cursor-pointer items-start gap-3 border-t border-line pt-5 text-sm font-medium"><input type="checkbox" class="mt-0.5 size-4 shrink-0" data-vo-confirma' + (ctx.confirmado ? " checked" : "") + '>He revisado la imagen y confirmo los datos' + (campos.indexOf("vence") >= 0 ? " y la fecha de vencimiento" : "") + '.</label>' +
      '<p class="meta mt-1 pl-7" data-vo-confirma-txt>Mientras no confirmes, no podrás aprobar.</p></section>' +
      '<section class="panel p-5 sm:p-6"><h2 class="mb-4 text-lg font-semibold">Si hay que corregir algo</h2><div class="grid gap-4 sm:grid-cols-2"><label class="block min-w-0"><span class="mb-1.5 block text-[13px] font-semibold text-petrol">Motivo</span><select class="input" data-vo-motivo><option value=""' + (motivo ? "" : " selected") + '>Elige un motivo</option>' +
      VD.MOTIVOS_COD.map(function (c) { return '<option value="' + c + '"' + (motivo === c ? " selected" : "") + '>' + esc(VD.motivoAdmin(c)) + '</option>'; }).join("") + '</select></label>' +
      '<label class="block min-w-0"><span class="mb-1.5 block text-[13px] font-semibold text-petrol">Nota para ' + esc(String(doc.persona || "").split(/\s+/)[0]) + ' (opcional)</span><input class="input" data-vo-nota maxlength="140" autocomplete="off" placeholder="Qué debe corregir"></label></div></section>' +
      '<p role="alert" class="notice fail" data-vo-error hidden></p>' +
      '<div class="flex flex-wrap justify-end gap-2"><button type="button" class="btn btn-secondary sm:mr-auto" data-vo="cancelar">Cancelar</button>' +
      '<button type="button" class="btn btn-secondary" data-vo-accion="OBSERVAR"' + (sinM ? " disabled" : "") + '>Observar</button><button type="button" class="btn btn-danger" data-vo-accion="RECHAZAR"' + (sinM ? " disabled" : "") + '>Rechazar</button>' +
      '<button type="button" class="btn btn-primary max-sm:w-full" data-vo-accion="APROBAR"' + (din.puedeAprobar && ctx.confirmado ? "" : " disabled") + '>' + ic("Save") + 'Aprobar</button></div>' +
      '<details class="border-t border-line pt-4"><summary class="text-sm font-semibold">Bitácora (' + bit.length + ')</summary><ul class="meta mt-2" style="padding-left:18px;list-style:disc">' + bit.map(function (b) { return '<li>' + esc(ACCION_BIT[b.accion] || b.accion) + ' · ' + esc(b.quien) + ' · ' + esc(fh(b.cuando)) + '</li>'; }).join("") + '</ul></details></form>';
  };

  // ---- Vehículo y persona que ve el pasajero (plate-tag del original, silueta SVG, foto de perfil) ----
  VO.vehiculoPasajero = function (v) {
    var pat = VD.validarPatente(v.patente), nom = String(v.conductor || "").trim().split(/\s+/)[0];
    return '<div class="panel p-5"><div style="display:grid;gap:12px">' + VD.siluetaVehiculo(v) +
      '<div class="flex items-center gap-3">' + VD.htmlFotoPerfil({ nombre: v.conductor, url: v.foto }) + '<div class="min-w-0 flex-1"><p class="font-semibold">' + esc(nom) + '</p><p class="meta">' + esc(((v.marca || "") + " " + (v.modelo || "")).trim()) + ' · ' + esc(v.color || "") + '</p></div>' +
      '<span class="plate-tag">' + esc(pat.ok ? VO.plateTag(pat.normal) : "") + '</span></div></div></div>';
  };
  VO.plateTag = function (p) { return /^[A-Z]{4}\d{2}$/.test(p) ? p.slice(0, 4) + "·" + p.slice(4) : /^[A-Z]{2}\d{4}$/.test(p) ? p.slice(0, 2) + "·" + p.slice(2) : p; };

  // ---- Modal (ui.tsx Modal → <dialog class="sheet">) ----
  VO.modal = function (titulo, cuerpo) {
    return '<dialog class="sheet" data-vo-modal><div class="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-line bg-white py-3 pr-4 pl-5 sm:pl-6"><h2 class="text-lg font-semibold tracking-tight">' + esc(titulo) + '</h2><button type="button" class="icon-btn" data-vo="cerrar-modal" aria-label="Cerrar">' + ic("X") + '</button></div><div class="p-5 sm:p-6">' + cuerpo + '</div></dialog>';
  };

  // ---- Montaje en Shadow DOM ----
  VO.montar = function (host, cssUrl) {
    if (typeof document !== "undefined" && PROPS && !document.getElementById("vo-props")) { var st = document.createElement("style"); st.id = "vo-props"; st.textContent = PROPS; document.head.appendChild(st); }
    // La fuente del original (IBM Plex Sans) se declara en el documento: dentro del Shadow DOM un @font-face no se aplica.
    if (typeof document !== "undefined" && !document.getElementById("vo-fuente")) { var sf = document.createElement("style"); sf.id = "vo-fuente"; sf.textContent = '@font-face{font-family:"IBM Plex Sans";font-style:normal;font-weight:400 700;font-display:swap;src:url("fonts/IBMPlexSans-latin.woff2") format("woff2")}'; document.head.appendChild(sf); }
    var sh = host.shadowRoot || host.attachShadow({ mode: "open" });
    var base = String(cssUrl || "validador-original.css");
    sh.innerHTML = '<link rel="stylesheet" href="' + esc(base) + '"><link rel="stylesheet" href="' + esc(base.replace(/validador-original.css$/, "validador-original-15.css")) + '"><div data-vo-raiz></div>';
    var cont = sh.querySelector("[data-vo-raiz]");
    return { sh: sh, set: function (html) { cont.innerHTML = html; }, q: function (s) { return sh.querySelector(s); }, qa: function (s) { return sh.querySelectorAll(s); } };
  };
  VO.abrirModal = function (m, titulo, cuerpo) {
    var tmp = document.createElement("div"); tmp.innerHTML = VO.modal(titulo, cuerpo); var d = tmp.firstChild; m.sh.appendChild(d);
    d.addEventListener("click", function (ev) { if (ev.target === d || (ev.target.closest && ev.target.closest('[data-vo="cerrar-modal"]'))) { d.close(); d.remove(); } });
    d.addEventListener("cancel", function () { d.remove(); }); d.showModal(); return d;
  };

  // ---- Captura guiada (scan/page.tsx camera → vista previa → envío) ----
  VO.montarCaptura = function (m, pasos, opts) {
    var e = VD.nuevaCaptura(pasos), fotos = {}, aviso = null, ocupado = false, pend = null;
    function url(f) { try { return opts.urlVista ? opts.urlVista(f) : (typeof URL !== "undefined" && f && f.size != null ? URL.createObjectURL(f) : ""); } catch (x) { return ""; } }
    function pintar() { m.set(VO.pagina(pasos[e.i].titulo, VO.camara({ paso: pasos[e.i], i: e.i, total: pasos.length, aviso: aviso }))); if (opts.alPintarVisor) opts.alPintarVisor(m.q("[data-vo-video]"), pasos[e.i]); var b = m.q('[data-vo-cam="si"]'); if (b && b.focus) b.focus(); }
    function aceptar() { var res = pend.res; fotos[pasos[e.i].tipo] = pend.foto; e = res.estado; aviso = null; pend = null; if (res.accion === "fin") { m.set(""); if (opts.alTerminar) opts.alTerminar(fotos, e.conAviso); return; } pintar(); }
    m.sh.addEventListener("click", function (ev) {
      var p = ev.target.closest && ev.target.closest("[data-vo-prev]");
      if (p && pend) { if (p.dataset.voPrev === "usar") aceptar(); else { pend = null; pintar(); } return; }
      var b = ev.target.closest && ev.target.closest("[data-vo-cam]"); if (!b || ocupado) return;
      if (b.dataset.voCam === "no") { m.set(""); if (opts.alCancelar) opts.alCancelar(); return; }
      ocupado = true; b.disabled = true;
      Promise.resolve(opts.tomar(pasos[e.i])).then(function (r) {
        ocupado = false; if (!r) { pintar(); return; }
        var res = VD.resolverToma(e, r.calidad);
        if (res.accion === "repetir") { e = res.estado; aviso = res.aviso; pintar(); return; }
        pend = { res: res, foto: r.foto };
        m.set(VO.pagina(pasos[e.i].titulo, VO.vistaPrevia({ paso: pasos[e.i], url: url(r.foto), kb: r.foto && r.foto.size ? r.foto.size / 1024 : 0 })));
      }, function () { ocupado = false; pintar(); });
    });
    pintar();
  };

  // ---- Revisión en vivo (valida mientras se tipea; Aprobar exige confirmar y que todo coincida) ----
  VO.montarRevision = function (m, doc, ctx, opts) {
    ctx = ctx || {}; opts = opts || {}; var tocado = false;
    m.set(VO.pagina("Revisar documento", VO.revision(doc, ctx)));
    function valores() { var v = {}; [].forEach.call(m.qa("[data-vo-campo]"), function (el) { v[el.dataset.voCampo] = el.value; }); return v; }
    function actualizar() {
      var din = VD.dictaminar(doc.tipo, valores(), ctx.cuenta, ctx.hoy), sel = m.q("[data-vo-motivo]"), conf = m.q("[data-vo-confirma]").checked;
      Object.keys(din.campos).forEach(function (c) { var h = m.q('[data-vo-hint="' + c + '"]'); if (!h) return; var r = din.campos[c]; h.textContent = !r.vacio ? r.msg : (HINT_TIPO[c] || ""); h.className = "mt-1 block text-xs " + (r.vacio ? "text-muted" : r.ok ? (r.aviso ? "text-alert" : "text-ok") : "text-bad"); h.style.fontWeight = r.vacio ? "" : "600"; });
      var rs = m.q("[data-vo-resumen]"); rs.className = "notice " + (din.puedeAprobar ? "good" : "") + " mt-4"; rs.innerHTML = ic(din.puedeAprobar ? "CircleCheck" : "Info") + "<span>" + esc(din.resumen) + "</span>";
      if (!tocado) sel.value = din.motivo_cod || "";
      var sinM = !sel.value || (sel.value === "OTRO" && m.q("[data-vo-nota]").value.trim().length < 3);
      m.q('[data-vo-accion="APROBAR"]').disabled = !(din.puedeAprobar && conf); m.q('[data-vo-accion="OBSERVAR"]').disabled = sinM; m.q('[data-vo-accion="RECHAZAR"]').disabled = sinM;
      m.q("[data-vo-confirma-txt]").hidden = conf;
    }
    m.sh.addEventListener("input", function (ev) { if (ev.target.hasAttribute && ev.target.hasAttribute("data-vo-motivo")) tocado = true; actualizar(); });
    m.sh.addEventListener("change", function (ev) { if (ev.target.hasAttribute && ev.target.hasAttribute("data-vo-motivo")) tocado = true; actualizar(); });
    m.sh.addEventListener("click", function (ev) {
      var t = ev.target.closest && ev.target.closest("[data-vo]");
      if (t && t.dataset.vo === "ver-foto") { VO.abrirModal(m, "Foto del documento", '<img class="h-auto max-h-[65dvh] w-full rounded-xl object-contain" src="' + esc(srcSeguro(doc.imagen)) + '" alt="Foto del documento">'); return; }
      if (t && t.dataset.vo === "cancelar") { if (opts.alCancelar) opts.alCancelar(); return; }
      var b = ev.target.closest && ev.target.closest("[data-vo-accion]"); if (!b || b.disabled) return;
      if (opts.alDecidir) opts.alDecidir({ accion: b.dataset.voAccion, valores: valores(), motivo_cod: m.q("[data-vo-motivo]").value, nota: m.q("[data-vo-nota]").value });
    });
    return { actualizar: actualizar };
  };

  // =====================================================================================================================
  // 23-dic-2026 — Pantallas del validador IDÉNTICAS al original (Dashboard, Shell, DocCard, scan/page, vehiculos, alertas),
  // solo con lo que corresponde a Rumbo. Misma estructura y mismas clases; no va Compartir, Fiscalización, QR por documento,
  // Operación/Flota, ingreso manual ni OCR. Funciones PURAS (devuelven texto HTML); las acciones las conecta cada app.
  // =====================================================================================================================
  var MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
  function fechaCL(iso) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || "")); return m ? m[3] + " " + MESES[+m[2] - 1] + " " + m[1] : "—"; }
  function diasEntre(iso, hoy) {
    var a = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || "")), b = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(hoy || ""));
    if (!a || !b) return null;
    return Math.round((Date.UTC(+a[1], +a[2] - 1, +a[3]) - Date.UTC(+b[1], +b[2] - 1, +b[3])) / 86400000);
  }
  function diasTxt(n) { return n === null ? "—" : n === 0 ? "Vence hoy" : n < 0 ? "Hace " + (-n) + " día" + (n === -1 ? "" : "s") : n + " día" + (n === 1 ? "" : "s"); }
  function placa(p) { var s = String(p || "").toUpperCase().replace(/[^A-Z0-9]/g, ""); return /^[A-Z]{4}\d{2}$/.test(s) ? s.slice(0, 4) + "·" + s.slice(4) : /^[A-Z]{2}\d{4}$/.test(s) ? s.slice(0, 2) + "·" + s.slice(2) : s; }
  // Estado de Rumbo → clase del original (aldia/proximo/vencido/pendiente/observado). Un documento vencido por fecha cuenta como vencido.
  function claseDe(d, hoy) {
    var e = String(d.estado || "FALTA").toUpperCase();
    if ((e === "VALIDADO" || e === "APROBADO" || e === "POR_VENCER") && d.vence) { var n = diasEntre(d.vence, hoy); if (n !== null && n < 0) return "vencido"; }
    return (CLASE_ESTADO[e] || CLASE_ESTADO.FALTA)[0];
  }
  var VIGENTE = { aldia: 1, proximo: 1 };
  var NOMBRE_ESTADO = { todos: "Todos los estados", aldia: "Al día", proximo: "Por vencer", vencido: "Vencidos", pendiente: "Sin verificar", observado: "No cumplen" };
  function subDe(d) {
    var e = String(d.estado || "FALTA").toUpperCase();
    if ((e === "RECHAZADO" || e === "OBSERVADO") && d.motivo) return d.motivo;
    return e === "OBSERVADO" ? "Revisa lo que falta" : e === "RECHAZADO" ? "Hay que enviarlo de nuevo" : e === "EN_REVISION" ? "Rumbo lo está revisando" : e === "FALTA" ? "Pendiente de enviar" : e === "VENCIDO" ? "Venció: envía el nuevo" : "Listo";
  }

  // ---- Marca, cabecera y navegación (Shell) ----
  VO.marca = function () {
    return '<span class="brand-logo"><svg width="38" height="42" viewBox="0 0 42 46" aria-hidden="true"><path d="M20.8 1 3 7.5A2.9 2.9 0 0 0 1 10.2v10.6C1 32 9.7 40 20.8 45c11.2-5 19.7-13 19.7-24.2V9.2Z" fill="var(--mark-base, #10324f)"></path>' +
      '<path d="M12 33.5c1.4-6 5.5-13.4 10.3-18.7-2.5 5.1-5 12.8-5 22.9A21 21 0 0 1 12 33.5Z" fill="var(--mark-road, #fff)"></path>' +
      '<path d="M6.1 10.9 20.9 5.5l14.8 5.4V18c-2.7-2.2-7.2-5.1-12.2-6.1-8.9 4.5-15 13.3-15 13.3C6.3 21 6.1 16.7 6.1 10.9Z" fill="var(--mark-sky, #14b8c4)"></path>' +
      '<path d="m21.3 26.1 4 3.7L39.9 15" fill="none" stroke="var(--mark-check, #50e5d5)" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"></path></svg>' +
      '<span class="brand-name">Rumbo <span>Móvil</span></span></span>';
  };
  VO.cabecera = function (o) {
    o = o || {};
    var avatar = o.foto && srcSeguro(o.foto) ? '<img class="avatar" alt="" src="' + esc(srcSeguro(o.foto)) + '" width="40" height="40">' : '<span class="avatar">' + (o.ini ? esc(o.ini) : ic("UserRound")) + '</span>';
    return '<header class="vault-top"><div class="top-inner"><div class="mobile-brand"><a href="#" data-vo-nav="inicio">' + VO.marca() + '</a></div>' +
      '<div class="car-selector"><button class="car-trigger" type="button" aria-label="Mis vehículos" data-vo-nav="vehiculos"><span class="vehicle-symbol">' + ic("CarFront", "") + '</span>' +
      (o.placa ? '<span class="plate-tag">' + esc(placa(o.placa)) + '</span><span class="chosen-car"><span class="model-text">' + esc(o.vehiculo || "") + '</span>' + (o.anio ? '<span class="model-year">· ' + esc(o.anio) + '</span>' : "") + '</span>' : '<span class="plate">Sin vehículo</span>') +
      ic("ChevronDown", "car-caret") + '</button></div>' +
      '<div class="right-top"><a href="#" class="icon-btn bell-btn" title="Centro de alertas" data-vo-nav="alertas">' + ic("Bell") + '<span class="sr-only">Alertas</span>' + (o.alertas ? "<i></i>" : "") + '</a>' +
      '<div class="driver-selector"><span class="driver-trigger" aria-label="Conductor">' + avatar + '</span></div></div></div></header>';
  };
  VO.navegacion = function (activa) {
    var it = [["inicio", "Inicio", "House"], ["vehiculos", "Vehículos", "CarFront"], ["escanear", "Escanear", "ScanLine"], ["alertas", "Alertas", "Bell"]];
    return '<nav class="bottom-nav" aria-label="Navegación móvil">' + it.map(function (x) {
      return '<a href="#" data-vo-nav="' + x[0] + '"' + (x[0] === "escanear" ? ' class="scan-fab"' : "") + (activa === x[0] ? ' aria-current="page"' : "") + '><span>' + ic(x[2]) + '</span>' + x[1] + '</a>';
    }).join("") + '</nav>';
  };
  VO.vault = function (cuerpo, o) {
    o = o || {};
    return '<div class="vo"><div class="vault-frame"><div class="main-wrap">' + VO.cabecera(o.cab) + '<main class="workspace' + (o.compacto ? " compact" : "") + '">' + cuerpo + '</main></div>' + VO.navegacion(o.activa) + '</div></div>';
  };
  function titulo(t, accion) { return '<div class="page-heading"><div><h1 class="page-title">' + esc(t) + '</h1></div>' + (accion || "") + '</div>'; }

  // ---- Bóveda documental (Dashboard: Hero + DocumentList) ----
  function sello(ok, total) {
    var lleno = ok === total && total > 0, h = '<svg class="progress-seal" viewBox="0 0 90 90" aria-hidden="true"><circle cx="45" cy="45" r="38" fill="' + (lleno ? "#164d50" : "#523a46") + '"></circle>';
    for (var i = 0; i < total; i++) h += '<circle cx="45" cy="45" r="40" fill="none" stroke="' + (i < ok ? "#36deab" : "#f77878") + '" stroke-linecap="round" stroke-width="5.5" stroke-dasharray="' + (251.327 / total - 10) + ' 251.327" transform="rotate(' + ((i * 360) / total - 83) + ',45,45)"></circle>';
    return h + (lleno ? '<path d="M45 22.5c5 4 11.5 6.6 18.4 7.5v13c0 12.2-8.1 19.3-18.4 24.4C34.7 62.3 26.6 55.2 26.6 43V30c6.9-.9 13.4-3.5 18.4-7.5Z" fill="#3ce0af"></path><path d="m36 44.5 6.1 6.1 12.3-13" stroke="#103849" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" fill="none"></path>'
      : ic("CircleAlert", "").replace("<svg", '<svg x="25" y="25" width="40" height="40" color="#ff9c95"')) + '</svg>';
  }
  function filaDoc(d, hoy) {
    var cl = claseDe(d, hoy), c = (CLASE_ESTADO[String(d.estado || "FALTA").toUpperCase()] || CLASE_ESTADO.FALTA), n = d.vence ? diasEntre(d.vence, hoy) : null;
    var badge = '<span class="status ' + cl + '">' + ic(cl === "vencido" ? "CircleAlert" : c[1]) + esc(cl === "vencido" && String(d.estado).toUpperCase() !== "RECHAZADO" ? "Vencido" : VD.estadoUsuario({ estado: String(d.estado || "FALTA").toUpperCase() }).etiqueta) + '</span>';
    return '<article class="doc-row grid-doc" role="row" data-vo-fila="' + esc(d.id) + '"><div class="doc-summary" role="presentation"><div class="doc-name-cell" role="cell"><button type="button" class="doc-label" data-vo-abrir="' + esc(d.id) + '">' + simbolo(d.tipo) +
      '<span class="doc-label-text"><strong>' + esc(d.nombre) + '</strong><span class="doc-code">' + esc(subDe(d)) + '</span></span></button></div><div role="cell" class="row-state">' + badge + '</div></div>' +
      '<div class="doc-details" role="presentation"><div class="doc-validity" role="presentation"><div role="cell" class="valid-until">' + ic("CalendarDays", "") + '<span><span class="sr-only">Vencimiento: </span><time' + (d.vence ? ' datetime="' + esc(d.vence) + '"' : "") + '>' + esc(fechaCL(d.vence)) + '</time></span></div>' +
      '<div role="cell" class="time-left ' + cl + '">' + esc(diasTxt(n)) + '</div></div>' +
      '<div class="doc-actions" role="cell"><button type="button" class="icon-btn" title="Ver documento" aria-label="Ver ' + esc(d.nombre) + '" data-vo-abrir="' + esc(d.id) + '">' + ic("Eye") + '</button>' +
      '<button type="button" class="icon-btn" title="Más acciones" aria-label="Más acciones de ' + esc(d.nombre) + '" aria-haspopup="dialog" data-vo-mas="' + esc(d.id) + '">' + ic("EllipsisVertical") + '</button></div></div></article>';
  }
  function limpio(s) { return String(s || "").toLowerCase().normalize ? String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "") : String(s || "").toLowerCase(); }
  // Auto genérico de Rumbo (silueta sin marca ni modelo): hatchback gris por defecto; si se conoce, el tipo y el color del vehículo.
  function autoGenerico(a) {
    a = a || {};
    return VD.siluetaVehiculo({ tipo: a.tipo || "hatchback", color: a.color || "Gris", patente: a.patente || "" }).replace('<svg class="vd-silueta"', '<svg class="vd-silueta hero-car" style="width:100%;height:auto;display:block"');
  }
  VO.boveda = function (o) {
    var hoy = o.hoy, docs = o.docs || [], tab = o.tab || "todos", estado = o.estado || "todos", orden = o.orden || "catalogo", texto = String(o.texto || "");
    var conCl = docs.map(function (d) { return Object.assign({}, d, { _cl: claseDe(d, hoy) }); });
    var porTab = function (k) { return conCl.filter(function (d) { return k === "todos" || d.bloque === k; }); };
    var lista = porTab(tab).filter(function (d) { return (estado === "todos" || d._cl === estado) && limpio([d.nombre, d.tipo].join(" ")).indexOf(limpio(texto.trim())) >= 0; });
    if (orden !== "catalogo") { var dir = orden === "pronto" ? 1 : -1; lista.sort(function (a, b) { if (!a.vence || !b.vence) return Number(!a.vence) - Number(!b.vence); return dir * a.vence.localeCompare(b.vence); }); }
    var activo = estado !== "todos" || !!texto || orden !== "catalogo", faltan = o.faltan || [], total = o.total != null ? o.total : docs.length, okn = o.ok != null ? o.ok : conCl.filter(function (d) { return VIGENTE[d._cl]; }).length;
    var apto = o.apto != null ? o.apto : (faltan.length === 0 && total > 0);
    var h = titulo("Bóveda documental");
    h += '<section aria-label="Cumplimiento global" class="compliance-hero has-car"><div class="hero-art" aria-hidden="true"><div class="hero-vehicle">' + autoGenerico(o.auto) + '</div></div>' +
      '<button type="button" class="summary-block" data-vo="requisitos" title="Revisar requisitos de cumplimiento" aria-haspopup="dialog">' + sello(okn, total) + '<span class="summary-info"><span class="summary-eyebrow">Cumplimiento global</span>' +
      '<strong' + (!apto ? ' class="needs-review"' : "") + '>' + (apto ? "Apto" : "No apto") + ' para recibir viajes</strong><span class="summary-stats"><span><b>' + okn + ' de ' + total + '</b> documentos vigentes</span>' + ic("ChevronRight", "") + '</span></span></button></section>';
    if (faltan.length) {
      h += '<button type="button" class="notice fail compliance-problem" data-vo="requisitos">' + ic("CircleAlert") + '<span class="flex-1"><b>' + faltan.length + ' requisito' + (faltan.length === 1 ? "" : "s") + ' sin cumplir.</b> <span class="problem-detail">' +
        esc(faltan.length > 1 ? faltan.map(function (x) { return x.nombre; }).join(" · ") : faltan[0].nombre + ": " + faltan[0].detalle) + '</span></span><span class="hidden font-semibold sm:block">Revisar requisitos</span>' + ic("ChevronRight") + '</button>';
    }
    var tabs = [["todos", "Todos", "Files"], ["vehiculo", "Vehículo", "CarFront"], ["conductor", "Conductor", "UserRound"]];
    h += '<section class="vault-documents panel" aria-label="Bóveda documental"><div class="doc-toolbar"><div class="document-tabs" role="group" aria-label="Bloque documental">' +
      tabs.map(function (x) { return '<button type="button" aria-pressed="' + (tab === x[0]) + '" data-vo-tab="' + x[0] + '">' + ic(x[2], "") + x[1] + '<span>' + porTab(x[0]).length + '</span></button>'; }).join("") + '</div>' +
      '<div class="doc-tools"><label class="doc-search">' + ic("Search", "") + '<input value="' + esc(texto) + '" type="search" placeholder="Buscar documento" aria-label="Buscar documento" data-vo-buscar></label>' +
      '<button type="button" class="btn btn-secondary filter-trigger' + (activo ? " active" : "") + '" aria-label="Filtrar documentos" aria-haspopup="dialog" data-vo="filtrar">' + ic("SlidersHorizontal") + '<span>Filtrar</span>' + (activo ? "<i></i>" : "") + '</button>' +
      '<button type="button" class="btn btn-primary scan-trigger" data-vo-nav="escanear">' + ic("ScanLine") + 'Escanear o subir</button></div></div>';
    if (activo) h += '<div class="active-filters"><span class="truncate" role="status">' + lista.length + (lista.length === 1 ? " resultado" : " resultados") + (estado !== "todos" ? " · " + NOMBRE_ESTADO[estado] : "") + (texto ? " · “" + esc(texto) + "”" : "") +
      (orden !== "catalogo" ? (orden === "pronto" ? " · Primero los más próximos" : " · Primero los más lejanos") : "") + '</span><button type="button" data-vo="limpiar">Limpiar filtros ' + ic("X", "") + '</button></div>';
    h += '<div class="doc-table" role="table" aria-label="Documentos de la carpeta"><div class="grid-doc doc-columns" role="row"><div role="columnheader">Documento</div>' +
      '<div role="columnheader" aria-sort="' + (orden === "pronto" ? "ascending" : orden === "lejos" ? "descending" : "none") + '"><button type="button" class="date-sort" data-vo="ordenar" title="Ordenar por vencimiento">Vencimiento' + ic(orden === "catalogo" ? "ArrowUpDown" : orden === "pronto" ? "ArrowUp" : "ArrowDown", "") + '</button></div>' +
      '<div role="columnheader" class="days-heading">Días restantes</div><div role="columnheader">Estado</div><div role="columnheader">Acciones</div></div>' + lista.map(function (d) { return filaDoc(d, hoy); }).join("");
    if (!lista.length) h += '<div class="flex flex-col items-center gap-3 px-6 py-10 text-center">' + ic("ClipboardList", "text-turq-700") + '<h3 class="font-semibold">' + (activo ? "No hay documentos con estos filtros" : tab === "conductor" ? "Sin documentos del conductor" : "Aún no hay documentos") + '</h3>' +
      (activo ? '<button type="button" class="btn btn-secondary" data-vo="limpiar">Limpiar filtros</button>' : '<button type="button" class="btn btn-secondary" data-vo-nav="escanear">' + ic("FilePlus2") + 'Agregar documento</button>') + '</div>';
    h += '</div></section><div class="vault-footer"><button type="button" class="flex items-center gap-1.5 hover:underline" data-vo="requisitos">' + ic("ShieldCheck", "") + 'Ver requisitos de cumplimiento ' + ic("ChevronRight", "") + '</button></div>';
    return h;
  };
  VO.requisitos = function (o) {
    return '<p class="meta mb-3">Para recibir viajes en Rumbo hay que tener estos documentos al día. Una persona de Rumbo revisa cada uno.</p>' + (o.checks || []).map(function (c) {
      return '<div class="flex items-center gap-3 border-b border-line py-3 text-sm">' + (c.ok ? ic("CircleCheck", "text-ok") : ic("CircleAlert", "text-bad")) + '<div><b class="font-semibold">' + esc(c.nombre) + '</b><p class="' + (c.ok ? "meta" : "text-xs text-bad") + '">' + esc(c.detalle || "") + '</p></div>' +
        (c.ok ? "" : '<button type="button" class="icon-btn ml-auto" title="Corregir requisito" aria-label="Corregir ' + esc(c.nombre) + '" data-vo-abrir="' + esc(c.id) + '">' + ic("ArrowUpRight") + '</button>') + '</div>';
    }).join("") + '<p class="meta mt-4">Se comprueban los documentos enviados y confirmados por Rumbo. Te avisamos antes de cada vencimiento.</p>';
  };
  VO.filtro = function (o) {
    var est = ["todos", "aldia", "proximo", "vencido", "pendiente", "observado"];
    return '<form class="filter-form" data-vo-filtro-form onsubmit="return false"><label class="filter-search">' + ic("Search", "") + '<input value="' + esc(o.texto || "") + '" class="input" type="search" placeholder="Nombre del documento" aria-label="Buscar en la carpeta" data-vo-filtro-texto></label>' +
      '<fieldset><legend>Estado</legend><div class="filter-choices">' + est.map(function (k) { return '<button type="button" data-vo-filtro="' + k + '" aria-pressed="' + ((o.estado || "todos") === k) + '">' + NOMBRE_ESTADO[k] + ((o.estado || "todos") === k ? ic("Check", "") : "") + '</button>'; }).join("") + '</div></fieldset>' +
      '<label><span>Ordenar por</span><select class="input" data-vo-filtro-orden><option value="catalogo"' + (o.orden === "catalogo" || !o.orden ? " selected" : "") + '>Orden de la carpeta</option><option value="pronto"' + (o.orden === "pronto" ? " selected" : "") + '>Vencimiento más próximo</option><option value="lejos"' + (o.orden === "lejos" ? " selected" : "") + '>Vencimiento más lejano</option></select></label>' +
      '<div class="filter-footer"><button type="button" class="btn btn-secondary" data-vo="restablecer">Restablecer</button><button type="submit" class="btn btn-primary" data-vo="aplicar-filtro">Ver resultados (' + (o.cuenta != null ? o.cuenta : 0) + ')</button></div></form>';
  };
  VO.menuDoc = function (o) {
    return '<div class="action-menu"><button type="button" class="menu-item" data-vo-abrir="' + esc(o.id) + '">' + ic("RefreshCw", "") + esc(o.etiqueta || "Renovar documento") + '</button></div>';
  };

  // ---- Escanear o subir (scan/page.tsx, paso «choose»): se elige el documento y se toma la foto ----
  VO.escanearDoc = function (o) {
    var docs = o.docs || [], el = o.elegido || "", nom = "";
    docs.forEach(function (d) { if (d.id === el) nom = d.nombre; });
    return titulo("Escanear o subir") + '<div class="scan-start">' + (nom ? '<div class="notice">' + ic("RotateCcw") + 'Documento: ' + esc(nom) + '</div>' : "") +
      (o.aviso ? '<p role="alert" class="notice fail">' + esc(o.aviso) + '</p>' : "") +
      '<section class="scan-choices">' + (o.soloPdf ? "" : '<button type="button" class="scan-choice scan-camera" data-vo="camara">' + ic("Camera") + '<span><strong>Usar cámara</strong><span>Fotografía el documento dentro del marco.</span></span>' + ic("ChevronRight") + '</button>') +
      (o.puedeSubir ? '<button type="button" class="scan-choice scan-upload" data-vo="archivo">' + ic("Upload") + '<span><strong>Subir PDF</strong><span>Solo PDF · Máx. 3 MB.</span></span>' + ic("ChevronRight") + '</button><input aria-label="Elegir archivo" type="file" hidden accept="application/pdf" data-vo-input>' : "") + '</section>' +
      '<section class="panel p-5 sm:p-6"><h2 class="mb-4 flex items-center gap-2 text-lg font-semibold">' + ic("Files", "") + 'Documentos admitidos</h2><div class="grid gap-x-4 gap-y-3 sm:grid-cols-2">' +
      docs.map(function (d) { return '<button type="button" class="flex items-center gap-2.5 text-sm" style="min-height:44px;text-align:left" data-vo-elegir="' + esc(d.id) + '" aria-pressed="' + (d.id === el) + '">' + ic("FileText", "text-turq-700") + '<span>' + esc(d.nombre) + '</span>' + (d.id === el ? ic("Check", "") : "") + '</button>'; }).join("") +
      '</div><p class="meta mt-5 flex gap-2 border-t border-line pt-4">' + ic("ShieldCheck", "") + 'Se envía a Rumbo reducida, para que pese poco. Una persona la revisa y te avisa el resultado.</p></section></div>';
  };

  // ---- Revisar documento (ScanReview) del lado de quien lo envía: confirma las fotos y completa lo que Rumbo pide ----
  // Lectura automática: «Leyendo…» y el aviso viven en una caja que se actualiza sola (sin repintar el formulario, para no perder el foco).
  VO.avisosOcr = function (o) {
    return (o.leyendo ? '<p class="notice" role="status">' + ic("LoaderCircle") + '<span>Leyendo el documento para completar los datos…</span></p>' : "") +
      (o.aviso ? '<p class="notice warn" role="alert">' + ic("CircleAlert") + '<span>' + esc(o.aviso) + '</span></p>' : "");
  };
  VO.revisarUsuario = function (o) {
    var fotos = o.fotos || [], campos = o.campos || [];
    function cam(c) {
      if (c.tipo === "check") return '<label class="flex cursor-pointer items-start gap-3 text-sm font-medium sm:col-span-2"><input type="checkbox" class="mt-0.5 size-4 shrink-0" data-vo-dato="' + esc(c.k) + '"' + (c.valor === "SI" ? " checked" : "") + '>' + esc(c.etq) + '</label>';
      var ctl = c.tipo === "select" ? '<select class="input" data-vo-dato="' + esc(c.k) + '">' + (c.opciones || []).map(function (x) { return '<option value="' + esc(x) + '"' + (String(c.valor) === x ? " selected" : "") + '>' + esc(x || "Selecciona…") + '</option>'; }).join("") + '</select>'
        : '<input class="input' + (c.mono ? " font-mono" : "") + '" type="' + (c.tipo === "date" ? "date" : "text") + '" data-vo-dato="' + esc(c.k) + '" maxlength="40" autocomplete="off" placeholder="' + esc(c.ph || "") + '" value="' + esc(c.valor || "") + '">';
      return '<label class="block min-w-0"><span class="mb-1.5 block text-[13px] font-semibold text-petrol">' + esc(c.etq) + '</span>' + ctl + '<span class="mt-1 block text-xs text-muted" data-vo-pista="' + esc(c.k) + '">' + esc(c.hint || "") + '</span></label>';
    }
    return titulo(o.titulo || "Revisar documento") + '<form class="space-y-4" data-vo-usuario-form onsubmit="return false">' +
      '<div class="notice">' + ic("Info") + '<div><b>Revisa que se lea todo antes de enviar.</b><p class="mt-1">Una persona de Rumbo lo revisa y te avisa el resultado.</p></div></div>' +
      fotos.map(function (f, i) {
        return '<div class="panel flex flex-wrap items-center gap-3 p-4"><label class="flex min-w-36 flex-1 items-center gap-3 text-sm">' + ic("FileText", "text-turq-700") + '<span class="min-w-0 flex-1"><strong class="block">' + esc(o.titulo && o.titulo !== "Revisar documento" ? o.titulo : (f.titulo || "Documento")) + '</strong>' + (f.rotulo ? '<span class="block font-semibold">' + esc(f.rotulo) + '</span>' : "") + (f.kb ? Math.ceil(f.kb) + ' KB · lista para enviar' : 'lista para enviar') + '</span></label>' +
          '<div class="flex flex-wrap gap-2">' + (f.url ? '<button type="button" class="btn btn-secondary" data-vo-ver="' + i + '">' + ic("Eye") + 'Ver foto</button>' : "") + (f.tipo && !f.pdf ? '<button type="button" class="btn btn-secondary" data-vo-retomar="' + esc(f.tipo) + '">' + ic("Camera") + 'Tomar de nuevo</button>' : "") + '</div></div>';
      }).join("") +
      '<div data-vo-lectura-caja>' + VO.avisosOcr(o) + '</div>' +
      (campos.length ? '<section class="panel p-5 sm:p-6"><h2 class="mb-5 text-lg font-semibold">Datos del documento</h2><p class="meta" style="margin:-8px 0 16px">Revisa estos datos. Si algo no coincide con el documento, corrígelo.</p><div class="grid gap-4 sm:grid-cols-2">' + campos.map(cam).join("") + '</div></section>' : "") +
      '<p role="alert" class="notice fail" data-vo-usuario-error hidden></p>' +
      '<div class="flex flex-wrap justify-end gap-2"><button type="button" class="btn btn-secondary sm:mr-auto" data-vo-usuario="cancelar">Cancelar</button><button type="button" class="btn btn-primary max-sm:w-full" data-vo-usuario="enviar">' + ic("Save") + 'Enviar a revisión</button></div></form>';
  };

  // ---- Vehículos (vehiculos/page.tsx): sin pestaña de conductores ----
  VO.vehiculos = function (o) {
    var lista = o.vehiculos || [], q = limpio(o.texto || ""), sel = lista.filter(function (v) { return limpio([v.placa, v.marca, v.modelo].join(" ")).indexOf(q) >= 0; });
    return titulo("Vehículos", '<button type="button" class="btn btn-primary" data-vo="vehiculo-nuevo">' + ic("Plus") + 'Nuevo vehículo</button>') +
      '<div class="fleet-toolbar"><label class="filter-search">' + ic("Search", "") + '<input type="search" class="input" aria-label="Buscar registros" placeholder="Buscar por patente o modelo" value="' + esc(o.texto || "") + '" data-vo-buscar-veh></label></div>' +
      (o.aviso ? '<p role="alert" class="notice fail mb-4">' + esc(o.aviso) + '</p>' : "") +
      '<div class="fleet-grid">' + sel.map(function (v) {
        return '<article class="fleet-card panel"><div class="fleet-visual"><div><strong class="plate-tag">' + esc(placa(v.placa)) + '</strong><span>' + (v.actual ? "En uso" : "Disponible") + '</span></div>' + VD.siluetaVehiculo({ tipo: v.tipo || "hatchback", color: v.color || "Gris", patente: v.placa }).replace('<svg class="vd-silueta"', '<svg class="vd-silueta" style="width:128px;height:auto"') + '</div>' +
          '<div class="fleet-detail"><h2>' + esc(((v.marca || "") + " " + (v.modelo || "")).trim()) + (v.anio ? ' <span>· ' + esc(v.anio) + '</span>' : "") + '</h2><p class="meta truncate">' + esc(v.rol === "PROPIETARIO" ? "Eres el dueño" : "Autorizado por su dueño") + (v.color ? " · " + esc(v.color) : "") + '</p>' +
          '<p class="flex items-center gap-1.5 text-sm">' + ic("UserRound", "") + '<span class="truncate">' + esc(v.conductor || "Sin conductor asignado") + '</span></p></div>' +
          '<div class="fleet-actions"><button type="button" class="icon-btn hover:!text-bad" title="' + (v.rol === "PROPIETARIO" ? "Quitar vehículo" : "Dejar de usar") + '" aria-label="' + (v.rol === "PROPIETARIO" ? "Quitar " : "Dejar ") + esc(placa(v.placa)) + '" data-vo-veh-quitar="' + esc(v.id) + '">' + ic("Trash2") + '</button>' +
          '<button type="button" class="ml-auto inline-flex items-center gap-1 text-sm font-semibold text-turq-700 hover:underline" data-vo-veh-abrir="' + esc(v.id) + '">Abrir carpeta' + ic("ArrowUpRight", "") + '</button></div></article>';
      }).join("") + (sel.length ? "" : '<div class="col-span-full"><div class="panel flex flex-col items-center gap-3 px-6 py-10 text-center">' + ic("CarFront", "text-turq-700") + '<h3 class="font-semibold">Aún no hay vehículos</h3></div></div>') + '</div>';
  };

  // ---- Centro de alertas (alertas/page.tsx): vencimientos de los documentos del conductor ----
  VO.alertas = function (o) {
    var hoy = o.hoy, filtro = o.filtro || "todos", items = (o.items || []).map(function (i) { return Object.assign({}, i, { _cl: claseDe(i, hoy), _n: i.vence ? diasEntre(i.vence, hoy) : null }); });
    items.sort(function (a, b) { if (!a.vence || !b.vence) return Number(!a.vence) - Number(!b.vence); return a.vence.localeCompare(b.vence); });
    var cuenta = function (k) { return items.filter(function (i) { return k === "todos" || i._cl === k; }).length; };
    var vis = items.filter(function (i) { return filtro === "todos" || i._cl === filtro; });
    return '<div class="page-heading"><div><h1 class="page-title">Centro de alertas</h1><p class="mt-2 max-w-2xl text-[15px] text-muted">Vencimientos de tus documentos y de tu vehículo.</p></div></div>' +
      '<div class="alert-summary mb-5 grid grid-cols-3 gap-2 sm:gap-4">' + [["todos", "Total", "text-petrol"], ["proximo", "Por vencer", "text-[#c95509]"], ["vencido", "Vencidos", "text-bad"]].map(function (x) {
        return '<button type="button" aria-pressed="' + (filtro === x[0]) + '" data-vo-alerta-filtro="' + x[0] + '" class="panel p-3 text-left sm:p-5' + (filtro === x[0] ? " !border-turq ring-1 ring-turq" : "") + '"><p class="text-xs font-medium text-muted sm:text-sm">' + x[1] + '</p><p class="mt-1 text-2xl font-semibold sm:text-3xl ' + x[2] + '">' + cuenta(x[0]) + '</p></button>';
      }).join("") + '</div>' +
      (vis.length ? '<section class="panel px-4 sm:px-6">' + vis.map(function (i) {
        var c = CLASE_ESTADO[String(i.estado || "FALTA").toUpperCase()] || CLASE_ESTADO.FALTA;
        return '<article class="border-b border-line last:border-none"><button type="button" class="flex w-full items-center gap-2 py-4 text-left sm:gap-4" data-vo-abrir="' + esc(i.id) + '"><div class="min-w-0 flex-1"><h3 class="text-[15px] leading-snug font-semibold">' + esc(i.nombre) + '</h3><p class="meta mt-1">' + esc(i.sub || "") + (i.sub ? " · " : "") + esc(fechaCL(i.vence)) + '</p></div>' +
          '<p class="meta hidden md:block">' + esc(diasTxt(i._n)) + '</p><span class="status ' + i._cl + '">' + ic(i._cl === "vencido" ? "CircleAlert" : c[1]) + esc(i._cl === "vencido" && String(i.estado).toUpperCase() !== "RECHAZADO" ? "Vencido" : VD.estadoUsuario({ estado: String(i.estado || "FALTA").toUpperCase() }).etiqueta) + '</span>' + ic("ChevronRight", "") + '</button></article>';
      }).join("") + '</section>' : '<div class="panel px-4 py-10 text-center text-sm text-muted">No hay documentos con estas condiciones.</div>');
  };

  return VO;
});
