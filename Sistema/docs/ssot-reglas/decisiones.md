# Decisiones del rediseño del motor de reglas de Mapeo

Este documento distingue decisiones de arquitectura aceptadas de cambios de semántica todavía pendientes. La autorización para implementar el rediseño permite construir infraestructura y migrar comportamiento existente, pero no confirma nuevos umbrales, obligatoriedades o activaciones.

## Decisiones de arquitectura de partida

| Decisión | Dirección aprobada para implementar | Verificación pendiente |
|---|---|---|
| Motor común Python | Preview, guardado, importación y Excel compartirán evaluadores con contratos de datos explícitos. Front consume hallazgos y catálogo. | Integración real por consumidor; no asumirla por compartir metadatos. |
| Definiciones y funciones | Registro de funciones permitido; definiciones por dominio y parámetros tipados. Sin ejecutar código arbitrario desde configuración. | Rechazo de IDs duplicados, evaluadores inexistentes y parámetros inválidos. |
| Datos y contexto | Original, normalizado y derivado diferenciados; dependencias/contexto declarados. | No alterar observaciones por evaluar; no_evaluable distinguible de cumple. |
| Nuevas reglas | Capacidad construida, configuración lista y desactivada hasta confirmación. | Comprobar default desactivado y que catálogo no active por sí mismo. |
| Migración | Registrar cada ID y validar comportamiento antes de declarar éxito. | Pruebas de borde, exclusiones, ramas y consumidores integrados. |

## Decisiones de negocio y compatibilidad pendientes

| ID documental | Caso y evidencia previa | Alternativas que deben revisarse | Conducta durante migración |
|---|---|---|---|
| DEC_SENTINEL | `backend/app/validation/normalization.py:5` trata -1 como ausencia; `predicates.py:50` tiene allow_negative; PLT y grid tienen otros vacíos. | Preservar semántica por frontera o acordar centinelas canónicos por dominio. Distinguir vacío, inválido, no disponible y negativo real. | Conservar semántica existente en adaptadores y registrar origen; no convertir todos los casos a None sin motivo. |
| DEC_GSI_ORIGINAL | `service.py:112` deriva GSI; Excel usa el reportado en `service.py:185`; guardado sustituye en `routers/ventanas.py:771`. | Comparar reportado/derivado, mostrar ambos o establecer valor autoritativo mediante decisión explícita. | Preservar contrato actual y preparar separación; no declarar paridad ni introducir corrección silenciosa nueva. |
| DEC_GEOMETRY_ORIGINAL | `service.py:44` sustituye orientación efectiva; `routers/ventanas.py:771` persiste derivados. | Distinguir campos calculados de observados; definir confirmación/materialización al guardar. | No agregar sustituciones; documentar las heredadas. |
| DEC_PLT_GROUP | Estándar `plt_validator.py:477` agrupa fecha/celda, compacto `:1095` por celda; front `pltQaQcRules.ts:313` usa celda normalizada. | Celda; celda/fecha; o clave explícita de campaña/ensayo según definición de negocio. | Mantener adaptadores/versiones sin presentar reglas distintas como iguales. |
| DEC_PLT_IS50 | Front `geomecColumns.ts:405` y `pltColumns.ts:526` exige ancho válido; backend `plt_validator.py:967/:1533` calcula si Is y F existen. | No evaluar derivado en geometría inválida o calcular con hallazgo explicando invalidez. | Registrar discrepancia antes de reemplazar algoritmos; no escoger por plataforma. |
| DEC_PLT_SEVERITY | De front ADVERTENCIA contra backend ALERTA; carga P>60 también difiere. | Política común y overrides explícitos por consumidor cuando estén justificados. | Conservar severidades existentes; no promover/rebajar ni cambiar bloqueo sin aprobación. |
| DEC_PLT_SAMPLE_CODE | Front `pltQaQcRules.ts:339` exige concatenación estricta; backend `plt_validator.py:302` elimina separadores. | Identidad canónica con valor original visible o igualdad estricta consensuada. | No borrar separadores silenciosamente como arreglo de validación. |
| DEC_PLT_K_CATALOG | Front `pltQaQcRules.ts:222` aplica cascada/model2022; backend `plt_validator.py:248` usa catálogo por proyecto. | Una instantánea y resolver común con prioridades aprobadas; distinguir no encontrado y fallback. | Conservar origen, no validar contra K inventado por fallback. |
| DEC_PLT_MANDATORY | `mandatoryRules.ts:57` y `pltColumns.ts:84/:618` difieren en ejecutado_por/zona; calculados también difieren. | Lista canónica por operación y presencia de columnas, con política publicada. | Preparar definición unificada; nuevas obligaciones desactivadas hasta confirmación. |
| DEC_INTERPOLATION | Backend `utils/interpolation.py:27/:61` lineal; front `rmrInterpolation.ts:149/:186` spline/PCHIP. | Método y anclajes por campaña/versionado según criterio geotécnico. | No seleccionar una fórmula automáticamente por residir en backend. |
| DEC_NUMERIC_PRECISION | `excel.py:566` redondea identidad; `gridStore.ts:200` normaliza/clampa; inputs truncan fracciones. | Precisión de almacenamiento, presentación e identidad independientes; preservar original. | No trasladar un truncamiento como tolerancia de negocio; alertar ante dato dudoso. |
| DEC_UNKNOWN_PLT_CODE | `rules_plt.py:252` define ERR_PLT_NIVEL_RANGO; `plt_validator.py:721` emite ERR_PLT_NIVEL_NEGATIVO y callback `:662` lo descarta. | Seleccionar ID canónico y comportamiento de negativos con pruebas; posible alias de compatibilidad. | Registrar defecto; no activar una regla hasta entonces inoperante sin confirmación del cambio visible. |
| DEC_DORMANT_RULES | Catálogos contienen registros sin emisor o inactivos; inventario fuente en auditoría. | Mantener documentados/desactivados, implementar con aprobación o retirar con aprobación. | No activar por inclusión en el nuevo registro. |
| DEC_EXTERNAL_UNIQUENESS | `qaQcRules.ts:47`, `excel.py:497`, `routers/ventanas.py:970` usan distintos conjuntos y normalizaciones. | Identidad canónica y alcance archivo/sesión/BD explícito. | Conservar restricciones de integridad al persistir; validación preliminar no garantiza unicidad bajo concurrencia. |
| DEC_POLICY_STORAGE | WindowRule actual no soporta severidad/parameters por consumidor (`window_rules.py:22`); catálogo tiene cache local (`ReglasCatalogoView.tsx:68`). | Política versionada con borrador/publicación, herencia común y overrides explícitos, o fase inicial en archivos. | No afirmar edición sin despliegue mientras no exista almacén e invalidación probados. |

Las líneas son referencias de la auditoría previa y pueden desplazarse durante la implementación. Toda decisión cerrada debe añadir: conducta escogida, motivo, quién la confirmó, alcance, versión de reglas y pruebas que demuestran el cambio.

## Principio de dato dudoso

Evaluar produce hallazgos y no modifica el dato. Una transformación normalizadora o derivación debe ser visible y trazable. Si el flujo necesita materializar un valor corregido, debe mostrar el original, el propuesto y el motivo, y aplicar la política de confirmación acordada. Este principio requiere revisar también entradas, importadores y guardado: mover únicamente condiciones de validación no elimina transformaciones existentes.

## Límites de esta revisión

No se invocó una base de datos ni se ejecutaron tests al redactar estos documentos. No se decide validez geotécnica entre fórmulas divergentes. Logueo queda fuera del rediseño. El registro de migración sólo puede declarar éxito con evidencia de implementación y pruebas concretas.


## Implementado en etapa 1

- RuleSpec desactivado por defecto; habilitación explícita de reglas existentes. No se añadió una obligación ni una regla nueva de negocio.
- Definiciones separadas de evaluadores; WindowRule conserva su API como fachada para preview y Excel.
- Tope GSI y dominio JRC ahora pertenecen a parámetros de definición. El cálculo derivado GSI mantiene su propio tope heredado: todavía requiere decisión y migración conjunta.
- Validación inicial del registro: IDs, nombres de evaluador, claves/tipos/finitud de parámetros, rangos, bandas, escala, scope y operaciones.
- Hash de reglas incluye los nuevos submódulos; mantiene la cache de proceso existente.

No implementado aún: persistencia de políticas editable, overrides por consumidor, resultados de cuatro estados ni migración de PLT/legacy. No confundir la etapa estructural con la arquitectura objetivo terminada.


## Implementado en etapa 2: agua

- Ocho reglas de condicion de agua integradas en el registro de evaluadores; textos y recomendaciones movidos junto a las definiciones, con proyecciones para interfaces heredadas.
- Los limites y listas descritos por mensajes de escala se generan de parametros; los valores estandar se derivan del catalogo de agua.
- Severidad efectiva de reglas de agua obtenida de la definicion por el mismo helper en servicio, catalogo y revision Excel. No cambia la severidad de ninguna regla existente.
- No se resolvio DEC_SENTINEL: se conserva parseo legacy (incluida conversion entera) como frontera explicita para no introducir cambios silenciosos.
- No se amplio scope: los ratings siguen sin ejecutarse en preview. Una futura homologacion requerira decidir que datos reportados/calculados debe transportar cada consumidor.


## Implementado en etapa 3: control estructural y voladura

- Seis reglas migradas, manteniendo scopes, severidades, casting y orden. Control se comprueba contra su catalogo; voladura combina una escala fisica y un catalogo discreto.
- Se preserva que 0/no dato no emite estas reglas y que 4 en voladura genera advertencia, no error de rango. Decimal 4.9 se convierte en 4 por compatibilidad; no es una aprobacion de esa normalizacion como politica futura.
- ReportRule concentra el contrato comun de reportes. El indice compuesto valida duplicados entre familias y alimenta las proyecciones del catalogo/severidad.
- Etiquetas de categoria de control/voladura derivadas de parametros, para no dejar limites repetidos en el texto del catalogo.
- Prueba de consumidor Excel mediante XLSX sintetico y diagnostico JSON, incluyendo severidad por definicion. No toca SQL ni datos reales.
- Persistencia/publicacion de politica, metadatos de otras familias y normalizacion canonica quedan pendientes. La mutacion de indice usada en tests no equivale a un mecanismo de edicion en caliente soportado.


## Implementado en etapa 4: catalogos estructurales y prueba UI

- Ocho reglas de catalogo de discontinuidades trasladadas a definiciones/evaluadores compartidos. Las relaciones y la geometria siguientes permanecen en su implementacion previa.
- Se preserva retorno total de TIPO -1 y la distincion entre centinela bruto y un entero resultante del casting de -1.5. No se considera resuelta DEC_SENTINEL ni se aplican correcciones automaticas.
- Alias J/JN declarado una vez y reflejado en evaluacion/textos; forma, JRC y rugosidad proyectan las etiquetas dependientes de parametros sin repetir sus valores en registry.py.
- La prueba UI usa la App construida real y respuestas del motor Python conservadas como fixture, con APIs interceptadas. Verifica alertas y respuestas obsoletas; no valida backend/SQL real ni todos los flujos de interfaz.
- Se mantiene pendiente la politica persistente, overrides por consumidor, resultados de cuatro estados y homologacion de las demas familias.


## Implementado en etapa 5: relaciones estructurales

- Nueve reglas numericas/dimensionales migradas; se conserva la cola de geometria sin migrar y su distancia sin redondeo.
- Constante de tolerancia de distancia en modulo neutral y proyeccion del diccionario legado; no se habilita edicion persistente ni se promete mutacion en caliente del export de compatibilidad.
- Contrato de reporte extendido para conservar explicaciones, formulas, ejemplos y tipo de mapeo, con pruebas contra el registro previo.
- Se mantienen conversiones/centinelas/redondeos/excepciones actuales; DEC_SENTINEL y distincion original/derivado continúan abiertas.
- Prueba UI ampliada a dos escenarios y guardas del modal de confirmacion. Nunca confirma un guardado y todas las APIs se interceptan; no es una prueba de SQL real.


## Implementado en etapa 6: geometria de estructuras

- Dos reglas geometricas Excel migradas con contexto padre explicito; no se amplia su operacion a preview/guardar/importacion.
- Se conserva el algoritmo sobre recta sin clamp, la comparacion estricta previa al redondeo y la condicion de distancia positiva para punto analitico.
- Tolerancia y metadatos dependientes proyectados desde fuente neutral. La regla ERR_COORD_ESTRUCTURA_DISCREPANCIA_CALCULO conserva ADVERTENCIA; no se infiere politica desde el prefijo ERR.
- Preparacion compartida de metricas; sin escritura de xyz ni ajuste automatico. Ausencia de contexto mantiene omision heredada; estados no_evaluable/no_aplica siguen pendientes.
- Catalogo probado en App real con APIs interceptadas; no se simulan alertas de preview para reglas que no pertenecen a ese consumidor.


## Implementado en etapa 7: RQD

- Seis reglas RQD de Excel con definiciones declarativas y evaluadores por porcentaje, escala discreta/continua y correspondencia por campania. Metadatos, categorias y recomendaciones se proyectan desde sus parametros.
- Se conserva campania 2021 discreta para 89, 76 siempre discreta y comportamiento continuo previo para el resto; no se homologa silenciosamente la interpolacion frontend/backend.
- No se amplian operaciones, obligatoriedades ni severidades. El catalogo UI presenta las reglas Excel sin activarlas en QA/QC.
- Pruebas previas de caracterizacion, XLSX sintetico, validacion de parametros y App real con APIs interceptadas; SQL prohibido en suite aislada. Persistencia, overrides, cuatro estados y semantica original/derivado siguen pendientes.


## Implementado en etapa 8: espaciamiento

- Diez reglas del reporte migradas a definiciones por edicion y evaluadores separados. Rangos, catalogos, bandas, precisiones y epsilon declarados; textos de limites/catalogo se derivan de esos parametros.
- Se preserva aceptacion del puntaje exacto o visual, la omision de puntaje cero bruto y las condiciones previas de entero/catalogo/promedio positivo. No se corrige silenciosamente la omision heredada de fraccionarios ni el centinela -1.
- Alcance Excel preservado; catalogo visible en UI sin activacion para QA/QC. Suite aislada sin SQL, caracterizacion previa y XLSX sintetico; navegador con APIs interceptadas.
- Tablas legadas en core/catalogs y formulas/presentacion fuera de estas diez entradas siguen pendientes de conciliacion. No se declara un SSOT global completo ni configuracion persistente por consumidor.


## Implementado en etapa 9: dureza/resistencia

- Siete reglas activas con politica declarada por edicion, catalogo ISRM core reutilizado y evaluadores separados. Continuidad UCS por campanias 2021/2022/2023 conservada; caida al discreto y redondeos existentes preservados.
- Dureza invalida sigue compartida por formulario/Excel; reglas de puntaje siguen solo Excel. Se verifica catalogo y QA/QC en App construida con APIs interceptadas, ademas de servicio y XLSX sintetico en suite sin SQL.
- Se conserva doble callback legacy de dureza 89 invalida fuera de campanias continuas; no se cambia la deduplicacion del consumidor. No se corrige en silencio esa semantica durante la migracion.
- WRN_RESISTENCIA_89_VALOR_ALEJADO sigue desactivada y pendiente: no se hallo emisor y no se inventa evaluacion ni se elimina/activa la entrada.
- Politica persistente, overrides por consumidor, cuatro estados y homologacion total con formulas frontend siguen pendientes.


## Implementado en etapa 10: DIP del talud y RMR reportado

- Tres reglas trasladadas a definiciones y comparaciones preparadas; rango/limite, precision y tratamiento de negativos explicitos. Textos de reglas y categorias derivados de sus parametros.
- Se preserva DIP redondeado, negativos permitidos, y RMR sin redondeo con centinela -1 omitido y condicion <= 0. Redaccion legacy de RMR conservada; no se modifica la semantica sin decision explicita.
- DIP conserva consumidores de ventana y Excel; RMR sigue solo Excel. Pruebas de caracterizacion previas, reporte sintetico y App construida con APIs interceptadas, sin SQL real.
- Persistencia/publicacion, overrides por consumidor, cuatro estados y demas familias permanecen pendientes.


## Implementado en etapa 11: litologia y UCS/Is50/K

- Cuatro reglas compartidas migradas: combinacion, unidad, relacion fisica y desviacion de K. Resolucion de contexto por proyecto preparada una vez y separada de los predicados/definiciones.
- Se reutilizan catalogos, aliases, overrides y factores K existentes del proyecto; defaults de resolucion antes dispersos se concentran en geology_policy.py. Sin formulas ejecutables en configuracion ni copias por regla de los catalogos.
- Se conservan omision sin litologia, requisitos de combinacion/K y redondeo; no se inventan estados o correcciones. La advertencia K sigue ADVERTENCIA y las cuatro mantienen consumidores actuales.
- Facadas de helpers/validador conservadas. Caracterizacion previa de ambos proyectos, XLSX sintetico, contexto unico, inmutabilidad y App construida con APIs interceptadas; sin SQL real.
- Normalizacion original/derivado, estados explicitos, configuracion persistente y homologacion de las demas familias continuan pendientes.


## Implementado en etapa 12: geometria local de celdas

- Cuatro reglas de coordenadas/segmento/cota/distancia migradas a definiciones/evaluadores; limites y tolerancias en fuente neutral y export legado proyectado.
- Segmento comparte predicado y umbral en ventana/Excel, conservando math.dist frente a sqrt, origen elegible frente a omitido, y campo/mensaje por consumidor. Las otras reglas siguen solo Excel.
- Se conserva orden respecto de duplicados y contexto de coordenadas padre/hija; no se migra todavia el estado entre filas.
- Caracterizacion previa mediante libros XLSX y respuestas completas, pruebas de parametros y App con APIs interceptadas. Metadatos representan limites fraccionarios sin truncar, preservando textos actuales por defecto.
- Configuracion persistente, overrides, estados de evaluacion y homologacion de preprocesados siguen pendientes.


## Implementado en etapa 13: estado de libro y DIP padre/hija

- Tres reglas exclusivas de Excel migradas. Referencias por libro en WorkbookRuleState; predicados independientes y parametros de precision/tolerancia declarados. Integracion conserva puntos de emision y gates de padre/hija/coordenadas validas.
- Se mantiene primera referencia, orden FROM/TO, distincion de codigos por mayusculas y comparacion de magnitudes de DIP sin redondeo. No se sustituye clave por distancia ni se cambia unicidad a codigo+campania.
- Formula descriptiva heredada de duplicados de coordenadas (0.05 m) no representa la igualdad por redondeo real; se conserva y queda marcada como deuda, sin inventar evaluacion. Paridad de migracion no certifica esa formula.
- Verificacion con libros previos y estado aislado, reporte sintetico y catalogo de App con APIs interceptadas, sin nuevas activaciones QA/QC ni SQL real.
- Se reportan casos pytest ejecutados, incluidos parametrizados, no miles de pruebas independientes. Persistencia, overrides, estados explicitos y demas familias continuan pendientes.


## Implementado en etapa 14: asociacion y obligatorios

- Dos IDs migrados; BoundaryRule conserva textos por consumidor y metadatos del catalogo. Asociacion permanece exclusiva de Excel y obligatorios compartido, sin nuevas activaciones ni campos exigidos.
- Fuente declarada comun con politicas por consumidor: lista explicita de ventana y plan por columnas presentes en Excel. Se conserva vacancia de ventana y excepciones de padre/hija/TIPO=-1/DIP de Excel, sin homologacion silenciosa.
- required_fields del catalogo se publica desde la politica evaluada; fields.REQUIRED queda como export de compatibilidad. Mensajes formateados y evaluacion siguen en backend.
- Asociacion sin padre conserva omision de fila incluso con incidencia desactivada; severidad declarada alimenta contadores de reporte. Cambios de severidad se prueban, no se activan en la configuracion actual.
- Caracterizacion previa por XLSX/ventana, tests de politica y App con APIs interceptadas. Homologacion, persistencia, overrides y estados explicitos quedan pendientes.


## Implementado en etapa 15: numero finito y presentacion tolerante

- Un ID generico migrado con un predicado y listas canonicas por consumidor. Se conservan diferencias de membresia/preparacion y omisiones de valores resueltos o centinelas; no se agregan alertas.
- Orden de claves Excel antes derivado de frozenset explicitado desde la captura previa. Contraste completo de libros y ventanas, con identicos miembros e incidencias del estado capturado.
- La prueba Chrome de UCS no numerico detecto caida por toFixed antes del preview. Formateador de presentacion conserva el dato crudo y permite recibir su alerta; no introduce otro motor de validacion ni corrige el modelo en silencio.
- Catalogo principal: todos sus IDs activos estan migrados; descriptores inactivos permanecen desactivados/pendientes. Esto no cierra PLT, controles locales, deudas anteriores ni configura persistencia/overrides/cuatro estados.
- Suite aislada sin SQL, App construida con APIs interceptadas y caso de regresion visible; sin guardado real, despliegue ni commit.


## Implementado en etapa 16: primer bloque de catalogos PLT

- Direccion de rotura y tipo de fractura backend usan definiciones/predicado del engine comun; ambos formatos Excel conservan diagnostico y normalizacion. Registro PLT separado, con metadatos proyectados y politica de severidad aplicada tambien al catalogo exportado.
- Las reglas existentes siguen activas explicitamente; la fabrica de nuevas reglas queda inactiva por defecto. Desactivar la incidencia no cambia clasificacion estadistica. Parametros y severidad comunes a ambos formatos, sin persistencia ni overrides nuevos.
- No se migra el QA/QC frontend PLT: su normalizacion de acentos difiere y queda contrastada como deuda explicita, sin homologacion silenciosa ni segundo motor generado.
- Captura previa de diagnosticos completos de ambos formatos; pruebas de parametros, severidad, activacion, catalogo exportado y clasificacion. Regresion cliente/interfaz con APIs interceptadas, sin SQL real, guardado, despliegue ni commit.


## Implementado en etapa 17: carga P y observacion condicional PLT

- Tres IDs backend migrados al engine comun: precaucion, verificacion y observacion vacia condicionada por carga. Umbrales declarados una sola vez; mensajes/categorias proyectados desde la misma politica. Predicados separados, sin formulas ejecutables en configuracion.
- Ambas revisiones Excel conservan ramas, preparacion de valores, obligatoriedad, orden y severidad. Clasificacion no depende de activacion: suprimir verificacion no suprime incidentalmente la observacion. Nuevas definiciones inactivas por defecto; las existentes mantienen su estado.
- Frontend PLT sigue pendiente: mismos umbrales, distinta severidad de verificacion y sin emisor condicional equivalente en pltQaQcRules. No se homologa ni se agrega obligatoriedad silenciosamente.
- Captura previa de 180 diagnosticos completos, pruebas de politica y regresion backend/interfaz. Fuerza positiva y redondeo observado permanecen locales; configuracion persistente, overrides y preview PLT remoto no implementados. Sin SQL real, despliegue ni commit.


## Implementado en etapa 18: rangos absolutos de coordenadas PLT

- Tres IDs backend de Este/Norte/Elevacion migrados: argumentos nombrados, limites declarados y predicado comun para Excel estandar/compacto. Fabrica inactiva por defecto; se preservan activaciones previas, preparacion, diagnosticos y orden.
- La elevacion incluye cero; textos de categoria heredados que dicen mayor que cero se conservan como deuda explicita. No se presenta paridad de migracion como correccion semantica.
- Las reglas frontend comparan contra la ventana de mapeo y tienen tolerancias/bandas relativas; no son equivalentes a los rangos absolutos migrados ni se marcan migradas.
- Captura previa de diagnosticos completos y pruebas de parametros, activacion, severidad y catalogo XLSX exportado. Regresion cliente/interfaz con APIs interceptadas, sin DB real ni guardado. Configuracion persistente, overrides y preview remoto PLT siguen pendientes. Sin despliegue ni commit.


## Implementado en etapa 19: dimensiones y fuerza positivas PLT

- Seis IDs backend migrados: D/L/W1/W2/W/P. Minimo comun declarado, textos parametrizados y predicado separado; nuevos descriptores inactivos por defecto. Ambas revisiones Excel conservan diagnosticos, orden y preparacion.
- W conserva gate de W1/W2 numericos, calculos posteriores y categoria heredada compartida con W1. Severidades distintas dentro de esa categoria requieren politica explicita; se documenta y prueba, sin inventar una etiqueta de catalogo ni cambiar agrupacion.
- Se conserva comparacion legacy de positividad; no se confunde con finitud del dato. Frontend omite entradas no evaluables/centinela -1 y usa W derivado, diferencias pendientes de homologacion.
- Captura previa de diagnosticos completos; pruebas de parametros, activacion, severidad, categoria y XLSX exportado. Regresion cliente/interfaz con APIs interceptadas. Sin DB real, guardado, despliegue ni commit; persistencia/overrides/preview remoto PLT siguen pendientes.


## Implementado en etapa 20: relaciones dimensionales y advertencia geometrica PLT

- Cuatro IDs backend migrados: promedio W, marcas de validez de longitud/ancho y advertencia geometrica. Funciones de calculo/comparacion separadas de definiciones; fraction/precisiones declaradas. Nuevas reglas inactivas por defecto, activacion previa preservada.
- Tolerancia default del reporte concentrada en una constante, conservando overrides por llamada y uso legacy por otras formulas. No se presenta como persistencia ni configuracion independiente por regla.
- Ambos Excel conservan W efectivo, gates por medidas disponibles, marcas normalizadas y fallback NO. El texto 0.5D de longitud permanece como deuda descriptiva frente al predicado real L<D; no se corrige silenciosamente.
- Frontend usa promedio no redondeado, exige dimensiones positivas e ignora W ingresado/marcas para esta advertencia. Diferencias caracterizadas y pendientes de homologacion; no se activa nuevo QA/QC.
- Captura previa de diagnosticos completos, pruebas de parametros/activacion/severidad/defaults y regresion cliente/interfaz. Sin SQL real, guardado, despliegue ni commit; persistencia, overrides y preview remoto PLT siguen pendientes.


## Implementado en etapa 21: De, F, Is e Is(50) PLT

- Cuatro IDs backend migrados: calculadores Python explicitos separados de definiciones, con precision, tolerancia De y referencia/exponente F declarados. Textos proyectados y fabricas inactivas por defecto; activaciones existentes preservadas.
- FormulaValue distingue comparacion/valor mostrado: De sin redondear frente a otras formulas ya redondeadas. Se conservan tolerancia contextual de reporte y cadena de valores efectivos/fallbacks, sin sustitucion silenciosa al emitir o desactivar incidencias.
- Gates legacy preservados incluso con productos/datos negativos; migracion no equivale a certificacion fisica ni politica de finitud. Frontend De usa _raw_de, dimensiones positivas/W derivado y advertencia, diferencias explicitas pendientes de homologacion.
- Captura previa de diagnosticos completos, pruebas de parametros/precision/activacion/severidad, XLSX exportado y regresion cliente/interfaz con APIs interceptadas. Sin SQL real, guardado, despliegue ni commit; persistencia/overrides/preview remoto PLT siguen pendientes.


## Implementado en etapa 22: K, UCS y bandas ISRM PLT

- Cuatro IDs backend migrados: rango K, coherencia K, UCS y clasificacion ISRM. Rango/precision/bandas declarados y predicados separados; fabricas inactivas por defecto, activaciones previas preservadas.
- K esperado sigue siendo contexto del resolver geologico existente. Estandar valida/usa K ingresado; compacto usa K del catalogo y no ejecuta las reglas K. Diferencia caracterizada en ambos proyectos, sin homologacion ni nueva columna.
- Tabla ISRM y helper previos conservados como alias/fachada; fallback terminal deriva de la ultima banda. Se preserva omision de clase bajo el minimo y comportamiento no finito, marcados como deuda y sin nuevas alertas/correcciones.
- Captura previa de diagnosticos de Ferrobamba/Chalco y pruebas de parametros, activacion, severidad, cadena, fuentes K y XLSX exportado. Frontend K local sigue pendiente; regresion con APIs interceptadas, sin SQL real/guardado/despliegue/commit. Persistencia/overrides/preview remoto PLT pendientes.


## Implementado en etapa 23: identidad de muestra PLT

- Dos IDs backend migrados: letra y coherencia de codigo. Lista permitida/textos declarados, comparacion de codigo y helpers compartidos; fachadas compatibles. La letra conserva ADVERTENCIA aunque su ID tenga prefijo ERR.
- Inferencia compacta ABCDEF y validacion ABCD se mantienen distintas; herencia/gates/agrupacion no cambian al desactivar incidencias. Cambiar lista no promete modificar automaticamente parser ni reglas de grupo pendientes.
- Descriptor WRN homonimo sin emisor localizado queda pendiente y fuera del conteo migrado; no se inventa ni activa. Frontend conserva severidad critica y concatenacion mas estricta, diferencias explicitadas.
- Captura previa de diagnosticos/helper probes, pruebas de parametros/activacion/severidad y XLSX exportado; regresion cliente/interfaz con APIs interceptadas. Sin SQL real, guardado, despliegue ni commit; persistencia/overrides/preview remoto PLT pendientes.


## Implementado en etapa 24: cantidad, orden y duplicados de muestra PLT

- Cuatro IDs backend migrados: secuencia, incompleta, excedente y duplicado. Secuencia/cantidad/textos derivados de la lista backend de letras; se exige coherencia de configuracion de la familia. Nuevas definiciones inactivas por defecto, defaults anteriores conservados.
- Puente de emision grupal compartido aplica activacion y severidad, con contadores ALERTA/ADVERTENCIA/VACIO correctos. Estado/clasificacion y conjunto de muestras observadas no cambian al desactivar una incidencia.
- Agrupacion por fecha/celda en estandar y celda heredada en compacto conservadas. Prioridad de formula, deteccion de coordenadas y preprocesado permanecen en adaptadores; no se declaran migrados por proximidad.
- Frontend usa unicidad de letras validas y cantidad critica, sin separar fechas ni prioridad de formula. Diferencias caracterizadas y pendientes de homologacion, sin ampliar obligatorios.
- Captura previa de diagnosticos completos, permutaciones ABCD y pruebas de configuracion/activacion/severidad/contadores/estado/XLSX. Regresion cliente/interfaz con APIs interceptadas, sin SQL real/guardado/despliegue/commit; persistencia/overrides/preview remoto PLT pendientes.


## Implementado en etapa 25: integridad grupal de coordenadas/formulas PLT

- Dos IDs backend migrados: precision de coordenadas y marcadores/campos de formula declarados; predicados/helpers compartidos y puente de emision de etapa 24. Fabricas inactivas por defecto, activaciones anteriores conservadas.
- Formula conserva propagacion a todas las filas, estado anomalo y prioridad sobre secuencia aunque se desactive su incidencia. Texto de catalogo y texto emitido se declaran separados preservando ambos; adjetivo criticos queda como deuda literal.
- Coordenadas conservan round de Python y agrupacion por adaptador; frontend conserva toFixed/normalizacion propios. Empates decimales que divergen se capturan y prueban, sin homologacion silenciosa ni correccion del dato.
- Captura previa de diagnosticos, pruebas de parametros/activacion/severidad/contadores/prioridad y XLSX exportado; regresion cliente/interfaz con APIs interceptadas. Sin SQL real/guardado/despliegue/commit; persistencia/overrides/preview remoto PLT pendientes.


## Implementado en etapa 26: campania y formato de fecha PLT estandar

- Dos IDs backend migrados, solo estandar. Limites de campania declarados y textos proyectados; parser legacy extraido con fachada/mapa compatibles. Nuevas definiciones inactivas por defecto, sin agregar emisores compactos/frontend.
- Deltas intencionales documentados y probados sobre captura previa inalterada: texto 2035 corregido al limite real 2050, e infinitos pasan de OverflowError a incidencia existente con valor crudo visible. No se cambia rango aceptado ni se corrige el dato para aprobarlo.
- Parsing, truncamiento de campania y agrupacion conservados. Descriptores de fecha futura/tipo de ensayo sin emisor localizado siguen pendientes; no se activan reglas ni nuevos obligatorios.
- Pruebas de diagnosticos/probes/excepciones previas, parametros/activacion/severidad/catalogo XLSX y regresion cliente/interfaz existente con APIs interceptadas. Sin SQL real/guardado/despliegue/commit; persistencia/overrides/preview remoto PLT pendientes.


## Implementado en etapa 27: nivel PLT estandar

- Dos IDs backend migrados: no numerico y maximo. Limite y longitud de extremos de rango declarados; regex/comparacion en funciones, sin activar nuevos consumidores. Fabricas inactivas por defecto y activaciones previas preservadas.
- Decimales y rangos textuales siguen admitidos; los extremos no pasan por maximo escalar. Se corrige solo el mensaje que afirmaba exigir entero, con delta esperado explicito sobre captura previa inalterada.
- Rama negativa emite un ID inexistente frente al descriptor RANGO. Se conserva como defecto pendiente, sin enlazarlo/activar una alerta ausente ni marcar ese descriptor migrado. Politica de no finitos y JSON estricto tampoco se declara resuelta.
- Pruebas de diagnosticos, parametros, activacion/severidad, ausencia de nuevos emisores, catalogo XLSX y regresion cliente/interfaz existente con APIs interceptadas. Sin SQL real/guardado/despliegue/commit; persistencia/overrides/preview remoto PLT pendientes.


## Implementado en etapa 28: litologia PLT

- Cinco IDs backend migrados: pertenencia Lito1/2/3, combinacion y coherencia de tipo. Contexto inmutable preparado una vez por invocacion; catalogos por proyecto reutilizados, sin copias por regla. Tipo solo estandar, resto ambos Excel.
- Resolver/normalizacion extraidos con fachadas, conservando primer match, comodines y fallbacks; no se homologa contra resolver frontend ni se estrecha pertenencia amplia. K/UCS siguen recibiendo el contrato previo. Politica intrusiva suplementaria/texto separados de predicados/configuracion.
- Categoria compartida Lito1/2/3 conserva restriccion de severidad coherente para exportacion; caso mixto rechazado explicitamente y documentado. Descriptor de catalogo de tipos sin emisor localizado sigue pendiente, sin nuevas activaciones/obligatorios.
- Captura previa de diagnosticos/probes de catalogos y normalizacion, pruebas de parametros/activacion/severidad/XLSX y regresion cliente/interfaz con APIs interceptadas. Sin SQL real/guardado/despliegue/commit; persistencia/overrides/preview remoto PLT pendientes.


## Implementado en etapa 29: obligatorios PLT

- Un ID backend con planes canonicos por campo, flags por formato y nombres de detectores/condiciones controlados; predicados y preparacion de dependencias separados de la definicion. Fabrica inactiva por defecto, activacion existente preservada. Detalles/evidencia en etapa 29 del registro de migracion.
- Datos originales y cadena efectiva W/De/F/Is/Is50/K/UCS conservados. Contexto de tipo/K preparado antes de cualquier obligatorio; compacto mantiene su parser/herencia y K esperado, estandar su K ingresado/fallback. No se homologa frontend ni se altera el dato para aprobarlo.
- Emision legacy preservada en orden y etiquetas; pasada complementaria cubre condiciones configuradas fuera de gates previos. Desactivar un requisito no desactiva preparacion ni controles independientes. La configuracion no contiene codigo ejecutable ni copias de formulas.
- No hay nuevos obligatorios activos. Campo opcional demostrado con configuracion temporal solo en prueba; observaciones por P alto sigue siendo regla independiente. Metricas nominales y deuda de vacio/no numerico se conservan explicitamente.
- Lista local frontend y diferencias de sentinels/campos siguen pendientes. Backend permite required por formato soportado; severidad por ID, sin overrides Excel/QA, persistencia editable ni publicacion caliente. Captura previa, pruebas de compatibilidad/configuracion/XLSX y regresion cliente/UI con APIs interceptadas; sin SQL real, guardado, despliegue ni commit.


## Implementado en etapa 30: catalogos PLT en QA/QC remoto

- Direccion/fractura de interfaz enlazan a las definiciones y predicado Python ya usados por Excel. Se retiran sus emisores/listas de validacion locales. Identidades/textos publicos de UI se declaran junto a la familia; opciones y severidad salen de la misma definicion, sin cambiar politicas activas ni obligatorios.
- Endpoint de solo evaluacion/metadatos con cobertura parcial explicita, revision/version/cantidad, autenticacion existente y contratos acotados. No devuelve can_save para todos los ensayos. Operaciones PLT explicitas, sin extender operaciones por defecto de reglas de ventanas.
- Normalizacion por frontera conservada: UI trim ECMAScript/upper, Excel normalizador anterior; no se quitan acentos ni se convierten sentinels globalmente. Captura previa inalterada y probes de espacios evitan ampliar aceptacion por el strip de Python.
- Hook/App/modal consumen hallazgos, invalidan al editar, descartan respuestas tardias y bloquean confirmacion ante error o revision incompleta. Prevalidacion fresca antes de guardar, comprobacion de borradores/deltas y nuevo chequeo antes del POST PLT. No hay fallback local con otra logica.
- Esta integracion no es guardado atomico ni validacion exhaustiva del endpoint SQL: peticiones directas a persistencia, carreras durante escrituras reales y autenticacion real no se certifican. Opciones de selectores siguen locales (incluida ausencia de N/A en selector); GET de catalogo aun no alimenta esos widgets ni la vista de catalogo.
- Pruebas de compatibilidad/UI, parametros compartidos en ambos XLSX y preview, contratos API/cliente, races y Chrome con fallo de red/recuperacion/rechazo fresco antes de SQL. Detalles y conteos en etapa 30 del registro. Sin base real, guardado real, despliegue ni commit; persistencia editable, overrides de severidad y restantes reglas PLT siguen pendientes.


## Implementado en etapa 31: selectores PLT desde el catalogo backend

- Direccion/fractura del grid leen allowed del GET de etapa 30. Se retiran constantes locales de opciones y se conservan los esquemas de claves/etiquetas usados por import/export. Sin otra lista admitida ni fallback TS; no cambia la politica de validacion.
- Carga con contratos, invalidacion por base URL/intento, cancelacion, errores y reintento explicito. Sin metadata esos selectores no abren; otras columnas siguen editables y el dato original permanece visible. Valor actual fuera de opciones se muestra deshabilitado, sin corregirlo al abrir/cancelar.
- N/A pasa a ser seleccionable por estar ya admitido en backend/UI; no se agrega una opcion al motor ni un requisito nuevo. El conteo migrado permanece igual: se completa un consumidor de reglas ya enlazadas, sin contar funciones de transporte como reglas.
- Pruebas de cliente/metadata, fixture contrastado con Python y App Chrome con carga retenida, fallo/reintento, opciones remotas y preservacion del original. La opcion adicional del escenario existe solo en mock. No se verifica servidor/SQL real ni se promete hot reload o atomicidad entre versiones de opciones/preview.
- Sin cambios de politica backend, DB real, guardado real, despliegue ni commit. Otras reglas/obligatorios PLT locales y persistencia/publicacion siguen pendientes; comandos/resultados y limitaciones en etapa 31 del registro.


## Implementado en etapa 32: positividad PLT remota

- Dos IDs frontend enlazan a los minimos/predicado Python ya usados por Excel, con bindings explicitos para D/L/W1/W2/P. No se agrega W reportado al frontend ni se activa obligatoriedad nueva. Instancias existentes preservadas, fabrica inactiva por defecto y scope/operaciones ampliados solo a los codigos enlazados.
- Preparacion numerica JS previa extraida para reutilizarla en QA local/proyeccion. Backend recibe numero finito o null y texto de presentacion preparado, evalua el numero con la misma definicion y conserva los mensajes anteriores. Sentinels/None/invalidos no se homologan con Excel; no se transforma el registro original.
- Servicio parcial autenticado con cobertura/correlacion/version, hook reactivo, modal y prevalidacion fresca de ambas familias en paralelo. Sin fallback local ni aprobacion global can_save; no se modifica el endpoint de persistencia ni se promete guardado atomico o validacion contra SQL real.
- Se preservan constraints visuales mas estrictos del grid (0.1 en dimensiones y 0.01 en P), controles sin ID y reglas de carga locales. El conteo exitoso de IDs no certifica esas otras capas ni resuelve la divergencia de severidad de P alto.
- Captura previa inalterada, pruebas por campo con ambos XLSX y preview, contratos, races y App Chrome con rechazos frescos de catalogo/positividad por separado. Comandos/resultados y limites en etapa 32 del registro. Sin base real, guardado real, despliegue ni commit.


## Implementado en etapa 33: carga PLT y excepciones de severidad

- Precaucion/verificacion de carga UI leen limites y predicado ya usados por Excel; emisores/metadatos locales retirados. La preparacion numerica previa se conserva; observacion obligatoria no se migra ni se activa en otro consumidor.
- ConsumerRule declara excepciones de severidad por operacion. La verificacion mantiene critica en Excel y advertencia en UI como antes, expresado en una sola definicion con override explicito. Selector comun aplicado a preview, diagnostico Excel y categoria exportada; contratos rechazan overrides invalidos o en familias aun no integradas.
- Capacidad limitada a plt_load, con fabrica inactiva por defecto. No implica overrides de parametros, politica persistente, editor ni cambio sin despliegue. Reglas que no usan esa capacidad conservan su severidad anterior.
- Hook/modal/guardado consumen carga remota junto con catalogos y positivos. Una advertencia actual no bloquea por si misma; revision fallida/pendiente no equivale a aprobacion. Prevalidacion fresca, no certificacion del endpoint SQL ni de transaccion atomica.
- Siguen fuera los avisos de grid P>55/60 y observacion obligatoria local P>60. Cambiar LOAD_LIMITS todavia no actualiza esas otras capas. No se declara SSOT completo ni se decide otra severidad de negocio.
- Captura previa inalterada, parametros compartidos en XLSX/preview, severidad por operacion y catalogo exportado, pruebas de contratos/races y App construida con advertencias no bloqueantes/fallos/reintentos. Comandos y resultados en etapa 33 del registro. Sin base real, guardado real, despliegue ni commit.


## Implementado en etapa 34: Observaciones condicionales PLT

- La condicion de comentario usa la regla/umbral backend existente y deja de comparar contra 60 en mandatoryRules.ts. Se preservan la lista general, el detector de vacio UI, mensaje, foco, ID generico y severidad VACIO; la cobertura identifica la regla concreta para no aprobar todos los obligatorios.
- Bandera de vacio preparada y estrictamente requerida en API. No se homologa vacancia con Excel ni se certifica la futura peticion de persistencia. El cambio de comentario invalida la revision sin necesitar cambiar P.
- Emision Excel separada de la rama exclusiva de carga alta: admite su propio umbral configurado. Capturas completas conservan el comportamiento por defecto; limites menores/mayores se prueban temporalmente en ambos Excel/UI, sin activar un nuevo requisito vigente.
- Modal cuenta VACIO remoto y conserva esa etiqueta; no duplica la emision local ni la convierte en critica. App verifica borrado/correccion y prevalidacion fresca antes de SQL, con APIs interceptadas.
- La condicion completa un consumidor de un ID backend ya migrado; no aumenta el conteo de IDs por el alias generico. Otros obligatorios, avisos de grid y politica persistente/publicada siguen pendientes. Evidencia y resultados en etapa 34 del registro; sin base real, guardado real, despliegue ni commit.


## Implementado en etapa 35: identidad PLT remota

- Letra/codigo UI enlazan a sus definiciones/predicados Python existentes. Allowed es comun; comparacion compatible de Excel y strict de UI se declaran por operacion, seleccionando funciones conocidas. Se conserva severidad de letra advertencia Excel/critica UI mediante excepcion explicita.
- No se normalizan separadores/acento para homologar fronteras, ni se alteran extraccion ABCDEF, gates de Excel, obligatorios o grupos. Nuevas definiciones siguen inactivas por defecto; descriptor WRN sin emisor no se activa.
- Transporte autenticado/contratos/races, App/modal y prevalidacion fresca integrados; no cambia endpoint de persistencia ni se promete atomicidad o SQL real.
- Deuda destacada: applyPltFormulas y grid regeneran codigo antes del QA/QC; esta migracion valida el estado recibido por el evaluador, no garantiza conservar/validar el codigo original. Prueba de caracterizacion no constituye aprobacion de la correccion silenciosa. Selector/grupos y otras listas ABCD siguen locales.
- Captura previa inalterada, pruebas de politica/evaluacion/XLSX y App construida con muestra invalida/correccion/fallo/rechazo fresco. Alcance de mocks y limites en etapa 35 del registro; sin base real, guardado real, despliegue ni commit.

## Implementado en etapa 36: grupos de muestras PLT

- Duplicado y orden UI consumen definiciones/predicados Python existentes. Cantidad/composicion tiene definicion propia frontend-only porque exige pertenencia canonica ademas del conteo; no se activa ni registra como nueva regla Excel.
- Secuencia derivada de la fuente de letras comun, con coherencia validada. Se conservan agrupacion UI sin fecha, normalizacion JS, orden de emisiones y gates; Excel mantiene sus adaptadores. Compartir predicados no homologa contextos distintos.
- Clasificacion independiente de activar la emision: desactivar cantidad no habilita orden en un grupo invalido. Politica declarada y logica Python separadas; no editor, persistencia ni hot reload.
- Endpoint de identidad existente agrega grupos y cobertura conjunta, sin nueva peticion/hook. Contrato estricto de contexto, validacion parcial y barrera fresca previa; no certificacion del endpoint SQL ni atomicidad.
- Captura previa, comparaciones de parametros con ambos Excel y App Chrome cubren duplicado/cantidad, orden no bloqueante, correccion y rechazo fresco. Resultados y comandos en etapa 36 del registro.
- Selector/generacion ABCD, regeneracion silenciosa previa de codigo y restantes controles locales siguen pendientes. Sin base real, guardado real, despliegue ni commit.

## Implementado en etapa 37: coordenadas PLT duplicadas

- ID local enlazado al predicado/definicion backend de duplicados. Precision comun para ambos Excel y UI; comparacion y agrupacion especificas de consumidor conservadas. No se cambian coordenadas ni se unifican round Python y toFixed JS.
- Preparacion UI solo entrega numeros finitos/null y textos originales; redondeo, agrupacion y emision viven en backend. Se preservan primer registro, orden de alertas y foco en Este.
- El lote existente de identidad/grupos incorpora coordenadas con contexto requerido y cobertura ampliada, sin otra peticion/hook. Cambiar coordenada o texto invalida la revision; modal y prevalidacion fresca reciben hallazgos remotos.
- Captura previa inalterada, precision temporal probada en preview/ambos Excel, contratos/races y App Chrome con duplicado, correccion y rechazo fresco. Resultados/comandos en etapa 37 del registro.
- No editor/persistencia de politica ni aprobacion global/SQL atomico. Otros rangos/controles locales y deuda de regeneracion del codigo siguen pendientes. Sin base real, guardado real, despliegue ni commit.

## Implementado en etapa 38: PLT frente a cabecera de Mapeo

- Rangos FROM-TO y bandas de elevacion dejan de evaluarse localmente. Definiciones/parametros centrales y funciones Python separadas; controles existentes frontend-only, sin activacion en Excel ni nueva obligatoriedad.
- Contexto de cabecera requerido o null explicito en el lote de muestras existente. La clave reactiva incluye extremos/celda y descarta respuestas de una cabecera anterior; App entrega la misma fuente de cabecera que utilizaba QA local, tambien antes del guardado.
- Se conservan gates de extremos faltantes/cero, pertenencia permisiva de celdas vacias, redondeo previo de distancia y prioridades critica/advertencia independientes de activar su emision. Bandas incoherentes se rechazan; mensajes muestran los umbrales configurados con sus decimales.
- Captura previa inalterada, pruebas de parametros/contratos/endpoint/races y App construida con errores, advertencias no bloqueantes, correcciones y rechazo fresco. Comandos/resultados en etapa 38 del registro.
- No relacion SQL certificada ni snapshot atomico de cabeceras cacheadas/persistencia. Persisten litologia, K, geometria/diametro, controles sin ID y deuda del codigo original. Sin base real, guardado real, despliegue ni commit.
