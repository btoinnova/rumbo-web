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
      '<section class="panel p-5 sm:p-6"><h2 class="mb-5 text-lg font-semibold">Datos del documento</h2><p class="meta" style="margin:-8px 0 16px">' + (campos.length ? "Escribe lo que ves en la imagen. Cada dato se comprueba contra la cuenta." : "Mira la imagen y decide.") + '</p><div class="grid gap-4 sm:grid-cols-2">' +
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
  return VO;
});
