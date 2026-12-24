/* Lectura automática de documentos en el teléfono (ALGORITMO, 23-dic-2026). ES5, sin dependencias ni red.
 * Foto o PDF -> plugin nativo RumboOcr (ML Kit, sin red, costo 0) -> texto + QR -> campos PROPUESTOS del formulario (editables; autoriza el administrador).
 * Contrato: diseno/CONTRATO-OCR.md. Prueba: pruebas/t_ocr_campos_servidor.js.
 * El bloque «Copia literal» es IDÉNTICO a backend/Codigo.gs (la prueba compara el texto fuente): si se cambia allá, se copia acá.
 */
(function (raiz, fabrica) {
  var OCRC = fabrica();
  if (typeof module === "object" && module.exports) module.exports = OCRC;
  else raiz.OCRC = OCRC;
})(this, function () {

// ---------- Copia literal de backend/Codigo.gs (no editar aquí) ----------
var DOCS_MESES_ES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
function rutDv_(run) {
    var s = String(run), suma = 0, mult = 2;
    for (var i = s.length - 1; i >= 0; i--) { suma += Number(s.charAt(i)) * mult; mult = mult === 7 ? 2 : mult + 1; }
    var d = 11 - (suma % 11);
    return d === 11 ? '0' : d === 10 ? 'K' : String(d);
}
function rutValido_(rut) {
    if (typeof rut !== 'string' || !/^(?:[1-9]\d{6,7}|[1-9]\d?\.\d{3}\.\d{3})-?[\dkK]$/.test(rut.trim())) return false;
    var limpio = rut.trim().replace(/[.\-]/g, '').toUpperCase();
    return rutDv_(Number(limpio.slice(0, -1))) === limpio.slice(-1);
}
function rutNormalizado_(rut) {
    if (!rutValido_(rut)) return '';
    var limpio = String(rut).replace(/[^\dKk]/g, '').toUpperCase(), cuerpo = limpio.slice(0, -1);
    return cuerpo.replace(/\B(?=(\d{3})+(?!\d))/g, '.') + '-' + rutDv_(Number(cuerpo));
}
function patenteChile_(valor) {
    var s = String(valor == null ? '' : valor).trim().toUpperCase().replace(/[.·\s-]/g, '');
    var m = s.match(/^([A-Z]{4})(\d{2})$/) || s.match(/^([A-Z]{2})(\d{4})$/);
    return m ? m[1] + '·' + m[2] : '';
}
function fechaIsoValida_(s) {
    if (typeof s !== 'string' || !/^(19|20|21)\d{2}-\d{2}-\d{2}$/.test(s)) return false;
    var t = Date.parse(s);
    return isFinite(t) && new Date(t).toISOString().slice(0, 10) === s;
}
function normalizarTextoDoc_(s) {
    return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[‐‑‒–—]/g, '-').replace(/[\t\u00a0 ]+/g, ' ');
}
function fechaDeTextoDoc_(crudo) {
    var m = crudo.match(/^(?:(\d{4})[./-](\d{1,2})[./-](\d{1,2})|(\d{1,2})[./-](\d{1,2})[./-](\d{4})|(\d{1,2}) (?:DE )?([A-Z]{3,10})\.? (?:DE )?(\d{4}))\b/);
    if (!m) return '';
    var mes = m[2] || m[5] || String(DOCS_MESES_ES.indexOf(m[8].slice(0, 3).toLowerCase()) + 1);
    var dia = m[3] || m[4] || m[7];
    var f = (m[1] || m[6] || m[9]) + '-' + ('0' + mes).slice(-2) + '-' + ('0' + dia).slice(-2);
    return fechaIsoValida_(f) ? f : '';
}
function leerFechaDoc_(s, etiqueta, avisos) {
    var fechas = [], re = new RegExp(etiqueta.source, 'g'), m;
    while ((m = re.exec(s)) !== null) {
        if (m[0] === '') { re.lastIndex++; continue; }
        var cola = s.slice(m.index + m[0].length, m.index + m[0].length + 48).trim().replace(/^[.:= -]*\s*(?:(?:DEL?|EL|AL|HASTA)\s+){0,2}/, '');
        if (!/^\d/.test(cola)) continue;
        var f = fechaDeTextoDoc_(cola);
        if (f) { if (fechas.indexOf(f) === -1) fechas.push(f); } else avisos.push('Hay una fecha que no se pudo validar.');
    }
    if (fechas.length > 1) avisos.push('Se detectaron varias fechas para el mismo campo. Selecciona la correcta.');
    return fechas.length === 1 ? fechas[0] : '';
}
var DOCS_CLAVES_QR_ = { PLATE: 'PATENTE', PATENTE: 'PATENTE', PPU: 'PATENTE', RUT: 'RUT', RUN: 'RUT', FOLIO: 'FOLIO', CODIGO: 'CODIGO DE VERIFICACION',
    CODIGOVERIFICACION: 'CODIGO DE VERIFICACION', VERIFICATIONCODE: 'CODIGO DE VERIFICACION', FECHAEMISION: 'EMISION', ISSUEDATE: 'EMISION', EMISION: 'EMISION', DESDE: 'EMISION',
    FECHAVENCIMIENTO: 'VENCE', EXPIRYDATE: 'VENCE', VENCIMIENTO: 'VENCE', VTO: 'VENCE', VENCE: 'VENCE', HASTA: 'VENCE', DOC: 'TIPO', TIPO: 'TIPO', DOCTYPE: 'TIPO',
    SOAPTYPE: 'SOAP', LICENSECLASS: 'CLASE', CLASE: 'CLASE', COVERAGEUF: 'UF', COBERTURAUF: 'UF' };
function expandirQrDoc_(texto) {
    var filas = [];
    function agregar(clave, valor) {
        if (typeof valor !== 'string' && typeof valor !== 'number') return;
        var k = DOCS_CLAVES_QR_[normalizarTextoDoc_(clave).replace(/[_ -]/g, '')];
        if (k) filas.push(k + ': ' + String(valor).slice(0, 130));
    }
    if (texto.trim().charAt(0) === '{') {
        try { var o = JSON.parse(texto); Object.keys(o).forEach(function (k) { agregar(k, o[k]); }); } catch (e) { /* no es JSON */ }
    } else if (texto.indexOf('=') !== -1 && texto.indexOf('\n') === -1) {
        var q = texto.slice(texto.indexOf('?') + 1);
        q.split('&').forEach(function (par) {
            if (!par) return;
            var i = par.indexOf('='), k = i === -1 ? par : par.slice(0, i), v = i === -1 ? '' : par.slice(i + 1);
            try { agregar(decodeURIComponent(k.replace(/\+/g, ' ')), decodeURIComponent(v.replace(/\+/g, ' '))); } catch (e) { /* par roto */ }
        });
    }
    return filas.length ? filas.join('\n') : texto;
}
function detectarTipoDoc_(s) {
    var conocidos = ['permiso_circulacion', 'soap', 'revision_tecnica', 'padron', 'seguro_rc', 'licencia', 'antecedentes', 'hoja_vida'];
    for (var i = 0; i < conocidos.length; i++) if (s.indexOf('TIPO: ' + conocidos[i].toUpperCase()) !== -1) return conocidos[i];
    if (/\bSOAP\b|SEGURO OBLIGATORIO/.test(s)) return 'soap';
    if (/RESPONSABILIDAD CIVIL|\bSEGURO (?:ADICIONAL|RC)\b|\bPOLIZA RC\b/.test(s)) return 'seguro_rc';
    if (/PERMISO (?:DE )?CIRCULACION/.test(s)) return 'permiso_circulacion';
    if (/REVISION TECNICA|HOMOLOGACION/.test(s)) return 'revision_tecnica';
    if (/\bPADRON\b|CERTIFICADO DE INSCRIPCION/.test(s)) return 'padron';
    if (/HOJA DE VIDA/.test(s)) return 'hoja_vida';
    if (/ANTECEDENTES[\s\S]{0,70}FINES ESPECIALES/.test(s)) return 'antecedentes';
    if (/LICENCIA (?:DE )?CONDUC/.test(s)) return 'licencia';
    return '';
}
function extraerCamposDoc_(texto) {
    var avisos = [];
    var s = normalizarTextoDoc_(expandirQrDoc_(String(texto == null ? '' : texto).slice(0, 50000).trim()));
    s = s.replace(/\b(?:VIGENCIA(?: DESDE)?|DESDE)\s*[:=]?\s*(?:EL |DEL )?(\d{1,4}[./-]\d{1,2}[./-]\d{1,4})\s+(?:AL|A|HASTA|-)\s+(?:EL )?(\d{1,4}[./-]\d{1,2}[./-]\d{1,4})/g, 'INICIO PERIODO: $1 HASTA $2');
    var docType = detectarTipoDoc_(s.replace(/\s+/g, ' '));
    var p = s.match(/\b(?:PATENTE(?: UNICA)?|P\.?P\.?U\.?|PLACA(?: PATENTE)?)\s*(?:N[°ºO]\.?\s*)?[:=.-]?\s*([A-Z]{2}[ .·-]?[A-Z]{2}[ .·-]?\d{2}|[A-Z]{2}[ .·-]?\d{4})\b/);
    var plate = patenteChile_(p ? p[1] : (s.length <= 10 ? s : ''));
    var rm = s.match(/\b(?:R\.?U\.?[TN]\.?)(?: (?:DEL |DE )?(?:PROPIETARIO|CONDUCTOR|TITULAR))?\s*(?:N[°ºO]\.?\s*)?[:=]?\s*(\d{1,2}\.?\d{3}\.?\d{3}\s*-?\s*[\dK])\b/) || s.match(/\b(\d{1,2}\.\d{3}\.\d{3}-[\dK])\b/);
    var rutTexto = rm ? rm[1] : '';
    var limpio = rutTexto.replace(/\s/g, '');
    var rut = rutValido_(limpio) ? rutNormalizado_(limpio) : '';
    if (rutTexto && !rut) avisos.push('El RUT leído no pasa el dígito verificador. Revísalo manualmente.');
    var fo = s.match(/\b(?:FOLIO(?: ELECTRONICO)?|N(?:RO\.?|°|º) (?:DE )?POLIZA|POLIZA N[°º])\s*(?:N(?:RO\.?|°|º|O\.)\s*)?[:=#]?\s*([A-Z0-9][A-Z0-9./_-]{0,80})\b/);
    var cv = s.match(/\b(?:CODIGO (?:DE )?(?:VERIFICACION|VALIDACION)|COD\.? VERIFICACION|CSV)\s*[:=#]?\s*([A-Z0-9][A-Z0-9._/-]{1,80})\b/);
    var issueDate = leerFechaDoc_(s, /\b(?:EMISION|EXPEDICION|EMITID[OA]|OTORGAMIENTO)\b/, avisos);
    var expiryDate = leerFechaDoc_(s, /\b(?:VENCIMIENTO|VENC\.?|VENCE|VTO|CADUCIDAD|HASTA|VIGENCIA|FIN (?:DE )?VIGENCIA|PROXIMO CONTROL|PROXIMA REVISION)\b/, avisos);
    if (issueDate && expiryDate && expiryDate < issueDate) { expiryDate = ''; avisos.push('El vencimiento leído es anterior a la fecha de emisión.'); }
    var comercial = /\bCOMERCIAL\b|TRANSPORTE REMUNERADO/.test(s), particular = /\bPARTICULAR\b/.test(s);
    var soapType = docType !== 'soap' || comercial === particular ? '' : comercial ? 'comercial' : 'particular';
    if (docType === 'soap' && comercial && particular) avisos.push('El texto menciona los dos tipos de SOAP. Selecciona el que corresponde.');
    var cl = s.match(/\bCLASE\s*[:=]?\s*(A[ -]?[1-5]|[BCDEF])\b/);
    var licenseClass = cl ? cl[1].replace(/[ -]/g, '') : '';
    var uf = s.match(/\b(\d{1,3}(?:\.\d{3}){1,2}|\d{1,6})(,\d{1,2})?\s*U\.?F\b/) || s.match(/\bU\.?F\.?\s*[:=]?\s*(\d{1,3}(?:\.\d{3}){1,2}|\d{1,6})(,\d{1,2})?\b/);
    var coverageUf = uf && docType === 'seguro_rc' ? Number((uf[1] + (uf[2] || '')).replace(/\./g, '').replace(',', '.')) : null;
    var unicos = [];
    avisos.forEach(function (a) { if (unicos.indexOf(a) === -1) unicos.push(a); });
    return { campos: { docType: docType, plate: plate, rut: rut, folio: fo ? fo[1] : '', verificationCode: cv ? cv[1] : '', issueDate: issueDate, expiryDate: expiryDate, soapType: soapType, licenseClass: licenseClass, coverageUf: coverageUf }, avisos: unicos };
}
var DOCS_REGLAS_ = {
    CEDULA_FRENTE: { g: 'PERSONA', vence: 'FECHA', rut: true }, CEDULA_REVERSO: { g: 'PERSONA' }, SELFIE: { g: 'PERSONA' }, SELFIE_IZQ: { g: 'PERSONA' }, SELFIE_DER: { g: 'PERSONA' },
    LICENCIA_FRENTE: { g: 'PERSONA', vence: 'FECHA', rut: true, leido: 'licencia' }, LICENCIA_REVERSO: { g: 'PERSONA', leido: 'licencia' },
    ANTECEDENTES: { g: 'PERSONA', vence: 'EMISION_6M', rut: true, leido: 'antecedentes' },
    PADRON: { g: 'VEHICULO', patente: true, leido: 'padron' }, PERMISO_CIRCULACION: { g: 'VEHICULO', vence: 'FECHA', patente: true, leido: 'permiso_circulacion' },
    SOAP: { g: 'VEHICULO', vence: 'FECHA', patente: true, leido: 'soap' }, REVISION_TECNICA: { g: 'VEHICULO', vence: 'FECHA', patente: true, leido: 'revision_tecnica' },
    SEGURO_RC: { g: 'VEHICULO', vence: 'FECHA', patente: true, leido: 'seguro_rc' }
};

// ---------- Capa del formulario (propia del teléfono; no está en el servidor) ----------
// Nombres de campo = los del formulario de Diseño (validador-docs.js: rut, clase, vence, patente, folio, emitido, codigo) + nombre.
var OCR_MAPA_ = [['rut', 'rut'], ['plate', 'patente'], ['expiryDate', 'vence'], ['issueDate', 'emitido'], ['licenseClass', 'clase'], ['folio', 'folio'],
    ['verificationCode', 'codigo'], ['soapType', 'soap_tipo'], ['coverageUf', 'cobertura_uf']];
var OCR_ETIQUETAS_ = /^(?:APELLIDOS?|NOMBRES?|NACIONALIDAD|SEXO|FECHA|NUMERO|RUN|R\.?U\.?T|CLASE|DOMICILIO|FIRMA|REPUBLICA|CEDULA|LICENCIA|MUNICIPALIDAD|LUGAR|PROFESION|RESTRICCION|OBSERVACION)/;
var OCR_NACIONALIDAD_ = /^(?:CHILEN|EXTRANJER|VENEZOLAN|PERUAN|COLOMBIAN|ARGENTIN|BOLIVIAN|HAITIAN|ECUATORIAN|CUBAN|DOMINICAN|PARAGUAY|URUGUAY|BRASILEN)[AO]S?$/;
// Nombre: valor tras «NOMBRES» y «APELLIDOS» (misma línea o hasta 2 líneas siguientes, como lo entrega el OCR). Confianza baja: lo revisa quien completa.
function leerNombreDoc_(texto) {
    var lineas = String(texto).split(/\r?\n/), partes = { N: '', A: '' };
    function sirve(l) { var u = l.trim().toUpperCase(); return /^[A-ZÁÉÍÓÚÑÜ' -]{2,60}$/.test(u) && !OCR_ETIQUETAS_.test(normalizarTextoDoc_(u)) && !OCR_NACIONALIDAD_.test(normalizarTextoDoc_(u)) ? u : ''; }
    for (var i = 0; i < lineas.length; i++) {
        var m = lineas[i].match(/^\s*(NOMBRES?|APELLIDOS?)\b\s*[:.\-]?\s*(.*)$/i);
        if (!m) continue;
        var k = m[1].charAt(0).toUpperCase(), valor = [];
        if (partes[k]) continue;
        if (m[2].trim()) { if (sirve(m[2])) valor.push(sirve(m[2])); }
        else for (var j = i + 1; j < lineas.length && j <= i + (k === 'A' ? 2 : 1) && sirve(lineas[j]); j++) valor.push(sirve(lineas[j]));
        partes[k] = valor.join(' ');
    }
    return (partes.N + ' ' + partes.A).replace(/\s+/g, ' ').trim();
}
// Etiquetas de fecha apiladas (el OCR leyó «FECHA DE NACIMIENTO / FECHA DE EMISIÓN / FECHA DE VENCIMIENTO» y después las fechas): no se sabe cuál es cuál.
function fechasApiladas_(texto) {
    var lineas = String(texto).split(/\r?\n/), seguidas = 0;
    for (var i = 0; i < lineas.length; i++) {
        var l = normalizarTextoDoc_(lineas[i]).trim();
        if (/\b(?:FECHA|VENCIMIENTO|VENCE|EMISION|NACIMIENTO|CONTROL|HASTA|DESDE)\b/.test(l) && !/\d/.test(l)) { seguidas++; continue; }
        if (seguidas >= 2 && /^\d/.test(l)) return true;   // 2+ etiquetas vacías seguidas de una fecha (un pie de página con etiquetas vacías no cuenta)
        if (l) seguidas = 0;
    }
    return false;
}
// Texto del OCR (y contenido del QR, aparte) -> { campos, confianza, avisos, tipo_leido }. Solo PROPONE: los campos quedan editables y autoriza el administrador.
// Confianza: 'alta' = leído del QR o RUT con dígito verificador correcto; 'media' = leído del texto con su etiqueta; 'baja' = nombre.
// Con etiquetas de fecha apiladas no se propone ninguna fecha del texto.
function camposFormulario(texto, tipo, qr) {
    var t = texto == null ? '' : String(texto), q = qr == null ? '' : String(qr).trim();
    var deTexto = extraerCamposDoc_(t), deQr = q ? extraerCamposDoc_(q) : null, campos = {}, confianza = {}, avisos = [];
    function avisar(a) { if (avisos.indexOf(a) === -1) avisos.push(a); }
    deTexto.avisos.forEach(avisar);
    if (deQr) deQr.avisos.forEach(avisar);
    OCR_MAPA_.forEach(function (par) {
        var vq = deQr ? deQr.campos[par[0]] : '', vt = deTexto.campos[par[0]];
        if (vq !== '' && vq != null) { campos[par[1]] = vq; confianza[par[1]] = 'alta'; }
        else if (vt !== '' && vt != null) { campos[par[1]] = vt; confianza[par[1]] = par[0] === 'rut' ? 'alta' : 'media'; }
    });
    var regla = DOCS_REGLAS_[tipo];
    // El RUT solo se propone en documentos de la persona (cédula, licencia, antecedentes): en permiso o padrón es del propietario, no del conductor.
    if (regla && !regla.rut && 'rut' in campos) { delete campos.rut; delete confianza.rut; }
    if (regla && !regla.rut) avisos = avisos.filter(function (a) { return a.indexOf('El RUT') !== 0; });
    if (!regla && campos.rut) confianza.rut = 'media';
    var s = normalizarTextoDoc_(expandirQrDoc_(t.slice(0, 50000).trim())), apiladas = fechasApiladas_(t);
    if (apiladas) ['vence', 'emitido'].forEach(function (c) {
        if (campos[c] && confianza[c] !== 'alta') { delete campos[c]; delete confianza[c]; avisar('Revisa las fechas: no se pudieron leer con seguridad.'); }
    });
    // Licencia chilena: el vencimiento es la «fecha de control» (no la del último control).
    if (tipo === 'LICENCIA_FRENTE' && !campos.vence && !apiladas) {
        var v = leerFechaDoc_(s, /\bFECHA (?:DE )?CONTROL\b/, avisos);
        if (v) { campos.vence = v; confianza.vence = 'media'; }
    }
    if (regla && regla.g === 'PERSONA') { var nombre = leerNombreDoc_(t); if (nombre) { campos.nombre = nombre; confianza.nombre = 'baja'; } }
    var leido = deTexto.campos.docType || (deQr ? deQr.campos.docType : '') || '';
    if (regla && regla.leido && leido && leido !== regla.leido) avisar('Parece otro documento. Revisa que sea el que corresponde.');
    return { campos: campos, confianza: confianza, avisos: avisos, tipo_leido: leido };
}
// Foto o PDF -> lectura en el teléfono (plugin RumboOcr, ML Kit sin red) -> camposFormulario. Nunca rechaza: si no se puede leer, se completa a mano.
var OCR_MIMES_ = { 'image/jpeg': 1, 'image/png': 1, 'image/webp': 1, 'application/pdf': 1 };
function leerArchivo(archivo, win) {
    win = win || (typeof window !== 'undefined' ? window : {});
    archivo = archivo || {};
    function vacio(disponible, aviso) { return { disponible: disponible, campos: {}, confianza: {}, avisos: aviso ? [aviso] : [], tipo_leido: '' }; }
    var cap = win.Capacitor, plug = cap && cap.Plugins && cap.Plugins.RumboOcr;
    if (!cap || !cap.isNativePlatform || !cap.isNativePlatform() || !plug) return Promise.resolve(vacio(false));
    var mime = String(archivo.mime || '').toLowerCase();
    if (!OCR_MIMES_[mime]) return Promise.resolve(vacio(true, 'Este archivo no se puede leer. Completa los datos a mano.'));
    var datos = String(archivo.datos || '').replace(/^data:[^,]*,/, '');
    return Promise.resolve().then(function () { return plug.leer({ datos: datos, mime: mime }); }).then(function (r) {
        var x = camposFormulario(r && r.texto, archivo.tipo, r && r.qr);
        x.disponible = true;
        return x;
    }, function () { return vacio(true, 'No se pudo leer el documento. Completa los datos a mano.'); });
}

return { camposFormulario: camposFormulario, leerArchivo: leerArchivo, extraerCamposDoc_: extraerCamposDoc_, rutValido_: rutValido_,
    rutNormalizado_: rutNormalizado_, patenteChile_: patenteChile_, fechaIsoValida_: fechaIsoValida_ };
});
