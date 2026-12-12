# Registro de migración del motor de reglas de Mapeo

Rama: `refactor/ssot-reglas-mapeo`.

Este registro sigue cada ID de los catálogos auditados y conserva separados los controles sin ID y los campos obligatorios. Un ID inventariado no demuestra que su lógica se haya migrado ni probado. Las correspondencias frontend/backend no se cuentan como equivalencias de resultados. La auditoría de origen está fuera del repositorio de Mapeo, en `GEMA/docs/auditoria/`; las referencias de línea corresponden a esa revisión previa y pueden desplazarse al implementar.

## Estados y criterio de éxito

- **Pendiente:** existe en inventario; no migrada al nuevo motor.
- **En migración, pendiente de pruebas:** se está adaptando la definición/evaluación; no se declara exitosa.
- **Migrada y verificada:** debe registrar implementación, consumidores integrados, comando de prueba, resultado y casos cubiertos. Debe preservarse el comportamiento aprobado o enlazarse la decisión de cambio.
- **Decisión pendiente:** discrepancia de semántica o política que impide seleccionar una conducta sin aprobación.
- **Retirada con aprobación:** sólo con decisión explícita y trazable; no por ausencia de emisor.

Toda regla nueva y nueva obligatoriedad permanece desactivada hasta confirmación. Migrar una regla existente no autoriza cambiar silenciosamente su severidad, bloqueo, límites o transformación de datos. La aplicación actual puede conservar temporalmente conductas heredadas; el registro debe decirlo.

## Conciliación inicial

Comando PowerShell ejecutado desde `GEMA` para contar las fuentes del inventario, sin importar la aplicación:

```powershell
$names = @('registro_evaluacion.csv','ventanas_30_reglas.csv','plt_backend_evaluacion.csv','plt_correspondencia.csv')
foreach ($name in $names) {
  $rows = @(Import-Csv -LiteralPath "docs/auditoria/data/$name")
  "${name}: $($rows.Count)"
}
```

Salida: registro general 77; extensiones de ventana 30; PLT backend 49; QA/QC PLT frontend 20. Total de entradas de catálogos 176. Estos números no incluyen todas las restricciones sin ID y no representan 176 conceptos de negocio independientes.

Comando para conciliar la tabla documental:

```powershell
$p = 'Mapeo/GEMA-Mapeo/Sistema/docs/ssot-reglas/registro-migracion.md'
$rows = @(Get-Content -LiteralPath $p | Where-Object { $_ -match '^\| `(ERR_|WRN_|GEOM_|PLT_|LARGO_|ALTURA_|DIP_|DIPDIR_|AZ_|FASE_|NIVEL_|N_ESTRUCTURAS_|RUGOSIDAD_|GSI_|DISTANCIA_|ABERTURA_|ESPESOR_|ESPACIAMIENTO_|FECHA_|JRC_)' })
$rows.Count
```

## Reglas por ID

En la tabla, la columna de pruebas identifica evidencia de migración, no pruebas históricas de la implementación anterior.


### Registro general

| ID | Fuente auditada | Estado | Implementación nueva / consumidores | Pruebas y resultado |
|---|---|---|---|---|
| `ERR_DIP_TALUD_RANGO` | Mapeo/GEMA-Mapeo/Sistema/backend/app/validation/registry.py:365 | Migrada y verificada (etapa 10) | `definitions/header_checks.py:8` + `evaluators/header_checks.py`; preview/guardar/import/Excel; alcance previo | 780 casos previos; bloque 805 pasan; suite aislada 8951 pasan; cliente/UI 16 pasan; build OK |
| `ERR_AGUA_76_CODIGO_INVALIDO` | Mapeo/GEMA-Mapeo/Sistema/backend/app/validation/registry.py:373 | Migrada y verificada (etapa 2) | `definitions/water.py` + `evaluators/water.py`; metadatos/RBAC proyectados al registry; scope original preservado | `test_water_rules.py`: comparacion con 263 escenarios previos y mensajes admin/publico; suite aislada: 423 pasan; cliente: 7 pasan |
| `ERR_AGUA_89_CODIGO_INVALIDO` | Mapeo/GEMA-Mapeo/Sistema/backend/app/validation/registry.py:379 | Migrada y verificada (etapa 2) | `definitions/water.py` + `evaluators/water.py`; metadatos/RBAC proyectados al registry; scope original preservado | `test_water_rules.py`: comparacion con 263 escenarios previos y mensajes admin/publico; suite aislada: 423 pasan; cliente: 7 pasan |
| `ERR_AGUA_76_LIMITE_EXCEDIDO` | Mapeo/GEMA-Mapeo/Sistema/backend/app/validation/registry.py:385 | Migrada y verificada (etapa 2) | `definitions/water.py` + `evaluators/water.py`; metadatos/RBAC proyectados al registry; scope original preservado | `test_water_rules.py`: comparacion con 263 escenarios previos y mensajes admin/publico; suite aislada: 423 pasan; cliente: 7 pasan |
| `ERR_AGUA_89_LIMITE_EXCEDIDO` | Mapeo/GEMA-Mapeo/Sistema/backend/app/validation/registry.py:391 | Migrada y verificada (etapa 2) | `definitions/water.py` + `evaluators/water.py`; metadatos/RBAC proyectados al registry; scope original preservado | `test_water_rules.py`: comparacion con 263 escenarios previos y mensajes admin/publico; suite aislada: 423 pasan; cliente: 7 pasan |
| `ERR_AGUA_76_INCONGRUENTE` | Mapeo/GEMA-Mapeo/Sistema/backend/app/validation/registry.py:397 | Migrada y verificada (etapa 2) | `definitions/water.py` + `evaluators/water.py`; metadatos/RBAC proyectados al registry; scope original preservado | `test_water_rules.py`: comparacion con 263 escenarios previos y mensajes admin/publico; suite aislada: 423 pasan; cliente: 7 pasan |
| `ERR_AGUA_89_INCONGRUENTE` | Mapeo/GEMA-Mapeo/Sistema/backend/app/validation/registry.py:403 | Migrada y verificada (etapa 2) | `definitions/water.py` + `evaluators/water.py`; metadatos/RBAC proyectados al registry; scope original preservado | `test_water_rules.py`: comparacion con 263 escenarios previos y mensajes admin/publico; suite aislada: 423 pasan; cliente: 7 pasan |
| `WRN_AGUA_76_VALOR_MEDIO` | Mapeo/GEMA-Mapeo/Sistema/backend/app/validation/registry.py:409 | Migrada y verificada (etapa 2) | `definitions/water.py` + `evaluators/water.py`; metadatos/RBAC proyectados al registry; scope original preservado | `test_water_rules.py`: comparacion con 263 escenarios previos y mensajes admin/publico; suite aislada: 423 pasan; cliente: 7 pasan |
| `WRN_AGUA_89_VALOR_MEDIO` | Mapeo/GEMA-Mapeo/Sistema/backend/app/validation/registry.py:415 | Migrada y verificada (etapa 2) | `definitions/water.py` + `evaluators/water.py`; metadatos/RBAC proyectados al registry; scope original preservado | `test_water_rules.py`: comparacion con 263 escenarios previos y mensajes admin/publico; suite aislada: 423 pasan; cliente: 7 pasan |
| `ERR_DUREZA_76_INVALIDA` | Mapeo/GEMA-Mapeo/Sistema/backend/app/validation/registry.py:423 | Migrada y verificada (etapa 9) | `definitions/resistance.py:44` + `evaluators/resistance.py`; preview/guardar/import/Excel; alcance previo | 1524 casos previos; bloque 1553 pasan; suite aislada 8146 pasan; cliente/UI 14 pasan; build OK |
| `ERR_DUREZA_89_INVALIDA` | Mapeo/GEMA-Mapeo/Sistema/backend/app/validation/registry.py:429 | Migrada y verificada (etapa 9) | `definitions/resistance.py:45` + `evaluators/resistance.py`; preview/guardar/import/Excel; alcance previo | 1524 casos previos; bloque 1553 pasan; suite aislada 8146 pasan; cliente/UI 14 pasan; build OK |
| `ERR_RESISTENCIA_76_LIMITE_EXCEDIDO` | Mapeo/GEMA-Mapeo/Sistema/backend/app/validation/registry.py:435 | Migrada y verificada (etapa 9) | `definitions/resistance.py:46` + `evaluators/resistance.py`; Excel; alcance previo | 1524 casos previos; bloque 1553 pasan; suite aislada 8146 pasan; cliente/UI 14 pasan; build OK |
| `ERR_RESISTENCIA_89_LIMITE_EXCEDIDO` | Mapeo/GEMA-Mapeo/Sistema/backend/app/validation/registry.py:441 | Migrada y verificada (etapa 9) | `definitions/resistance.py:47` + `evaluators/resistance.py`; Excel; alcance previo | 1524 casos previos; bloque 1553 pasan; suite aislada 8146 pasan; cliente/UI 14 pasan; build OK |
| `ERR_RESISTENCIA_76_INCONGRUENTE` | Mapeo/GEMA-Mapeo/Sistema/backend/app/validation/registry.py:447 | Migrada y verificada (etapa 9) | `definitions/resistance.py:48` + `evaluators/resistance.py`; Excel; alcance previo | 1524 casos previos; bloque 1553 pasan; suite aislada 8146 pasan; cliente/UI 14 pasan; build OK |
| `ERR_RESISTENCIA_89_INCONGRUENTE` | Mapeo/GEMA-Mapeo/Sistema/backend/app/validation/registry.py:453 | Migrada y verificada (etapa 9) | `definitions/resistance.py:49` + `evaluators/resistance.py`; Excel; alcance previo | 1524 casos previos; bloque 1553 pasan; suite aislada 8146 pasan; cliente/UI 14 pasan; build OK |
| `WRN_RESISTENCIA_76_VALOR_ALEJADO` | Mapeo/GEMA-Mapeo/Sistema/backend/app/validation/registry.py:459 | Migrada y verificada (etapa 9) | `definitions/resistance.py:50` + `evaluators/resistance.py`; Excel; alcance previo | 1524 casos previos; bloque 1553 pasan; suite aislada 8146 pasan; cliente/UI 14 pasan; build OK |
| `WRN_RESISTENCIA_89_VALOR_ALEJADO` | Mapeo/GEMA-Mapeo/Sistema/backend/app/validation/registry.py:465 | Pendiente | Pendiente de registrar | No ejecutadas para esta migración |
| `ERR_CONTROL_ESTRUCTURAL_76_FUERA_LIMITES` | Mapeo/GEMA-Mapeo/Sistema/backend/app/validation/registry.py:473 | Migrada y verificada (etapa 3) | `definitions/control_blast.py:38` + `evaluators/catalogs.py`; preview/guardar/importacion/Excel | `test_control_blast_rules.py`: 167 pasan; suite aislada: 590 pasan; cliente: 7 pasan |
| `ERR_CONTROL_ESTRUCTURAL_89_FUERA_LIMITES` | Mapeo/GEMA-Mapeo/Sistema/backend/app/validation/registry.py:479 | Migrada y verificada (etapa 3) | `definitions/control_blast.py:39` + `evaluators/catalogs.py`; preview/guardar/importacion/Excel | `test_control_blast_rules.py`: 167 pasan; suite aislada: 590 pasan; cliente: 7 pasan |
| `ERR_EFECTOS_VOLADURA_76_EXCEDE_ESCALA` | Mapeo/GEMA-Mapeo/Sistema/backend/app/validation/registry.py:487 | Migrada y verificada (etapa 3) | `definitions/control_blast.py:40` + `evaluators/catalogs.py`; preview/guardar/importacion/Excel | `test_control_blast_rules.py`: 167 pasan; suite aislada: 590 pasan; cliente: 7 pasan |
| `ERR_EFECTOS_VOLADURA_89_EXCEDE_ESCALA` | Mapeo/GEMA-Mapeo/Sistema/backend/app/validation/registry.py:493 | Migrada y verificada (etapa 3) | `definitions/control_blast.py:41` + `evaluators/catalogs.py`; preview/guardar/importacion/Excel | `test_control_blast_rules.py`: 167 pasan; suite aislada: 590 pasan; cliente: 7 pasan |
| `WRN_EFECTOS_VOLADURA_76_VALOR_MEDIO` | Mapeo/GEMA-Mapeo/Sistema/backend/app/validation/registry.py:499 | Migrada y verificada (etapa 3) | `definitions/control_blast.py:42` + `evaluators/catalogs.py`; preview/guardar/importacion/Excel | `test_control_blast_rules.py`: 167 pasan; suite aislada: 590 pasan; cliente: 7 pasan |
| `WRN_EFECTOS_VOLADURA_89_VALOR_MEDIO` | Mapeo/GEMA-Mapeo/Sistema/backend/app/validation/registry.py:505 | Migrada y verificada (etapa 3) | `definitions/control_blast.py:43` + `evaluators/catalogs.py`; preview/guardar/importacion/Excel | `test_control_blast_rules.py`: 167 pasan; suite aislada: 590 pasan; cliente: 7 pasan |
| `WRN_RQD_VAL_76_VALOR_ALEJADO` | Mapeo/GEMA-Mapeo/Sistema/backend/app/validation/registry.py:513 | Migrada y verificada (etapa 7) | `definitions/rqd.py:40` + `evaluators/rqd.py`; Excel; scope previo preservado | 1256 casos previos; bloque 1288 pasan; suite aislada 3414 pasan; cliente/UI 11 pasan; build OK |
| `WRN_RQD_VAL_89_VALOR_ALEJADO` | Mapeo/GEMA-Mapeo/Sistema/backend/app/validation/registry.py:519 | Migrada y verificada (etapa 7) | `definitions/rqd.py:41` + `evaluators/rqd.py`; Excel; scope previo preservado | 1256 casos previos; bloque 1288 pasan; suite aislada 3414 pasan; cliente/UI 11 pasan; build OK |
| `ERR_RQD_76_SUPERIOR_100` | Mapeo/GEMA-Mapeo/Sistema/backend/app/validation/registry.py:525 | Migrada y verificada (etapa 7) | `definitions/rqd.py:42` + `evaluators/rqd.py`; Excel; scope previo preservado | 1256 casos previos; bloque 1288 pasan; suite aislada 3414 pasan; cliente/UI 11 pasan; build OK |
| `ERR_RQD_89_SUPERIOR_100` | Mapeo/GEMA-Mapeo/Sistema/backend/app/validation/registry.py:531 | Migrada y verificada (etapa 7) | `definitions/rqd.py:43` + `evaluators/rqd.py`; Excel; scope previo preservado | 1256 casos previos; bloque 1288 pasan; suite aislada 3414 pasan; cliente/UI 11 pasan; build OK |
| `ERR_RQD_76_INCONGRUENTE` | Mapeo/GEMA-Mapeo/Sistema/backend/app/validation/registry.py:537 | Migrada y verificada (etapa 7) | `definitions/rqd.py:44` + `evaluators/rqd.py`; Excel; scope previo preservado | 1256 casos previos; bloque 1288 pasan; suite aislada 3414 pasan; cliente/UI 11 pasan; build OK |
| `ERR_RQD_89_INCONGRUENTE` | Mapeo/GEMA-Mapeo/Sistema/backend/app/validation/registry.py:543 | Migrada y verificada (etapa 7) | `definitions/rqd.py:45` + `evaluators/rqd.py`; Excel; scope previo preservado | 1256 casos previos; bloque 1288 pasan; suite aislada 3414 pasan; cliente/UI 11 pasan; build OK |
| `ERR_ESPACIAMIENTO_PROMEDIO_76_NEGATIVO` | Mapeo/GEMA-Mapeo/Sistema/backend/app/validation/registry.py:551 | Migrada y verificada (etapa 8) | `definitions/spacing.py:43` + `evaluators/spacing.py`; Excel; scope previo preservado | 3143 casos previos; bloque 3179 pasan; suite aislada 6593 pasan; cliente/UI 12 pasan; build OK |
| `ERR_ESPACIAMIENTO_PROMEDIO_89_NEGATIVO` | Mapeo/GEMA-Mapeo/Sistema/backend/app/validation/registry.py:557 | Migrada y verificada (etapa 8) | `definitions/spacing.py:44` + `evaluators/spacing.py`; Excel; scope previo preservado | 3143 casos previos; bloque 3179 pasan; suite aislada 6593 pasan; cliente/UI 12 pasan; build OK |
| `ERR_ESPACIAMIENTO_PROMEDIO_76_CERO` | Mapeo/GEMA-Mapeo/Sistema/backend/app/validation/registry.py:563 | Migrada y verificada (etapa 8) | `definitions/spacing.py:45` + `evaluators/spacing.py`; Excel; scope previo preservado | 3143 casos previos; bloque 3179 pasan; suite aislada 6593 pasan; cliente/UI 12 pasan; build OK |
| `ERR_ESPACIAMIENTO_PROMEDIO_89_CERO` | Mapeo/GEMA-Mapeo/Sistema/backend/app/validation/registry.py:569 | Migrada y verificada (etapa 8) | `definitions/spacing.py:46` + `evaluators/spacing.py`; Excel; scope previo preservado | 3143 casos previos; bloque 3179 pasan; suite aislada 6593 pasan; cliente/UI 12 pasan; build OK |
| `ERR_ESPACIAMIENTO_VALOR_76_RANGO` | Mapeo/GEMA-Mapeo/Sistema/backend/app/validation/registry.py:575 | Migrada y verificada (etapa 8) | `definitions/spacing.py:47` + `evaluators/spacing.py`; Excel; scope previo preservado | 3143 casos previos; bloque 3179 pasan; suite aislada 6593 pasan; cliente/UI 12 pasan; build OK |
| `ERR_ESPACIAMIENTO_VALOR_89_RANGO` | Mapeo/GEMA-Mapeo/Sistema/backend/app/validation/registry.py:581 | Migrada y verificada (etapa 8) | `definitions/spacing.py:48` + `evaluators/spacing.py`; Excel; scope previo preservado | 3143 casos previos; bloque 3179 pasan; suite aislada 6593 pasan; cliente/UI 12 pasan; build OK |
| `WRN_ESPACIAMIENTO_VALOR_76_VALOR_MEDIO` | Mapeo/GEMA-Mapeo/Sistema/backend/app/validation/registry.py:587 | Migrada y verificada (etapa 8) | `definitions/spacing.py:49` + `evaluators/spacing.py`; Excel; scope previo preservado | 3143 casos previos; bloque 3179 pasan; suite aislada 6593 pasan; cliente/UI 12 pasan; build OK |
| `WRN_ESPACIAMIENTO_VALOR_89_VALOR_MEDIO` | Mapeo/GEMA-Mapeo/Sistema/backend/app/validation/registry.py:593 | Migrada y verificada (etapa 8) | `definitions/spacing.py:50` + `evaluators/spacing.py`; Excel; scope previo preservado | 3143 casos previos; bloque 3179 pasan; suite aislada 6593 pasan; cliente/UI 12 pasan; build OK |
| `ERR_ESPACIAMIENTO_VALOR_76_NO_ALINEADO` | Mapeo/GEMA-Mapeo/Sistema/backend/app/validation/registry.py:599 | Migrada y verificada (etapa 8) | `definitions/spacing.py:51` + `evaluators/spacing.py`; Excel; scope previo preservado | 3143 casos previos; bloque 3179 pasan; suite aislada 6593 pasan; cliente/UI 12 pasan; build OK |
| `ERR_ESPACIAMIENTO_VALOR_89_NO_ALINEADO` | Mapeo/GEMA-Mapeo/Sistema/backend/app/validation/registry.py:605 | Migrada y verificada (etapa 8) | `definitions/spacing.py:52` + `evaluators/spacing.py`; Excel; scope previo preservado | 3143 casos previos; bloque 3179 pasan; suite aislada 6593 pasan; cliente/UI 12 pasan; build OK |
| `WRN_TIPO_ESTRUCTURA_J` | Mapeo/GEMA-Mapeo/Sistema/backend/app/validation/registry.py:613 | Migrada y verificada (etapa 4) | `definitions/structure_catalogs.py:53` + `evaluators/structure_catalogs.py`; preview/guardar/import/Excel | 194 escenarios previos; bloque backend 224 pasan; suite aislada 814 pasan; cliente/UI 8 pasan; build OK |
| `ERR_TIPO_ESTRUCTURA_INVALIDO` | Mapeo/GEMA-Mapeo/Sistema/backend/app/validation/registry.py:619 | Migrada y verificada (etapa 4) | `definitions/structure_catalogs.py:54` + `evaluators/structure_catalogs.py`; preview/guardar/import/Excel | 194 escenarios previos; bloque backend 224 pasan; suite aislada 814 pasan; cliente/UI 8 pasan; build OK |
| `ERR_RELLENO_1_INVALIDO` | Mapeo/GEMA-Mapeo/Sistema/backend/app/validation/registry.py:627 | Migrada y verificada (etapa 4) | `definitions/structure_catalogs.py:55` + `evaluators/structure_catalogs.py`; preview/guardar/import/Excel | 194 escenarios previos; bloque backend 224 pasan; suite aislada 814 pasan; cliente/UI 8 pasan; build OK |
| `ERR_RELLENO_2_INVALIDO` | Mapeo/GEMA-Mapeo/Sistema/backend/app/validation/registry.py:633 | Migrada y verificada (etapa 4) | `definitions/structure_catalogs.py:56` + `evaluators/structure_catalogs.py`; preview/guardar/import/Excel | 194 escenarios previos; bloque backend 224 pasan; suite aislada 814 pasan; cliente/UI 8 pasan; build OK |
| `ERR_JRC_RANGO` | Mapeo/GEMA-Mapeo/Sistema/backend/app/validation/registry.py:641 | Migrada y verificada (etapa 4) | `definitions/structure_catalogs.py:57` + `evaluators/structure_catalogs.py`; preview/guardar/import/Excel | 194 escenarios previos; bloque backend 224 pasan; suite aislada 814 pasan; cliente/UI 8 pasan; build OK |
| `ERR_RUGOSIDAD_RANGO` | Mapeo/GEMA-Mapeo/Sistema/backend/app/validation/registry.py:649 | Migrada y verificada (etapa 4) | `definitions/structure_catalogs.py:58` + `evaluators/structure_catalogs.py`; preview/guardar/import/Excel | 194 escenarios previos; bloque backend 224 pasan; suite aislada 814 pasan; cliente/UI 8 pasan; build OK |
| `ERR_FORMA_ESTRUCTURA_INVALIDA` | Mapeo/GEMA-Mapeo/Sistema/backend/app/validation/registry.py:657 | Migrada y verificada (etapa 4) | `definitions/structure_catalogs.py:59` + `evaluators/structure_catalogs.py`; preview/guardar/import/Excel | 194 escenarios previos; bloque backend 224 pasan; suite aislada 814 pasan; cliente/UI 8 pasan; build OK |
| `ERR_ALTERACION_INVALIDA` | Mapeo/GEMA-Mapeo/Sistema/backend/app/validation/registry.py:665 | Migrada y verificada (etapa 4) | `definitions/structure_catalogs.py:60` + `evaluators/structure_catalogs.py`; preview/guardar/import/Excel | 194 escenarios previos; bloque backend 224 pasan; suite aislada 814 pasan; cliente/UI 8 pasan; build OK |
| `ERR_ESPESOR_NEGATIVO` | Mapeo/GEMA-Mapeo/Sistema/backend/app/validation/registry.py:673 | Migrada y verificada (etapa 5) | `definitions/structure_relations.py:10` + `evaluators/structure_relations.py`; preview/guardar/import/Excel | Golden 480 escenarios + metadatos/consumidores; suite 1322 pasan; cliente/UI 9 pasan; build OK |
| `ERR_ABERTURA_NEGATIVO` | Mapeo/GEMA-Mapeo/Sistema/backend/app/validation/registry.py:679 | Migrada y verificada (etapa 5) | `definitions/structure_relations.py:17` + `evaluators/structure_relations.py`; preview/guardar/import/Excel | Golden 480 escenarios + metadatos/consumidores; suite 1322 pasan; cliente/UI 9 pasan; build OK |
| `ERR_ESPESOR_SUPERIOR_ABERTURA` | Mapeo/GEMA-Mapeo/Sistema/backend/app/validation/registry.py:685 | Migrada y verificada (etapa 5) | `definitions/structure_relations.py:24` + `evaluators/structure_relations.py`; preview/guardar/import/Excel | Golden 480 escenarios + metadatos/consumidores; suite 1322 pasan; cliente/UI 9 pasan; build OK |
| `ERR_ABERTURA_EXCEDE_CELDA` | Mapeo/GEMA-Mapeo/Sistema/backend/app/validation/registry.py:691 | Migrada y verificada (etapa 5) | `definitions/structure_relations.py:31` + `evaluators/structure_relations.py`; preview/guardar/import/Excel | Golden 480 escenarios + metadatos/consumidores; suite 1322 pasan; cliente/UI 9 pasan; build OK |
| `ERR_CONTINUIDAD_NEGATIVA` | Mapeo/GEMA-Mapeo/Sistema/backend/app/validation/registry.py:699 | Migrada y verificada (etapa 5) | `definitions/structure_relations.py:38` + `evaluators/structure_relations.py`; preview/guardar/import/Excel | Golden 480 escenarios + metadatos/consumidores; suite 1322 pasan; cliente/UI 9 pasan; build OK |
| `ERR_ESPACIAMIENTO_NEGATIVO` | Mapeo/GEMA-Mapeo/Sistema/backend/app/validation/registry.py:705 | Migrada y verificada (etapa 5) | `definitions/structure_relations.py:45` + `evaluators/structure_relations.py`; preview/guardar/import/Excel | Golden 480 escenarios + metadatos/consumidores; suite 1322 pasan; cliente/UI 9 pasan; build OK |
| `ERR_DIP_ESTRUC_RANGO` | Mapeo/GEMA-Mapeo/Sistema/backend/app/validation/registry.py:713 | Migrada y verificada (etapa 5) | `definitions/structure_relations.py:52` + `evaluators/structure_relations.py`; preview/guardar/import/Excel | Golden 480 escenarios + metadatos/consumidores; suite 1322 pasan; cliente/UI 9 pasan; build OK |
| `ERR_NUMERO_ESTRUCTURAS_DECIMAL` | Mapeo/GEMA-Mapeo/Sistema/backend/app/validation/registry.py:721 | Migrada y verificada (etapa 5) | `definitions/structure_relations.py:59` + `evaluators/structure_relations.py`; preview/guardar/import/Excel | Golden 480 escenarios + metadatos/consumidores; suite 1322 pasan; cliente/UI 9 pasan; build OK |
| `ERR_LITOLOGIA_COMBINACION_INVALIDA` | Mapeo/GEMA-Mapeo/Sistema/backend/app/validation/registry.py:729 | Migrada y verificada (etapa 11) | `definitions/geology.py:8` + `geology_resolution.py` + `evaluators/geology.py`; preview/guardar/import/Excel | 3742 casos previos; bloque 3762 pasan; suite aislada 12713 pasan; cliente/UI 18 pasan; build OK |
| `ERR_UNIDAD_LITOLOGICA_INCONGRUENTE` | Mapeo/GEMA-Mapeo/Sistema/backend/app/validation/registry.py:735 | Migrada y verificada (etapa 11) | `definitions/geology.py:12` + `geology_resolution.py` + `evaluators/geology.py`; preview/guardar/import/Excel | 3742 casos previos; bloque 3762 pasan; suite aislada 12713 pasan; cliente/UI 18 pasan; build OK |
| `ERR_UCS_DIVERGENTE_IS50` | Mapeo/GEMA-Mapeo/Sistema/backend/app/validation/registry.py:741 | Migrada y verificada (etapa 11) | `definitions/geology.py:16` + `geology_resolution.py` + `evaluators/geology.py`; preview/guardar/import/Excel | 3742 casos previos; bloque 3762 pasan; suite aislada 12713 pasan; cliente/UI 18 pasan; build OK |
| `WRN_UCS_VS_IS50_K_DIVERGENTE` | Mapeo/GEMA-Mapeo/Sistema/backend/app/validation/registry.py:747 | Migrada y verificada (etapa 11) | `definitions/geology.py:20` + `geology_resolution.py` + `evaluators/geology.py`; preview/guardar/import/Excel | 3742 casos previos; bloque 3762 pasan; suite aislada 12713 pasan; cliente/UI 18 pasan; build OK |
| `ERR_CELDA_PADRE_MISSING` | Mapeo/GEMA-Mapeo/Sistema/backend/app/validation/registry.py:755 | Migrada y verificada (etapa 14) | `definitions/boundary.py:6` + `definitions/required_policy.py` + `evaluators/boundary.py`; solo Excel | 108 XLSX + 137 ventanas previas; bloque 267 casos pasan; suite aislada 13165 casos pasan; cliente/UI 23 comprobaciones pasan; build OK |
| `ERR_CAMPO_OBLIGATORIO_VACIO` | Mapeo/GEMA-Mapeo/Sistema/backend/app/validation/registry.py:763 | Migrada y verificada (etapa 14) | `definitions/boundary.py:11` + `definitions/required_policy.py` + `evaluators/boundary.py`; preview/guardar/import/Excel; politicas distintas preservadas | 108 XLSX + 137 ventanas previas; bloque 267 casos pasan; suite aislada 13165 casos pasan; cliente/UI 23 comprobaciones pasan; build OK |
| `ERR_RMR_76_CERO` | Mapeo/GEMA-Mapeo/Sistema/backend/app/validation/registry.py:771 | Migrada y verificada (etapa 10) | `definitions/header_checks.py:17` + `evaluators/header_checks.py`; Excel; alcance previo | 780 casos previos; bloque 805 pasan; suite aislada 8951 pasan; cliente/UI 16 pasan; build OK |
| `ERR_RMR_89_CERO` | Mapeo/GEMA-Mapeo/Sistema/backend/app/validation/registry.py:777 | Migrada y verificada (etapa 10) | `definitions/header_checks.py:17` + `evaluators/header_checks.py`; Excel; alcance previo | 780 casos previos; bloque 805 pasan; suite aislada 8951 pasan; cliente/UI 16 pasan; build OK |
| `WRN_DIP_TALUD_DISCREPANCIA` | Mapeo/GEMA-Mapeo/Sistema/backend/app/validation/registry.py:785 | Migrada y verificada (etapa 13) | `definitions/workbook.py:38` + `workbook_state.py` + `evaluators/workbook.py`; solo Excel | 60 XLSX previos; bloque 84 casos pasan; suite aislada 12898 casos pasan; cliente/UI 21 comprobaciones pasan; build OK |
| `WRN_DIP_DISCREPANCIA_COORD` | Mapeo/GEMA-Mapeo/Sistema/backend/app/validation/registry.py:791 | Pendiente | Pendiente de registrar | No ejecutadas para esta migración |
| `WRN_AZ_HOLE_DISCREPANCIA` | Mapeo/GEMA-Mapeo/Sistema/backend/app/validation/registry.py:797 | Pendiente | Pendiente de registrar | No ejecutadas para esta migración |
| `WRN_DIP_DIR_TALUD_DISCREPANCIA` | Mapeo/GEMA-Mapeo/Sistema/backend/app/validation/registry.py:803 | Pendiente | Pendiente de registrar | No ejecutadas para esta migración |
| `GEOM_ERR_COORD_FUERA_DE_PROYECTO` | Mapeo/GEMA-Mapeo/Sistema/backend/app/validation/registry.py:815 | Migrada y verificada (etapa 12) | `definitions/cell_geometry.py:42` + `evaluators/cell_geometry.py`; Excel; alcance previo | 67 XLSX previos + 5 ventanas; bloque 101 pasan; suite aislada 12814 pasan; cliente/UI 20 pasan; build OK |
| `GEOM_ERR_SEGMENTO_DEGENERADO` | Mapeo/GEMA-Mapeo/Sistema/backend/app/validation/registry.py:828 | Migrada y verificada (etapa 12) | `definitions/cell_geometry.py:48` + `evaluators/cell_geometry.py`; preview/guardar/import/Excel; alcance previo | 67 XLSX previos + 5 ventanas; bloque 101 pasan; suite aislada 12814 pasan; cliente/UI 20 pasan; build OK |
| `GEOM_WRN_COTA_VS_NIVEL` | Mapeo/GEMA-Mapeo/Sistema/backend/app/validation/registry.py:841 | Migrada y verificada (etapa 12) | `definitions/cell_geometry.py:54` + `evaluators/cell_geometry.py`; Excel; alcance previo | 67 XLSX previos + 5 ventanas; bloque 101 pasan; suite aislada 12814 pasan; cliente/UI 20 pasan; build OK |
| `ERR_CODIGO_CELDA_DUPLICADO` | Mapeo/GEMA-Mapeo/Sistema/backend/app/validation/registry.py:854 | Migrada y verificada (etapa 13) | `definitions/workbook.py:24` + `workbook_state.py` + `evaluators/workbook.py`; solo Excel | 60 XLSX previos; bloque 84 casos pasan; suite aislada 12898 casos pasan; cliente/UI 21 comprobaciones pasan; build OK |
| `ERR_COORDENADAS_CELDA_DUPLICADAS` | Mapeo/GEMA-Mapeo/Sistema/backend/app/validation/registry.py:867 | Migrada y verificada (etapa 13) | `definitions/workbook.py:31` + `workbook_state.py` + `evaluators/workbook.py`; solo Excel; formula descriptiva heredada incongruente, ver etapa 13 | 60 XLSX previos; bloque 84 casos pasan; suite aislada 12898 casos pasan; cliente/UI 21 comprobaciones pasan; build OK |
| `ERR_DISTANCIA_CELDA_DISCREPANCIA_COORD` | Mapeo/GEMA-Mapeo/Sistema/backend/app/validation/registry.py:880 | Migrada y verificada (etapa 12) | `definitions/cell_geometry.py:59` + `evaluators/cell_geometry.py`; Excel; alcance previo | 67 XLSX previos + 5 ventanas; bloque 101 pasan; suite aislada 12814 pasan; cliente/UI 20 pasan; build OK |
| `ERR_DISTANCIA_ESTRUCTURA_EXCEDE_CELDA` | Mapeo/GEMA-Mapeo/Sistema/backend/app/validation/registry.py:893 | Migrada y verificada (etapa 5) | `definitions/structure_relations.py:66` + `evaluators/structure_relations.py`; preview/guardar/import/Excel | Golden 480 escenarios + metadatos/consumidores; suite 1322 pasan; cliente/UI 9 pasan; build OK |
| `ERR_COORD_ESTRUCTURA_FUERA_DE_CELDA` | Mapeo/GEMA-Mapeo/Sistema/backend/app/validation/registry.py:906 | Migrada y verificada (etapa 6) | `definitions/structure_geometry.py:6` + `evaluators/structure_geometry.py`; solo Excel; catalogo frontend | Golden 784 escenarios; bloque 803 pasan; suite 2126 pasan; cliente 7 + navegador 3 pasan; build OK |
| `ERR_COORD_ESTRUCTURA_DISCREPANCIA_CALCULO` | Mapeo/GEMA-Mapeo/Sistema/backend/app/validation/registry.py:919 | Migrada y verificada (etapa 6) | `definitions/structure_geometry.py:21` + `evaluators/structure_geometry.py`; solo Excel; catalogo frontend | Golden 784 escenarios; bloque 803 pasan; suite 2126 pasan; cliente 7 + navegador 3 pasan; build OK |
| `ERR_VALOR_NUMERICO_INVALIDO` | Mapeo/GEMA-Mapeo/Sistema/backend/app/validation/registry.py:1139 | Migrada y verificada (etapa 15) | `definitions/numeric.py:5` + `definitions/numeric_policy.py` + `evaluators/numeric.py`; preview/guardar/import/Excel; grupos distintos preservados | 99 XLSX + 390 ventanas previas; bloque 521 casos pasan; suite aislada 13686 casos pasan; cliente/UI 25 comprobaciones pasan; build OK |

### Extensiones de ventana

| ID | Fuente auditada | Estado | Implementación nueva / consumidores | Pruebas y resultado |
|---|---|---|---|---|
| `LARGO_CERO` | Mapeo/GEMA-Mapeo/Sistema/backend/app/validation/window_rules.py:82 | Migrada y verificada (etapa 1) | `definitions/windows.py` + `evaluators/scalar.py`; preview/guardar/import/Excel conservan facade y adaptadores actuales | `test_rule_engine.py::test_every_window_rule_preserves_baseline[LARGO_CERO]`: pasa; suite SQL prohibido: 137 pasan; contrato cliente: 7 pasan |
| `LARGO_NEGATIVO` | Mapeo/GEMA-Mapeo/Sistema/backend/app/validation/window_rules.py:83 | Migrada y verificada (etapa 1) | `definitions/windows.py` + `evaluators/scalar.py`; preview/guardar/import/Excel conservan facade y adaptadores actuales | `test_rule_engine.py::test_every_window_rule_preserves_baseline[LARGO_NEGATIVO]`: pasa; suite SQL prohibido: 137 pasan; contrato cliente: 7 pasan |
| `LARGO_MAXIMO` | Mapeo/GEMA-Mapeo/Sistema/backend/app/validation/window_rules.py:84 | Migrada y verificada (etapa 1) | `definitions/windows.py` + `evaluators/scalar.py`; preview/guardar/import/Excel conservan facade y adaptadores actuales | `test_rule_engine.py::test_every_window_rule_preserves_baseline[LARGO_MAXIMO]`: pasa; suite SQL prohibido: 137 pasan; contrato cliente: 7 pasan |
| `ALTURA_CERO` | Mapeo/GEMA-Mapeo/Sistema/backend/app/validation/window_rules.py:82 | Migrada y verificada (etapa 1) | `definitions/windows.py` + `evaluators/scalar.py`; preview/guardar/import/Excel conservan facade y adaptadores actuales | `test_rule_engine.py::test_every_window_rule_preserves_baseline[ALTURA_CERO]`: pasa; suite SQL prohibido: 137 pasan; contrato cliente: 7 pasan |
| `ALTURA_NEGATIVA` | Mapeo/GEMA-Mapeo/Sistema/backend/app/validation/window_rules.py:83 | Migrada y verificada (etapa 1) | `definitions/windows.py` + `evaluators/scalar.py`; preview/guardar/import/Excel conservan facade y adaptadores actuales | `test_rule_engine.py::test_every_window_rule_preserves_baseline[ALTURA_NEGATIVA]`: pasa; suite SQL prohibido: 137 pasan; contrato cliente: 7 pasan |
| `ALTURA_MAXIMA` | Mapeo/GEMA-Mapeo/Sistema/backend/app/validation/window_rules.py:84 | Migrada y verificada (etapa 1) | `definitions/windows.py` + `evaluators/scalar.py`; preview/guardar/import/Excel conservan facade y adaptadores actuales | `test_rule_engine.py::test_every_window_rule_preserves_baseline[ALTURA_MAXIMA]`: pasa; suite SQL prohibido: 137 pasan; contrato cliente: 7 pasan |
| `DIP_HW_RANGO` | Mapeo/GEMA-Mapeo/Sistema/backend/app/validation/window_rules.py:91 | Migrada y verificada (etapa 1) | `definitions/windows.py` + `evaluators/scalar.py`; preview/guardar/import/Excel conservan facade y adaptadores actuales | `test_rule_engine.py::test_every_window_rule_preserves_baseline[DIP_HW_RANGO]`: pasa; suite SQL prohibido: 137 pasan; contrato cliente: 7 pasan |
| `DIPDIR_TALUD_RANGO` | Mapeo/GEMA-Mapeo/Sistema/backend/app/validation/window_rules.py:91 | Migrada y verificada (etapa 1) | `definitions/windows.py` + `evaluators/scalar.py`; preview/guardar/import/Excel conservan facade y adaptadores actuales | `test_rule_engine.py::test_every_window_rule_preserves_baseline[DIPDIR_TALUD_RANGO]`: pasa; suite SQL prohibido: 137 pasan; contrato cliente: 7 pasan |
| `AZ_HW_RANGO` | Mapeo/GEMA-Mapeo/Sistema/backend/app/validation/window_rules.py:91 | Migrada y verificada (etapa 1) | `definitions/windows.py` + `evaluators/scalar.py`; preview/guardar/import/Excel conservan facade y adaptadores actuales | `test_rule_engine.py::test_every_window_rule_preserves_baseline[AZ_HW_RANGO]`: pasa; suite SQL prohibido: 137 pasan; contrato cliente: 7 pasan |
| `DIP_DIR_RANGO` | Mapeo/GEMA-Mapeo/Sistema/backend/app/validation/window_rules.py:91 | Migrada y verificada (etapa 1) | `definitions/windows.py` + `evaluators/scalar.py`; preview/guardar/import/Excel conservan facade y adaptadores actuales | `test_rule_engine.py::test_every_window_rule_preserves_baseline[DIP_DIR_RANGO]`: pasa; suite SQL prohibido: 137 pasan; contrato cliente: 7 pasan |
| `FASE_CERO` | Mapeo/GEMA-Mapeo/Sistema/backend/app/validation/window_rules.py:93 | Migrada y verificada (etapa 1) | `definitions/windows.py` + `evaluators/scalar.py`; preview/guardar/import/Excel conservan facade y adaptadores actuales | `test_rule_engine.py::test_every_window_rule_preserves_baseline[FASE_CERO]`: pasa; suite SQL prohibido: 137 pasan; contrato cliente: 7 pasan |
| `FASE_NEGATIVA` | Mapeo/GEMA-Mapeo/Sistema/backend/app/validation/window_rules.py:94 | Migrada y verificada (etapa 1) | `definitions/windows.py` + `evaluators/scalar.py`; preview/guardar/import/Excel conservan facade y adaptadores actuales | `test_rule_engine.py::test_every_window_rule_preserves_baseline[FASE_NEGATIVA]`: pasa; suite SQL prohibido: 137 pasan; contrato cliente: 7 pasan |
| `NIVEL_CERO` | Mapeo/GEMA-Mapeo/Sistema/backend/app/validation/window_rules.py:93 | Migrada y verificada (etapa 1) | `definitions/windows.py` + `evaluators/scalar.py`; preview/guardar/import/Excel conservan facade y adaptadores actuales | `test_rule_engine.py::test_every_window_rule_preserves_baseline[NIVEL_CERO]`: pasa; suite SQL prohibido: 137 pasan; contrato cliente: 7 pasan |
| `NIVEL_NEGATIVO` | Mapeo/GEMA-Mapeo/Sistema/backend/app/validation/window_rules.py:94 | Migrada y verificada (etapa 1) | `definitions/windows.py` + `evaluators/scalar.py`; preview/guardar/import/Excel conservan facade y adaptadores actuales | `test_rule_engine.py::test_every_window_rule_preserves_baseline[NIVEL_NEGATIVO]`: pasa; suite SQL prohibido: 137 pasan; contrato cliente: 7 pasan |
| `N_ESTRUCTURAS_CERO` | Mapeo/GEMA-Mapeo/Sistema/backend/app/validation/window_rules.py:93 | Migrada y verificada (etapa 1) | `definitions/windows.py` + `evaluators/scalar.py`; preview/guardar/import/Excel conservan facade y adaptadores actuales | `test_rule_engine.py::test_every_window_rule_preserves_baseline[N_ESTRUCTURAS_CERO]`: pasa; suite SQL prohibido: 137 pasan; contrato cliente: 7 pasan |
| `N_ESTRUCTURAS_NEGATIVO` | Mapeo/GEMA-Mapeo/Sistema/backend/app/validation/window_rules.py:94 | Migrada y verificada (etapa 1) | `definitions/windows.py` + `evaluators/scalar.py`; preview/guardar/import/Excel conservan facade y adaptadores actuales | `test_rule_engine.py::test_every_window_rule_preserves_baseline[N_ESTRUCTURAS_NEGATIVO]`: pasa; suite SQL prohibido: 137 pasan; contrato cliente: 7 pasan |
| `DIP_ESTRUCTURA_ENTERO` | Mapeo/GEMA-Mapeo/Sistema/backend/app/validation/window_rules.py:96 | Migrada y verificada (etapa 1) | `definitions/windows.py` + `evaluators/scalar.py`; preview/guardar/import/Excel conservan facade y adaptadores actuales | `test_rule_engine.py::test_every_window_rule_preserves_baseline[DIP_ESTRUCTURA_ENTERO]`: pasa; suite SQL prohibido: 137 pasan; contrato cliente: 7 pasan |
| `DIP_DIR_ENTERO` | Mapeo/GEMA-Mapeo/Sistema/backend/app/validation/window_rules.py:96 | Migrada y verificada (etapa 1) | `definitions/windows.py` + `evaluators/scalar.py`; preview/guardar/import/Excel conservan facade y adaptadores actuales | `test_rule_engine.py::test_every_window_rule_preserves_baseline[DIP_DIR_ENTERO]`: pasa; suite SQL prohibido: 137 pasan; contrato cliente: 7 pasan |
| `JRC_ENTERO` | Mapeo/GEMA-Mapeo/Sistema/backend/app/validation/window_rules.py:96 | Migrada y verificada (etapa 1) | `definitions/windows.py` + `evaluators/scalar.py`; preview/guardar/import/Excel conservan facade y adaptadores actuales | `test_rule_engine.py::test_every_window_rule_preserves_baseline[JRC_ENTERO]`: pasa; suite SQL prohibido: 137 pasan; contrato cliente: 7 pasan |
| `RUGOSIDAD_ENTERO` | Mapeo/GEMA-Mapeo/Sistema/backend/app/validation/window_rules.py:96 | Migrada y verificada (etapa 1) | `definitions/windows.py` + `evaluators/scalar.py`; preview/guardar/import/Excel conservan facade y adaptadores actuales | `test_rule_engine.py::test_every_window_rule_preserves_baseline[RUGOSIDAD_ENTERO]`: pasa; suite SQL prohibido: 137 pasan; contrato cliente: 7 pasan |
| `GSI_VISUAL_ENTERO` | Mapeo/GEMA-Mapeo/Sistema/backend/app/validation/window_rules.py:96 | Migrada y verificada (etapa 1) | `definitions/windows.py` + `evaluators/scalar.py`; preview/guardar/import/Excel conservan facade y adaptadores actuales | `test_rule_engine.py::test_every_window_rule_preserves_baseline[GSI_VISUAL_ENTERO]`: pasa; suite SQL prohibido: 137 pasan; contrato cliente: 7 pasan |
| `DISTANCIA_CERO` | Mapeo/GEMA-Mapeo/Sistema/backend/app/validation/window_rules.py:97 | Migrada y verificada (etapa 1) | `definitions/windows.py` + `evaluators/scalar.py`; preview/guardar/import/Excel conservan facade y adaptadores actuales | `test_rule_engine.py::test_every_window_rule_preserves_baseline[DISTANCIA_CERO]`: pasa; suite SQL prohibido: 137 pasan; contrato cliente: 7 pasan |
| `ABERTURA_CERO_CON_ESPESOR` | Mapeo/GEMA-Mapeo/Sistema/backend/app/validation/window_rules.py:98 | Migrada y verificada (etapa 1) | `definitions/windows.py` + `evaluators/relations.py`; preview/guardar/import/Excel conservan facade y adaptadores actuales | `test_rule_engine.py::test_every_window_rule_preserves_baseline[ABERTURA_CERO_CON_ESPESOR]`: pasa; suite SQL prohibido: 137 pasan; contrato cliente: 7 pasan |
| `ESPESOR_SUPERA_LARGO` | Mapeo/GEMA-Mapeo/Sistema/backend/app/validation/window_rules.py:99 | Migrada y verificada (etapa 1) | `definitions/windows.py` + `evaluators/relations.py`; preview/guardar/import/Excel conservan facade y adaptadores actuales | `test_rule_engine.py::test_every_window_rule_preserves_baseline[ESPESOR_SUPERA_LARGO]`: pasa; suite SQL prohibido: 137 pasan; contrato cliente: 7 pasan |
| `ESPESOR_NO_CERO_RELLENO_LIMPIO` | Mapeo/GEMA-Mapeo/Sistema/backend/app/validation/window_rules.py:100 | Migrada y verificada (etapa 1) | `definitions/windows.py` + `evaluators/relations.py`; preview/guardar/import/Excel conservan facade y adaptadores actuales | `test_rule_engine.py::test_every_window_rule_preserves_baseline[ESPESOR_NO_CERO_RELLENO_LIMPIO]`: pasa; suite SQL prohibido: 137 pasan; contrato cliente: 7 pasan |
| `ESPACIAMIENTO_EXCEDE_LARGO` | Mapeo/GEMA-Mapeo/Sistema/backend/app/validation/window_rules.py:101 | Migrada y verificada (etapa 1) | `definitions/windows.py` + `evaluators/relations.py`; preview/guardar/import/Excel conservan facade y adaptadores actuales | `test_rule_engine.py::test_every_window_rule_preserves_baseline[ESPACIAMIENTO_EXCEDE_LARGO]`: pasa; suite SQL prohibido: 137 pasan; contrato cliente: 7 pasan |
| `FECHA_CAMPANA_ANIO` | Mapeo/GEMA-Mapeo/Sistema/backend/app/validation/window_rules.py:102 | Migrada y verificada (etapa 1) | `definitions/windows.py` + `evaluators/relations.py`; preview/guardar/import/Excel conservan facade y adaptadores actuales | `test_rule_engine.py::test_every_window_rule_preserves_baseline[FECHA_CAMPANA_ANIO]`: pasa; suite SQL prohibido: 137 pasan; contrato cliente: 7 pasan |
| `JRC_RUGOSIDAD_CATALOGO` | Mapeo/GEMA-Mapeo/Sistema/backend/app/validation/window_rules.py:103 | Migrada y verificada (etapa 1) | `definitions/windows.py` + `evaluators/geomechanics.py`; preview/guardar/import/Excel conservan facade y adaptadores actuales | `test_rule_engine.py::test_every_window_rule_preserves_baseline[JRC_RUGOSIDAD_CATALOGO]`: pasa; suite SQL prohibido: 137 pasan; contrato cliente: 7 pasan |
| `GSI_VISUAL_NEGATIVO` | Mapeo/GEMA-Mapeo/Sistema/backend/app/validation/window_rules.py:104 | Migrada y verificada (etapa 1) | `definitions/windows.py` + `evaluators/scalar.py`; preview/guardar/import/Excel conservan facade y adaptadores actuales | `test_rule_engine.py::test_every_window_rule_preserves_baseline[GSI_VISUAL_NEGATIVO]`: pasa; suite SQL prohibido: 137 pasan; contrato cliente: 7 pasan |
| `GSI_VISUAL_RANGO` | Mapeo/GEMA-Mapeo/Sistema/backend/app/validation/window_rules.py:105 | Migrada y verificada (etapa 1) | `definitions/windows.py` + `evaluators/geomechanics.py`; preview/guardar/import/Excel conservan facade y adaptadores actuales | `test_rule_engine.py::test_every_window_rule_preserves_baseline[GSI_VISUAL_RANGO]`: pasa; suite SQL prohibido: 137 pasan; contrato cliente: 7 pasan |

### PLT backend

| ID | Fuente auditada | Estado | Implementación nueva / consumidores | Pruebas y resultado |
|---|---|---|---|---|
| `ERR_PLT_CAMPO_OBLIGATORIO_VACIO` | backend/app/validation/definitions/plt_required.py:4-54 | Migrada y verificada | Etapa 29: predicado y contexto canonico; Excel estandar/compacto. Frontend pendiente | tests/test_plt_required_rules.py: 291 casos; suite aislada 16707; cliente/UI 37 |
| `ERR_PLT_CAMPANIA_RANGO` | Mapeo/GEMA-Mapeo/Sistema/backend/app/core/rules_plt.py:222 | Migrada y verificada (etapa 26) | `definitions/plt_administrative.py:22` + `evaluators/plt_administrative.py`; solo Excel estandar; parser compartido en plt_date_parsing.py | 43 diagnosticos previos y 26 probes de fecha; bloque 100 casos; texto de limite e infinitos con deltas explicitos en etapa 26 |
| `ERR_PLT_FORMATO_FECHA_INVALIDO` | Mapeo/GEMA-Mapeo/Sistema/backend/app/core/rules_plt.py:228 | Migrada y verificada (etapa 26) | `definitions/plt_administrative.py:26` + `evaluators/plt_administrative.py`; solo Excel estandar; parser compartido en plt_date_parsing.py | 43 diagnosticos previos y 26 probes de fecha; bloque 100 casos; texto de limite e infinitos con deltas explicitos en etapa 26 |
| `ERR_PLT_FECHA_FUTURA` | Mapeo/GEMA-Mapeo/Sistema/backend/app/core/rules_plt.py:234 | Pendiente | Pendiente de registrar | No ejecutadas para esta migración |
| `ERR_PLT_TIPO_ENSAYO_CATALOGO` | Mapeo/GEMA-Mapeo/Sistema/backend/app/core/rules_plt.py:240 | Pendiente | Pendiente de registrar | No ejecutadas para esta migración |
| `ERR_PLT_NIVEL_NO_NUMERICO` | Mapeo/GEMA-Mapeo/Sistema/backend/app/core/rules_plt.py:246 | Migrada y verificada (etapa 27) | `definitions/plt_level.py:20` + `evaluators/plt_level.py`; solo Excel estandar; negativo con ID inexistente sigue pendiente | 29 diagnosticos previos; bloque 59 casos; texto no entero corregido explicitamente en etapa 27 |
| `ERR_PLT_NIVEL_RANGO` | Mapeo/GEMA-Mapeo/Sistema/backend/app/core/rules_plt.py:252 | Pendiente | Pendiente de registrar | No ejecutadas para esta migración |
| `ERR_PLT_NIVEL_LIMITE_EXCEDIDO` | Mapeo/GEMA-Mapeo/Sistema/backend/app/core/rules_plt.py:258 | Migrada y verificada (etapa 27) | `definitions/plt_level.py:24` + `evaluators/plt_level.py`; solo Excel estandar; negativo con ID inexistente sigue pendiente | 29 diagnosticos previos; bloque 59 casos; texto no entero corregido explicitamente en etapa 27 |
| `ERR_PLT_MUESTRA_LETRA_INVALIDA` | Mapeo/GEMA-Mapeo/Sistema/backend/app/core/rules_plt.py:264 | Migrada y verificada (etapa 23) | `definitions/plt_identity.py:25` + `evaluators/plt_identity.py`; ambos Excel; inferencia y gates conservados; WRN homonimo pendiente | 147 diagnosticos previos y 54 probes de helpers; bloque 225 casos; regresion acumulada en etapa 23 |
| `WRN_PLT_MUESTRA_LETRA_INVALIDA` | Mapeo/GEMA-Mapeo/Sistema/backend/app/core/rules_plt.py:270 | Pendiente | Pendiente de registrar | No ejecutadas para esta migración |
| `ERR_PLT_MUESTRA_DUPLICADA_EN_CELDA` | Mapeo/GEMA-Mapeo/Sistema/backend/app/core/rules_plt.py:276 | Migrada y verificada (etapa 24) | `definitions/plt_groups.py:38` + `evaluators/plt_groups.py` + `plt_group_reporting.py`; ambos Excel; agrupacion por adaptador conservada | 88 diagnosticos previos; bloque 139 casos; regresion acumulada en etapa 24 |
| `ERR_PLT_CODIGO_MUESTRA_INCONGRUENTE` | Mapeo/GEMA-Mapeo/Sistema/backend/app/core/rules_plt.py:282 | Migrada y verificada (etapa 23) | `definitions/plt_identity.py:30` + `evaluators/plt_identity.py`; ambos Excel; inferencia y gates conservados; WRN homonimo pendiente | 147 diagnosticos previos y 54 probes de helpers; bloque 225 casos; regresion acumulada en etapa 23 |
| `ERR_PLT_LITO1_NO_RECONOCIDO` | Mapeo/GEMA-Mapeo/Sistema/backend/app/core/rules_plt.py:288 | Migrada y verificada (etapa 28) | `definitions/plt_lithology.py:12` + `evaluators/plt_lithology.py` + contexto compartido; tipo solo estandar, resto ambos Excel | 160 diagnosticos y 202 probes de resolver previos; bloque 472 casos; regresion acumulada en etapa 28 |
| `ERR_PLT_LITO2_NO_RECONOCIDO` | Mapeo/GEMA-Mapeo/Sistema/backend/app/core/rules_plt.py:294 | Migrada y verificada (etapa 28) | `definitions/plt_lithology.py:16` + `evaluators/plt_lithology.py` + contexto compartido; tipo solo estandar, resto ambos Excel | 160 diagnosticos y 202 probes de resolver previos; bloque 472 casos; regresion acumulada en etapa 28 |
| `ERR_PLT_LITO3_NO_RECONOCIDO` | Mapeo/GEMA-Mapeo/Sistema/backend/app/core/rules_plt.py:300 | Migrada y verificada (etapa 28) | `definitions/plt_lithology.py:20` + `evaluators/plt_lithology.py` + contexto compartido; tipo solo estandar, resto ambos Excel | 160 diagnosticos y 202 probes de resolver previos; bloque 472 casos; regresion acumulada en etapa 28 |
| `ERR_PLT_COMBINACION_LITOLOGICA_NO_VALIDA` | Mapeo/GEMA-Mapeo/Sistema/backend/app/core/rules_plt.py:306 | Migrada y verificada (etapa 28) | `definitions/plt_lithology.py:24` + `evaluators/plt_lithology.py` + contexto compartido; tipo solo estandar, resto ambos Excel | 160 diagnosticos y 202 probes de resolver previos; bloque 472 casos; regresion acumulada en etapa 28 |
| `ERR_PLT_TIPO_LITOLOGICO_CATALOGO` | Mapeo/GEMA-Mapeo/Sistema/backend/app/core/rules_plt.py:312 | Pendiente | Pendiente de registrar | No ejecutadas para esta migración |
| `ERR_PLT_TIPO_LITOLOGICO_INCONGRUENTE` | Mapeo/GEMA-Mapeo/Sistema/backend/app/core/rules_plt.py:318 | Migrada y verificada (etapa 28) | `definitions/plt_lithology.py:28` + `evaluators/plt_lithology.py` + contexto compartido; tipo solo estandar, resto ambos Excel | 160 diagnosticos y 202 probes de resolver previos; bloque 472 casos; regresion acumulada en etapa 28 |
| `ERR_PLT_ESTE_RANGO` | Mapeo/GEMA-Mapeo/Sistema/backend/app/core/rules_plt.py:324 | Migrada y verificada (etapa 18) | `definitions/plt_coordinates.py:16` + `evaluators/plt_coordinates.py:5`; Excel estandar/compacto; no equivale a limites relativos frontend | 110 diagnosticos previos; bloque 138 casos; regresion acumulada detallada en etapa 18 |
| `ERR_PLT_NORTE_RANGO` | Mapeo/GEMA-Mapeo/Sistema/backend/app/core/rules_plt.py:330 | Migrada y verificada (etapa 18) | `definitions/plt_coordinates.py:20` + `evaluators/plt_coordinates.py:5`; Excel estandar/compacto; no equivale a limites relativos frontend | 110 diagnosticos previos; bloque 138 casos; regresion acumulada detallada en etapa 18 |
| `ERR_PLT_ELEVACION_RANGO` | Mapeo/GEMA-Mapeo/Sistema/backend/app/core/rules_plt.py:336 | Migrada y verificada (etapa 18) | `definitions/plt_coordinates.py:24` + `evaluators/plt_coordinates.py:5`; Excel estandar/compacto; no equivale a limites relativos frontend | 110 diagnosticos previos; bloque 138 casos; regresion acumulada detallada en etapa 18 |
| `ERR_PLT_ESPESOR_D_RANGO` | Mapeo/GEMA-Mapeo/Sistema/backend/app/core/rules_plt.py:342 | Migrada y verificada (etapa 19) | `definitions/plt_positive.py:22` + `evaluators/plt_positive.py:5`; Excel estandar/compacto; gates y categoria compartida preservados | 166 diagnosticos previos; bloque 231 casos; regresion acumulada detallada en etapa 19 |
| `ERR_PLT_LONGITUD_L_RANGO` | Mapeo/GEMA-Mapeo/Sistema/backend/app/core/rules_plt.py:348 | Migrada y verificada (etapa 19) | `definitions/plt_positive.py:26` + `evaluators/plt_positive.py:5`; Excel estandar/compacto; gates y categoria compartida preservados | 166 diagnosticos previos; bloque 231 casos; regresion acumulada detallada en etapa 19 |
| `ERR_PLT_ANCHO_W1_RANGO` | Mapeo/GEMA-Mapeo/Sistema/backend/app/core/rules_plt.py:354 | Migrada y verificada (etapa 19) | `definitions/plt_positive.py:30` + `evaluators/plt_positive.py:5`; Excel estandar/compacto; gates y categoria compartida preservados | 166 diagnosticos previos; bloque 231 casos; regresion acumulada detallada en etapa 19 |
| `ERR_PLT_ANCHO_W2_RANGO` | Mapeo/GEMA-Mapeo/Sistema/backend/app/core/rules_plt.py:360 | Migrada y verificada (etapa 19) | `definitions/plt_positive.py:34` + `evaluators/plt_positive.py:5`; Excel estandar/compacto; gates y categoria compartida preservados | 166 diagnosticos previos; bloque 231 casos; regresion acumulada detallada en etapa 19 |
| `ERR_PLT_ANCHO_W_RANGO` | Mapeo/GEMA-Mapeo/Sistema/backend/app/core/rules_plt.py:366 | Migrada y verificada (etapa 19) | `definitions/plt_positive.py:38` + `evaluators/plt_positive.py:5`; Excel estandar/compacto; gates y categoria compartida preservados | 166 diagnosticos previos; bloque 231 casos; regresion acumulada detallada en etapa 19 |
| `ERR_PLT_ANCHO_W_INCONGRUENTE` | Mapeo/GEMA-Mapeo/Sistema/backend/app/core/rules_plt.py:372 | Migrada y verificada (etapa 20) | `definitions/plt_geometry.py:23` + `evaluators/plt_geometry.py`; Excel estandar/compacto; contexto y tolerancia de reporte preservados | 140 diagnosticos previos; bloque 179 casos; regresion acumulada detallada en etapa 20 |
| `ERR_PLT_MUESTRA_VALIDA_LONG_INCONGRUENTE` | Mapeo/GEMA-Mapeo/Sistema/backend/app/core/rules_plt.py:378 | Migrada y verificada (etapa 20) | `definitions/plt_geometry.py:28` + `evaluators/plt_geometry.py`; Excel estandar/compacto; contexto y tolerancia de reporte preservados | 140 diagnosticos previos; bloque 179 casos; regresion acumulada detallada en etapa 20 |
| `ERR_PLT_MUESTRA_VALIDA_ANCHO_INCONGRUENTE` | Mapeo/GEMA-Mapeo/Sistema/backend/app/core/rules_plt.py:384 | Migrada y verificada (etapa 20) | `definitions/plt_geometry.py:33` + `evaluators/plt_geometry.py`; Excel estandar/compacto; contexto y tolerancia de reporte preservados | 140 diagnosticos previos; bloque 179 casos; regresion acumulada detallada en etapa 20 |
| `ERR_PLT_FUERZA_P_RANGO` | Mapeo/GEMA-Mapeo/Sistema/backend/app/core/rules_plt.py:390 | Migrada y verificada (etapa 19) | `definitions/plt_positive.py:42` + `evaluators/plt_positive.py:5`; Excel estandar/compacto; gates y categoria compartida preservados | 166 diagnosticos previos; bloque 231 casos; regresion acumulada detallada en etapa 19 |
| `ERR_PLT_DIRECCION_ROTURA_CATALOGO` | Mapeo/GEMA-Mapeo/Sistema/backend/app/core/rules_plt.py:396 | Migrada y verificada (etapa 16) | `definitions/plt_catalogs.py:21` + `evaluators/plt_catalogs.py:5`; Excel estandar y compacto; QA/QC PLT pendiente | Captura previa de 240 diagnosticos completos; bloque 256 casos; suite y cliente/UI detallados en etapa 16 |
| `ERR_PLT_TIPO_FRACTURA_CATALOGO` | Mapeo/GEMA-Mapeo/Sistema/backend/app/core/rules_plt.py:402 | Migrada y verificada (etapa 16) | `definitions/plt_catalogs.py:23` + `evaluators/plt_catalogs.py:5`; Excel estandar y compacto; QA/QC PLT pendiente | Captura previa de 240 diagnosticos completos; bloque 256 casos; suite y cliente/UI detallados en etapa 16 |
| `ERR_PLT_DIAMETRO_EQUIV_INCONGRUENTE` | Mapeo/GEMA-Mapeo/Sistema/backend/app/core/rules_plt.py:408 | Migrada y verificada (etapa 21) | `definitions/plt_formulas.py:27` + `evaluators/plt_formulas.py`; Excel estandar/compacto; precision y cadena de valores preservadas | 144 diagnosticos previos; bloque 188 casos; regresion acumulada detallada en etapa 21 |
| `ERR_PLT_FACTOR_F_INCONGRUENTE` | Mapeo/GEMA-Mapeo/Sistema/backend/app/core/rules_plt.py:414 | Migrada y verificada (etapa 21) | `definitions/plt_formulas.py:32` + `evaluators/plt_formulas.py`; Excel estandar/compacto; precision y cadena de valores preservadas | 144 diagnosticos previos; bloque 188 casos; regresion acumulada detallada en etapa 21 |
| `ERR_PLT_IS_INCONGRUENTE` | Mapeo/GEMA-Mapeo/Sistema/backend/app/core/rules_plt.py:420 | Migrada y verificada (etapa 21) | `definitions/plt_formulas.py:37` + `evaluators/plt_formulas.py`; Excel estandar/compacto; precision y cadena de valores preservadas | 144 diagnosticos previos; bloque 188 casos; regresion acumulada detallada en etapa 21 |
| `ERR_PLT_IS50_INCONGRUENTE` | Mapeo/GEMA-Mapeo/Sistema/backend/app/core/rules_plt.py:426 | Migrada y verificada (etapa 21) | `definitions/plt_formulas.py:42` + `evaluators/plt_formulas.py`; Excel estandar/compacto; precision y cadena de valores preservadas | 144 diagnosticos previos; bloque 188 casos; regresion acumulada detallada en etapa 21 |
| `ERR_PLT_FACTOR_K_INCORRECTO` | Mapeo/GEMA-Mapeo/Sistema/backend/app/core/rules_plt.py:432 | Migrada y verificada (etapa 22) | `definitions/plt_strength.py:40` + `evaluators/plt_strength.py`; K solo estandar; UCS/ISRM ambos Excel; resolver geologico contextual conservado | 268 diagnosticos previos; bloque 329 casos; regresion acumulada detallada en etapa 22 |
| `ERR_PLT_FACTOR_K_RANGO` | Mapeo/GEMA-Mapeo/Sistema/backend/app/core/rules_plt.py:438 | Migrada y verificada (etapa 22) | `definitions/plt_strength.py:35` + `evaluators/plt_strength.py`; K solo estandar; UCS/ISRM ambos Excel; resolver geologico contextual conservado | 268 diagnosticos previos; bloque 329 casos; regresion acumulada detallada en etapa 22 |
| `ERR_PLT_UCS_INCONGRUENTE` | Mapeo/GEMA-Mapeo/Sistema/backend/app/core/rules_plt.py:444 | Migrada y verificada (etapa 22) | `definitions/plt_strength.py:45` + `evaluators/plt_strength.py`; K solo estandar; UCS/ISRM ambos Excel; resolver geologico contextual conservado | 268 diagnosticos previos; bloque 329 casos; regresion acumulada detallada en etapa 22 |
| `ERR_PLT_RESISTENCIA_ISRM_CATALOGO` | Mapeo/GEMA-Mapeo/Sistema/backend/app/core/rules_plt.py:450 | Migrada y verificada (etapa 22) | `definitions/plt_strength.py:50` + `evaluators/plt_strength.py`; K solo estandar; UCS/ISRM ambos Excel; resolver geologico contextual conservado | 268 diagnosticos previos; bloque 329 casos; regresion acumulada detallada en etapa 22 |
| `ERR_PLT_CELDA_ANOMALA` | Mapeo/GEMA-Mapeo/Sistema/backend/app/core/rules_plt.py:456 | Migrada y verificada (etapa 25) | `definitions/plt_group_integrity.py:24` + `evaluators/plt_group_integrity.py` + puente grupal; ambos Excel; redondeo/prioridad preservados | 156 diagnosticos previos; bloque 209 casos; regresion acumulada en etapa 25 |
| `WRN_PLT_SECUENCIA_DESORDEN` | Mapeo/GEMA-Mapeo/Sistema/backend/app/core/rules_plt.py:462 | Migrada y verificada (etapa 24) | `definitions/plt_groups.py:23` + `evaluators/plt_groups.py` + `plt_group_reporting.py`; ambos Excel; agrupacion por adaptador conservada | 88 diagnosticos previos; bloque 139 casos; regresion acumulada en etapa 24 |
| `WRN_PLT_CELDA_INCOMPLETA` | Mapeo/GEMA-Mapeo/Sistema/backend/app/core/rules_plt.py:468 | Migrada y verificada (etapa 24) | `definitions/plt_groups.py:28` + `evaluators/plt_groups.py` + `plt_group_reporting.py`; ambos Excel; agrupacion por adaptador conservada | 88 diagnosticos previos; bloque 139 casos; regresion acumulada en etapa 24 |
| `WRN_PLT_CELDA_EXCEDENTE` | Mapeo/GEMA-Mapeo/Sistema/backend/app/core/rules_plt.py:474 | Migrada y verificada (etapa 24) | `definitions/plt_groups.py:33` + `evaluators/plt_groups.py` + `plt_group_reporting.py`; ambos Excel; agrupacion por adaptador conservada | 88 diagnosticos previos; bloque 139 casos; regresion acumulada en etapa 24 |
| `ERR_PLT_COORD_DUPLICADAS_EN_CELDA` | Mapeo/GEMA-Mapeo/Sistema/backend/app/core/rules_plt.py:480 | Migrada y verificada (etapa 25) | `definitions/plt_group_integrity.py:19` + `evaluators/plt_group_integrity.py` + puente grupal; ambos Excel; redondeo/prioridad preservados | 156 diagnosticos previos; bloque 209 casos; regresion acumulada en etapa 25 |
| `WRN_PLT_CARGA_P_ALTA` | Mapeo/GEMA-Mapeo/Sistema/backend/app/core/rules_plt.py:486 | Migrada y verificada (etapa 17) | `definitions/plt_load.py:21` + `evaluators/plt_load.py:5`; Excel estandar/compacto; UI integrada en etapa 33; severidad por operacion explicita | 180 diagnosticos previos; bloque 205 casos, suite aislada 14147 casos; cliente/UI detallados en etapa 17 |
| `ERR_PLT_CARGA_P_VERIFICACION` | Mapeo/GEMA-Mapeo/Sistema/backend/app/core/rules_plt.py:492 | Migrada y verificada (etapa 17) | `definitions/plt_load.py:22` + `evaluators/plt_load.py:5`; Excel estandar/compacto; UI integrada en etapa 33; severidad por operacion explicita | 180 diagnosticos previos; bloque 205 casos, suite aislada 14147 casos; cliente/UI detallados en etapa 17 |
| `ERR_PLT_OBSERVACION_OBLIGATORIA_CARGA_P` | Mapeo/GEMA-Mapeo/Sistema/backend/app/core/rules_plt.py:498 | Migrada y verificada (etapa 17) | `definitions/plt_load.py:23` + `evaluators/plt_load.py:5`; Excel estandar/compacto; UI integrada en etapa 34 con VACIO/identidad previos; condicion y limite compartidos | 180 diagnosticos previos; bloque 205 casos, suite aislada 14147 casos; cliente/UI detallados en etapa 17 |
| `WRN_PLT_GEOMETRIA_FUERA_NORMA` | Mapeo/GEMA-Mapeo/Sistema/backend/app/core/rules_plt.py:504 | Migrada y verificada (etapa 20) | `definitions/plt_geometry.py:38` + `evaluators/plt_geometry.py`; Excel estandar/compacto; contexto y tolerancia de reporte preservados | 140 diagnosticos previos; bloque 179 casos; regresion acumulada detallada en etapa 20 |

### QA/QC PLT frontend

| ID | Fuente auditada | Estado | Implementación nueva / consumidores | Pruebas y resultado |
|---|---|---|---|---|
| `PLT_MUESTRA_INVALIDA` | backend/app/validation/definitions/plt_identity.py:4-21 | Migrada y verificada | Etapa 35: ERR_PLT_MUESTRA_LETRA_INVALIDA; QA/QC/modal/prevalidacion UI, comparadores y severidades explicitos. Regeneracion previa/selector/grupos pendientes | tests/test_plt_ui_identity_rules.py: 150 casos; suite aislada 17257; cliente/UI 55 |
| `PLT_MUESTRA_DUPLICADA` | frontend/src/utils/pltQaQcRules.ts; front:615 (origen) | Migrada y verificada (etapa 36) | ERR_PLT_MUESTRA_DUPLICADA_EN_CELDA; definitions/plt_groups.py + plt_group_preview.py | Captura previa y regresion en etapa 36 |
| `PLT_MUESTRAS_CANTIDAD_ABCD` | frontend/src/utils/pltQaQcRules.ts; front:639 (origen) | Migrada y verificada (etapa 36) | RuleSpec propia frontend-only en definitions/plt_groups.py:73; no equivalente exacto Excel | Captura previa y regresion en etapa 36 |
| `PLT_MUESTRAS_ORDEN_ABCD` | frontend/src/utils/pltQaQcRules.ts; front:652 (origen) | Migrada y verificada (etapa 36) | WRN_PLT_SECUENCIA_DESORDEN; definitions/plt_groups.py + plt_group_preview.py | Captura previa y regresion en etapa 36 |
| `PLT_CODIGO_MUESTRA_SIN_GUION` | backend/app/validation/definitions/plt_identity.py:4-21 | Migrada y verificada | Etapa 35: ERR_PLT_CODIGO_MUESTRA_INCONGRUENTE; QA/QC/modal/prevalidacion UI, comparadores y severidades explicitos. Regeneracion previa/selector/grupos pendientes | tests/test_plt_ui_identity_rules.py: 150 casos; suite aislada 17257; cliente/UI 55 |
| `PLT_COORD_DUPLICADAS` | frontend/src/utils/pltQaQcRules.ts; front:665 (origen) | Migrada y verificada (etapa 37) | ERR_PLT_COORD_DUPLICADAS_EN_CELDA; definitions/plt_group_integrity.py + plt_coordinate_preview.py; precision comun, redondeo por consumidor | Captura previa y regresion en etapa 37 |
| `PLT_COORD_FUERA_FROM_TO` | frontend/src/utils/pltQaQcRules.ts; front:369; front:378 | Migrada y verificada (etapa 38) | definitions/plt_mapping_bounds.py + evaluators/plt_mapping_bounds.py + plt_mapping_preview.py; contexto de cabecera, solo UI | Captura previa y regresion en etapa 38 |
| `PLT_ELEVACION_FUERA_MAPEO` | frontend/src/utils/pltQaQcRules.ts; front:393 | Migrada y verificada (etapa 38) | definitions/plt_mapping_bounds.py + evaluators/plt_mapping_bounds.py + plt_mapping_preview.py; contexto de cabecera, solo UI | Captura previa y regresion en etapa 38 |
| `PLT_ELEVACION_VARIACION_MAPEO` | frontend/src/utils/pltQaQcRules.ts; front:401 | Migrada y verificada (etapa 38) | definitions/plt_mapping_bounds.py + evaluators/plt_mapping_bounds.py + plt_mapping_preview.py; contexto de cabecera, solo UI | Captura previa y regresion en etapa 38 |
| `PLT_LITOLOGIA_DISTINTA_MAPEO` | frontend/src/utils/pltQaQcRules.ts; front:419 | Pendiente | Pendiente de registrar | No ejecutadas para esta migración |
| `PLT_FACTOR_K_RANGO` | frontend/src/utils/pltQaQcRules.ts; front:433 | Pendiente | Pendiente de registrar | No ejecutadas para esta migración |
| `PLT_FACTOR_K_INCONGRUENTE` | frontend/src/utils/pltQaQcRules.ts; front:443 | Pendiente | Pendiente de registrar | No ejecutadas para esta migración |
| `PLT_DIMENSION_NO_POSITIVA` | backend/app/validation/definitions/plt_positive.py:7-12 | Migrada y verificada | Etapa 32: minimos D/L/W1/W2 compartidos con Excel; QA/QC, modal y prevalidacion de guardado UI. Constraints de grid pendientes | tests/test_plt_ui_positive_rules.py: 140 casos; suite aislada 16932; cliente/UI 47 |
| `PLT_GEOMETRIA_FUERA_NORMA` | frontend/src/utils/pltQaQcRules.ts; front:508 | Pendiente | Pendiente de registrar | No ejecutadas para esta migración |
| `PLT_DIAMETRO_EQUIV_TOLERANCIA` | frontend/src/utils/pltQaQcRules.ts; front:521 | Pendiente | Pendiente de registrar | No ejecutadas para esta migración |
| `PLT_FUERZA_P_NO_POSITIVA` | backend/app/validation/definitions/plt_positive.py:7-12 | Migrada y verificada | Etapa 32: minimos P compartidos con Excel; QA/QC, modal y prevalidacion de guardado UI. Constraints de grid pendientes | tests/test_plt_ui_positive_rules.py: 140 casos; suite aislada 16932; cliente/UI 47 |
| `PLT_CARGA_P_PRECAUCION` | backend/app/validation/definitions/plt_load.py:6-19 | Migrada y verificada | Etapa 33: binding de WRN_PLT_CARGA_P_ALTA; umbrales/predicado compartidos con Excel, QA/QC/modal/prevalidacion UI; diferencia de severidad explicita | tests/test_plt_ui_load_rules.py: 50 casos; suite aislada 16983; cliente/UI 50 |
| `PLT_CARGA_P_VERIFICACION` | backend/app/validation/definitions/plt_load.py:6-19 | Migrada y verificada | Etapa 33: binding de ERR_PLT_CARGA_P_VERIFICACION; umbrales/predicado compartidos con Excel, QA/QC/modal/prevalidacion UI; diferencia de severidad explicita | tests/test_plt_ui_load_rules.py: 50 casos; suite aislada 16983; cliente/UI 50 |
| `PLT_TIPO_FRACTURA_INVALIDO` | backend/app/validation/definitions/plt_catalogs.py:39-52 | Migrada y verificada | Etapa 30: binding de ERR_PLT_TIPO_FRACTURA_CATALOGO; QA/QC, modal, selectores remotos (etapa 31) y prevalidacion de guardado UI por servicio compartido con Excel | tests/test_plt_ui_catalog_rules.py: 73 casos; suite aislada 16786; cliente/UI 44 (etapa 31) |
| `PLT_DIRECCION_ROTURA_INVALIDA` | backend/app/validation/definitions/plt_catalogs.py:39-52 | Migrada y verificada | Etapa 30: binding de ERR_PLT_DIRECCION_ROTURA_CATALOGO; QA/QC, modal, selectores remotos (etapa 31) y prevalidacion de guardado UI por servicio compartido con Excel | tests/test_plt_ui_catalog_rules.py: 73 casos; suite aislada 16786; cliente/UI 44 (etapa 31) |

## Obligatorios y controles adicionales: inventario separado

No se suman como IDs de los catálogos anteriores. Los nombres con prefijo LOCAL de esta tabla son claves de seguimiento documental, no IDs existentes en la aplicación.

| Clave de seguimiento | Alcance / fuente auditada | Estado de migración |
|---|---|---|
| REQUIRED_MAPEO | `backend/app/validation/fields.py:2`: header, discontinuities y rmrGsi; emisor `service.py:64/:103`. | Pendiente; conservar listas y semántica de fila activa. |
| MANDATORY_PLT | `frontend/src/utils/mandatoryRules.ts:57/:171`: flags por campo y observación condicional. | Pendiente; resolver diferencias con esquema grid. |
| LOCAL_SCHEMA_EMPTY | `frontend/src/features/grid/schema/validationEngine.ts:7`: tokens vacíos. | Pendiente |
| LOCAL_SCHEMA_REQUIRED | `validationEngine.ts:45`: emptyPolicy block/warn/allowed. | Pendiente |
| LOCAL_SCHEMA_NUMERIC | `validationEngine.ts:69`: tipo numérico; revisar finitud y entero. | Pendiente |
| LOCAL_SCHEMA_POSITIVE | `validationEngine.ts:81`: num<0; 0 permitido actualmente. | Pendiente |
| LOCAL_SCHEMA_MIN_HARD | `validationEngine.ts:91`: mínimo bloqueante. | Pendiente |
| LOCAL_SCHEMA_MAX_HARD | `validationEngine.ts:101`: máximo bloqueante. | Pendiente |
| LOCAL_SCHEMA_MIN_SOFT | `validationEngine.ts:111`: mínimo recomendado. | Pendiente |
| LOCAL_SCHEMA_MAX_SOFT | `validationEngine.ts:121`: máximo recomendado. | Pendiente |
| LOCAL_SCHEMA_CUSTOM_MUESTRA | `frontend/src/features/grid/schema/pltColumns.ts:144`: ABCD. | Pendiente |
| LOCAL_SCHEMA_CUSTOM_CARGA | `pltColumns.ts:403`: bandas de P. | Pendiente |
| LOCAL_SCHEMA_CUSTOM_K | `pltColumns.ts:548`: K contra catálogo. | Pendiente |
| CELDA_DUPLICADA | `frontend/src/utils/qaQcRules.ts:47`: equivalencia local y snapshot DB. | Pendiente; distinto de duplicación de bloques Excel e igualdad SQL. |
| LOCAL_PENDING_VALIDATION | `frontend/src/App.tsx:729`: estado de validación remota y borrador fresco. | Pendiente; control operativo, no regla geotécnica. |
| LOCAL_COLLISION_CHECK | `frontend/src/utils/cellRegistry.ts:240`; `App.tsx:1593`: colisión contra registros existentes y fallos de red. | Pendiente |
| LOCAL_INPUT_NORMALIZATION | `VentanaForm.tsx:31`, `GeomecTable.tsx:88`, `gridStore.ts:200`: precisión, parseo, clamp, centinelas. | Pendiente; separar transformación y validación. |
| LOCAL_FORM_CATALOGS | `VentanaForm.tsx:216`; selects de `geomecColumns.ts:168`: pertenencia y autocompletado. | Pendiente |
| LOCAL_CREATE_RENAME | `CreateWindowModal.tsx:60/:132`; `routers/ventanas.py:960`: nombre, existencia, normalización. | Pendiente |
| LOCAL_DERIVED_GEOMETRY_GSI | `backend/app/validation/derived.py:23/:38`; `routers/ventanas.py:771`: derivados y sustitución. | Pendiente; decidir original/derivado. |
| LOCAL_PLT_FORMULAS | `frontend/src/utils/geomecColumns.ts:377`; `frontend/src/features/grid/schema/pltColumns.ts:333`; `backend/app/utils/plt_validator.py:843`: cadena PLT. | Pendiente; fórmulas duplicadas y distintas precondiciones. |
| LOCAL_TRANSPORT | `backend/app/schemas.py:21/:106`; `routers/validation.py:13`: DTO, tipos, defaults y límites de petición. | Pendiente; no tratar automáticamente como reglas configurables. |
| LOCAL_PERSISTENCE_REFERENCES | `routers/ventanas.py:783/:884`; `routers/plt.py:215`: referencias de catálogos. | Pendiente; integridad al guardar y contexto evaluable separados. |
| LOCAL_CATALOG_CACHE | `frontend/src/features/auditor/components/ReglasCatalogoView.tsx:52/:75`: API y cache local. | Pendiente; versionado e invalidación. |

Los campos individuales y flags de obligatoriedad se encuentran en `GEMA/docs/auditoria/data/ventanas_obligatorios.csv`. Los controles de entrada por superficie están en `ventanas_locales_completa.md`; los contratos en `contratos_guardado.md`. Este inventario adicional no se declara exhaustivo: cada descubrimiento durante implementación se añade aquí antes de migrarlo.

## Registro de ejecuciones

Etapa 1: separación de definiciones y evaluadores de ventanas, contrato RuleSpec/EvaluationContext y dispatcher estricto. Las 30 ventanas quedan verificadas para esta extracción; los 146 IDs restantes siguen pendientes. Esto no declara terminado el rediseño ni la paridad global.

- Antes de cambios: `python -m pytest tests/test_validation_rules.py -q` desde `Sistema/backend`: **54 passed**.
- Después: `python tests/run_validation_isolated.py` desde `Sistema/backend`: **137 passed**, 10 advertencias existentes de Pydantic. Este runner prohíbe SQL y no arranca la aplicación.
- Cliente: `node --test tests/test_validation_client.mjs` desde `Sistema`: **7 passed**, sin HTTP ni SQL reales.
- Caracterización: `tests/fixtures/window_rules_before_ssot.json` contiene 34 escenarios evaluados con WindowRule.fails del HEAD anterior; cada ID tiene prueba parametrizada contra esos resultados. Fuente original congelada por commit abajo. Incluye bordes, vacíos, -1, códigos con espacios, tipos exceptuados, unidades, JRC y rugosidad fraccional.
- Se detectó y corrigió una expectativa incorrecta de prueba: subir el máximo GSI no supera el límite de los catálogos combinados. La prueba correcta reduce el tope y comprueba su efecto. No se alteró la regla por ese fallo.
- Revisión: helper con default desactivado y enabled=True explícito sólo en definiciones existentes; rechazo de límites no finitos/tipos inválidos; escenario adicional de rugosidad fraccional.

Pendiente para etapas posteriores: estados no_evaluable/no_aplica explícitos, datos raw/normalizado/derivado por contrato completo, políticas por consumidor y persistencia/publicación de configuración, migración de legacy/PLT/locales. Los adaptadores y las transformaciones heredadas continúan documentados; su rediseño no se marca como completado.

## Decisiones y límites

Las discrepancias que necesitan decisión están en [decisiones.md](decisiones.md). No se considera que la aprobación general del rediseño seleccione automáticamente un comportamiento de negocio entre dos versiones divergentes.

Commit de referencia previo a cambios (sin commit nuevo): `e045dcd8659f6cb52f666685a9e85b96c766949f`.


## Etapa 2: condicion de agua 76/89

Se migraron los ocho IDs ERR/WRN_AGUA a definiciones con referencia explicita a evaluadores del motor. Registro acumulado: **38 verificadas por etapa y 138 pendientes** sobre las 176 entradas auditadas; controles sin ID siguen separados. El rediseño global permanece en curso.

- Definicion: `backend/app/validation/definitions/water.py`. Contiene mensajes, recomendaciones RBAC, severidad, scope, operaciones, columnas, escala y referencia al evaluador. Los valores estandar se derivan del catalogo existente, sin mantener otra lista manual.
- Evaluacion: `evaluators/water.py`; registro/validacion de parametros en `engine.py`. Precedencia preservada: ambos codigos, luego rango/coherencia/valor intermedio por edicion. Un rating fuera de rango no produce ademas incongruencia o advertencia intermedia.
- Compatibilidad: `legacy_values.py` extrae sin alterar la lectura de columnas normalizadas, centinelas y conversion entera heredada. `predicates.py` reexporta sus funciones para consumidores existentes. La conversion de 7.9 a 7 es comportamiento previo, no una politica nueva aprobada.
- Proyecciones: `registry.py` conserva orden de catalogo y export de recomendaciones, generandolos desde definiciones. `get_rule_severity` abastece catalogo, servicio y revision Excel sin cambiar las etiquetas actuales.
- Alcance preservado: dos reglas de codigo en preview/guardar/importacion/Excel; seis de ratings solo Excel. No se agregan inputs ni validaciones de ratings al formulario por esta migracion.
- Texto dependiente de limites/listas generado desde parametros para evitar catalogo obsoleto. Todavia no existe configuracion persistente editable ni overrides por consumidor.

### Evidencia ejecutada

Desde `Sistema/backend`: `python tests/run_validation_isolated.py` (o el mismo script mediante su ruta desde GEMA): **423 passed**, 10 advertencias preexistentes de Pydantic. Incluye las pruebas de agua, contratos API con SQL prohibido, reglas, perfiles geologicos y reportes/roles Excel.

Desde `Sistema`: `node --test tests/test_validation_client.mjs`: **7 passed**, sin HTTP/SQL reales.

`test_water_rules.py` compara los 263 escenarios de `tests/fixtures/water_rules_before_ssot.json`: columnas, valores, IDs, kwargs, orden de incidencias, mensajes de administrador, mensajes publicos y recomendaciones. La salida anterior se capturo antes de cambiar la evaluacion de agua; las plantillas originales se capturaron con `git show HEAD:Sistema/backend/app/validation/registry.py` del commit de referencia. Se verifican todos los IDs con algun incumplimiento; ademas hay pruebas de scope, parametros invalidos, efecto del limite, proyeccion del catalogo, severidad efectiva y orden de reglas.

No se probaron nuevos casos end-to-end de archivos Excel de campo, rendimiento con grandes lotes ni SQL/despliegue real. Las comparaciones caracterizan el comportamiento heredado con datos sinteticos y no aprueban sus posibles defectos de negocio. No hubo commit.

Conteo reproducible desde GEMA:

```powershell
$p='Mapeo/GEMA-Mapeo/Sistema/docs/ssot-reglas/registro-migracion.md'
$rows=@(Get-Content $p | Where-Object { $_ -match '^\| `[^`]+` \|' -and $_ -match 'Migrada y verificada' })
$rows.Count
```

Salida: **38**. El inventario de catalogos sigue conciliado en 176 filas unicas.


## Etapa 3: control estructural y efectos de voladura

Se migraron seis IDs adicionales: dos controles estructurales, dos limites de voladura y dos advertencias de valor intermedio. Acumulado: **44 entradas verificadas por etapa y 132 pendientes** de las 176 entradas de catalogos; las restricciones sin ID siguen en el inventario separado. Las etapas verifican extraccion e integracion con comportamiento preservado, no declaran terminado el rediseño completo.

### Implementacion

- `backend/app/validation/definitions/control_blast.py`: catalogos referenciados, valor omitido 0, escala de voladura, mensajes, etiquetas de categoria y recomendaciones RBAC. Las etiquetas de categoria se generan desde los mismos parametros; ya no repiten los limites en registry.py.
- `evaluators/catalogs.py`: evaluadores reutilizables de pertenencia numerica, fuera de escala y valor intermedio; la normalizacion legacy queda en la frontera. Respeta control76/control89/voladura76/voladura89 y precedencia de rango antes de advertencia.
- `contracts.py`: ReportRule comparte el contrato de metadatos de reporte; WaterRule se mantiene como alias compatible. Los nuevos ReportRule siguen desactivados por defecto.
- `registry.py`: composicion unica MIGRATED_RULES y validacion de IDs/parametros antes de crear el indice. El catalogo y la severidad de las reglas migradas consumen ese indice; se conserva el orden completo del registro anterior.
- `service.py`: proyeccion de parametros desde el mismo indice. No hay segundo conjunto manual de parametros para el frontend.
- Ninguna regla cambia de severidad, operacion o consumidor. No se agrega obligatoriedad ni correccion de datos. La conversion int(float(...)) y el tratamiento de centinelas quedan preservados y pendientes de la decision general DEC_SENTINEL.

### Comprobacion

Comandos desde `Sistema/backend`:

```powershell
python -m pytest tests/test_control_blast_rules.py -q
python tests/run_validation_isolated.py
```

Resultados: **167 passed** para el bloque; **590 passed**, con 10 advertencias existentes de Pydantic, para la suite aislada que prohibe SQL. Desde `Sistema`, `node --test tests/test_validation_client.mjs`: **7 passed**. `git diff --check` no reporto errores.

La fixture `tests/fixtures/control_blast_before_ssot.json` conserva **141 escenarios** capturados antes de sustituir el bloque, junto a hash SHA256 de predicates.py, orden completo de IDs y nombres de categorias. Compara callbacks completos (incluido orden), valores originales, mensajes admin/publico y recomendaciones. Hay incumplimiento caracterizado para cada ID. Las pruebas adicionales ejercitan parametros invalidos, duplicados globales, scope, efecto de parametros, valor 0, .9, 4.9 y -1.

Tambien se ejecuta `test_real_excel_diagnostic_uses_migrated_rules_and_severity`: genera un XLSX sintetico temporal y llama validate_bulk_excel, verifica errores/advertencias y el cambio de severidad por el indice. No usa archivos de campo ni BD. El cambio de severidad es solo monkeypatch de prueba y no publica una politica ni altera la configuracion persistente.

Conteos reproducibles desde GEMA:

```powershell
$p='Mapeo/GEMA-Mapeo/Sistema/docs/ssot-reglas/registro-migracion.md'
$rows=@(Get-Content $p | Where-Object { $_ -match '^\| `[^`]+` \|' -and $_ -match 'Migrada y verificada' })
$rows.Count
```

Salida: **44**. El total de filas de catalogos permanece en 176 IDs unicos; pendientes: 176 - 44 = **132**. Los 141 escenarios se cuentan con `len(json.load(open('tests/fixtures/control_blast_before_ssot.json', encoding='utf-8'))['scenarios'])` desde backend.

### Limites de este cierre

No se validaron carga/rendimiento con archivos de campo, SQL, despliegue ni configuracion publicada. La configuracion sigue en codigo; los overrides por consumidor y los estados no_evaluable/no_aplica siguen pendientes. Hay metadatos de familias anteriores que aun necesitan homologacion (por ejemplo, etiquetas de catalogo de agua con codigos literales); no se presenta todo Mapeo como SSOT funcional completo. Sin commit.


## Etapa 4: catalogos de discontinuidades y regresion de interfaz

Ocho IDs adicionales migrados: tipo de estructura (error y advertencia de alias), rellenos 1/2, JRC, rugosidad, forma y alteracion. Acumulado: **52 entradas verificadas por etapa y 124 pendientes** de las 176 entradas auditadas. Controles sin ID y capacidades pendientes se mantienen aparte.

### Implementacion y compatibilidad

- `backend/app/validation/definitions/structure_catalogs.py`: definiciones, referencias a catalogos, politica de parseo, alias declarado una vez, mensajes/recomendaciones y etiquetas de categoria de JRC, rugosidad, forma y alias generadas desde sus parametros.
- `evaluators/structure_catalogs.py`: pertenencia de texto, aviso de alias y rango de numeros ya preparados. No vuelve a interpretar un numero preparado como centinela.
- `predicates.py::validate_structural_row` conserva la resolucion de aliases de columna, el retorno global por TIPO -1 y la cola de validaciones de espesor, abertura, continuidad, DIP, distancia y geometria. Esta etapa no migra ni cambia esas relaciones.
- Un caso importante sigue igual: JRC bruto -1 se omite; JRC -1.5 se convierte en entero -1 y genera ERR_JRC_RANGO. Usar number() otra vez habria borrado ese incumplimiento, por eso se usa prepared_range.
- J solo advierte y no emite simultaneamente tipo invalido; no se convierte ni guarda automaticamente como JN. Los rellenos y la alteracion conservan su normalizacion de mayusculas/minusculas y centinelas.
- El indice compuesto y las proyecciones mantienen los IDs, orden completo del catalogo, severidades, campos y consumidores. No hay nueva regla ni nueva obligatoriedad habilitada.

### Pruebas backend

Desde `Sistema/backend`:

```powershell
python -m pytest tests/test_structure_catalog_rules.py -q
python tests/run_validation_isolated.py
```

Resultados: **224 passed** en el bloque; **814 passed**, con 10 advertencias de Pydantic ya existentes, en la suite aislada que prohibe SQL.

`tests/fixtures/structure_catalog_before_ssot.json` contiene **194 escenarios** capturados antes de sustituir la logica, con hash SHA256 del archivo fuente. Se comparan callbacks completos, valores/columnas, orden, mensajes admin/publico y recomendaciones; cada ID tiene un caso de incumplimiento. Incluye aliases de columnas, tipo J, tipo -1 que omite toda la fila, cambios de caso, numeros fraccionarios y campos invalidos simultaneos. Se comprueban parametros invalidos, efecto de cambiar limites/catalogos y las proyecciones de metadatos.

Tambien se ejecuta un XLSX sintetico temporal mediante validate_bulk_excel, comprobando diagnostico y severidad desde la definicion. Los escenarios validos/invalidos de la prueba de navegador se contrastan con evaluate_window para preview, guardar e importar.

### Pruebas de interfaz

Desde `Sistema/frontend`: `npm run build` paso TypeScript y Vite. Hubo advertencia de tamano de bundle; no impidio la compilacion. No se cambio codigo de producto frontend en esta etapa.

Desde `Sistema`:

```powershell
node --test --test-concurrency=1 tests/test_validation_client.mjs tests/test_ssot_structure_ui.mjs
```

Resultado: **8 passed**: siete pruebas de contrato cliente y una prueba real de App compilada en navegador Chrome instalado, headless y con contexto aislado. No se instalo un navegador ni una dependencia.

El smoke `tests/test_ssot_structure_ui.mjs` sirve dist en un puerto aleatorio de localhost, hace login sintetico y carga un borrador sintetico. Comprueba renderizado de mensajes para los ocho IDs; edita el campo JRC, recibe una revision limpia y verifica desaparicion de las alertas; retiene una respuesta invalida obsoleta, procesa una nueva valida y confirma que la vieja no restaura hallazgos. Se observaron cuatro peticiones de preview y cero recursos externos. El test cierra navegador/servidor en finally y prohibe mutaciones de API inesperadas.

La fixture `tests/fixtures/ssot_structure_preview.json` contiene draft/validDraft y respuestas invalid/valid generadas por el servicio Python, sin escribir manualmente las incidencias. Las pruebas backend comprueban que sus issues siguen coincidiendo con el motor actual; la version del ruleset se refresco sin cambiar textos ni payload de incidencias.

**Limite:** en el navegador todas las APIs estan interceptadas. Se verifica UI real, transporte/presentacion y rechazo de respuestas obsoletas; no una conexion frontend/backend/SQL de produccion. Seleccionar una respuesta limpia es controlado por el test: editar JRC no se presenta como reparacion de todos los errores del borrador. Tampoco se garantiza toda la interfaz por una sola prueba ni se prueba guardado real en BD.

### Conteo reproducible

Desde GEMA:

```powershell
$p='Mapeo/GEMA-Mapeo/Sistema/docs/ssot-reglas/registro-migracion.md'
$rows=@(Get-Content $p | Where-Object { $_ -match '^\| `[^`]+` \|' -and $_ -match 'Migrada y verificada' })
$rows.Count
```

Salida: **52**. El inventario permanece en 176 filas unicas; pendientes: 176 - 52 = **124**. Los 194 escenarios se cuentan con `len(json.load(open('tests/fixtures/structure_catalog_before_ssot.json',encoding='utf-8'))['scenarios'])` desde backend. `git diff --check` no reporto errores. Sin commit ni acceso a BD real.


## Etapa 5: relaciones estructurales y guardas de interfaz

Nueve IDs adicionales migrados: negativos de espesor, abertura, continuidad y espaciamiento; espesor frente a abertura; abertura frente a largo; rango DIP; numero entero de estructuras; distancia frente a celda. Acumulado: **61 entradas verificadas por etapa y 115 pendientes** entre los 176 IDs auditados. Los controles sin ID siguen separados. Terra colaboro en caracterizacion, definiciones y revision; la integracion y verificacion final se completaron en el agente principal.

### Implementacion

- `definitions/structure_relations.py`: nueve ReportRule con parametros, metadatos y operaciones existentes. `evaluators/structure_relations.py`: funciones puras y frontera de preparacion de valores; `engine.py`: whitelist y validacion tipada de parametros, incluidos tolerancia, escala y exclusiones.
- `thresholds.py`: fuente neutral de STRUCTURE_DISTANCE_TOLERANCE. GEOMECHANICAL_THRESHOLDS conserva su clave como proyeccion de compatibilidad; las definiciones toman la misma fuente sin crear imports circulares. No se introduce un editor en caliente de ese diccionario.
- ReportRule y `_report_rule` transportan tambien description, technical_formula, example_ok, example_error y tipo_mapeo. Es necesario para no perder la explicacion y ejemplos de la regla de distancia. La formula tecnica usa la misma constante de tolerancia; el nombre de categoria DIP deriva de los limites declarados.
- `predicates.py` delega solamente los segmentos numericos/dimensionales. Conserva fuera de la delegacion el retorno por TIPO centinela y la cola geometrica XYZ, aun pendiente de migrar.
- La distancia se devuelve sin redondear para esa geometria. Se preserva la diferencia de formato entre distancia negativa (largo recibido o 0) y distancia positiva excedida (largo redondeado a dos decimales).
- Se mantienen redondeos de dos decimales, exclusiones F/SZ/BED y conversion de abertura mm a m. Un valor que redondea a -1 conserva su trato heredado; no se mezclan normalizacion ni correccion silenciosa con esta migracion.
- No cambia ninguna severidad, obligatoriedad, scope u operacion. Las configuraciones nuevas siguen desactivadas por defecto.

### Pruebas ejecutadas

Desde `Sistema/backend`:

```powershell
python -m pytest tests/test_structure_relations_rules.py -q
python tests/run_validation_isolated.py
```

La comparacion inicial del bloque migrado paso con 481 pruebas (480 escenarios y orden del registro); se ampliaron despues los casos de metadatos, configuracion, consumidores y XLSX. La suite final aislada completa paso con **1322 passed**, 10 advertencias previas de Pydantic y SQL prohibido. Incluye todos los casos finales del bloque.

La fixture `tests/fixtures/structure_relations_before_ssot.json` contiene **480 escenarios** capturados antes de reemplazar la logica, con hash de fuente, metadatos y categorias. Incluye fronteras de redondeo, centinelas, tipos excluidos, aliases con 0, limites de tolerancia y escenarios con coordenadas padre. Se comparan callbacks completos, orden, texto admin/publico, recomendaciones e inmutabilidad de entrada. Se comprueba que ambos diagnosticos geometricos aun no migrados siguen apareciendo en sus escenarios.

Hay pruebas por cada ID de todas las propiedades de metadatos, validacion de parametros, proyeccion a catalogo, efecto de tolerancia/escala, coincidencia con preview/guardar/import y diagnostico Excel real sintetico. Un problema hallado durante revision fue que except_types=None pasaba la validacion y fallaba al evaluar; se corrigio el validador y se agregaron casos explicitos para rechazarlo.

Desde `Sistema/frontend`: `npm run build` paso TypeScript/Vite; permanecio la advertencia de tamano de bundle.

Desde `Sistema`:

```powershell
node --test --test-concurrency=1 tests/test_validation_client.mjs tests/test_ssot_structure_ui.mjs
```

Resultado final: **9 passed**. Son siete contratos de cliente y dos casos de App real compilada en Chrome headless: catalogos (ocho IDs) y relaciones (nueve IDs). Cada caso procesa cuatro revisiones con APIs interceptadas y cero recursos externos. Verifica alertas, limpieza, rechazo de respuesta obsoleta y ahora tambien el modal de guardado:

- Con errores criticos, la confirmacion esta deshabilitada.
- Con una revision limpia, se habilita.
- Al editar de nuevo, se bloquea mientras la nueva revision esta pendiente.
- Una respuesta antigua no repone alertas ni habilita un borrador incorrectamente.

El test siempre cancela el modal; no confirma ni envia un guardado a SQL. La fixture `tests/fixtures/ssot_structure_relations_preview.json` proviene de evaluate_window; los tests backend comparan sus incidencias con el servicio actual. Se refrescaron versiones conservando exactamente las incidencias.

### Limites y conteos

Las APIs del navegador estan interceptadas: se valida comportamiento real del frontend frente al contrato, no una conexion productiva ni un guardado real. Los escenarios Excel usan archivos sinteticos temporales. No se ejecutaron cargas con datos de campo, SQL real, despliegue ni commit. La geometria XYZ, configuracion persistente, overrides por consumidor y estados de evaluacion ampliados siguen pendientes.

Desde GEMA, el comando documental de conteo de filas con estado Migrada y verificada da **61**; 176 - 61 = **115** pendientes. Se mantienen 176 IDs unicos. Los escenarios se cuentan con `len(json.load(open('tests/fixtures/structure_relations_before_ssot.json',encoding='utf-8'))['scenarios'])` desde backend. `git diff --check` sin errores.


## Etapa 6: coordenadas estructurales respecto de la celda (2026-11-12)

Dos IDs adicionales migrados: ERR_COORD_ESTRUCTURA_FUERA_DE_CELDA y ERR_COORD_ESTRUCTURA_DISCREPANCIA_CALCULO. Acumulado: **63 entradas verificadas por etapa y 113 pendientes** sobre los 176 IDs auditados. No se incluyen controles sin ID en esa proporcion. Terra participo en caracterizacion, definiciones y revision; el agente principal integro el motor, pruebas y cierre.

### Implementacion y alcance

- `backend/app/validation/definitions/structure_geometry.py`: dos ReportRule con metadatos completos y umbral comun. La primera conserva severidad CRITICA y la segunda ADVERTENCIA pese a su prefijo ERR; no se deduce la severidad del nombre.
- `thresholds.py`: STRUCTURE_COORD_TOLERANCE como fuente; GEOMECHANICAL_THRESHOLDS mantiene su clave de compatibilidad proyectada. Mensajes, formulas y el ejemplo que declara esa tolerancia se generan desde la misma fuente, manteniendo 0.30 y sin ocultar precisiones mas finas.
- `contracts.py`: parent_coords opcional en EvaluationContext. `evaluators/structure_geometry.py` prepara una vez las metricas por fila y contiene calculo puro, sin SQL ni correcciones.
- Se conserva la proyeccion sobre una recta sin limitar t al intervalo [0,1]. No se sustituyo por una distancia al segmento. La comparacion es estrictamente mayor que la tolerancia antes de redondear valores para mensajes.
- La diferencia respecto del punto calculado requiere Dist. de estr. positiva. Padres ausentes/incompletos o degenerados omiten ambas reglas; no se imponen campos obligatorios nuevos ni se presenta la ausencia como un nuevo estado aprobado.
- Scope y operaciones siguen exclusivamente backend/excel_review, con view carga_revision. El servicio de ventana no aporta el contexto padre y estas reglas no se activaron en preview, guardado o importacion. Los tests comprueban explicitamente esa exclusion.
- Se mantienen metadatos, orden global, columnas, recomendaciones y export de compatibilidad. El ejemplo historico de la primera regla con desviacion menor a 0.03 m se conserva como ejemplo, no se interpreta como umbral de evaluacion (el umbral vigente es 0.30 m).

### Pruebas backend

Desde `Sistema/backend`:

```powershell
python -m pytest tests/test_structure_geometry_rules.py -q
python tests/run_validation_isolated.py
```

Resultados finales: **803 passed** en el bloque; **2126 passed** y 10 advertencias previas de Pydantic en la suite aislada que prohibe SQL.

La fixture `tests/fixtures/structure_geometry_before_ssot.json` contiene **784 escenarios** y hashes del estado previo. Incluye los 480 escenarios previos de relaciones, validados de nuevo, y 304 casos geometricos adicionales. Compara el flujo estructural completo, orden, campos/valores/kwargs, mensajes admin/publico y recomendaciones, ademas de metadatos/categorias y orden del catalogo.

Casos comprobados: coordenadas faltantes, origen, aliases, padres inexistentes/degenerados, recta 3D, limites de tolerancia, proyeccion fuera de extremos, distintas distancias, TIPO centinela e inmutabilidad. Se verifica que la preparacion pesada se realiza una vez para las dos reglas y que cambiar su parametro modifica la comparacion.

Un test adicional revelo una expectativa incorrecta sobre un cero en y: get_row_val tambien resuelve aliases por nombre normalizado, por lo que el cero se conserva salvo que un alias exacto Y con valor None lo sombree. Se corrigio la expectativa del test y se conservaron ambos casos, sin cambiar la semantica productiva.

Se ejecuto validate_bulk_excel con un XLSX sintetico que proporciona FROM/TO y xyz, verificando la incidencia critica y la advertencia, y que el reporte usa la severidad de la definicion. Los tests de API verifican respuesta publica del catalogo y filtros por vista, sin acceder a BD.

### Interfaz y catalogo

Desde `Sistema/frontend`: `npm run build` paso TypeScript/Vite; advertencia de bundle grande sin error de compilacion. No se modifico codigo de producto frontend.

Desde `Sistema` se ejecutaron:

```powershell
node --test tests/test_validation_client.mjs
node --test tests/test_ssot_structure_ui.mjs
```

Resultados: **7 passed** en contratos cliente y **3 passed** en App real construida, Chrome headless y servidor localhost con puerto aleatorio. Se mantienen los dos escenarios QA/QC anteriores (alertas, respuestas obsoletas y guardas de confirmacion); se suma un escenario del Diccionario de Reglas.

El nuevo caso usa `tests/fixtures/ssot_geometry_catalog.json`, una proyeccion publica del catalogo del servicio. Busca ambos IDs, verifica version, severidad y categoria; abre ambos modales y comprueba descripcion, formula, plantilla y columnas. Verifica scope solo Excel y que no se solicita preview de ventana en ese escenario. El backend contrasta los datos de la fixture con las definiciones vigentes.

Limite: las APIs del navegador estan interceptadas y no se ejecuta geometria en el browser. Esta prueba verifica presentacion/contrato real de la interfaz; no habilita una regla de Excel para QA/QC ni sustituye una prueba de produccion. Los reportes nuevos son sinteticos, no archivos de campo. Sin DB real, instalacion de dependencias, despliegue ni commit.

### Conteos reproducibles

El comando documental de filas Migrada y verificada, desde GEMA, da **63**:

```powershell
$p='Mapeo/GEMA-Mapeo/Sistema/docs/ssot-reglas/registro-migracion.md'
$rows=@(Get-Content $p | Where-Object { $_ -match '^\| `[^`]+` \|' -and $_ -match 'Migrada y verificada' })
$rows.Count
```

Se conservan 176 IDs unicos; pendientes: 176 - 63 = **113**. Los escenarios se cuentan con `len(json.load(open('tests/fixtures/structure_geometry_before_ssot.json',encoding='utf-8'))['scenarios'])` desde backend. Los 304 casos nuevos se obtienen como 784 - 480. `git diff --check` sin errores.

Permanece pendiente el resto de reglas legacy, PLT y controles locales, la configuracion persistente y overrides por consumidor, y los estados no_evaluable/no_aplica explicitos. No se declara completado el SSOT global ni la paridad funcional de todos los consumidores.

## Etapa 7: RQD por edicion y campania (2026-11-12)

Se migran las seis entradas RQD de la tabla anterior: porcentaje superior al maximo, advertencia de puntaje y correspondencia porcentaje/puntaje, para ediciones 76 y 89. Acumulado documental: **69 verificadas y 107 pendientes** sobre 176 entradas auditadas; no equivale a completar todos los controles sin ID ni toda la paridad frontend/backend.

### Definicion, logica y consumidores

- `backend/app/validation/definitions/rqd.py:6-10`: fuente de maximo, escala, objetivos discretos, bandas, tolerancia y campanias discretas. Las definiciones y sus textos dependientes se construyen en `:13-45`; categorias en `:49-57`. Registry proyecta metadatos/recomendaciones desde estas definiciones; no mantiene copias manuales de esas seis reglas.
- `backend/app/validation/evaluators/rqd.py`: predicados separados de la configuracion; adaptador de columnas/numeros y orden de callbacks. `prepare_expected` decide por edicion y campania y llama a la interpolacion existente; no se guarda una formula ejecutable en la configuracion.
- `backend/app/validation/predicates.py:150`: integracion con el flujo geomecanico existente. `engine.py` registra los evaluadores y rechaza parametros invalidos. `registry.py:457-462` proyecta las entradas del catalogo y `get_rule_severity` la politica de severidad.
- Alcance preservado: `backend` / `excel_review`, activas como antes (`definitions/rqd.py:33-37`). No se agregan a preview, guardar ni importar ventanas. Las pruebas verifican esa exclusion y un reporte Excel sintetico; el navegador muestra sus metadatos mediante el catalogo.

Se conserva redondeo del puntaje a dos decimales, redondeo Python del porcentaje para bandas discretas y tolerancia estricta de discrepancia. Edicion 76 siempre discreta; 89 discreta para campania 2021 y continua en las demas, incluida campania ausente. La advertencia 76 no impide comparar; la advertencia 89 fuera de escala omite su comparacion. Porcentaje superior al maximo puede coexistir con una discrepancia. Casos y orden se contrastan con la salida previa completa.

La interpolacion continua backend y su recorte existentes se conservan en `app/utils/interpolation.py`, llamados desde `evaluators/rqd.py:29`. No se declara resuelta la divergencia con la interpolacion frontend, ni se agrega regla de porcentaje negativo ni correccion automatica del dato original. Las reglas migradas son detecciones; el redisenio general de datos originales/normalizados/derivados sigue pendiente.

### Verificacion reproducible

Desde `Sistema/backend`:

```powershell
python -m pytest tests/test_rqd_rules.py -q --tb=short
python tests/run_validation_isolated.py
python -c "import json; f=json.load(open('tests/fixtures/rqd_before_ssot.json',encoding='utf-8')); print(len(f['scenarios']), len(f['alias_scenarios']), len(f['metadata']))"
```

Resultados: **1288 passed** en RQD; **3414 passed**, con 10 advertencias previas de Pydantic, en la suite aislada que prohibe SQL. Fixture previa: **1216 escenarios y 40 de aliases**, total 1256, y seis metadatos; contiene hashes de la captura previa. No se modificaron los resultados esperados de esa captura para ajustar la nueva implementacion.

Se comparan IDs/columnas/valores/kwargs/orden, mensajes administrativos/publicos, recomendaciones, metadatos, categorias, orden de registro e inmutabilidad. Se suman rechazo de configuracion invalida, efecto de cambiar maximo/tolerancia, seleccion por campania, exclusiones de consumidores, reporte XLSX sintetico y severidad tomada de la definicion. El test de fixture publica normaliza mediante JSON los tuples Python de bandas a arrays del contrato HTTP.

Desde `Sistema/frontend`: `npm run build` paso TypeScript/Vite; permanece la advertencia de bundle grande. Desde `Sistema`:

```powershell
node --test --test-concurrency=1 tests/test_validation_client.mjs tests/test_ssot_structure_ui.mjs
```

Resultado final: **11 passed** (siete contratos cliente y cuatro pruebas Chrome sobre App construida). El escenario nuevo abre los seis IDs RQD en el Diccionario de Reglas y verifica categoria, severidad, descripcion, plantilla y columnas, sin inventar formula tecnica ausente. Los escenarios previos conservan comprobaciones QA/QC, respuestas tardias y guardas de confirmacion. Las APIs usan autenticacion sintetica y respuestas interceptadas; no se guarda ni se conecta a BD real.

El primer intento de navegador fue bloqueado por el sandbox al acceder a localhost; se repitio con permiso de ejecucion fuera del sandbox. El nuevo test encontro selectores ambiguos porque categoria y descripcion coinciden en RQD: se precisaron los selectores del test por encabezado/seccion, sin modificar producto. El resultado final arriba corresponde a la repeticion completa exitosa.

### Conciliacion y limites

Desde la raiz del repositorio de Mapeo:

```powershell
$p='Sistema/docs/ssot-reglas/registro-migracion.md'
$rows=@(Get-Content -LiteralPath $p -Encoding utf8 | Where-Object { $_ -match '^\| `[^`]+` \|' -and $_ -match 'Migrada y verificada' })
$rows.Count
```

Resultado **69**. El total documental sigue siendo 176 IDs unicos; pendientes = 176 - 69 = **107**. La cuenta incluye filas de catalogos, no conceptos de negocio independientes. Las etapas anteriores conservan sus resultados historicos; el acumulado vigente es el de este cierre.

Pendientes: demas reglas legacy/PLT/controles locales, persistencia/publicacion de configuracion, overrides por consumidor, estados no_evaluable/no_aplica y decisiones de normalizacion/interpolacion. Cambiar parametros hoy exige editar Python y reiniciar/desplegar; los monkeypatch de pruebas no son una interfaz de configuracion en caliente. Sin BD real, despliegue ni commit.

## Etapa 8: espaciamiento promedio y puntajes (2026-11-12)

Se migran diez entradas del registro: promedio negativo/cero, rango de puntaje, advertencia de entero ajeno al catalogo y correspondencia promedio/puntaje, por ediciones 76 y 89. Acumulado vigente: **79 entradas verificadas y 97 pendientes**, de 176 IDs auditados. Se mantienen los resultados historicos de etapas anteriores; estos conteos no incluyen todos los controles sin ID.

### Implementacion y comportamiento preservado

- `backend/app/validation/definitions/spacing.py:5`: rangos, catalogos discretos y bandas por edicion. `:11` declara precision del promedio/puntaje/valor visual y epsilon de frontera. `:14` genera textos dependientes de parametros y politica; `:43-52` declara las diez entradas. No se almacenan expresiones ejecutables en configuracion.
- `backend/app/validation/evaluators/spacing.py:6-46`: comparaciones de signo, cero, rango, catalogo y correspondencia; `:30` calcula los puntajes exacto/visual. `:49` prepara numeros sin alterar el diccionario original; `:59` adapta columnas y callbacks preservando su orden.
- `predicates.py` delega el bloque geomecanico a `validate_spacing_properties`. `registry.py` proyecta sus metadatos y recomendaciones mediante `_report_rule`/`SPACING_RULES_BY_CODE`; `engine.py` registra cinco tipos de evaluador y valida parametros antes de usarlos. Referencias localizables con el comando de abajo.
- Alcance conservado: `backend` / `excel_review`, activas como antes (`definitions/spacing.py:36-39`). Catalogo expuesto por servicio; no se habilitan para preview, guardar ni importar ventanas. La prueba de reporte usa XLSX sintetico y verifica que la severidad efectiva sale de la definicion.

El promedio se redondea a tres decimales y el puntaje a dos. La regla de alineacion acepta tanto la banda del promedio preparado (con epsilon 1e-9) como la de su visualizacion a dos decimales. Conserva la condicion de puntaje entero, dentro de rango y perteneciente al catalogo, y promedio positivo antes de comparar (`evaluators/spacing.py:20-46`). Epsilon y precisiones son parametros, no literales repetidos en ramas por edicion.

Se conservan conductas heredadas: puntaje cero bruto omite evaluacion; un valor no cero que redondea a cero llega a rango (`:49-56`). Puntajes fraccionarios en rango omiten catalogo/alineacion. -1 y '-1.0' se tratan como ausentes por `legacy_values.py:34-41`; otros negativos si llegan a la regla. No se activa nueva obligatoriedad ni se corrige el dato original. La politica de centinelas y los estados no_evaluable/no_aplica permanecen pendientes.

`app/core/catalogs.py:103-117` conserva las tablas legadas ESPACIAMIENTO_R89_CATALOG y ESPACIAMIENTO_R76_CATALOG. La busqueda de referencias solo encuentra esas definiciones y los imports de `predicates.py`/`excel.py`; el nuevo evaluador no las consume. No se declara eliminada toda duplicacion documental: las tablas de presentacion/display y el resto de formulas frontend todavia deben conciliarse en etapas posteriores. El alcance verificado aqui es la migracion de las diez entradas del reporte.

```powershell
rg -n 'validate_spacing_properties|SPACING_RULES|spacing_' Sistema/backend/app/validation/predicates.py Sistema/backend/app/validation/registry.py Sistema/backend/app/validation/engine.py
rg -n 'ESPACIAMIENTO_R76_CATALOG|ESPACIAMIENTO_R89_CATALOG' Sistema/backend/app Sistema/frontend/src
```

### Pruebas y evidencia

Se capturo `backend/tests/fixtures/spacing_before_ssot.json` antes de sustituir el bloque, con hashes SHA256 del codigo previo de predicates/registry, salidas completas del validador geomecanico y metadatos. No se cambiaron sus resultados esperados despues de integrar el motor.

Desde `Sistema/backend`:

```powershell
python -m pytest tests/test_spacing_rules.py -q --tb=short
python tests/run_validation_isolated.py
python -c "import json; f=json.load(open('tests/fixtures/spacing_before_ssot.json',encoding='utf-8')); print(len(f['scenarios']),len(f['metadata']))"
```

Resultados: **3179 passed** del bloque; **6593 passed** y diez advertencias previas de Pydantic en la suite aislada que prohibe SQL. La fixture contiene **3143 escenarios y diez metadatos**, contados con el ultimo comando. Se compara flujo completo, columnas/valores/IDs/kwargs/orden, mensajes administrativos/publicos, recomendaciones e inmutabilidad. Las pruebas tambien verifican cobertura de incumplimiento para cada ID, categorias/orden, parametros invalidos, efecto de cambiar limites y precision visual, fronteras de epsilon, scope, reporte sintetico y severidad.

Desde `Sistema/frontend`: `npm run build`, correcto; advertencia existente por tamano del bundle. Desde `Sistema`:

```powershell
node --test --test-concurrency=1 tests/test_validation_client.mjs tests/test_ssot_structure_ui.mjs
```

**12 passed**: siete contratos cliente y cinco escenarios de interfaz. El escenario nuevo busca y abre cada entrada de espaciamiento en la App construida, verifica metadatos y scope Excel, sin llamadas a preview en ese escenario. Fixture `tests/fixtures/ssot_spacing_catalog.json` contrastada contra el contrato publico del backend por pytest. Se conservan las pruebas QA/QC de alertas, respuestas obsoletas y guardas de confirmacion de etapas previas.

Limites de la prueba UI: Chrome local con APIs interceptadas/autenticacion sintetica; sin backend real, guardado ni SQL. Verifica presentacion y contrato, no toda la operacion de campo. No se modifico codigo de producto frontend.

### Conciliacion

Desde la raiz de Mapeo, comando para las entradas y estados documentales:

```powershell
$p='Sistema/docs/ssot-reglas/registro-migracion.md'
$rows=@(Get-Content -LiteralPath $p -Encoding utf8 | Where-Object { $_ -match '^\| `[^`]+` \|' })
$rows.Count
@($rows | Where-Object { $_ -match 'Migrada y verificada' }).Count
@($rows | Where-Object { $_ -match '\| Pendiente \|' }).Count
```

Salida: **176 / 79 / 97**. Los diez IDs del bloque se obtienen por `len(SPACING_RULES)` tras importar `app.validation.definitions.spacing` desde backend, y coinciden con diez fichas de etapa 8. `git diff --check` correcto; se conservaron finales de linea LF para evitar cambios masivos de formato.

No se declara completado el SSOT general. Siguen pendientes resistencia/dureza, otras reglas legacy/PLT/controles locales y decisiones de homologacion. Configuracion persistente, publicacion, overrides por consumidor y cuatro estados siguen pendientes; editar estos parametros aun exige cambiar Python y reiniciar/desplegar. Sin DB real, despliegue ni commit.

## Etapa 9: dureza y resistencia con dependencia de UCS/campania (2026-11-12)

Siete entradas adicionales migradas: dureza invalida, limite de puntaje y correspondencia dureza/puntaje para ambas ediciones, mas advertencia de puntaje no estandar 76. Acumulado vigente **86 verificadas / 90 pendientes**, sobre 176 entradas de catalogos; no se cuentan controles sin ID como migrados.

### Definicion y evaluacion

- `backend/app/validation/definitions/resistance.py:3` consume `RESISTENCIA_RATING_CATALOG` de `app/core/catalogs.py:24-32`; no agrega otra tabla literal de durezas/puntajes. `:5-7` declara tolerancia, campanias continuas y precision; `:10-39` construye parametros, textos y scope; `:44-50` enumera las siete reglas.
- `evaluators/resistance.py:7-26` evalua codigo, rango y advertencia discreta. `:29-41` prepara valor esperado y etiqueta de diagnostico; `:44-46` compara tolerancia; `:49-57` adapta y redondea entradas sin modificar la fila; `:60-81` conserva el orden y las condiciones de emision.
- `predicates.py:99` delega en el nuevo adaptador; `registry.py:397-403` proyecta las definiciones. `engine.py:8-11` registra cuatro tipos de evaluador y `:110` inicia su validacion de configuracion. Severidad y metadatos se obtienen mediante las mismas proyecciones de etapas anteriores.

Dureza invalida conserva scope frontend/backend y preview/guardar/import/Excel; las otras cinco entradas mantienen backend/Excel (`definitions/resistance.py:34-39`). Las pruebas de servicio contrastan las tres operaciones de ventana; las de Excel verifican diagnosticos y cambio de severidad desde definicion. No se amplia la aplicacion de las reglas de puntaje al formulario.

El rating 76 se contrasta con el catalogo si la dureza es valida. Solo ante dureza ausente/invalida se comprueba cercania a un objetivo discreto para advertir, y solo dentro de escala. El rating 89 requiere dureza presente; campanias 2021/2022/2023 con UCS disponible usan `rating_continuo_r1`; sin UCS recurren al catalogo si el codigo es valido. Demas campanias usan catalogo discreto. Se preserva redondeo de puntaje a dos decimales y discrepancia estricta mayor a 0.2 (`evaluators/resistance.py:22-57`).

Caso heredado preservado: codigo 89 invalido con puntaje en escala, fuera de las campanias continuas, emite otra vez ERR_DUREZA_89_INVALIDA (`:77-81`). El flujo puro previo tambien lo hacia; las pruebas comparan ambos callbacks. No se introduce deduplicacion ni cambios de politica en esta migracion. La deduplicacion del consumidor de ventana por codigo/campo/fila permanece en `service.py:56-58`.

La interpolacion UCS sigue en `app/utils/interpolation.py:61`, invocada desde `evaluators/resistance.py:35`. No se declara homologada con todas las formulas frontend ni se cambia el dato original. La tabla core sigue siendo fuente de ratings, mientras la politica de validacion queda en definitions/resistance.py; sus proyecciones se construyen al importar, no son configuracion editable en caliente.

### Entrada sin emisor: se mantiene pendiente

WRN_RESISTENCIA_89_VALOR_ALEJADO NO se cuenta entre las siete migradas. Conserva descriptor/recomendacion en `registry.py:404-411` y `:670-673`, y permanece desactivada en `:764`. No hay emisor para ese ID en el codigo de aplicacion localizado por:

```powershell
rg -n 'WRN_RESISTENCIA_89_VALOR_ALEJADO' Sistema/backend/app
```

Salida resumida: cuatro coincidencias, todas en registry.py (clave, codigo, recomendacion e INACTIVE). No se inventa una funcion a partir del texto ni se activa la advertencia. La prueba `test_inactive_89_warning_remains_outside_migrated_family` asegura que siga fuera del bloque y desactivada. Esto conserva la deuda explicitamente; no se considera regla retirada.

### Pruebas reproducibles

Desde `Sistema/backend`:

```powershell
python -m pytest tests/test_resistance_rules.py -q --tb=short
python tests/run_validation_isolated.py
python -c "import json; f=json.load(open('tests/fixtures/resistance_before_ssot.json',encoding='utf-8')); print(len(f['scenarios']),len(f['metadata']))"
python -c "from app.validation.definitions.resistance import RESISTANCE_RULES; print(len(RESISTANCE_RULES))"
```

Resultados **1553 passed** del bloque; **8146 passed**, diez advertencias previas de Pydantic, en suite aislada con SQL prohibido. Fixture anterior: **1524 escenarios / siete metadatos**, con hashes del codigo capturado antes de sustituir el bloque. Se comparan callbacks completos y orden, valores, mensajes administrativos/publicos, recomendaciones, metadatos, categorias e inmutabilidad, sin regenerar las respuestas esperadas despues de integrar.

Casos: dureza ausente/invalida/valida y aliases, centinelas, escala y redondeo, campanias con/sin UCS, caida al discreto, duplicacion heredada de codigo invalido 89, tolerancia, validacion de parametros, efectos de cambiar campanias/tolerancia, scope, severidad y desactivacion. Reporte XLSX sintetico y fixtures publicas contrastadas contra servicio vigente; no hay datos reales.

Desde `Sistema/frontend`: `npm run build`, correcto con advertencia existente de bundle grande. Desde `Sistema`:

```powershell
node --test --test-concurrency=1 tests/test_validation_client.mjs tests/test_ssot_structure_ui.mjs
```

Resultado **14 passed**: siete contratos cliente y siete escenarios Chrome sobre App construida. Nuevos escenarios: QA/QC de ambos errores de dureza (aparicion, limpieza, respuesta obsoleta y guardas de confirmacion) y catalogo de las cinco reglas Excel, con modales de metadatos. Usa `tests/fixtures/ssot_resistance_preview.json` y `ssot_resistance_catalog.json`; APIs interceptadas, autenticacion sintetica, sin guardado ni backend/SQL reales. Es prueba de presentacion y contrato, no evaluacion Python en el navegador. No se modifico producto frontend.

### Conciliacion y limites

Desde la raiz de Mapeo:

```powershell
$p='Sistema/docs/ssot-reglas/registro-migracion.md'
$rows=@(Get-Content -LiteralPath $p -Encoding utf8 | Where-Object { $_ -match '^\| `[^`]+` \|' })
$rows.Count
@($rows | Where-Object { $_ -match 'Migrada y verificada' }).Count
@($rows | Where-Object { $_ -match '\| Pendiente \|' }).Count
```

Salida **176 / 86 / 90**. El bloque cuenta siete definiciones mediante el comando Python anterior y siete filas de etapa 9. La advertencia 89 sigue en las pendientes. `git diff --check` correcto.

Pendientes: resto de reglas legacy/PLT/controles locales, decisiones de normalizacion e interpolacion, persistencia/publicacion y overrides por consumidor, estados no_evaluable/no_aplica. Editar politica aun requiere cambiar Python y reiniciar/desplegar. No se declara SSOT global completo. Sin BD real, despliegue ni commit.

## Etapa 10: DIP del talud y RMR reportado (2026-11-12)

Tres entradas adicionales migradas: ERR_DIP_TALUD_RANGO, ERR_RMR_76_CERO y ERR_RMR_89_CERO. Acumulado vigente **89 verificadas / 87 pendientes** sobre 176 entradas de catalogos. No implica completar controles sin ID ni homologar todas las formulas frontend.

### Definiciones y consumidores

- `backend/app/validation/definitions/header_checks.py:4-5`: rango DIP, precision, tratamiento de negativos/centinela y limite RMR. `:8-22` construye los descriptores con textos derivados; `:25` declara el bloque. `category_names` proyecta los textos de categorias desde esos mismos parametros.
- `evaluators/header_checks.py:6-13`: comparaciones sobre numeros preparados (fuera de rango o menor/igual al limite). `:16-21` convierte con sanitize_value y redondea solo cuando la definicion lo indica. `:24-34` conserva campos, valores y kwargs de cada callback.
- `predicates.py` conserva sus funciones publicas y delega encabezado/geomecanica en `validate_header_checks`. `registry.py` proyecta reglas y nombres de categoria; `engine.py` registra report_range/report_at_most y valida limites, precision y flag de negativos. Ubicaciones exactas localizables con el comando siguiente.

```powershell
rg -n 'validate_header_checks|HEADER_CHECK_RULES|HEADER_CATEGORY_NAMES|report_range|report_at_most' Sistema/backend/app/validation/predicates.py Sistema/backend/app/validation/registry.py Sistema/backend/app/validation/engine.py
```

DIP conserva alcance frontend/backend y las cuatro operaciones de RuleSpec; RMR se limita a backend/Excel (`definitions/header_checks.py:12-22`, `contracts.py:5-30`). Las pruebas comprueban DIP en preview/guardar/import, exclusion de RMR en esos resultados y diagnosticos de las tres reglas en XLSX sintetico. Se conserva el metadato de columna RMR76 con dos espacios, mientras el callback utiliza el nombre con un espacio como antes (`header_checks.py:20-25`); get_row_val mantiene resolucion normalizada.

DIP permite negativos y se redondea a dos decimales antes de comparar. -1 es un angulo valido, no centinela omitido. RMR no redondea y conserva sanitize_value con allow_negative=False: -1 se omite, otros valores negativos y cero disparan la regla (`evaluators/header_checks.py:16-21`, `legacy_values.py:28-41`). El texto legado dice 'no puede ser 0', aunque la condicion es <= 0; no se cambia esa redaccion o semantica en silencio. Datos ausentes no activan nueva obligatoriedad.

Las definiciones separan metadatos/parametros de preparacion y evaluacion, sin expresiones ejecutables en configuracion. No se altera entrada original, no se añade un motor de reglas de RMR al frontend ni se cambia el calculo de RMR de la interfaz. Centinelas, estados no_evaluable/no_aplica y configuracion persistente siguen pendientes.

### Pruebas reproducibles

Desde `Sistema/backend`:

```powershell
python -m pytest tests/test_header_checks.py -q --tb=short
python tests/run_validation_isolated.py
python -c "import json; f=json.load(open('tests/fixtures/header_checks_before_ssot.json',encoding='utf-8')); print(len(f['scenarios']),len(f['metadata']))"
python -c "from app.validation.definitions.header_checks import HEADER_CHECK_RULES; print(len(HEADER_CHECK_RULES))"
```

Resultado final: **805 passed** del bloque; **8951 passed** con diez advertencias previas de Pydantic en suite aislada que prohibe SQL. La captura previa contiene **780 escenarios / tres metadatos**, contados por el comando anterior, y hashes de predicates.py/registry.py antes de sustituir los bloques. No se regeneran salidas esperadas para hacer coincidir la migracion.

Se contrastan los flujos completos de encabezado y propiedades geomecanicas: IDs, valores, columnas/kwargs/orden, mensajes admin/publico, recomendaciones, categorias, orden del registro e inmutabilidad. Casos de limites, redondeo y aliases, centinelas, negativos y positivos pequenos. Pruebas adicionales verifican parametros invalidos, cambio de precision/umbral, proyeccion de textos, scope, severidad/desactivacion y reporte XLSX sintetico. Al proyectar el nombre de categoria se detecto una coma faltante durante coleccion; se corrigio antes de repetir la suite completa. Los resultados finales corresponden al codigo corregido.

Desde `Sistema/frontend`: `npm run build`, correcto con advertencia existente de bundle grande. Desde `Sistema`:

```powershell
node --test --test-concurrency=1 tests/test_validation_client.mjs tests/test_ssot_structure_ui.mjs
```

**16 passed**: siete contratos cliente y nueve escenarios de interfaz. Se agregan QA/QC de DIP (mostrar/limpiar alerta, respuesta obsoleta y guardas de confirmacion) y catalogo RMR con ambos modales de metadatos. Fixtures `tests/fixtures/ssot_header_checks_preview.json` y `ssot_rmr_catalog.json`, contrastadas con servicio vigente por pytest. App real construida en Chrome local, con APIs interceptadas y autenticacion sintetica, sin guardar ni acceder al backend/SQL real. No se modifico producto frontend.

### Conciliacion y limites

Desde raiz de Mapeo:

```powershell
$p='Sistema/docs/ssot-reglas/registro-migracion.md'
$rows=@(Get-Content -LiteralPath $p -Encoding utf8 | Where-Object { $_ -match '^\| `[^`]+` \|' })
$rows.Count
@($rows | Where-Object { $_ -match 'Migrada y verificada' }).Count
@($rows | Where-Object { $_ -match '\| Pendiente \|' }).Count
```

Salida **176 / 89 / 87**. Las tres definiciones se cuentan con len(HEADER_CHECK_RULES), como arriba, y coinciden con tres fichas de etapa 10. `git diff --check` correcto.

Siguen pendientes litologia/UCS-Is50, geometria y consistencias restantes, reglas sin emisor, obligatorios, PLT y controles locales, ademas de persistencia/publicacion, overrides por consumidor y estados de evaluacion explicitos. Cambiar configuracion aun requiere editar Python y reiniciar/desplegar. No se declara SSOT global completo. Sin DB real, despliegue ni commit.

## Etapa 11: combinacion/unidad litologica y UCS/Is50/K (2026-11-12)

Cuatro entradas migradas: ERR_LITOLOGIA_COMBINACION_INVALIDA, ERR_UNIDAD_LITOLOGICA_INCONGRUENTE, ERR_UCS_DIVERGENTE_IS50 y WRN_UCS_VS_IS50_K_DIVERGENTE. Acumulado vigente: **93 verificadas / 83 pendientes**, de 176 entradas de catalogos. Este conteo no incluye todos los controles sin ID ni implica SSOT global completo.

### Arquitectura y fuentes de datos

- `backend/app/validation/definitions/geology.py:4-5`: precision de UCS/Is50 y tolerancia absoluta K en MPa. `:8-23` define metadatos, severidad, activacion, parametros y tipos de evaluacion para las cuatro entradas.
- `definitions/geology_policy.py:2-7`: fallback de K endoskarn, rocas endoskarn, grupos compatibles especiales y codigos intrusivos de fallback antes dispersos en el validador. Son datos declarativos de resolucion; no expresiones ejecutables.
- `geology_resolution.py:54-162`: prepara una vez el contexto por proyecto, sin emitir errores ni escribir sobre la fila. Conserva orden de busqueda: overrides, caso endoskarn, coincidencia exacta, VARIOS y NR/ausente; aliases y orden desplazado de rocas. Reexporta helpers de comparacion/normalizacion `:6-51` mediante predicates.py para mantener la fachada previa.
- `evaluators/geology.py:8-31`: cuatro predicados independientes. `:34-39` prepara UCS/Is50 con precision declarada; `:42-67` coordina evaluacion y callbacks sobre el contexto comun. `predicates.py:83-84` conserva la funcion publica con delegacion.
- `registry.py:477-480` proyecta los descriptores; `engine.py:8-11` registra evaluadores y `:53-56` sus parametros. Tolerancia no negativa/finita y precision entera no negativa se validan al construir el registro.

Catalogos, aliases, overrides, rocas desplazadas y K por proyecto siguen en `app/core/catalogs.py:391-453`; compatibilidad de grupos en `:368-389`. `get_project_geology_config` y normalizacion del proyecto en `:456-469` conservan el fallback a Ferrobamba. No se copian tablas geologicas dentro de cada regla ni se sustituyen por un lenguaje de formulas. Los parametros vacios de combinacion/unidad significan que usan el contexto de catalogo del proyecto; no que carezcan de logica o dependencias.

Las cuatro reglas mantienen frontend/backend y preview/guardar/import/Excel (defaults de `contracts.py:5-30`, metadata verificada por ID). La combinacion usa coincidencia/compatibilidad de campos; la unidad requiere combinacion valida y grupo compatible; UCS debe superar Is50; la advertencia K exige combinacion valida, K existente y UCS > Is50. Solo avisa cuando |UCS - Is50*K| > 1.0 MPa, despues de redondear ambas mediciones a dos decimales (`evaluators/geology.py:8-39`). No hay nuevo K por defecto cuando el registro tiene K=None.

### Semantica heredada y limites de migracion

Sin litologia, el flujo omite tambien las comprobaciones UCS/Is50 (`geology_resolution.py:63-66`, `evaluators/geology.py:46-47`). Una combinacion invalida puede coexistir con error fisico UCS/Is50, pero no dispara la advertencia de K. Unidad no se compara si la combinacion es invalida. Se conservan esas omisiones y prioridades, no se inventan obligatoriedades ni se corrigen silenciosamente entradas.

Aliases y normalizacion solo preparan la busqueda; observaciones conservan valores originales. Las pruebas contrastan inmutabilidad de fila y configuracion del proyecto, y una unica llamada a la resolucion pesada por entrada. Helpers conservan la normalizacion y heuristicas de texto anteriores; esto no declara resuelta toda la politica de normalizacion original/derivado ni sus casos no_evaluable/no_aplica.

Las constantes de fallback trasladadas son configuracion en Python, no persistencia editable por usuario. Los catalogos de presentacion/formulas frontend y el resolver de PLT no se migran ni homologan en este bloque. Las cuatro validaciones de Mapeo se evaluan detras del servicio; el frontend recibe incidencias, no necesita ejecutar las busquedas pesadas.

### Pruebas reproducibles

Desde `Sistema/backend`:

```powershell
python -m pytest tests/test_geology_rules.py -q --tb=short
python tests/run_validation_isolated.py
python -c "import json; f=json.load(open('tests/fixtures/geology_before_ssot.json',encoding='utf-8')); print(len(f['scenarios']),len(f['metadata']))"
python -c "from app.validation.definitions.geology import GEOLOGY_RULES; print(len(GEOLOGY_RULES))"
```

Resultado: **3762 passed** del bloque; **12713 passed**, diez advertencias previas de Pydantic, en suite aislada que prohibe SQL. La fixture previa contiene **3742 escenarios / cuatro metadatos**, con hashes de predicates/registry/catalogs antes de sustituir la evaluacion. Se recorren catalogos de ambos proyectos, orden estandar/desplazado, aliases y combinaciones invalidas, grupos, UCS/Is50 alrededor de K y variantes de proyecto/ausencia. No se regeneran resultados esperados para acomodar la nueva implementacion.

Se comparan callbacks/orden, campos/valores/kwargs, mensajes administrativos/publicos, recomendaciones, categorias/orden e inmutabilidad. Pruebas adicionales: overrides de proyecto, K=None, omision temprana, busqueda pesada una vez, configuracion no mutada, parametros invalidos, efecto de tolerancia, operaciones compartidas y severidad/desactivacion. Se crea XLSX sintetico para verificar incidencias de las cuatro reglas y severidad de advertencia desde definicion. Siguen pasando los tests existentes de perfiles geologicos; no se modifica core/catalogs.py.

Desde `Sistema/frontend`: `npm run build`, correcto con advertencia existente de bundle grande. Desde `Sistema`:

```powershell
node --test --test-concurrency=1 tests/test_validation_client.mjs tests/test_ssot_structure_ui.mjs
```

**18 passed**: siete contratos cliente y once escenarios Chrome. Nuevos casos QA/QC: combinacion invalida + error fisico UCS/Is50; unidad incompatible + advertencia K. Entre ambos cubren los cuatro IDs, desaparicion de incidencias al resolver, rechazo de respuesta obsoleta y guardas de confirmacion. Fixtures `tests/fixtures/ssot_geology_invalid_preview.json` y `ssot_geology_k_preview.json`, contrastadas con el servicio vigente por pytest. App construida real con APIs interceptadas/autenticacion sintetica, sin guardar ni SQL/backend real en navegador; no sustituye prueba de campo. No se modifica producto frontend.

### Conciliacion y pendientes

Desde la raiz de Mapeo:

```powershell
$p='Sistema/docs/ssot-reglas/registro-migracion.md'
$rows=@(Get-Content -LiteralPath $p -Encoding utf8 | Where-Object { $_ -match '^\| `[^`]+` \|' })
$rows.Count
@($rows | Where-Object { $_ -match 'Migrada y verificada' }).Count
@($rows | Where-Object { $_ -match '\| Pendiente \|' }).Count
```

Salida **176 / 93 / 83**. Las cuatro definiciones se cuentan con len(GEOLOGY_RULES), como arriba; corresponden a cuatro fichas de etapa 11. `git diff --check` correcto.

Siguen pendientes geometria/consistencias restantes, reglas sin emisor, obligatorios, PLT y controles locales; persistencia/publicacion de politica, overrides por consumidor y cuatro estados explicitos. Editar configuracion aun requiere modificar Python y reiniciar/desplegar. Sin DB real, despliegue ni commit; no se declara SSOT global completo.

## Etapa 12: geometria local de celdas (2026-11-12)

Cuatro entradas adicionales: GEOM_ERR_COORD_FUERA_DE_PROYECTO, GEOM_ERR_SEGMENTO_DEGENERADO, GEOM_WRN_COTA_VS_NIVEL y ERR_DISTANCIA_CELDA_DISCREPANCIA_COORD. Acumulado vigente: **97 verificadas / 79 pendientes**, sobre 176 entradas de catalogos. Los controles sin ID no se incluyen como migrados.

### Definicion, parametros e integracion

- `backend/app/validation/definitions/cell_geometry_policy.py:2-10`: fuente de limites de coordenadas, longitud minima y tolerancias de cota/distancia. `registry.py:361-365` proyecta esos valores al export legado GEOMECHANICAL_THRESHOLDS, junto a tolerancias estructurales de etapas anteriores. Se elimina la reasignacion separada de MIN_SEGMENT_LENGTH.
- `definitions/cell_geometry.py:14-38`: construye parametros y metadatos dependientes de limites; `:42-64` declara las cuatro reglas. Rangos por coordenada, tolerancia, longitud minima y precision de visualizacion declarados. Textos/formulas conservan las etiquetas originales con configuracion actual; admiten futuros limites fraccionarios sin truncarlos a enteros o centesimas.
- `evaluators/cell_geometry.py:7-25`: comparaciones puras. `:28-47` prepara geometria de Excel una vez; `:50-72` adapta callbacks. `:75-89` prepara la comparacion y mensaje de segmento para ventana. La logica geometrica no se coloca en un archivo de configuracion ni se envia como expresion ejecutable al frontend.
- `excel.py:528-551`: conserva los puntos de integracion y orden: limites, segmento, duplicados existentes, distancia y cota/nivel. Se conserva parent_coords_map para las estructuras hijas. Los duplicados entre celdas y comparacion DIP padre/hija siguen fuera de esta migracion.
- `service.py:79-82`: segmento usa el nuevo evaluador y severidad proyectada desde la definicion. El mensaje de ventana conserva su texto previo y toma la longitud minima de parametros. `registry.py:519-554` proyecta descriptores; `engine.py` registra cell_coordinate_range/cell_segment/cell_level/cell_length y valida rangos, precisiones y tolerancias.

Segmento mantiene frontend/backend y preview/guardar/import/Excel. Las otras tres reglas se mantienen backend/Excel (`definitions/cell_geometry.py:33-38`, metadata verificada por ID). Los limites de coordenadas actuales son globales; no se incorpora seleccion de rangos por proyecto. Se conserva severidad ADVERTENCIA de cota/nivel y CRITICA de las otras entradas.

### Diferencias reales de datos/preparacion entre consumidores

Excel utiliza sanitize_value, permite fallback COTA_FROM/COTA_TO mediante COTA/COTA.1 con la semantica previa de `or`, exige coordenadas completas y excluye origen FROM=(0,0,0) para longitud; usa sqrt(dx*dx+dy*dy+dz*dz) (`evaluators/cell_geometry.py:28-40`). Se compara distancia declarada resuelta del bloque, no necesariamente el valor crudo de la fila (`excel.py:528`). Cota/nivel puede evaluarse con alturas presentes aunque falten otras coordenadas; valores se comparan antes de redondear y solo se redondean para el callback (`:41-47`, `:65-72`).

Ventana conserva normalizacion numerica y geometria efectiva de service.py antes de formar coords; exige coordenadas presentes, admite origen y usa math.dist (`service.py:34-78`, `evaluators/cell_geometry.py:75-82`). Reporta el segmento en este_to y con su mensaje de formulario; Excel lo reporta en ESTE_FROM y conserva el texto de reporte. Compartir predicado/umbral no homologa silenciosamente preprocesados ni mensajes de consumidor.

Las comparaciones siguen siendo longitud < 0.01 m, diferencia de cota > 20 m y discrepancia de distancia > 0.30 m; los limites exactos no incumplen (`cell_geometry_policy.py:2-10`, `evaluators/cell_geometry.py:13-25`). Se preserva omision por ausencia/centinelas en Excel y ejecucion de estas reglas solo en filas padre elegibles. No se modifica entrada ni se activa la validacion de limites de proyecto/cota/distancia en QA/QC.

### Pruebas reproducibles

Desde `Sistema/backend`:

```powershell
python -m pytest tests/test_cell_geometry_rules.py -q --tb=short
python tests/run_validation_isolated.py
python -c "import json; f=json.load(open('tests/fixtures/cell_geometry_before_ssot.json',encoding='utf-8')); print(len(f['scenarios']),len(f['windows']),len(f['metadata']))"
python -c "from app.validation.definitions.cell_geometry import CELL_GEOMETRY_RULES; print(len(CELL_GEOMETRY_RULES))"
```

Resultado final **101 passed** del bloque; **12814 passed**, diez advertencias previas de Pydantic, en suite aislada que prohibe SQL. Fixture capturada antes del cambio: **67 libros XLSX / cinco respuestas de ventana / cuatro metadatos**, con hashes de excel/service/registry. No se regeneran los resultados esperados despues de migrar.

Cada caso de libro se reconstruye como XLSX sintetico y pasa por validate_bulk_excel. Se contrasta el diagnostico completo (incidencias y orden, mensajes, campos/valores, agregados, resumenes y metricas), excluyendo unicamente ruleset_version porque cambio el codigo. Tambien se comparan respuestas completas de ventana salvo esa version, metadatos, categorias/orden e inmutabilidad. Los casos incluyen limites de cada coordenada, ausencia/centinelas/origen, aliases de cota, fronteras, distancias declaradas ausentes/cero, filas hija y duplicados conservados.

Pruebas adicionales verifican configuracion invalida, efecto del umbral compartido de segmento en ambos consumidores, tolerancias estrictas, severidad/desactivacion y limites fraccionarios sin truncacion en textos/formulas. No se cambian las respuestas previas por diferencias de redondeo. GEOMECHANICAL_THRESHOLDS conserva todos los valores anteriores, probado contra la captura.

Desde `Sistema/frontend`: `npm run build`, correcto con advertencia existente de bundle grande. Desde `Sistema`:

```powershell
node --test --test-concurrency=1 tests/test_validation_client.mjs tests/test_ssot_structure_ui.mjs
```

**20 passed**: siete contratos cliente y trece escenarios de interfaz. Nuevos escenarios: segmento degenerado en QA/QC (mostrar/limpiar, respuesta tardia y guardas de confirmacion) y catalogo con los tres IDs exclusivos de Excel, abriendo modales y comprobando descripciones, formulas, plantillas y columnas. Fixtures `tests/fixtures/ssot_cell_segment_preview.json` y `ssot_cell_geometry_catalog.json`, contrastadas con servicio vigente por pytest. Las pruebas Chrome usan App construida, autenticacion sintetica y APIs interceptadas; no guardan ni acceden a backend/SQL real. No se modifica producto frontend.

### Conciliacion y pendientes

Desde raiz de Mapeo:

```powershell
$p='Sistema/docs/ssot-reglas/registro-migracion.md'
$rows=@(Get-Content -LiteralPath $p -Encoding utf8 | Where-Object { $_ -match '^\| `[^`]+` \|' })
$rows.Count
@($rows | Where-Object { $_ -match 'Migrada y verificada' }).Count
@($rows | Where-Object { $_ -match '\| Pendiente \|' }).Count
```

Salida **176 / 97 / 79**. Las cuatro definiciones se cuentan mediante len(CELL_GEOMETRY_RULES), como arriba, y corresponden a cuatro fichas de etapa 12. `git diff --check` correcto.

Pendientes: duplicados de codigo/coordenadas, DIP padre/hija y demas consistencias, asociaciones/obligatorios, reglas sin emisor, PLT y controles locales. Persistencia/publicacion, overrides por consumidor y estados no_evaluable/no_aplica siguen pendientes; cambiar valores aun exige editar Python y reiniciar/desplegar. No se declara SSOT global completo. Sin DB real, despliegue ni commit.

## Etapa 13: duplicados de libro y DIP padre/hija (2026-11-12)

Tres entradas adicionales migradas: ERR_CODIGO_CELDA_DUPLICADO, ERR_COORDENADAS_CELDA_DUPLICADAS y WRN_DIP_TALUD_DISCREPANCIA. Acumulado documental vigente: **100 verificadas / 76 pendientes**, sobre 176 entradas de catalogos; no incluye todos los controles sin ID. Verificada significa migracion y conservacion del comportamiento contrastado, no certificacion de correccion geologica de cada regla o de sus textos heredados.

### Definicion, estado y consumidores

- `backend/app/validation/definitions/workbook.py:4-5`: precision de la clave de coordenadas y tolerancia DIP. `:8-20` construye parametros, politica y texto de tolerancia; `:24-44` enumera las reglas y conserva metadatos del reporte.
- `workbook_state.py:7-20`: WorkbookRuleState mantiene primeras referencias por codigo y por clave de coordenadas. No contiene decisiones de severidad ni emite errores. Las referencias se recolectan aunque la deteccion este desactivada, como antes cuando el callback filtraba la incidencia.
- `evaluators/workbook.py:6-16`: comparaciones puras de codigo/fila, clave/celda y diferencia de magnitudes de DIP. `:19-45` adapta estado y datos para callbacks; `engine.py:8-10` registra los tipos y `:60-62` declara los parametros admitidos.
- `excel.py:291` crea un estado por ejecucion de libro. `:498` evalua codigo solo al abrir fila padre. `:539-540` conserva la evaluacion de duplicados de coordenadas solo para padres con coordenadas validas y en el mismo punto del flujo; `:546` compara DIP solo en la hija elegible por debe_validar_global. Deteccion de bloques, herencia y parent_properties no se cambian.
- `registry.py:490`, `:524` y `:527` proyecta los descriptores. Scope backend/excel_review se conserva; no se activan estas reglas en preview, guardar ni importar ventanas (`definitions/workbook.py:18-20`, probado por operacion).

Estado y validacion quedan separados: first-reference bookkeeping en workbook_state, comparacion en evaluators y parametros/metadatos en definitions. El contexto no es global ni compartido entre libros, y no usa SQL. No se introduce un lenguaje ejecutable de configuracion.

### Comportamiento preservado

Codigo duplicado: primera fila de cada codigo, coincidencia sensible a mayusculas y alerta cuando reaparece como padre en otra fila. Mismo bloque continuo no se trata como nueva celda; cambio de campania conserva la reapertura que ya detecta Excel. No se convierte la clave en codigo+campania ni se reemplaza la primera fila con la mas reciente (`workbook_state.py:11-13`, `evaluators/workbook.py:6-7`, `excel.py` deteccion de is_new_parent_row previa a la llamada).

Coordenadas duplicadas: tupla ordenada FROM/TO con cada valor redondeado a dos decimales; solo alerta si la referencia previa de esa clave pertenece a otro codigo. Misma celda no reemplaza la referencia inicial; invertir FROM y TO produce otra clave. No se aplica una distancia espacial ni se cambia elegibilidad de coordenadas incompletas/origen (`workbook_state.py:15-20`, `evaluators/workbook.py:10-11` y gate coords_valid en `excel.py:538-540`).

DIP padre/hija: compara | |actual| - |esperado| | > 2 grados, sin redondeo previo. Conserva signo original en mensajes y allow_negative=True al leer la hija, por lo que -1 llega al predicado si el flujo exterior evalua esa fila. Ausencia de alguno omite la comparacion (`evaluators/workbook.py:14-16`, `:38-45`). No se amplian obligatoriedades ni se corrigen valores.

### Hallazgo conservado: formula de catalogo no corresponde a la logica

La formula tecnica de ERR_COORDENADAS_CELDA_DUPLICADAS dice distancia <= 0.05 m entre FROM y TO, pero el codigo anterior y el migrado usan igualdad de coordenadas redondeadas a dos decimales. Son criterios diferentes. El valor 0.05 de la formula NO es una tolerancia de evaluacion ni un parametro efectivo de la regla (`definitions/workbook.py:31-37`, `workbook_state.py:15-20`).

Se mantiene la formula heredada durante esta migracion y se registra como deuda explicita; no se inventa ni activa una comparacion espacial para hacer coincidir la implementacion con ese texto. La prueba conserva el descriptor y tambien verifica efecto de cambiar la precision real de clave. Es necesario resolver la discrepancia de documentacion en una decision posterior; no se declara correcta esa formula por pasar la paridad.

### Verificacion reproducible

Desde `Sistema/backend`:

```powershell
python -m pytest tests/test_workbook_rules.py -q --tb=short
python tests/run_validation_isolated.py
python -c "import json; f=json.load(open('tests/fixtures/workbook_rules_before_ssot.json',encoding='utf-8')); print(len(f['scenarios']),len(f['metadata']))"
python -c "from app.validation.definitions.workbook import WORKBOOK_RULES; print(len(WORKBOOK_RULES))"
```

Resultado final: **84 casos del bloque pasan**; **12898 casos acumulados pasan**, con diez advertencias previas de Pydantic, en suite aislada con SQL prohibido. Son casos ejecutados por pytest, incluidos parametrizados; no equivalen a ese numero de funciones independientes escritas a mano ni a flujos de interfaz.

La captura previa contiene **60 libros sinteticos / tres metadatos**, con hashes de excel.py/registry.py antes de sustituir los bloques. Se reconstruye cada XLSX y se contrasta el diagnostico completo: incidencias/orden, valores, mensajes, agregados, metricas y resumenes; solo se excluye ruleset_version por cambio del codigo. No se regeneraron respuestas esperadas para acomodar la migracion. Casos de bloques continuos/reabiertos/explicitos, primera referencia, orden/caso de codigo, claves cerca del redondeo, extremos invertidos, coordenadas no elegibles y padres/hijas con DIP ausente, negativo y de frontera.

Pruebas adicionales verifican cambio real de campania con encabezado Campaña, referencias por estado/libro independientes, recoleccion con deteccion desactivada, efecto de precision y tolerancia, configuracion invalida, inmutabilidad y politica de severidad en reporte. Se verifica exclusividad de Excel y que repetir el mismo libro no arrastre referencias de otro procesamiento. La suite general vuelve a comprobar los libros mixtos de geometria de etapa 12 y los demas consumidores.

Desde `Sistema/frontend`: `npm run build`, correcto con advertencia existente de bundle grande. Desde `Sistema`:

```powershell
node --test --test-concurrency=1 tests/test_validation_client.mjs tests/test_ssot_structure_ui.mjs
```

**21 comprobaciones pasan**: siete contratos cliente y catorce escenarios de interfaz. Nuevo escenario del Diccionario abre los tres IDs y verifica metadatos de catalogo sin llamar preview; los parametros se contrastan en pytest. Fixture `tests/fixtures/ssot_workbook_catalog.json`, contrastada contra contrato vigente por pytest. Se conservan escenarios previos de QA/QC, respuestas tardias y guardas de confirmacion. App construida en Chrome local con APIs interceptadas/autenticacion sintetica, sin guardar ni backend/SQL real en navegador. No se simulan alertas de libro en QA/QC ni se modifica producto frontend.

### Conciliacion y limites

Desde raiz de Mapeo:

```powershell
$p='Sistema/docs/ssot-reglas/registro-migracion.md'
$rows=@(Get-Content -LiteralPath $p -Encoding utf8 | Where-Object { $_ -match '^\| `[^`]+` \|' })
$rows.Count
@($rows | Where-Object { $_ -match 'Migrada y verificada' }).Count
@($rows | Where-Object { $_ -match '\| Pendiente \|' }).Count
```

Salida **176 / 100 / 76**. Las tres definiciones se cuentan mediante len(WORKBOOK_RULES), como arriba, y corresponden a tres fichas de etapa 13. La deuda de formula no se borra del registro por marcar la migracion verificada. `git diff --check` correcto.

Siguen pendientes asociacion/obligatorios, reglas sin emisor, PLT y controles locales, formula descriptiva indicada, persistencia/publicacion, overrides por consumidor y estados no_evaluable/no_aplica. Configuracion actual en Python, requiere editar/reiniciar/desplegar; el monkeypatch de tests no es un editor en caliente. No se declara SSOT global completo. Sin DB real, despliegue ni commit.

## Etapa 14: asociacion de fila y politicas de obligatorios (2026-11-12)

Dos entradas adicionales migradas: ERR_CELDA_PADRE_MISSING y ERR_CAMPO_OBLIGATORIO_VACIO. Acumulado vigente **102 verificadas / 74 pendientes**, sobre 176 entradas de catalogos. Obligatorios es un ID con listas/contextos; no se cuentan sus campos como nuevos IDs migrados. Verificacion indica conservacion del comportamiento contrastado, no homologacion de criterios de todos los consumidores.

### Definicion y politica

- `backend/app/validation/contracts.py:49-51`: BoundaryRule agrega mensajes especificos de consumidor a ReportRule; conserva enabled=False por defecto heredado. Las definiciones existentes se mantienen activas explicitamente, sin activar capacidades nuevas.
- `definitions/boundary.py:6-15`: identidad, mensajes de catalogo/consumidor, severidad, scope y operacion. Asociacion sigue backend/Excel; obligatorios conserva frontend/backend y preview/guardar/import/Excel. No se incorporan campos obligatorios nuevos.
- `definitions/required_policy.py:2-81`: fuente declarada de campos de ventana, exclusiones de fila vacante, columnas estructurales/exceptuadas de Excel y columnas que admiten negativos. `fields.py:2` reexporta REQUIRED por compatibilidad; etiquetas permanecen en LABELS. Las listas del formulario y la clasificacion de columnas Excel se trasladan, no se sustituyen unas por otras.
- `evaluators/boundary.py:7-17`: predicados de asociacion y ausencia por consumidor; ventana usa blank y Excel sanitize_value con tratamiento de DIP declarado. `:20-44` adapta lista, mensaje y elegibilidad de ventana; `:47-65` crea plan por encabezados y evalua obligatorios de Excel; `:69-85` conserva aborto de fila sin padre y genera incidencia de asociacion.
- `registry.py:471` y `:474` proyecta descriptores. `engine.py:8-9` registra tipos boundary_parent/boundary_required; `:64-65` sus parametros y `:142-159` valida mensajes, grupos y listas. No se guardan funciones ejecutables en la politica.

La lista de ventana conserva grupos y orden. Comando desde backend:

```powershell
python -c "from app.validation.evaluators.boundary import window_required_fields; print({k:len(v) for k,v in window_required_fields().items()})"
```

Salida: **header 22 / discontinuities 17 / rmrGsi 5**. Se contrasta igualdad completa de listas con captura previa y export REQUIRED, no solamente sus cantidades.

### Integracion y diferencias que se conservan

Ventana usa window_missing_fields y la severidad efectiva de la definicion (`service.py:66-70`, `:107-111`). La politica de fila vacante se conserva: se excluyen familia/alteracion de la comprobacion y se considera relleno2; no equivale a eximir una fila activa solo por TIPO=-1. `service.py:225` publica required_fields desde la misma politica que evalua y mantiene field_labels del modulo de etiquetas. El front recibe incidencias formateadas del servicio; no necesita otra copia de listas de Mapeo ni se modifica mandatoryRules.ts en esta etapa.

Excel conserva la politica de validar columnas PRESENTES en el libro, excepto columnas declaradas opcionales o Unnamed:. Las no estructurales se exigen solo al padre; las estructurales se omiten con TIPO=-1 y siguen exigiendose en hijas activas. No se agregan al libro columnas ausentes ni se interpreta que la lista de ventana reemplaza sus encabezados (`evaluators/boundary.py:47-65`, `excel.py:264` y `:482`). DIP/DIP_TALUD permiten negativos en la comprobacion de vacio Excel; esa semantica de centinela no se homologa con blank de ventana.

La asociacion se sigue resolviendo despues de la propagacion de CELDA_PADRE existente. Si no hay padre, la fila se omite para el resto de validaciones incluso si la incidencia esta desactivada (`excel.py:314-326`, `evaluators/boundary.py:69-85`). No se asigna una celda inventada ni se procesa la fila como valida por desactivar la alerta. El diagnostico conserva el mensaje de reporte diferente al del catalogo; ambos quedan en la definicion, no repetidos en excel.py.

La severidad de asociacion ya se obtiene del descriptor, con contadores de ALERTA/ADVERTENCIA/VACIO coherentes al cambiarla. Por defecto conserva ALERTA, mensaje, forma de incidencia y metricas anteriores. Obligatoriedad conserva VACIO por defecto, en formulario y reporte. El cambio de severidad solo se simula en tests; no se modifica politica de produccion.

### Configuracion posible y limites

Las listas son independientes dentro de una misma politica: quitar un campo del formulario no cambia las excepciones de Excel, y exceptuar una columna Excel no cambia la lista de ventana. Un test modifica un campo en la definicion y comprueba evaluacion y required_fields del catalogo; otro verifica independencia de consumidor. Esto construye capacidad sin añadir obligatoriedades. La severidad sigue siendo comun al ID, no override por consumidor.

Los textos especificos se almacenan en consumer_messages del descriptor; no se agrega otra identidad por texto ni un evaluador de plantilla en el front. Activacion/operaciones siguen la politica existente de RuleSpec/registry. No hay editor persistente ni publicacion en caliente: editar politica requiere cambiar Python y reiniciar/desplegar. No se decide aqui cual criterio de obligatorios debe prevalecer en una futura homologacion.

### Verificacion reproducible

Desde `Sistema/backend`:

```powershell
python -m pytest tests/test_boundary_rules.py -q --tb=short
python tests/run_validation_isolated.py
python -c "import json; f=json.load(open('tests/fixtures/boundary_before_ssot.json',encoding='utf-8')); print(len(f['scenarios']),len(f['windows']),len(f['metadata']))"
python -c "from app.validation.definitions.boundary import BOUNDARY_RULES; print(len(BOUNDARY_RULES))"
```

**267 casos del bloque pasan**; **13165 casos acumulados pasan**, con diez advertencias previas de Pydantic, en suite aislada con SQL prohibido. Son casos ejecutados, incluidos parametrizados, no ese numero de funciones independientes ni de recorridos de interfaz.

La captura previa contiene **108 libros sinteticos / 137 respuestas de ventana / dos metadatos**, con hashes de excel/service/fields/registry antes de modificar los bloques. Cada libro se reconstruye como XLSX y se compara el diagnostico completo; cada ventana compara respuesta completa e inmutabilidad. Solo se excluye ruleset_version por el cambio de codigo. No se regeneran respuestas esperadas despues de la migracion.

Casos cubiertos: cada campo de ventana con ausente/centinela/cero, variantes de fila vacante, encabezados estructurales y aliases, columnas extras/opcionales/Unnamed, padre/hija, TIPO=-1, DIP negativo, huecos y falta de asociacion. Pruebas adicionales validan politica/mensajes, independencia de listas, publicacion desde la fuente evaluada, severidad/desactivacion de ventana, severidad/metricas de reporte y continuidad de la omision sin padre al desactivar su incidencia.

Desde `Sistema/frontend`: `npm run build`, correcto con advertencia existente de bundle grande. Desde `Sistema`:

```powershell
node --test --test-concurrency=1 tests/test_validation_client.mjs tests/test_ssot_structure_ui.mjs
```

**23 comprobaciones pasan**: siete contratos cliente y dieciseis escenarios de interfaz. Nuevos escenarios: obligatorio de mapeador en QA/QC (alerta VACIO, limpieza, respuesta tardia y guardas de confirmacion) y catalogo de asociacion, sin activar esa regla Excel en preview. Fixtures `tests/fixtures/ssot_required_preview.json` y `ssot_association_catalog.json`, contrastadas por pytest con contrato vigente. Chrome usa App construida, autenticacion sintetica y APIs interceptadas, sin guardar ni acceder a SQL/backend real en navegador. Producto frontend y listas PLT no se modifican en esta etapa.

### Conciliacion y pendientes

Desde raiz de Mapeo:

```powershell
$p='Sistema/docs/ssot-reglas/registro-migracion.md'
$rows=@(Get-Content -LiteralPath $p -Encoding utf8 | Where-Object { $_ -match '^\| `[^`]+` \|' })
$rows.Count
@($rows | Where-Object { $_ -match 'Migrada y verificada' }).Count
@($rows | Where-Object { $_ -match '\| Pendiente \|' }).Count
```

Salida **176 / 102 / 74**. Las dos definiciones se cuentan con len(BOUNDARY_RULES), como arriba, y corresponden a dos fichas de etapa 14. `git diff --check` correcto.

Pendientes: validacion numerica generica, reglas sin emisor, PLT y controles locales, homologacion de los criterios descritos, formula descriptiva de duplicados indicada en etapa 13, persistencia/publicacion, overrides por consumidor y estados no_evaluable/no_aplica. Sin DB real, despliegue ni commit. No se declara SSOT global completo.

## Etapa 15: validacion numerica generica y presentacion de datos dudosos (2026-11-12)

Una entrada adicional migrada: ERR_VALOR_NUMERICO_INVALIDO. Acumulado vigente: **103 verificadas / 73 pendientes**, sobre 176 entradas de catalogos. Se mantiene la diferencia entre entradas de catalogo y controles locales sin ID. No se declara SSOT global completo ni configuracion persistente.

### Definicion, politica y consumidores

- `backend/app/validation/definitions/numeric.py:5-19`: identidad, mensajes de catalogo/RBAC, texto de ventana, severidad y alcance de la regla. Se usa BoundaryRule para mantener mensajes de consumidor sin otra identidad ni copia manual en service.py.
- `definitions/numeric_policy.py:3-71`: grupos de campos canonicos de cabecera/discontinuidades por consumidor y grupos de conversion existentes de ventana. Los dos usos de cabecera se construyen desde WINDOW_HEADER_FIELDS; las listas de conversion y validacion se exponen separadas para describir sus funciones.
- `evaluators/numeric.py:6-8`: una comparacion compartida basada en blank/number de `normalization.py:5-21`. `:11-22` selecciona campos; `:25-27` conserva conversion en copia para calculos de ventana; `:30-32` formatea alerta; `:35-42` adapta callbacks Excel.
- `service.py:72-79` integra cabecera y severidad; `:112-113` discontinuidades. `:136-137` conserva exports privados de compatibilidad para claves Excel; `:174` ejecuta la adaptacion Excel despues de from_excel. `registry.py:633` proyecta el descriptor; `engine.py` registra finite_number y valida grupos/mensajes.

La regla conserva scope frontend/backend y preview/guardar/import/Excel, activada como antes. Ventana identifica campo y valor original en la incidencia; Excel mantiene mensaje administrativo/publico generico, columna y valor crudo del callback. No se cambian obligatoriedad ni miembros de los grupos.

Comando desde backend para contar las listas de la definicion:

```powershell
python -c "from app.validation.definitions.numeric import NUMERIC_RULE; print({k:len(v) for k,v in NUMERIC_RULE.parameters.items()})"
```

Resultado: **window_header_fields 17 / window_header_coercion_fields 17 / window_joint_fields 13 / window_joint_coercion_fields 10 / excel_header_fields 15 / excel_joint_fields 9**. Son membresias/funciones de grupo, no reglas independientes. La prueba contrasta tambien contenido y orden con la captura.

### Diferencias y omisiones preservadas

La regla ignora valores blank (incluidos centinelas -1/-1.0 y marcadores de ausencia); acepta numeros representados como texto y coma decimal, rechaza booleanos y valores no finitos que no sean marcadores blank (`normalization.py:5-21`, `evaluators/numeric.py:6-8`). No se cambia la clasificacion de NaN textual como vacio ni se agregan alertas nuevas para opcionales ausentes.

Los grupos de cabecera son distintos: control_estructural/efectos_voladura se comprueban en ventana, gsi_visual figura en Excel. Se mantienen las listas exactas en numeric_policy.py. La geometria efectiva de ventana se calcula antes de la comprobacion; orientaciones automaticas pueden sustituir valores de entrada como ya ocurria (`service.py:37-50`). No se homologa ese preprocesado en esta etapa.

Excel recibe valores adaptados y longitud ya resuelta, por lo que un Dist.Celda crudo invalido puede quedar sustituido por None antes de esta regla. La prueba explicita conserva esa omision (`adapters.py:99-113`, `service.py:162-174`). Tipos de discontinuidad se comprueban antes de omitir extensiones por TIPO=-1; un JRC no numerico conserva su incidencia en ese caso. No se modifica herencia, normalizacion legacy ni validadores especificos para corregir silenciosamente esas diferencias.

Conversion de ventana sigue aplicandose sobre copias tras emitir el diagnostico y aunque se desactive la incidencia, como antes. El valor observado se conserva como texto y el borrador original permanece inmutable en los casos de prueba (`service.py:75-79`, `:112-114`, `evaluators/numeric.py:25-27`). La regla no modifica los objetos de origen para hacerlos pasar por validos.

**Orden explicitado:** antes, las claves numericas de discontinuidad Excel provenian de tuple(JOINT_FIELDS), siendo JOINT_FIELDS un frozenset. Se fija la secuencia observada en la captura previa como lista declarada (`numeric_policy.py` comentario inicial y excel_joint_fields). Se conservan miembros y el orden de las incidencias de la captura; en adelante esa secuencia no depende del orden de iteracion del conjunto. No se convierte esa estabilizacion en una nueva regla o alerta.

Las listas usan claves canonicas ya entregadas por los adaptadores. Agregar un campo fuera de HEADER_COLUMNS/JOINT_COLUMNS requiere su mapeo; no se promete que escribir cualquier encabezado en configuracion cree un campo de formulario o adaptador (`adapters.py:4-24`, `:99-113`). Persistencia real de datos no fue verificada y no se modifica en esta etapa.

### Fallo de presentacion encontrado por la prueba UI

El escenario sintetico con UCS='BAD' encontro una caida antes del primer preview: la tabla RMR aplicaba toFixed al texto. El fallo se reprodujo en Chrome y se mejoro el test para detectar pageerror antes de esperar la solicitud. El render de RMR permanece montado en Mapeo (`frontend/src/App.tsx:2471-2479`), por lo que el error impedia mostrar la alerta del servidor.

Se agrega `frontend/src/utils/numericDisplay.ts:2-7`: formatea numeros finitos y conserva representacion textual de otros valores, con marcador de ausencia para null/undefined. No convierte cadenas numericas ni altera el dato guardado en estado. Se aplica a UCS/Is50 y valores de cabecera mostrados en RMR (`components/views/RmrAnalysis.tsx`, import y llamadas formatNumericDisplay) y a la presentacion UCS del tooltip (`components/Common/FormulaTooltip.tsx:241`). La severidad, fallo y bloqueo de validacion continuan viniendo del backend.

El caso UI ahora exige que BAD siga visible, el preview se solicite y aparezca la incidencia, sin pageerrors. No se cambio el dato sintetico para evitar el fallo. Este ajuste de producto frontend se incorpora como parte necesaria para que un valor dudoso pueda mostrarse con su alerta. No se modifican formulas/calculos de RMR, persistencia ni reglas PLT.

### Verificacion reproducible

Desde `Sistema/backend`:

```powershell
python -m pytest tests/test_numeric_rules.py -q --tb=short
python tests/run_validation_isolated.py
python -c "import json; f=json.load(open('tests/fixtures/numeric_before_ssot.json',encoding='utf-8')); print(len(f['scenarios']),len(f['windows']),len(f['metadata']))"
```

**521 casos del bloque pasan**; **13686 casos acumulados pasan**, con diez advertencias previas de Pydantic, en suite aislada que prohibe SQL. Son casos ejecutados, incluidos parametrizados, no funciones independientes ni recorridos de interfaz.

Captura anterior: **99 XLSX / 390 respuestas de ventana / un metadato**, con hashes de service/registry/normalization antes de cambiar la evaluacion. Se comparan diagnosticos/respuestas completos y orden salvo ruleset_version, metadatos, categorias, listas y borradores inmutables. No se regeneran salidas esperadas para adaptar la migracion. Casos por campo: ausencia, centinelas, coma decimal, texto invalido, booleanos, infinitos; Excel agrega multiples errores de discontinuidad, hija con cabecera explicita y TIPO=-1. Pruebas adicionales: configuracion invalida, efecto de membresia por consumidor, conversion independiente de activacion y politica de severidad en ventana/reporte.

Desde `Sistema/frontend`: `npm run build` correcto tras el ajuste de presentacion, con advertencia existente de bundle grande. Desde `Sistema`:

```powershell
node --test --test-concurrency=1 tests/test_validation_client.mjs tests/test_ssot_structure_ui.mjs
```

Resultado final **25 comprobaciones pasan**: ocho contratos/formato cliente y diecisiete escenarios de interfaz. El escenario nuevo usa `tests/fixtures/ssot_numeric_preview.json`, contrastado con servicio vigente por pytest: texto invalido visible, alerta numerica, limpieza por respuesta de revision, rechazo de respuesta obsoleta y guardas de confirmacion. Se conserva la limitacion de los tests de interfaz: las respuestas estan controladas por fase y no calculan Python en el navegador ni prueban persistencia real. Chrome usa APIs interceptadas/autenticacion sintetica y nunca confirma guardado. Un test de formato verifica numeros, vacios y conservacion de texto/coma/booleano/infinito.

### Conciliacion del catalogo principal y pendientes

Desde backend, sin SQL:

```powershell
python -c "from app.validation.registry import RULES_REGISTRY,MIGRATED_RULES_BY_CODE; active={c for c,r in RULES_REGISTRY.items() if r.enabled}; print(len(RULES_REGISTRY),len(MIGRATED_RULES_BY_CODE),len(active),sorted(active-set(MIGRATED_RULES_BY_CODE))); print([(c,r.enabled) for c,r in RULES_REGISTRY.items() if c not in MIGRATED_RULES_BY_CODE])"
```

Resultado **107 descriptores / 103 migrados / 103 activos / cero activos sin migracion**. Los cuatro restantes del catalogo principal son WRN_RESISTENCIA_89_VALOR_ALEJADO, WRN_DIP_DISCREPANCIA_COORD, WRN_AZ_HOLE_DISCREPANCIA y WRN_DIP_DIR_TALUD_DISCREPANCIA; todos desactivados. No se inventa emisor, se retira ni se activa ninguno para cerrar numeros.

Desde raiz de Mapeo, conteo documental:

```powershell
$p='Sistema/docs/ssot-reglas/registro-migracion.md'
$rows=@(Get-Content -LiteralPath $p -Encoding utf8 | Where-Object { $_ -match '^\| `[^`]+` \|' })
$rows.Count
@($rows | Where-Object { $_ -match 'Migrada y verificada' }).Count
@($rows | Where-Object { $_ -match '\| Pendiente \|' }).Count
```

Salida **176 / 103 / 73**. Se suma un ID de etapa 15, no un ID por campo o caso parametrizado. `git diff --check` correcto.

Quedan pendientes las entradas PLT y los descriptores inactivos, controles locales sin ID, deudas de semantica/formula ya registradas, persistencia/publicacion, overrides por consumidor y estados no_evaluable/no_aplica. Cambiar politica aun requiere editar Python y reiniciar/desplegar. Tener todos los IDs activos del catalogo principal migrados no demuestra cobertura de todas las validaciones del sistema ni un SSOT global completo. Sin DB real, despliegue ni commit.

## Etapa 16: catalogos PLT de direccion de rotura y tipo de fractura

Dos entradas backend migradas. Acumulado vigente: **105 verificadas / 71 pendientes**, sobre las 176 entradas inventariadas. Esta etapa no migra sus equivalentes frontend ni convierte todo PLT en SSOT.

| ID backend | Definicion y parametros | Evaluacion y consumidores | Equivalente frontend pendiente |
| --- | --- | --- | --- |
| ERR_PLT_DIRECCION_ROTURA_CATALOGO | `backend/app/validation/definitions/plt_catalogs.py:4,21-22`: Pa, Pe, NA, N/A; CRITICA, activa; operacion excel_review | `evaluators/plt_catalogs.py:5-16`; `utils/plt_validator.py:923,1475`, Excel estandar/compacto | `PLT_DIRECCION_ROTURA_INVALIDA`, `frontend/src/utils/pltQaQcRules.ts:126-130,571` |
| ERR_PLT_TIPO_FRACTURA_CATALOGO | `backend/app/validation/definitions/plt_catalogs.py:5,23-24`: M, E, C; CRITICA, activa; operacion excel_review | `evaluators/plt_catalogs.py:5-16`; `utils/plt_validator.py:929,1482`, Excel estandar/compacto | `PLT_TIPO_FRACTURA_INVALIDO`, `frontend/src/utils/pltQaQcRules.ts:121-125,560` |

Las rutas anteriores son relativas a Sistema; las de evaluadores son relativas a backend/app/validation. Definicion declarativa separada del predicado; el engine existente registra plt_catalog y valida allowed no vacio, textual y sin duplicados ignorando mayusculas (`backend/app/validation/engine.py`, registros y validacion de plt_catalog). Mensaje, opciones y nombre de categoria se proyectan desde los mismos parametros (`definitions/plt_catalogs.py:8-35`). Las dos reglas ya existian activas; se conserva ese estado explicitamente. La fabrica de nuevas reglas queda desactivada por defecto (`:12-17`).

El registro PLT conserva su contrato/orden y se mantiene separado del catalogo principal (`backend/app/core/rules_plt.py:35-42,404-405,511-538`). Activacion y severidad declaradas alimentan ambos registradores de errores (`backend/app/utils/plt_validator.py:665-667,1271-1273`) y la severidad del catalogo exportado (`backend/app/services/plt_excel_exporter.py:389`). Una categoria con varias severidades migradas incompatibles exige politica explicita en lugar de publicar una etiqueta incorrecta (`rules_plt.py:528-538`).

Desactivar una incidencia no convierte un tipo de fractura invalido en valido para estadisticas: el predicado sigue clasificando y el gate controla su emision (`evaluators/plt_catalogs.py:10-16`, `plt_validator.py:929` y rama compacta `:1482`). Los vacios siguen pasando por sus reglas obligatorias previas; esta etapa no agrega campos obligatorios ni cambia esos emisores. Se preserva normalizacion backend, orden de incidencias y resumen_fractura mediante comparacion del diagnostico completo.

### Diferencias frontend preservadas y limites

Backend elimina acentos, colapsa espacios y convierte a mayusculas (`backend/app/utils/plt_validator.py:98-113`); frontend usa trim/toUpperCase y sus listas locales (`frontend/src/utils/pltQaQcRules.ts:135-136,560-580`). Por ello Pa/Pe/NA/N/A y M/E/C coinciden, pero **Pa con acento (Pá)** y **E con acento (É)** son aceptados por el catalogo backend y alertados por el catalogo frontend. Se conserva la diferencia y se prueba explicitamente; homologarla requiere una decision posterior. La severidad de ambas reglas es critica en frontend y CRITICA proyectada a ALERTA en reporte backend, conservando su contrato.

No se integra un preview PLT remoto ni se sustituye validatePltQAQC. Los dos IDs frontend siguen pendientes. Los catalogos de presentacion D16/D17 de core/catalogs.py tampoco se declaran migrados en esta etapa. Las politicas viven en Python: cambiar opciones, severidad o activacion requiere editar codigo y reiniciar/desplegar; no hay persistencia ni override por formato Excel o consumidor frontend incorporado por este bloque.

### Verificacion y conciliacion

Desde Sistema/backend:

```powershell
python -m pytest tests/test_plt_catalog_rules.py -q --tb=short
python tests/run_validation_isolated.py
python -c "import json; from collections import Counter; f=json.load(open('tests/fixtures/plt_catalogs_before_ssot.json',encoding='utf-8')); print(len(f['cases'])); print(Counter(c['format'] for c in f['cases']))"
python -c "from app.core.rules_plt import RULES_REGISTRY_PLT,MIGRATED_RULES_PLT; from app.validation.registry import MIGRATED_RULES; print(len(MIGRATED_RULES),len(MIGRATED_RULES_PLT),len(RULES_REGISTRY_PLT),len(MIGRATED_RULES)+len(MIGRATED_RULES_PLT))"
```

El bloque ejecuta **256 casos**. La suite aislada completa pasa **13942 casos**, con diez advertencias existentes de Pydantic; son casos ejecutados, incluidos parametrizados, no funciones independientes ni recorridos de interfaz. Captura previa inalterada: **240 diagnosticos completos**, 120 por formato, mas metadatos/categorias/orden del registro. Incluye valores vacios, texto invalido, variantes de mayusculas/espacios/acentos, booleanos y numeros; pruebas de parametros invalidos, activacion, severidad, estadisticas y catalogo XLSX real generado sobre datos sinteticos. Las expectativas previas no se regeneraron tras migrar. El registro principal conserva **103** migradas y PLT agrega **2**, de sus **49** entradas backend: **105** en conjunto. Los IDs PLT no se agregan artificialmente al catalogo principal.

Desde Sistema/frontend: `npm run build` correcto, con advertencia existente de bundle grande. Desde Sistema:

```powershell
node --test --test-concurrency=1 tests/test_validation_client.mjs tests/test_ssot_structure_ui.mjs
```

**26 comprobaciones pasan**: nueve de cliente/formato/comparacion local y diecisiete escenarios de interfaz existentes. La nueva comprobacion contrasta el comportamiento local de los catalogos PLT, sin modificar producto frontend. Los escenarios Chrome usan APIs interceptadas y autenticacion sintetica; no ejecutan el evaluador Python en navegador, no son un preview PLT integrado ni verifican guardado real.

Conteo documental desde raiz Mapeo:

```powershell
$p='Sistema/docs/ssot-reglas/registro-migracion.md'
$rows=@(Get-Content -LiteralPath $p -Encoding utf8 | Where-Object { $_ -match '^\| `[^`]+` \|' })
$rows.Count
@($rows | Where-Object { $_ -match 'Migrada y verificada' }).Count
@($rows | Where-Object { $_ -match '\| Pendiente \|' }).Count
```

Salida: **176 / 105 / 71**. Son entradas de inventario; los casos parametrizados ejecutados no aumentan ese total. Pendientes: restantes reglas PLT, frontend equivalente, descriptores inactivos, controles locales sin ID y deudas de semantica, persistencia, publicacion, overrides y estados explicitos ya documentadas. Sin SQL real, despliegue ni commit.

## Etapa 17: carga P y observacion condicional PLT

Acumulado vigente: **108 entradas verificadas / 68 pendientes**, sobre 176 entradas de inventario. Se migran tres IDs backend de Excel, conservando activaciones y obligatoriedad existentes; no se agrega una nueva exigencia ni se activa el equivalente frontend.

| ID backend | Politica declarada | Evaluacion / consumidores |
| --- | --- | --- |
| WRN_PLT_CARGA_P_ALTA | ADVERTENCIA, activa; warning_min < P <= verification_min | `backend/app/validation/definitions/plt_load.py:21`; predicado `evaluators/plt_load.py:5-13`; Excel estandar `utils/plt_validator.py:909-910`, compacto `:1466-1467` |
| ERR_PLT_CARGA_P_VERIFICACION | CRITICA, activa; P > verification_min | `definitions/plt_load.py:22`; mismo predicado; estandar `utils/plt_validator.py:911-912`, compacto `:1468-1469` |
| ERR_PLT_OBSERVACION_OBLIGATORIA_CARGA_P | VACIO, activa; P > verification_min y observacion vacia | `definitions/plt_load.py:23`; mismo predicado, vacancia preparada por consumidor; estandar `utils/plt_validator.py:913-914`, compacto `:1470-1471` |

Rutas relativas a Sistema; las abreviadas definitions/evaluators pertenecen a backend/app/validation, utils a backend/app. Los tres parametros de politica son warning_min, verification_min y modo. Los umbrales vigentes **55 y 60 kN** viven una sola vez en `definitions/plt_load.py:4`; las tres definiciones se construyen desde esa fuente y los textos de mensaje/categoria sustituyen esos parametros (`:7-28`). La fabrica deja nuevas definiciones desactivadas por defecto y las existentes se habilitan explicitamente (`:12-17,26`). No hay expresiones ejecutables en configuracion: el predicado separado decide banda/verificacion/condicion de vacancia (`evaluators/plt_load.py:5-13`). El engine valida umbrales finitos, positivos y estrictamente ordenados, y modos conocidos (`backend/app/validation/engine.py:69,150-155`).

Los metadatos se proyectan al registro PLT y sus categorias, manteniendo contrato y orden (`backend/app/core/rules_plt.py:38-44,170-172,481-483,493-520`). Se reutilizan los gates y severidad del reporte ya migrados; CRITICA se publica como ALERTA en el contrato PLT. El helper evaluador no decide activacion: conserva clasificacion de la rama aunque se suprima una incidencia, de modo que desactivar la verificacion no oculta por accidente la observacion existente (`evaluators/plt_load.py:16-21`; llamadas anidadas en ambos consumidores). La prueba de activacion compara el resto de incidencias sin cambios.

### Preparacion y diferencias pendientes

La conversion de carga y la deteccion de vacancia continuan en los adaptadores legacy (`backend/app/utils/plt_validator.py:116`, sanitize_number; `:213`, is_blank; `:900-914,1458-1471`, consumidores). No se corrigen valores de entrada ni se reemplaza la politica de vacios. La comprobacion de fuerza positiva y el redondeo del valor observado a tres decimales siguen locales y **no se cuentan como migrados** (`:907-914,1464-1471`). El umbral que hace obligatoria la observacion queda compartido con la banda de verificacion; los tests de cambio modifican la politica comun de las tres definiciones, no prometen umbrales independientes en esa rama legacy.

QA/QC frontend conserva dos emisores locales (`frontend/src/utils/pltQaQcRules.ts:529-556`): PLT_CARGA_P_PRECAUCION para 55 < P <= 60 y PLT_CARGA_P_VERIFICACION para P > 60. Los limites coinciden con backend, pero **la verificacion frontend es ADVERTENCIA, mientras backend es CRITICA/ALERTA**. Esa funcion no contiene el emisor condicional de observacion equivalente; no se infiere de ello el comportamiento de todos los obligatorios frontend. No se modifica producto frontend ni se crea preview remoto PLT. Sus entradas siguen pendientes.

Configuracion: fuente Python, comun a los formatos Excel. Activacion y severidad por ID son posibles mediante definicion; no se incorpora persistencia, edicion en caliente, overrides por formato ni por frontend. Cambiarla aun requiere editar codigo y reiniciar/desplegar. La obligatoriedad condicional se conserva, no se amplia.

### Evidencia reproducible

Desde Sistema/backend:

```powershell
python -m pytest tests/test_plt_load_rules.py tests/test_plt_catalog_rules.py -q --tb=short
python tests/run_validation_isolated.py
python -c "import json; from collections import Counter; f=json.load(open('tests/fixtures/plt_load_before_ssot.json',encoding='utf-8')); print(len(f['cases']),Counter(c['format'] for c in f['cases']),len(f['metadata']))"
python -m pytest tests/test_plt_load_rules.py --collect-only -q
python -c "from app.core.rules_plt import MIGRATED_RULES_PLT,RULES_REGISTRY_PLT; from app.validation.registry import MIGRATED_RULES; print(len(MIGRATED_RULES),len(MIGRATED_RULES_PLT),len(RULES_REGISTRY_PLT),len(MIGRATED_RULES)+len(MIGRATED_RULES_PLT))"
```

Captura previa a editar fuentes: **180 diagnosticos completos, 90 por formato, tres metadatos**, con hashes de los archivos originales en `backend/tests/fixtures/plt_load_before_ssot.json`. No se regenera salida esperada para hacer pasar el cambio. Valores: limites exactos y cercanos, negativos, cero, vacios, booleanos, texto/coma decimal; observaciones ausentes, espacios, texto, cero y booleano. El bloque nuevo contiene **205 casos**: diagnosticos, parametros invalidos, metadatos, activacion independiente, severidad, texto parametrizado, vacancia y cambio de umbral en ambos formatos. Junto al bloque previo PLT pasan **461 casos**. Suite completa aislada: **14147 casos pasan**, con diez advertencias existentes de Pydantic. Son casos ejecutados, incluidos parametrizados, no funciones independientes ni recorridos UI. El runner prohibe SQL.

Desde Sistema/frontend: `npm run build` correcto; persiste advertencia de bundle grande. Desde Sistema:

```powershell
node --test --test-concurrency=1 tests/test_validation_client.mjs tests/test_ssot_structure_ui.mjs
```

**27 comprobaciones pasan**: diez de cliente/contrato/formato y diecisiete escenarios de interfaz. La nueva comprobacion cliente contrasta limites y severidad local PLT con y sin observacion; no integra el evaluador backend. Las pruebas Chrome existentes usan App construida, autenticacion sintetica y APIs interceptadas, sin guardar en base real.

Conciliacion documental desde raiz Mapeo:

```powershell
$p='Sistema/docs/ssot-reglas/registro-migracion.md'
$rows=@(Get-Content -LiteralPath $p -Encoding utf8 | Where-Object { $_ -match '^\| `[^`]+` \|' })
$rows.Count
@($rows | Where-Object { $_ -match 'Migrada y verificada' }).Count
@($rows | Where-Object { $_ -match '\| Pendiente \|' }).Count
```

Salida verificada: **176 / 108 / 68**. `git diff --check` correcto. Registro Python: **103** migradas del principal y **5** PLT, de **49** entradas backend PLT. No se contabilizan como migradas las reglas frontend correspondientes ni los controles locales fuera de inventario. Continuan las deudas anteriores de normalizacion, estados explicitos, persistencia/publicacion y consumidores. Sin base real, despliegue ni commit.

## Etapa 18: rangos absolutos de coordenadas PLT

Acumulado vigente: **111 entradas verificadas / 65 pendientes**, sobre las 176 entradas inventariadas. Tres IDs backend adicionales comparten definicion y evaluacion en Excel estandar/compacto. No se activa ninguna regla nueva ni se migra por equivalencia artificial una regla frontend.

| ID | Definicion / parametros / estado | Consumidores y evaluacion |
| --- | --- | --- |
| ERR_PLT_ESTE_RANGO | `backend/app/validation/definitions/plt_coordinates.py:16-19`: min 100000, max 9999999, inclusivos; CRITICA, activa | `utils/plt_validator.py:786-787,1344-1345`; `evaluators/plt_coordinates.py:5-14` |
| ERR_PLT_NORTE_RANGO | `definitions/plt_coordinates.py:20-23`: min 1000000, max 99999999, inclusivos; CRITICA, activa | `utils/plt_validator.py:794-795,1352-1353`; mismo predicado |
| ERR_PLT_ELEVACION_RANGO | `definitions/plt_coordinates.py:24-27`: min 0, max 6000, inclusivos; CRITICA, activa | `utils/plt_validator.py:802-803,1360-1361`; mismo predicado |

Rutas relativas a Sistema; las abreviadas definitions/evaluators pertenecen a backend/app/validation y utils a backend/app. La fabrica usa argumentos nombrados, declara parametros una vez y genera el rango del mensaje de elevacion desde esos valores (`definitions/plt_coordinates.py:5-12`). Nuevas definiciones inactivas por defecto; las existentes se habilitan explicitamente. El predicado recibe valor numerico ya preparado, rechaza None o fuera del intervalo cerrado y no modifica entrada (`evaluators/plt_coordinates.py:5-14`). Los vacios quedan en su emisor obligatorio previo, fuera del predicado; un None preparado desde texto invalido no vacio produce error de rango.

El engine registra el evaluador y admite solo min/max, finitos y ordenados (`backend/app/validation/engine.py:10,70`, validacion numerica comun y `:326`). Registro/categorias PLT proyectados desde definicion: `backend/app/core/rules_plt.py:45-48,100-102,327-329,476`. El texto de categoria se conserva explicitamente en description; no se crea una copia de limites para la evaluacion. Se reutilizan los gates y politicas de severidad del registro PLT y catalogo exportado ya existentes.

### Deuda semantica preservada y diferencias con frontend

Los textos legados de categoria dicen que las coordenadas no pueden ser menores o iguales a cero, pero no describen los intervalos reales. En especial, **elevacion cero se acepta**. Los textos se conservan en `definitions/plt_coordinates.py:19,23,27` para mantener paridad del reporte y se registran como deuda: migrar el descriptor no certifica que su descripcion sea correcta. No se corrige esa semantica silenciosamente.

La preparacion sigue usando is_blank y sanitize_number (`backend/app/utils/plt_validator.py:117-128,214`), con las llamadas por campo en `:780-803,1338-1361`. sanitize_number elimina comas; no se homologa a decimal con coma. Los casos capturados incluyen texto con coma, NaN e infinitos textuales; se conserva el comportamiento observado de ambos formatos, sin convertir valores dudosos para hacerlos pasar. Los valores crudos se mantienen en las incidencias. Duplicacion de coordenadas entre muestras y las demas reglas de geometria no se cuentan aqui como migradas.

Frontend **no evalua estos mismos rangos absolutos** en pltQaQcRules: compara Este/Norte contra FROM-TO de la cabecera con tolerancia 0.01, y elevacion contra cotas de mapeo con bandas 1.0 y 1.5; depende de pertenencia a la cabecera y limites disponibles (`frontend/src/utils/pltQaQcRules.ts:281-309,354-410`). Por ello PLT_COORD_FUERA_FROM_TO, PLT_ELEVACION_FUERA_MAPEO y PLT_ELEVACION_VARIACION_MAPEO no son equivalentes a estos tres IDs backend. El nuevo test cliente comprueba ausencia de esas alertas sin cabecera, emision con cabecera compatible y omision para otra celda (`tests/test_validation_client.mjs:170`). No prueba que todo el frontend carezca de validacion de coordenadas en otras capas.

Los limites declarados son comunes a ambos formatos Excel. No se incorpora configuracion persistente, override por consumidor ni preview remoto PLT; cambios aun requieren codigo y reinicio/despliegue. Los controles relativos frontend siguen pendientes.

### Evidencia reproducible y conciliacion

Desde Sistema/backend:

```powershell
python -m pytest tests/test_plt_coordinate_rules.py -q --tb=short
python -m pytest tests/test_plt_coordinate_rules.py --collect-only -q
python tests/run_validation_isolated.py
python -c "import json; from collections import Counter; f=json.load(open('tests/fixtures/plt_coordinates_before_ssot.json',encoding='utf-8')); print(len(f['cases']),Counter(c['format'] for c in f['cases']),len(f['metadata']))"
python -c "from app.core.rules_plt import MIGRATED_RULES_PLT,RULES_REGISTRY_PLT; from app.validation.registry import MIGRATED_RULES; print(len(MIGRATED_RULES),len(MIGRATED_RULES_PLT),len(RULES_REGISTRY_PLT),len(MIGRATED_RULES)+len(MIGRATED_RULES_PLT))"
```

**138 casos** recogidos y ejecutados satisfactoriamente en el bloque. Captura previa: **110 diagnosticos completos, 55 por formato, tres metadatos**, con hashes anteriores en `backend/tests/fixtures/plt_coordinates_before_ssot.json`. No se regeneran expectativas despues de migrar. Incluye limites exactos/cercanos, negativos, cero, vacios, booleanos, texto invalido, coma e infinitos textuales y errores simultaneos. Adicionales: configuracion invalida, intervalos cerrados, nuevas reglas inactivas, cambio de limites en ambos consumidores, activacion que suprime solo la incidencia y decrementa el contador de alertas, severidad en diagnostico y catalogo XLSX sintetico exportado. Persistencia real no probada.

Suite acumulada: **14285 casos pasan**, con diez advertencias existentes de Pydantic. Son casos ejecutados, incluidos parametrizados, no funciones independientes ni recorridos UI. El runner aislado prohibe SQL. Desde Sistema/frontend, `npm run build` correcto, con advertencia existente de bundle grande. Desde Sistema:

```powershell
node --test --test-concurrency=1 tests/test_validation_client.mjs tests/test_ssot_structure_ui.mjs
```

**28 comprobaciones pasan**: once de cliente/contrato/formato y diecisiete escenarios de interfaz. La nueva comprobacion de cliente contrasta la semantica de coordenadas locales; los escenarios Chrome usan App construida, APIs interceptadas y autenticacion sintetica, sin guardado ni evaluacion Python en navegador.

Conteo documental desde raiz Mapeo:

```powershell
$p='Sistema/docs/ssot-reglas/registro-migracion.md'
$rows=@(Get-Content -LiteralPath $p -Encoding utf8 | Where-Object { $_ -match '^\| `[^`]+` \|' })
$rows.Count
@($rows | Where-Object { $_ -match 'Migrada y verificada' }).Count
@($rows | Where-Object { $_ -match '\| Pendiente \|' }).Count
```

Salida verificada: **176 / 111 / 65**. `git diff --check` correcto. Registro Python verificado: **103** migradas principales y **8** PLT, de **49** entradas backend PLT; suma **111**. Los tres IDs frontend relativos no se suman. Siguen pendientes el resto de PLT, controles sin ID y las deudas documentadas de semantica, normalizacion, persistencia/publicacion, overrides y estados explicitos. Sin base real, despliegue ni commit.

## Etapa 19: dimensiones y fuerza positivas PLT

Acumulado vigente: **117 entradas verificadas / 59 pendientes**, sobre las 176 entradas inventariadas. Se migran seis IDs backend, conservando los consumidores Excel estandar/compacto. El QA/QC frontend equivalente sigue pendiente y no se contabiliza como migrado.

| ID | Definicion | Evaluacion en Excel estandar / compacto |
| --- | --- | --- |
| ERR_PLT_ESPESOR_D_RANGO | `backend/app/validation/definitions/plt_positive.py:22-25` | `backend/app/utils/plt_validator.py:813-814,1371-1372` |
| ERR_PLT_LONGITUD_L_RANGO | `definitions/plt_positive.py:26-29` | `utils/plt_validator.py:822-823,1380-1381` |
| ERR_PLT_ANCHO_W1_RANGO | `definitions/plt_positive.py:30-33` | `utils/plt_validator.py:831-832,1389-1390` |
| ERR_PLT_ANCHO_W2_RANGO | `definitions/plt_positive.py:34-37` | `utils/plt_validator.py:840-841,1398-1399` |
| ERR_PLT_ANCHO_W_RANGO | `definitions/plt_positive.py:38-41` | `utils/plt_validator.py:851-852,1408-1409` |
| ERR_PLT_FUERZA_P_RANGO | `definitions/plt_positive.py:42-45` | `utils/plt_validator.py:909-910,1466-1467` |

Rutas relativas a Sistema; las abreviadas definitions/evaluators pertenecen a backend/app/validation y utils a backend/app. Las seis definiciones tienen min=0, severidad CRITICA, activas explicitamente, scope backend y operacion excel_review (`definitions/plt_positive.py:4,12-18,22-45`). El minimo por defecto se declara una sola vez; mensajes y descripciones se construyen desde ese parametro. La fabrica deja nuevas reglas desactivadas por defecto (`:12-18`). El engine registra el predicado, exige exactamente min finito y rechaza minimo negativo (`backend/app/validation/engine.py:11,71,154-155`, validacion numerica comun).

Predicado compartido: None preparado o valor <= minimo genera fallo; las comparaciones y preparacion existentes se preservan (`backend/app/validation/evaluators/plt_positive.py:5-14`). No se agrega normalizacion ni requisito de finitud del dato por esta migracion. Registro y categorias se proyectan desde las definiciones (`backend/app/core/rules_plt.py:106-109,119,323-327,346,439`); se reutilizan gates y severidad declarada (`:443-461`). CRITICA se representa como ALERTA en el contrato del reporte.

### Contexto conservado, diferencias y limites

Los adaptadores mantienen is_blank y sanitize_number (`backend/app/utils/plt_validator.py:118-129,215-221`). Vacio entra al obligatorio anterior; texto no vacio que no se convierte produce None y falla positividad. No se cambia el valor de origen para aprobarlo. Las listas/campos obligatorios siguen fuera del alcance de este bloque.

**W conserva dependencia de W1/W2:** solo se comprueba cuando ambos se pudieron convertir a numero; cero y negativos permiten entrar en esa rama, None no (`utils/plt_validator.py:845-855,1401-1412`). Por tanto W negativo puede no emitir su error de rango cuando W1/W2 son invalidos o ausentes, aunque otras reglas emitan incidencias. Se mantiene y caracteriza esa omision. Promedio, redondeo a tres decimales, tolerancia de incongruencia y eleccion de W efectivo siguen locales y no se cuentan como migrados aqui. Desactivar una incidencia no cambia esos calculos ni suprime otras incidencias; la prueba compara las restantes y verifica decremento de alertas.

**Categoria W/W1 compartida heredada:** ERR_PLT_ANCHO_W_RANGO usa CAT_PLT_ANCHO_W1_RANGO, cuyo nombre habla de W1 (`definitions/plt_positive.py:30-33,38-41`). Se conservan nombre/asociacion. Severidad diagnostica puede cambiar por ID, pero el catalogo exportado exige una sola severidad por categoria; cambiar solo W o W1 a distinta severidad provoca el error explicito de politica existente, no una etiqueta silenciosamente incorrecta (`core/rules_plt.py:456-461`; `backend/tests/test_plt_positive_rules.py:113-121`). El test demuestra cambio coherente de ambas. Tampoco se promete descripcion independiente de umbral para W dentro de la etiqueta de categoria W1. Resolver la agrupacion requiere una decision posterior; esta migracion no la oculta.

**No es una validacion de finitud:** el predicado legado preparado no rechaza +infinito o NaN por si mismo; se conserva la comparacion <= y se caracteriza directamente (`evaluators/plt_positive.py:5-7`; `tests/test_plt_positive_rules.py:57-59`). Eso no certifica el recorrido Excel completo con esos valores ni la correccion de sus calculos derivados. Los casos XLSX incluyen NaN textual, tratado por el flujo existente; falta una politica comun para datos no finitos y estados no_evaluable. No se introduce una correccion ni alerta nueva sin decision.

**Frontend:** PLT_DIMENSION_NO_POSITIVA comprueba D/L/W1/W2, y PLT_FUERZA_P_NO_POSITIVA comprueba P, todos con severidad CRITICA (`frontend/src/utils/pltQaQcRules.ts:452-491,529-538`). Coinciden para numeros evaluables alrededor de cero, pero num omite texto invalido/no finito y el centinela -1 (`:138-148`); backend puede emitir rango para el texto invalido y -1. W frontend se deriva de W1/W2 positivos y no se valida el W ingresado con este ID (`:494`). Se contrasta explicitamente en `tests/test_validation_client.mjs:185` sin modificar producto frontend. No se deduce que esos datos carezcan de otras alertas u obligatorios en otras capas.

Politica sigue en Python, comun a ambos formatos Excel; editarla requiere codigo y reinicio/despliegue. No se implementan persistencia, overrides por consumidor/formato ni preview PLT remoto. Activacion por ID se conserva, con la limitacion de severidad de categorias compartidas anterior.

### Evidencia reproducible

Desde Sistema/backend:

```powershell
python -m pytest tests/test_plt_positive_rules.py -q --tb=short
python -m pytest tests/test_plt_positive_rules.py --collect-only -q
python tests/run_validation_isolated.py
python -c "import json; from collections import Counter; f=json.load(open('tests/fixtures/plt_positive_before_ssot.json',encoding='utf-8')); print(len(f['cases']),Counter(c['format'] for c in f['cases']),len(f['metadata']),len(f['categories']))"
python -c "from app.core.rules_plt import MIGRATED_RULES_PLT,RULES_REGISTRY_PLT; from app.validation.registry import MIGRATED_RULES; print(len(MIGRATED_RULES),len(MIGRATED_RULES_PLT),len(RULES_REGISTRY_PLT),len(MIGRATED_RULES)+len(MIGRATED_RULES_PLT))"
```

Bloque: **231 casos recogidos y ejecutados satisfactoriamente**. Captura previa inalterada: **166 diagnosticos completos, 83 por formato, seis metadatos y cinco categorias**, con hashes anteriores en `backend/tests/fixtures/plt_positive_before_ssot.json`. No se regeneran expectativas tras migrar. Matriz por campo: vacios, espacios, booleanos, negativos/cero/positivos, texto invalido, coma y NaN textual; incluye combinaciones de W con contexto invalido y todos los campos cero. Adicionales: politica invalida, minimo estricto, comparacion no finita preparada, activacion por ID, cambio de umbral, severidad, catalogo XLSX exportado, categoria compartida y gate W.

Suite acumulada: **14516 casos pasan**, con diez advertencias existentes de Pydantic. Son casos ejecutados, incluidos parametrizados, no funciones independientes ni recorridos UI. El runner aislado prohibe SQL. Desde Sistema/frontend: `npm run build` correcto, con advertencia existente de bundle grande. Desde Sistema:

```powershell
node --test --test-concurrency=1 tests/test_validation_client.mjs tests/test_ssot_structure_ui.mjs
```

**29 comprobaciones pasan**: doce de cliente/contrato/formato y diecisiete escenarios de interfaz. La nueva comprobacion local no integra el evaluador Python con PLT frontend; Chrome usa App construida, APIs interceptadas y autenticacion sintetica, sin guardado real.

Conteo documental desde raiz Mapeo:

```powershell
$p='Sistema/docs/ssot-reglas/registro-migracion.md'
$rows=@(Get-Content -LiteralPath $p -Encoding utf8 | Where-Object { $_ -match '^\| `[^`]+` \|' })
$rows.Count
@($rows | Where-Object { $_ -match 'Migrada y verificada' }).Count
@($rows | Where-Object { $_ -match '\| Pendiente \|' }).Count
```

Salida verificada: **176 / 117 / 59**. `git diff --check` correcto. Registro Python verificado: **103** migradas principales y **14** PLT, de **49** entradas backend PLT; suma **117**. No se cuentan los dos IDs frontend como migrados ni una regla por cada caso parametrizado. Siguen pendientes los demas PLT, controles sin ID y las deudas de homologacion, estados explicitos, persistencia/publicacion y overrides documentadas. Sin base real, despliegue ni commit.

## Etapa 20: promedio, marcas de validez y advertencia geometrica PLT

Acumulado vigente: **121 entradas verificadas / 55 pendientes**, sobre 176 entradas de inventario. Cuatro IDs backend se integran en el engine compartido para ambos formatos Excel. La equivalencia frontend sigue pendiente; no se activa nueva obligatoriedad ni se corrigen valores dudosos.

| ID | Definicion / parametros / severidad | Logica y consumidores |
| --- | --- | --- |
| ERR_PLT_ANCHO_W_INCONGRUENTE | `backend/app/validation/definitions/plt_geometry.py:23-27`; mean_decimals=3, CRITICA, activa; tolerancia contextual del reporte | `evaluators/plt_geometry.py:10-12,29-31`; estandar `utils/plt_validator.py:850-856`, compacto `:1393-1399` |
| ERR_PLT_MUESTRA_VALIDA_LONG_INCONGRUENTE | `definitions/plt_geometry.py:28-32`; sin umbral numerico configurable, CRITICA, activa | L>=D genera SI; compara marca normalizada. `evaluators/plt_geometry.py:15-16,34-36`; estandar `utils/plt_validator.py:860-868`, compacto `:1403-1411` |
| ERR_PLT_MUESTRA_VALIDA_ANCHO_INCONGRUENTE | `definitions/plt_geometry.py:33-37`; width_fraction=0.3, limit_decimals=2, CRITICA, activa | Limites estrictos fraction*W<D<W; marca normalizada. `evaluators/plt_geometry.py:19-26,39-41`; estandar `utils/plt_validator.py:870-878`, compacto `:1413-1421` |
| WRN_PLT_GEOMETRIA_FUERA_NORMA | `definitions/plt_geometry.py:38-42`; mismos valores declarados de fraction/precision, ADVERTENCIA, activa | Incumplimiento numerico o fallback NO sin medidas; `evaluators/plt_geometry.py:44-70`; estandar `utils/plt_validator.py:881-889`, compacto `:1424-1432` |

Rutas relativas a Sistema; las abreviadas definitions/evaluators pertenecen a backend/app/validation y utils a backend/app. Las definiciones tienen scope backend, operacion excel_review; la fabrica es inactiva por defecto y habilita explicitamente las reglas existentes (`definitions/plt_geometry.py:10-19,23-42`). Las constantes de fraction y precisiones viven una vez en `:5-7`; ambas reglas que usan fraction se construyen desde esa fuente. Los textos que mencionan 0.3 se proyectan desde el parametro y no contienen otra comparacion ejecutable. Calculo/comparacion/fallback viven en funciones, no en configuracion.

El engine registra cuatro evaluadores explicitamente y valida parametros por tipo, fraction finita entre cero y uno y precisiones enteras no booleanas entre cero y doce (`backend/app/validation/engine.py:12-15,75-78,162-170`). Registro y categorias proyectados desde definiciones (`backend/app/core/rules_plt.py:113-115,161,323-325,410,414`); gates y severidad diagnostica/categoria se reutilizan (`:418-439`). No se agregan IDs al catalogo principal de Mapeo.

### Tolerancia, preparacion y datos efectivos

El default de tolerancia de revision, antes repetido en las firmas, tiene una definicion en `definitions/plt_geometry.py:4`: PLT_REVIEW_TOLERANCE=0.1. Lo usan estandar, compacto y dispatcher (`backend/app/utils/plt_validator.py:391,1020,1554`). **Sigue siendo un argumento de reporte**, usado tambien por formulas aun pendientes, no un override persistido por regla ni por consumidor. El evaluador de promedio recibe la tolerancia efectiva en su contexto (`evaluators/plt_geometry.py:29-31`). Se preservan llamadas con tolerancia explicita, incluso cero; no se incorpora un segundo default de tolerancia dentro del descriptor ni se promete configuracion independiente por regla.

La entrada sigue pasando por normalizacion/sanitizacion legacy y comprobaciones de positividad antes de estas relaciones. El promedio solo se calcula si W1/W2 preparados no son None; su precision declarada afecta al valor esperado. Se prefiere W ingresado cuando es numerico, aunque tenga una incidencia; el promedio se usa como W efectivo solo cuando W preparado es None (`utils/plt_validator.py:844-858,1388-1401`). Una incidencia no reemplaza el dato de origen para hacerlo valido ni desactivar el error cambia esa seleccion. El borrador de los casos se conserva inmutable.

Las marcas se comparan solo con medidas preparadas disponibles; vacios conservan su emisor obligatorio previo y valores no vacios distintos de SI/NO pueden producir incongruencia (`utils/plt_validator.py:860-878,1403-1421`). Los acentos/case siguen la normalizacion previa. No se homologa la preparacion entre formatos ni se corrigen etiquetas de columna heredadas del compacto.

La advertencia no exige medidas positivas: si estan disponibles compara sus magnitudes; si falta alguna, puede usar la marca NO como fallback (`evaluators/plt_geometry.py:44-61`). Su criterio de ancho reutiliza width_flag con su propia definicion construida desde la constante comun (`:19-21,55`). La longitud conserva L>=D para la marca y L<D para la advertencia, manteniendo la comparacion IEEE previa; no se inventa politica de finitud.

El texto legado de advertencia de longitud menciona **0.5D** aunque el predicado sea L<D (`evaluators/plt_geometry.py:49-50`); se conserva como deuda descriptiva. Ese numero no es un umbral ejecutado/configurable y no se declara corregido por la migracion.

### Frontend y limites de configuracion

Frontend PLT_GEOMETRIA_FUERA_NORMA mantiene ADVERTENCIA y fraction 0.3, pero usa W calculado sin redondeo desde W1/W2 positivos, exige dimensiones positivas y no usa marcas SI/NO como fallback (`frontend/src/utils/pltQaQcRules.ts:494-516`). No es equivalente en todos los casos al backend: W ingresado, cero/negativos y medidas ausentes con NO producen diferencias. En ese bloque tampoco se comparan las marcas de validez ni se alerta por diferencia del W ingresado frente al promedio. El nuevo test cliente contrasta limites estrictos, igualdad L=D, positividad, W ingresado ignorado y ausencia de fallback (`tests/test_validation_client.mjs:202`). No se deduce de ello ausencia de otros controles en otras capas.

Solo se migra backend Excel. No hay preview remoto PLT, persistencia de politica ni override por consumidor/formato. Parametros y severidades se editan en Python con reinicio/despliegue; fraction/precision tienen fuente declarada comun, y la tolerancia global por llamada conserva su contrato existente. No se activa una regla frontend ni un requisito adicional para cerrar conteos.

### Evidencia reproducible

Desde Sistema/backend:

```powershell
python -m pytest tests/test_plt_geometry_rules.py -q --tb=short
python -m pytest tests/test_plt_geometry_rules.py --collect-only -q
python tests/run_validation_isolated.py
python -c "import json; from collections import Counter; f=json.load(open('tests/fixtures/plt_geometry_before_ssot.json',encoding='utf-8')); print(len(f['cases']),Counter(c['format'] for c in f['cases']),len(f['metadata']),len(f['categories']))"
python -c "from app.core.rules_plt import MIGRATED_RULES_PLT,RULES_REGISTRY_PLT; from app.validation.registry import MIGRATED_RULES; print(len(MIGRATED_RULES),len(MIGRATED_RULES_PLT),len(RULES_REGISTRY_PLT),len(MIGRATED_RULES)+len(MIGRATED_RULES_PLT))"
```

Bloque: **179 casos recogidos y ejecutados satisfactoriamente**. Captura previa inalterada: **140 diagnosticos completos, 70 por formato, cuatro metadatos y cuatro categorias**, con hashes anteriores en `backend/tests/fixtures/plt_geometry_before_ssot.json`. No se regeneran expectativas tras migrar. Incluye marcas invalidas/ausentes, SI/NO, igualdad y limites estrictos, contexto ausente, W efectivo, redondeo y tolerancias explicitas. Adicionales: configuracion invalida, parametros que cambian resultado/texto en ambos formatos, activacion que conserva otras incidencias y decrementa su contador, severidad en diagnostico/helper de categoria, fabrica inactiva y defaults de firmas. Este bloque no agrega una prueba especifica de exportacion XLSX de sus nuevas categorias; reutiliza la integracion de exportador verificada en etapas previas y la suite acumulada. No se afirma persistencia real.

Suite acumulada: **14695 casos pasan**, con diez advertencias existentes de Pydantic. Son casos ejecutados, incluidos parametrizados, no funciones independientes ni recorridos UI. El runner aislado prohibe SQL. Desde Sistema/frontend: `npm run build` correcto. Desde Sistema:

```powershell
node --test --test-concurrency=1 tests/test_validation_client.mjs tests/test_ssot_structure_ui.mjs
```

**30 comprobaciones pasan**: trece de cliente/contrato/formato y diecisiete escenarios de interfaz. La nueva comprobacion es de logica local; los escenarios Chrome usan App construida, APIs interceptadas y autenticacion sintetica. No integran el evaluador Python en frontend PLT ni prueban guardado real.

Conteo documental desde raiz Mapeo:

```powershell
$p='Sistema/docs/ssot-reglas/registro-migracion.md'
$rows=@(Get-Content -LiteralPath $p -Encoding utf8 | Where-Object { $_ -match '^\| `[^`]+` \|' })
$rows.Count
@($rows | Where-Object { $_ -match 'Migrada y verificada' }).Count
@($rows | Where-Object { $_ -match '\| Pendiente \|' }).Count
```

Salida verificada: **176 / 121 / 55**. `git diff --check` correcto. Registro Python verificado: **103** migradas principales y **18** PLT, de **49** entradas backend PLT; suma **121**. No se cuentan las reglas frontend correspondientes como migradas. Quedan pendientes otros PLT, controles sin ID y las deudas de semantica, homologacion, estados explicitos, persistencia/publicacion y overrides documentadas. Sin base real, despliegue ni commit.

## Etapa 21: formulas PLT De, F, Is e Is(50)

Acumulado vigente: **125 entradas verificadas / 51 pendientes**, sobre 176 entradas inventariadas. Cuatro IDs backend adicionales comparten calculo y evaluacion en los formatos Excel estandar/compacto. No se declara migrado el consumidor frontend.

| ID | Definicion / parametros | Calculo, comparacion y consumidores |
| --- | --- | --- |
| ERR_PLT_DIAMETRO_EQUIV_INCONGRUENTE | `backend/app/validation/definitions/plt_formulas.py:27-31`; calculation=diameter, decimals=4, tolerance=0.005 | `evaluators/plt_formulas.py:18-19,38-43,51-54`; estandar `utils/plt_validator.py:929-935`, compacto `:1470-1476` |
| ERR_PLT_FACTOR_F_INCONGRUENTE | `definitions/plt_formulas.py:32-36`; calculation=factor, decimals=4, exponent=0.45, reference_cm=5, de_display_decimals=1 | `evaluators/plt_formulas.py:22-24,38-54`; estandar `utils/plt_validator.py:941-947`, compacto `:1484-1490` |
| ERR_PLT_IS_INCONGRUENTE | `definitions/plt_formulas.py:37-41`; calculation=is, decimals=4 | `evaluators/plt_formulas.py:27-28,38-43,51-54`; estandar `utils/plt_validator.py:951-956`, compacto `:1498-1503` |
| ERR_PLT_IS50_INCONGRUENTE | `definitions/plt_formulas.py:42-46`; calculation=is50, decimals=4 | `evaluators/plt_formulas.py:31-32,38-43,51-54`; estandar `utils/plt_validator.py:962-967`, compacto `:1510-1515` |

Rutas relativas a Sistema; las abreviadas definitions/evaluators pertenecen a backend/app/validation y utils a backend/app. Todas son CRITICA, activas explicitamente, scope backend y operacion excel_review; la fabrica deja nuevas reglas inactivas por defecto (`definitions/plt_formulas.py:11-23,27-46`). Constantes declaradas una vez en `:4-8`; los textos de tolerancia, exponente y referencia se proyectan desde parametros. El engine admite calculos enumerados con parametros exactos por variante, precision entera no booleana, tolerancia finita no negativa y referencia/exponente positivos finitos (`backend/app/validation/engine.py:16,76,164-176`).

No hay expresiones ejecutables en config: CALCULATORS es un mapa explicito a funciones Python; sqrt/pi, conversiones de unidades y operaciones viven en el evaluador (`evaluators/plt_formulas.py:18-43`). Cambiar una constante fisica de conversion o la forma de la formula requiere revisar ese codigo, no editar una expresion arbitraria en configuracion. Registro/categorias proyectados desde definicion (`backend/app/core/rules_plt.py:122-125,324-327,389`), con gates/severidad existentes (`:393-414`).

### Precision, contexto y deudas conservadas

FormulaValue distingue valor de comparacion y valor mostrado: **De compara contra sqrt sin redondear**, pero publica/usa como fallback el redondeado; F, Is e Is(50) comparan contra el resultado ya redondeado (`evaluators/plt_formulas.py:7-10,38-43`). No se homologa silenciosamente esa diferencia. Los tests contrastan tambien limites cercanos a la tolerancia sin suponer igualdad decimal exacta en coma flotante.

De usa su tolerancia propia declarada, independiente de la tolerancia general del reporte. Las otras tres reciben la tolerancia efectiva por contexto; se conserva el default/override por llamada de etapa 20, no se implementa tolerancia persistente independiente por consumidor o regla (`evaluators/plt_formulas.py:51-54`; llamadas estandar/compacto de la tabla). Precision y parametros de F son declarados; cambiar activacion o severidad no sustituye automaticamente los datos utilizados despues.

Los consumidores conservan sanitizacion y gates: De se calcula si W*D>0; F si De efectivo>0; Is con P disponible y De efectivo>0; Is(50) con Is/F efectivos disponibles (`utils/plt_validator.py:927-967,1468-1515`). **W y D ambos negativos pueden llegar a De**, y P negativo puede llegar a Is aunque emitan otras incidencias. Se caracteriza el comportamiento previo, sin presentarlo como certificacion fisica ni agregar nuevas correcciones.

Los valores ingresados numericos siguen teniendo prioridad aun si generan incongruencia; solo los ausentes/no convertibles usan resultados calculados como fallback. Se preservan obligatorios, orden de incidencias y dependencia de campos posteriores (`utils/plt_validator.py:937,958-960,1468-1515`). La prueba de activacion exige que las otras incidencias permanezcan identicas: desactivar una alerta no cambia ni normaliza la cadena. El tratamiento integral de datos dudosos/no_evaluable y la politica de finitud siguen pendientes. UCS/K/ISRM no se cuentan como migrados en esta etapa.

### Frontend y configuracion

El QA/QC local revisa De desde **_raw_de**, con W derivado de W1/W2 y dimensiones positivas; compara sin redondear con tolerancia 0.005 y severidad ADVERTENCIA (`frontend/src/utils/pltQaQcRules.ts:494,514-527`). Backend usa el valor de columna y W efectivo, gate de producto positivo y severidad CRITICA/ALERTA. La nueva comprobacion local contrasta umbrales, origen del campo, datos no evaluables, gate positivo y W ingresado ignorado (`tests/test_validation_client.mjs:218`). Se conserva la divergencia; no se marca migrado PLT_DIAMETRO_EQUIV_TOLERANCIA.

No se incorpora evaluacion frontend para F/Is/Is(50) ni se infiere cobertura de otras capas a partir de este bloque. No hay preview remoto PLT, persistencia/publicacion ni overrides por consumidor. Configuracion declarada sigue requiriendo codigo y reinicio/despliegue; todas las activaciones existentes se preservan. Nuevas reglas quedan desactivadas por defecto.

### Evidencia reproducible

Desde Sistema/backend:

```powershell
python -m pytest tests/test_plt_formula_rules.py -q --tb=short
python -m pytest tests/test_plt_formula_rules.py --collect-only -q
python tests/run_validation_isolated.py
python -c "import json; from collections import Counter; f=json.load(open('tests/fixtures/plt_formulas_before_ssot.json',encoding='utf-8')); print(len(f['cases']),Counter(c['format'] for c in f['cases']),len(f['metadata']),len(f['categories']))"
python -c "from app.core.rules_plt import MIGRATED_RULES_PLT,RULES_REGISTRY_PLT; from app.validation.registry import MIGRATED_RULES; print(len(MIGRATED_RULES),len(MIGRATED_RULES_PLT),len(RULES_REGISTRY_PLT),len(MIGRATED_RULES)+len(MIGRATED_RULES_PLT))"
```

Bloque: **188 casos recogidos y ejecutados satisfactoriamente**. Captura previa inalterada: **144 diagnosticos completos, 72 por formato, cuatro metadatos y cuatro categorias**, con hashes anteriores en `backend/tests/fixtures/plt_formulas_before_ssot.json`. No se regeneran expectativas despues de migrar. Incluye valores ausentes/invalidos, booleanos, negativos/cero, coma, diferencias alrededor de tolerancia, derivaciones/fallbacks y tolerancias explicitas. Adicionales: configuracion invalida, parametros que cambian evaluacion en ambos consumidores, precision de comparacion, activacion que conserva otras incidencias/contadores, severidad diagnostica/categoria, XLSX sintetico exportado y fabrica inactiva/textos proyectados.

Suite acumulada: **14883 casos pasan**, con diez advertencias existentes de Pydantic. Son casos ejecutados, incluidos parametrizados, no funciones independientes ni recorridos UI. Runner aislado con SQL prohibido. Desde Sistema/frontend: `npm run build` correcto, con advertencia existente de bundle grande. Desde Sistema:

```powershell
node --test --test-concurrency=1 tests/test_validation_client.mjs tests/test_ssot_structure_ui.mjs
```

**31 comprobaciones pasan**: catorce de cliente/contrato/formato y diecisiete escenarios de interfaz. Chrome usa App construida, autenticacion sintetica y APIs interceptadas; no evalua Python en navegador, no integra preview PLT remoto ni prueba guardado real.

Conteo documental desde raiz Mapeo:

```powershell
$p='Sistema/docs/ssot-reglas/registro-migracion.md'
$rows=@(Get-Content -LiteralPath $p -Encoding utf8 | Where-Object { $_ -match '^\| `[^`]+` \|' })
$rows.Count
@($rows | Where-Object { $_ -match 'Migrada y verificada' }).Count
@($rows | Where-Object { $_ -match '\| Pendiente \|' }).Count
```

Salida verificada: **176 / 125 / 51**. `git diff --check` correcto. Registro Python verificado: **103** migradas principales y **22** PLT, de **49** entradas backend PLT; suma **125**. No se suman entradas frontend ni casos parametrizados al total de reglas. Pendientes: resto de PLT, controles sin ID y deudas de semantica, homologacion, estados explicitos, persistencia/publicacion y overrides ya documentadas. Sin base real, despliegue ni commit.

## Etapa 22: K, UCS y clasificacion ISRM PLT

Acumulado vigente: **129 entradas verificadas / 47 pendientes**, sobre 176 entradas inventariadas. Cuatro IDs backend adicionales migrados. Las dos reglas de K se evaluan solo en Excel estandar; UCS e ISRM se evaluan en ambos formatos. No se construye un consumidor inexistente ni se marca migrado frontend.

| ID | Definicion / parametros / severidad | Evaluacion y consumidores |
| --- | --- | --- |
| ERR_PLT_FACTOR_K_RANGO | `backend/app/validation/definitions/plt_strength.py:35-39`; min=5, max=30, CRITICA, activa | `evaluators/plt_strength.py:10-11`; estandar `utils/plt_validator.py:963-964`; compacto no la evalua |
| ERR_PLT_FACTOR_K_INCORRECTO | `definitions/plt_strength.py:40-44`; sin parametros propios, tolerancia contextual de reporte, ADVERTENCIA, activa | `evaluators/plt_strength.py:14-16`; estandar `utils/plt_validator.py:965-967`; compacto no la evalua |
| ERR_PLT_UCS_INCONGRUENTE | `definitions/plt_strength.py:45-49`; decimals=3, tolerancia contextual, CRITICA, activa | `evaluators/plt_strength.py:14-21`; estandar `utils/plt_validator.py:973-979`, compacto `:1508-1514` |
| ERR_PLT_RESISTENCIA_ISRM_CATALOGO | `definitions/plt_strength.py:50-54`; bands declaradas, display_decimals=1, CRITICA, activa | `evaluators/plt_strength.py:24-41`; estandar `utils/plt_validator.py:981-988`, compacto `:1516-1524` |

Rutas relativas a Sistema; las abreviadas definitions/evaluators pertenecen a backend/app/validation y utils a backend/app. Configuracion de K, precisiones y bandas en `definitions/plt_strength.py:4-17`; fabricas nuevas inactivas por defecto y consumidores existentes habilitados explicitamente (`:21-30,35-54`). Textos de rango se proyectan desde limites. La logica de rango, comparacion, producto UCS y seleccion de banda queda en funciones Python; no hay formulas ejecutables en configuracion.

El engine registra los evaluadores y valida parametros exactos, limites finitos ordenados, precisiones enteras y bandas contiguas con indices unicos y extremo terminal infinito (`backend/app/validation/engine.py:17-20,80-83,172-195,394`). El registro y categorias se proyectan desde definicion (`backend/app/core/rules_plt.py:129-132,323-326,364`), reutilizando activacion/severidad (`:368-389`). No se agregan IDs al catalogo principal.

### Contexto geologico, diferencias de formato y omisiones preservadas

El K esperado se sigue resolviendo por el helper geologico existente; no se declara migrado ese resolver ni sus fallbacks/normalizacion por este bloque (`backend/app/utils/plt_validator.py:249-283`; llamadas `:758,1309`). Consulta PROJECT_GEOLOGY_CONFIG/catalogos existentes, cuya fuente por proyecto permanece en `backend/app/core/catalogs.py:391` y siguientes. Las definiciones nuevas reciben el K esperado como contexto; no duplican el catalogo litologico dentro de cada regla. Las reglas de litologia pendientes tendran que conciliar ese preprocesado.

**Estandar:** evalua rango/coherencia del K ingresado; cuando el K es numerico lo usa para UCS aun si tiene error. Solo si falta o no se convierte usa K esperado (`utils/plt_validator.py:957-979`). Una incidencia no cambia silenciosamente ese dato. La coherencia se evalua en la rama posterior al rango; desactivar la incidencia de rango no hace entrar por accidente a coherencia porque la clasificacion de la rama permanece independiente del gate de emision.

**Compacto:** no tiene columna K en su adaptador y no ejecuta las dos reglas de K; usa exp_k del catalogo para UCS (`utils/plt_validator.py:1038-1065`, rows_data en validate_plt_compact_field; llamada de resolver `:1309` y calculo `:1508-1514`). Por ello el mismo UCS construido con un K arbitrario puede pasar en estandar y fallar en compacto; el test lo verifica con ambos proyectos. No se homologa esa diferencia ni se agrega columna/obligatoriedad.

UCS conserva prioridad del Is(50) ingresado sobre el calculado y del UCS ingresado para clasificacion. Redondea el producto antes de comparar, con tolerancia global efectiva por llamada (`utils/plt_validator.py:969-988,1503-1524`). Los ceros/negativos no se sustituyen por catalogo o calculo por esta migracion. Se conserva la cadena al desactivar incidencias, verificada comparando todas las restantes y contadores.

**ISRM:** las bandas son [min,max), con extremos declarados y fallback terminal derivado de la ultima banda. Ya no hay un segundo umbral 250 en el algoritmo (`evaluators/plt_strength.py:24-32`). UCS<0.25 no obtiene clase esperada; una marca no vacia no dispara por si sola esta incongruencia en ese caso. El fallback acepta +infinito como R6 y NaN no produce clase, caracterizados directamente sin certificar el recorrido Excel completo con no finitos. Estos son comportamientos heredados/deudas; no se crean estados no_evaluable ni nuevas alertas.

ISRM_TABLE_PLT queda como alias de los mismos datos declarados y get_expected_isrm como fachada, manteniendo el contrato previo (`utils/plt_validator.py:57,286-288`; prueba de identidad/tabla y clasificacion en `backend/tests/test_plt_strength_rules.py`). El fixture conserva el infinito terminal mediante el parser json de Python; no se publica esa representacion como contrato JSON frontend. No se valida aqui que los textos/catalogos correspondan a una edicion externa de una norma: se contrasta el comportamiento del codigo previo.

### Frontend y granularidad

Frontend conserva PLT_FACTOR_K_RANGO critico [5,30] y PLT_FACTOR_K_INCONGRUENTE advertencia con tolerancia fija 0.1 (`frontend/src/utils/pltQaQcRules.ts:425-449`). Coinciden en esos valores nominales, pero num omite datos no evaluables y -1 (`:138-148`) y el resolver local usa cache/equivalencias/normalizacion propias (`:190-274`), sin declararse homologado al backend. La prueba cliente usa un catalogo sintetico para comprobar extremos, coherencia, severidad y omisiones (`tests/test_validation_client.mjs:235`). No convierte esos IDs en consumidores del SSOT backend ni incorpora alertas frontend UCS/ISRM.

Politica en Python, con reinicio/despliegue al editar; no hay persistencia/publicacion ni overrides por consumidor/formato. Activacion/severidad por ID se conservan. Tolerancia de K/UCS sigue siendo parametro contextual de reporte; las bandas y precisiones si estan declaradas por regla. No hay preview remoto PLT ni nuevas activaciones.

### Evidencia reproducible

Desde Sistema/backend:

```powershell
python -m pytest tests/test_plt_strength_rules.py -q --tb=short
python -m pytest tests/test_plt_strength_rules.py --collect-only -q
python tests/run_validation_isolated.py
python -c "import json; from collections import Counter; f=json.load(open('tests/fixtures/plt_strength_before_ssot.json',encoding='utf-8')); print(len(f['cases']),Counter((c['format'],c['project']) for c in f['cases']),len(f['metadata']),len(f['categories']),len(f['classification']),len(f['isrm_table']))"
python -c "from app.core.rules_plt import MIGRATED_RULES_PLT,RULES_REGISTRY_PLT; from app.validation.registry import MIGRATED_RULES; print(len(MIGRATED_RULES),len(MIGRATED_RULES_PLT),len(RULES_REGISTRY_PLT),len(MIGRATED_RULES)+len(MIGRATED_RULES_PLT))"
```

Bloque: **329 casos recogidos y ejecutados satisfactoriamente**. Captura previa inalterada: **268 diagnosticos completos** (73 estandar y 61 compactos por cada proyecto ferrobamba/chalco), **cuatro metadatos, cuatro categorias, dieciocho clasificaciones y siete bandas**, con hashes anteriores en `backend/tests/fixtures/plt_strength_before_ssot.json`. No se regeneran expectativas tras migrar. Incluye extremos de K/UCS/bandas, marcas invalidas/ausentes, datos no convertibles, valores negativos/cero, catalogo no resoluble, fallback y tolerancias explicitas. Adicionales: politica invalida, activacion/severidad, cambios de rango/bandas/precision que llegan a consumidores, fuentes K distintas, fachada y XLSX sintetico exportado.

Suite acumulada: **15212 casos pasan**, con diez advertencias existentes de Pydantic. Son casos ejecutados, incluidos parametrizados, no funciones independientes ni recorridos UI. Runner aislado con SQL prohibido. Desde Sistema/frontend: `npm run build` correcto, con advertencia existente de bundle grande. Desde Sistema:

```powershell
node --test --test-concurrency=1 tests/test_validation_client.mjs tests/test_ssot_structure_ui.mjs
```

**32 comprobaciones pasan**: quince de cliente/contrato/formato y diecisiete escenarios de interfaz. Chrome usa App construida, autenticacion sintetica y APIs interceptadas; no integra preview PLT remoto ni prueba evaluacion Python en navegador o persistencia real.

Conteo documental desde raiz Mapeo:

```powershell
$p='Sistema/docs/ssot-reglas/registro-migracion.md'
$rows=@(Get-Content -LiteralPath $p -Encoding utf8 | Where-Object { $_ -match '^\| `[^`]+` \|' })
$rows.Count
@($rows | Where-Object { $_ -match 'Migrada y verificada' }).Count
@($rows | Where-Object { $_ -match '\| Pendiente \|' }).Count
```

Salida verificada: **176 / 129 / 47**. `git diff --check` correcto. Registro Python verificado: **103** migradas principales y **26** PLT, de **49** entradas backend PLT; suma **129**. No se suman reglas frontend ni casos parametrizados al total. Pendientes: otros PLT, controles sin ID y las deudas de semantica, homologacion, estados explicitos, persistencia/publicacion y overrides documentadas. Sin base real, despliegue ni commit.

## Etapa 23: letra y coherencia de codigo de muestra PLT

Acumulado vigente: **131 entradas verificadas / 45 pendientes**, sobre 176 entradas inventariadas. Dos IDs backend migrados, ambos evaluados en Excel estandar/compacto. No se cuenta el descriptor WRN homonimo sin emisor localizado ni se migra frontend por equivalencia nominal.

| ID | Definicion / parametros / severidad | Logica y consumidores |
| --- | --- | --- |
| ERR_PLT_MUESTRA_LETRA_INVALIDA | `backend/app/validation/definitions/plt_identity.py:25-29`; allowed A/B/C/D; **ADVERTENCIA**, activa | `evaluators/plt_identity.py:6-7`; estandar `utils/plt_validator.py:703-707`, compacto `:1258-1262` |
| ERR_PLT_CODIGO_MUESTRA_INCONGRUENTE | `definitions/plt_identity.py:30-34`; sin parametros de umbral; CRITICA, activa | `evaluators/plt_identity.py:14-24`; estandar `utils/plt_validator.py:709-715`, compacto `:1264-1269` |

Rutas relativas a Sistema; las abreviadas definitions/evaluators pertenecen a backend/app/validation y utils a backend/app. Ambas definiciones tienen scope backend y operacion excel_review; fabricas nuevas inactivas por defecto, activaciones anteriores explicitas (`definitions/plt_identity.py:9-21,25-34`). El prefijo ERR no implica severidad critica: se conserva la advertencia de letra. Lista permitida y textos derivados viven en la definicion (`:4,12-17`). El engine admite solo la lista declarada, no vacia, unica y de letras ASCII mayusculas; codigo no recibe expresiones configurables (`backend/app/validation/engine.py:21-22,82-83,176-181`). Registro/categorias proyectados (`backend/app/core/rules_plt.py:94,98,244,257,353`), reutilizando gates/severidad existentes (`:357-378`).

### Inferencia, normalizacion y diferencias conservadas

La compatibilidad de codigo elimina espacios/separadores '-'/'_' de codigo y esperado, y compara en mayusculas (`evaluators/plt_identity.py:14-18`). La concatenacion canonica y la extraccion compacta son funciones compartidas, con fachadas que conservan firmas y resultados (`:10-11,26-36`; `backend/app/utils/plt_validator.py:292-305`). No se agrega una correccion del valor almacenado por emitir o desactivar una incidencia.

El extractor compacto sigue infiriendo celda/letra desde el codigo y prioriza celda recibida; la herencia entre filas continua en el adaptador (`utils/plt_validator.py:997-1021`). La politica de letras extraibles **ABCDEF** se declara separada de letras permitidas **ABCD** (`definitions/plt_identity.py:4-6`). Esto conserva E/F extraibles pero invalidas. Se prueba la inferencia y herencia con diagnosticos completos; no se amplian letras admitidas por defecto.

La configuracion de letras de esta regla no modifica automaticamente las reglas de agrupacion A-B-C-D ni la estructura del parser. Los controles de cantidad/orden/duplicados siguen pendientes. Agregar una letra que el parser no puede extraer requiere revisar esa politica/implementacion; no se promete capacidad de agregar cualquier valor en una lista y transformar todos los consumidores. El cambio probado a E usa una letra ya extraible.

**Estandar:** letra vacia mantiene su obligatorio; la coherencia de codigo solo se evalua si existe celda y la letra pertenece a la lista permitida (`utils/plt_validator.py:703-715`). **Compacto:** letra no inferible tambien produce el error de letra y puede coexistir con obligatorio de codigo; si la letra se infiere aunque sea E/F se conserva el gate de coherencia por celda/letra no vacias (`:1258-1269`). Desactivar la incidencia no cambia inferencia, clasificacion de la rama ni agrupacion; los tests comparan el resto del diagnostico y decrementan solo su contador.

La normalizacion estandar de letra sigue usando _norm_str, mientras el extractor conserva str/upper y su gramatica previa; no se homologa el tratamiento de acentos. Las diferencias de parsing/preparacion no se presentan como un SSOT global completo.

### Descriptor sin emisor y frontend pendiente

WRN_PLT_MUESTRA_LETRA_INVALIDA conserva metadatos legacy y sigue fuera de MIGRATED_RULES_PLT (`backend/app/core/rules_plt.py:245-250`). Busqueda desde raiz Mapeo:

```powershell
rg -n 'WRN_PLT_MUESTRA_LETRA_INVALIDA' Sistema/backend/app
```

Salida: solo las dos referencias de su definicion en core/rules_plt.py. **No se localizo emisor en app**; no se inventa, se activa ni se marca migrado para cerrar numeros. La prueba preserva sus metadatos, comprueba que no entra al conjunto migrado y que no aparece en los diagnosticos capturados.

Frontend PLT_MUESTRA_INVALIDA es CRITICA y usa lista local; PLT_CODIGO_MUESTRA_SIN_GUION exige igualdad con celda cruda en mayusculas concatenada con letra, sin eliminar separadores del codigo (`frontend/src/utils/pltQaQcRules.ts:327-351`). Para celda CELL, CELL-A/CELL_A/CELL A pasan compatibilidad backend pero alertan en frontend. Si una celda ya contiene separadores, el esperado frontend los conserva: no se afirma que todo codigo con guion sea rechazado. Frontend puede emitir ambos errores para letra invalida/codigo distinto; estandar omite coherencia si la letra no es permitida. Se prueba con `tests/test_validation_client.mjs:252`, sin modificar producto frontend. Los obligatorios y otros controles de la interfaz no se deducen solo de esta funcion.

Configuracion en Python, con reinicio/despliegue al editar. Activacion/severidad por ID preservadas; no hay persistencia, overrides por consumidor/formato ni preview remoto PLT. No se cambia la categoria compartida con el descriptor WRN no migrado ni se certifica politica de severidad para un emisor futuro inexistente.

### Evidencia reproducible

Desde Sistema/backend:

```powershell
python -m pytest tests/test_plt_identity_rules.py -q --tb=short
python -m pytest tests/test_plt_identity_rules.py --collect-only -q
python tests/run_validation_isolated.py
python -c "import json; from collections import Counter; f=json.load(open('tests/fixtures/plt_identity_before_ssot.json',encoding='utf-8')); print(len(f['cases']),Counter(c['format'] for c in f['cases']),len(f['metadata']),len(f['categories']),len(f['probes']))"
python -c "from app.core.rules_plt import MIGRATED_RULES_PLT,RULES_REGISTRY_PLT; from app.validation.registry import MIGRATED_RULES; print(len(MIGRATED_RULES),len(MIGRATED_RULES_PLT),len(RULES_REGISTRY_PLT),len(MIGRATED_RULES)+len(MIGRATED_RULES_PLT))"
```

Bloque: **225 casos recogidos y ejecutados satisfactoriamente**. Captura previa inalterada: **147 diagnosticos completos (117 estandar / 30 compactos), dos metadatos, dos categorias y 54 probes de helpers**, con hashes anteriores en `backend/tests/fixtures/plt_identity_before_ssot.json`. No se regeneran expectativas tras migrar. Incluye letras invalidas/ausentes, case, acentos, separadores, codigo incompatible, inferencia/herencia y diferencias de gate; adicionales: politica invalida, cambio de lista en ambos formatos, activacion/severidad, fachadas, descriptor sin emisor y XLSX sintetico exportado.

Suite acumulada: **15437 casos pasan**, con diez advertencias existentes de Pydantic. Son casos ejecutados, incluidos parametrizados, no funciones independientes ni recorridos UI. Runner aislado con SQL prohibido. Desde Sistema/frontend: `npm run build` correcto, con advertencia existente de bundle grande. Desde Sistema:

```powershell
node --test --test-concurrency=1 tests/test_validation_client.mjs tests/test_ssot_structure_ui.mjs
```

**33 comprobaciones pasan**: dieciseis de cliente/contrato/formato y diecisiete escenarios de interfaz. Chrome usa App construida, autenticacion sintetica y APIs interceptadas; no integra preview PLT remoto ni evalua Python en navegador o guardado real.

Conteo documental desde raiz Mapeo:

```powershell
$p='Sistema/docs/ssot-reglas/registro-migracion.md'
$rows=@(Get-Content -LiteralPath $p -Encoding utf8 | Where-Object { $_ -match '^\| `[^`]+` \|' })
$rows.Count
@($rows | Where-Object { $_ -match 'Migrada y verificada' }).Count
@($rows | Where-Object { $_ -match '\| Pendiente \|' }).Count
```

Salida verificada: **176 / 131 / 45**. `git diff --check` correcto. Registro Python verificado: **103** migradas principales y **28** PLT, de **49** entradas backend PLT; suma **131**. No se suman WRN sin emisor, entradas frontend ni casos parametrizados al total. Pendientes: otros PLT, controles sin ID y deudas de homologacion, estados explicitos, persistencia/publicacion y overrides. Sin base real, despliegue ni commit.

## Etapa 24: orden, cantidad y duplicados de muestra PLT

Acumulado vigente: **135 entradas verificadas / 41 pendientes**, sobre 176 entradas inventariadas. Cuatro IDs backend migrados, evaluados en ambos formatos Excel. No se activan reglas nuevas ni se agregan muestras obligatorias; se conservan los requisitos y severidades previos. Frontend sigue pendiente.

| ID | Definicion / parametros / severidad | Evaluacion y consumidores |
| --- | --- | --- |
| WRN_PLT_SECUENCIA_DESORDEN | `backend/app/validation/definitions/plt_groups.py:23-27`; sequence declarada, ADVERTENCIA, activa | `evaluators/plt_groups.py:5-8`; estandar `utils/plt_validator.py:495-511`, compacto `:1093-1109` |
| WRN_PLT_CELDA_INCOMPLETA | `definitions/plt_groups.py:28-32`; misma sequence, ADVERTENCIA, activa | `evaluators/plt_groups.py:11-12`; estandar `utils/plt_validator.py:512-525`, compacto `:1110-1123` |
| WRN_PLT_CELDA_EXCEDENTE | `definitions/plt_groups.py:33-37`; misma sequence, ADVERTENCIA, activa | `evaluators/plt_groups.py:15-16`; estandar `utils/plt_validator.py:526-539`, compacto `:1124-1137` |
| ERR_PLT_MUESTRA_DUPLICADA_EN_CELDA | `definitions/plt_groups.py:38-42`; sin umbral, CRITICA, activa | `evaluators/plt_groups.py:19-21`; estandar `utils/plt_validator.py:542-558`, compacto `:1140-1157` |

Rutas relativas a Sistema; las abreviadas definitions/evaluators pertenecen a backend/app/validation y utils a backend/app. Scope backend y operacion excel_review; fabrica inactiva por defecto, reglas existentes explicitamente activas (`definitions/plt_groups.py:8-19,23-42`). La secuencia canonica se deriva de VALID_SAMPLE_LETTERS de la etapa 23 (`:3-5`); el total requerido se deriva de su longitud, y mensajes/categorias/estado se construyen desde esos valores (`:12-15`; `evaluators/plt_groups.py:24-30`; estados en consumidores de la tabla).

Esto amplia la capacidad de etapa 23: editar la lista backend y reconstruir/reiniciar tambien actualiza estas reglas de grupo y sus textos. No actualiza automaticamente parser compacto, frontend ni otros controles no migrados. Se exige una secuencia unica para la familia de orden/cantidad; configuracion contradictoria falla explicitamente (`definitions/plt_groups.py:47-56`). El engine valida secuencia no vacia, unica y de letras ASCII mayusculas (`backend/app/validation/engine.py:23-26,86-87,182-187`). No hay expresiones ejecutables en configuracion.

### Emision de grupos, contadores y estado

Las reglas de grupo emitian incidencias directamente, sin pasar por reg_err de filas. Se incorpora un puente compartido que aplica gate de activacion/operacion y severidad declarada, conservando payload de cada formato (`backend/app/validation/plt_group_reporting.py:4-9`). Los consumidores actualizan alertas, advertencias y vacios con la severidad realmente emitida; desactivar una regla no incrementa ningun contador (`utils/plt_validator.py:501-558,1099-1157`; resumen `:604,1203`). Se conservan los defaults, y se prueban tambien CRITICA/ADVERTENCIA/VACIO sin activarlos en la configuracion vigente.

Estado del grupo y emision se mantienen separados. Desactivar orden/cantidad no convierte un grupo en CORRECTO; desactivar duplicados no cambia el conjunto de muestras vistas ni el resto de incidencias. El predicado de duplicado es de solo lectura; estado observado se mantiene en el adaptador (`evaluators/plt_groups.py:19-21`; bucles de consumidores). Los tests comparan diagnosticos completos descontando exclusivamente las incidencias/contadores de la regla desactivada.

Registro y categorias proyectados (`backend/app/core/rules_plt.py:98,136-138,246,312-314,328`); se reutiliza politica de severidad del catalogo exportado. No se agregan IDs al catalogo principal.

### Agrupacion y diferencias que no se homologan

**Estandar:** clave por fecha normalizada y celda, con fallbacks SIN_FECHA/FILA para datos ausentes (`backend/app/utils/plt_validator.py:443-454`). **Compacto:** clave por celda preparada/heredada, con fallback FILA, sin fecha (`:1053-1056`; inferencia de etapa 23). La formacion de grupos sigue en los adaptadores, no en los predicados. Dos muestras A de fechas distintas pueden generar grupos separados en estandar y un duplicado en un consumidor sin fecha. Se captura la diferencia sin corregir ni unir datos silenciosamente.

Cantidad backend compara numero de filas con longitud de secuencia; no exige letras unicas dentro de esa regla. Con cuatro filas A-A-C-D emite orden incorrecto y duplicado, sin incompleta/excedente. El duplicado backend cuenta cualquier letra no vacia repetida, incluida E/F, aun si la regla individual la considera invalida (`evaluators/plt_groups.py:5-21`; gates de bucles en consumidores). Se conserva esa composicion de reglas.

Errores de formula de grupo conservan prioridad sobre orden/cantidad; duplicados se siguen comprobando. La deteccion/anomalia de formula no se migra aqui (`utils/plt_validator.py:473-495,1071-1093`). Tampoco se migran las coordenadas repetidas: su agrupacion y precision siguen locales (`:560-590,1159-1190`). Estos controles quedan pendientes aunque sus incidencias se incluyan en las capturas de regresion.

Frontend agrupa por celda normalizada sin fecha, cuenta unicidad de letras validas y solo busca duplicados entre A/B/C/D; cantidad es CRITICA, orden ADVERTENCIA y duplicados CRITICA (`frontend/src/utils/pltQaQcRules.ts:582-659`; agrupacion local `:313-320`). Por ello cuatro filas A-A-C-D generan cantidad critica en frontend, mientras backend emite orden advertencia; E-E no genera duplicado frontend, pero puede generarlo backend. El bloque local tampoco aplica la prioridad de formula del Excel. Se contrasta con `tests/test_validation_client.mjs:270`, sin migrar esos IDs frontend ni agregar obligatoriedad.

Configuracion en Python con reinicio/despliegue; no se implementan persistencia, overrides por consumidor/formato ni preview remoto PLT. El puente de emision cubre solo estas reglas migradas: no se declara que todos los emisores grupales ya respeten la politica SSOT.

### Evidencia reproducible

Desde Sistema/backend:

```powershell
python -m pytest tests/test_plt_group_rules.py -q --tb=short
python -m pytest tests/test_plt_group_rules.py --collect-only -q
python tests/run_validation_isolated.py
python -c "import json,itertools; from collections import Counter; f=json.load(open('tests/fixtures/plt_groups_before_ssot.json',encoding='utf-8')); print(len(f['cases']),Counter(c['format'] for c in f['cases']),len(f['metadata']),len(f['categories']),len(list(itertools.permutations('ABCD'))))"
python -c "from app.core.rules_plt import MIGRATED_RULES_PLT,RULES_REGISTRY_PLT; from app.validation.registry import MIGRATED_RULES; print(len(MIGRATED_RULES),len(MIGRATED_RULES_PLT),len(RULES_REGISTRY_PLT),len(MIGRATED_RULES)+len(MIGRATED_RULES_PLT))"
```

Bloque: **139 casos recogidos y ejecutados satisfactoriamente**. Captura previa inalterada: **88 diagnosticos completos (44 por formato), cuatro metadatos y cuatro categorias**, con hashes anteriores en `backend/tests/fixtures/plt_groups_before_ssot.json`. Incluye las **24 permutaciones** de ABCD por formato, grupos incompletos/excedentes, letras repetidas/invalidas/ausentes, fechas/celdas distintas, herencia y errores de formula. No se regeneran expectativas despues de migrar. Adicionales: configuracion invalida/contradictoria, cambio coherente de secuencia en ambos formatos, activacion, severidad en todos los contadores, estado conservado, prioridad de formula, predicado sin mutacion y XLSX sintetico exportado.

Suite acumulada: **15576 casos pasan**, con diez advertencias existentes de Pydantic. Son casos ejecutados, incluidos parametrizados, no funciones independientes ni recorridos UI. Runner aislado con SQL prohibido. Desde Sistema/frontend: `npm run build` correcto, con advertencia existente de bundle grande. Desde Sistema:

```powershell
node --test --test-concurrency=1 tests/test_validation_client.mjs tests/test_ssot_structure_ui.mjs
```

**34 comprobaciones pasan**: diecisiete de cliente/contrato/formato y diecisiete escenarios de interfaz. Chrome usa App construida, autenticacion sintetica y APIs interceptadas; no integra preview PLT remoto, evaluacion Python en navegador ni guardado real.

Conteo documental desde raiz Mapeo:

```powershell
$p='Sistema/docs/ssot-reglas/registro-migracion.md'
$rows=@(Get-Content -LiteralPath $p -Encoding utf8 | Where-Object { $_ -match '^\| `[^`]+` \|' })
$rows.Count
@($rows | Where-Object { $_ -match 'Migrada y verificada' }).Count
@($rows | Where-Object { $_ -match '\| Pendiente \|' }).Count
```

Salida verificada: **176 / 135 / 41**. `git diff --check` correcto. Registro Python verificado: **103** migradas principales y **32** PLT, de **49** entradas backend PLT; suma **135**. No se suman reglas frontend ni casos parametrizados. Pendientes: otros PLT, controles sin ID y deudas de homologacion, estados explicitos, persistencia/publicacion y overrides. Sin base real, despliegue ni commit.

## Etapa 25: coordenadas repetidas y anomalia de formula PLT

Acumulado vigente: **137 entradas verificadas / 39 pendientes**, sobre 176 entradas inventariadas. Dos IDs backend adicionales migrados, evaluados en ambos formatos Excel. No se homologa frontend ni se activan reglas/obligatorios nuevos.

| ID | Definicion / parametros / severidad | Logica y consumidores |
| --- | --- | --- |
| ERR_PLT_COORD_DUPLICADAS_EN_CELDA | `backend/app/validation/definitions/plt_group_integrity.py:19-23`; east_decimals=4, north_decimals=4, elevation_decimals=2; CRITICA, activa | `evaluators/plt_group_integrity.py:10-16`; estandar `utils/plt_validator.py:554-587`, compacto `:1149-1182` |
| ERR_PLT_CELDA_ANOMALA | `definitions/plt_group_integrity.py:24-28`; markers y fields declarados; CRITICA, activa | `evaluators/plt_group_integrity.py:19-38`; estandar `utils/plt_validator.py:441,471-490`, compacto `:1065-1084` |

Rutas relativas a Sistema; las abreviadas definitions/evaluators pertenecen a backend/app/validation y utils a backend/app. Precision, marcadores y correspondencia de campos estan en una fuente declarada (`definitions/plt_group_integrity.py:4-7`). fields relaciona nombre canonico estandar con clave ya preparada del compacto: is50_mpa/is50, ucs_mpa/ucs, fuerza_p/p, ancho_w/w. La logica pesada no vive en configuracion: funciones Python preparan clave/comparan ocurrencias y normalizan texto/buscan marcadores (`evaluators/plt_group_integrity.py:10-34`).

La fabrica conserva scope backend, operacion excel_review y reglas nuevas inactivas por defecto; las existentes se habilitan explicitamente (`definitions/plt_group_integrity.py:10-28`). El engine valida esquema exacto, precisiones enteras, marcadores unicos no vacios en mayusculas y mapa de campos textual no vacio (`backend/app/validation/engine.py:27-28,88-89,186-197`). No crea columnas o claves de adaptador al agregar un nombre: deben existir en la preparacion. Se prueba agregar al mapa una columna ya disponible, direccion_rotura/dir.

Registro/categorias proyectados (`backend/app/core/rules_plt.py:136,140,305,309,317`), con severidad/activacion existentes (`:321-343`). Ambos emisores grupales usan el puente de etapa 24; sus contadores ALERTA/ADVERTENCIA/VACIO reflejan la severidad realmente emitida (`backend/app/validation/plt_group_reporting.py:4-9`; llamadas en consumidores de la tabla). Busqueda de emisiones directas restantes desde raiz Mapeo:

```powershell
rg -n 'incidencias.append' Sistema/backend/app/utils/plt_validator.py
```

Salida: `:638` y `:1221`, dentro de los registradores de fila; los emisores grupales revisados usan el puente. No se generaliza esta comprobacion a archivos no leidos.

### Semantica conservada y diferencias frontend

**Coordenadas:** solo entran valores preparados no None; la clave redondeada agrupa ocurrencias. Se emite desde la segunda ocurrencia, manteniendo orden, etiquetas de muestra y fallback F/fila. Precision de clave ahora declarada; no se corrigen las coordenadas crudas (`utils/plt_validator.py:554-587,1149-1182`; `evaluators/plt_group_integrity.py:10-16`). El texto legado dice identicas aunque compare equivalencia tras redondeo: se conserva como deuda descriptiva, no se certifica igualdad exacta.

Se mantienen las claves de grupo de cada adaptador: fecha/celda en estandar y celda heredada en compacto (etapa 24). Ninguna de estas reglas une grupos ni cambia herencia. Ausencia de coordenada o dato no convertible mantiene su omision previa, sin inventar estado no_evaluable.

Frontend usa toFixed de JavaScript para construir clave 4/4/2 y omite datos no evaluables/centinela -1 (`frontend/src/utils/pltQaQcRules.ts:138-148,598-605,658-674`). Backend usa round de Python tras sanitizacion. Caso concreto conservado: elevaciones **1.125 y 1.12** con mismo Este/Norte son duplicadas con la clave Python, pero distintas con toFixed; **1.125 y 1.13** producen el caso inverso. La captura previa y `backend/tests/test_plt_group_integrity_rules.py` contrastan backend; `tests/test_validation_client.mjs:290` verifica frontend. Ambos emiten severidad critica cuando su criterio se cumple, pero no comparten aun normalizacion/redondeo ni agrupacion.

**Formula:** busca marcadores por subcadena, ignorando case/espacios exteriores, en los campos vigilados; un error en cualquier fila marca el grupo y emite incidencia por cada fila, no solo por la celda errada (`evaluators/plt_group_integrity.py:19-34`; consumidores). F/De no estaban vigilados por defecto y siguen fuera de ese mapa, aunque otras reglas emitan incidencias. La fachada is_formula_error conserva comportamiento (`utils/plt_validator.py:207-209`).

Estado ANOMALA y prioridad sobre cantidad/orden son clasificacion de los datos, independientes de emitir la incidencia. **Desactivar ERR_PLT_CELDA_ANOMALA no borra ese estado ni hace que se emitan avisos de secuencia antes suprimidos**; tampoco aprueba/corrige el grupo. Los tests lo exigen. Coordenadas/duplicados de muestra siguen comprobándose. Frontend local no recibe esta clasificacion grupal de Python; no se agrega un nuevo emisor remoto por esta etapa.

El texto del catalogo y el realmente emitido eran distintos. Ambos se conservan ahora declarados en el mismo descriptor: message para proyeccion legacy y observation_template para emision (`definitions/plt_group_integrity.py:13-15,24-28`; `evaluators/plt_group_integrity.py:37-38`). El adjetivo criticos permanece literal en la plantilla heredada, aunque se cambie severidad; no se usa para determinar la severidad ni se declara corregido automaticamente. Los ejemplos de marcadores del texto no son su lista completa de evaluacion.

### Configuracion y verificacion

Politica Python con reinicio/despliegue; sin persistencia/publicacion, overrides por consumidor/formato ni preview remoto PLT. Cambiar precision, marcadores o correspondencias existentes llega a ambos Excel; activacion/severidad controlan emision. No se activan nuevas reglas ni se modifican valores dudosos para hacerlos pasar.

Desde Sistema/backend:

```powershell
python -m pytest tests/test_plt_group_integrity_rules.py -q --tb=short
python -m pytest tests/test_plt_group_integrity_rules.py --collect-only -q
python tests/run_validation_isolated.py
python -c "import json; from collections import Counter; f=json.load(open('tests/fixtures/plt_group_integrity_before_ssot.json',encoding='utf-8')); print(len(f['cases']),Counter(c['format'] for c in f['cases']),len(f['metadata']),len(f['categories']),len(f['formula_probes']))"
python -c "from app.core.rules_plt import MIGRATED_RULES_PLT,RULES_REGISTRY_PLT; from app.validation.registry import MIGRATED_RULES; print(len(MIGRATED_RULES),len(MIGRATED_RULES_PLT),len(RULES_REGISTRY_PLT),len(MIGRATED_RULES)+len(MIGRATED_RULES_PLT))"
```

Bloque: **209 casos recogidos y ejecutados satisfactoriamente**. Captura previa inalterada: **156 diagnosticos completos (78 por formato), dos metadatos, dos categorias y diez probes de formula**, con hashes anteriores en `backend/tests/fixtures/plt_group_integrity_before_ssot.json`. No se regeneran expectativas tras migrar. Incluye coincidencias por redondeo/empates, repetidos multiples, datos ausentes/invalidos/negativos, coma, fechas distintas, marcadores y campos vigilados/no vigilados. Adicionales: configuracion invalida, parametros que cambian resultados en ambos formatos, activacion, severidad/contadores, estado/prioridad conservados, textos de catalogo/emision y XLSX sintetico exportado.

Suite acumulada: **15785 casos pasan**, con diez advertencias existentes de Pydantic. Son casos ejecutados, incluidos parametrizados, no funciones independientes ni recorridos UI. Runner aislado con SQL prohibido. Desde Sistema/frontend: `npm run build` correcto, con advertencia existente de bundle grande. Desde Sistema:

```powershell
node --test --test-concurrency=1 tests/test_validation_client.mjs tests/test_ssot_structure_ui.mjs
```

**35 comprobaciones pasan**: dieciocho de cliente/contrato/formato y diecisiete escenarios de interfaz. Chrome usa App construida, autenticacion sintetica y APIs interceptadas; no integra preview PLT remoto, evaluacion Python en navegador ni guardado real.

Conteo documental desde raiz Mapeo:

```powershell
$p='Sistema/docs/ssot-reglas/registro-migracion.md'
$rows=@(Get-Content -LiteralPath $p -Encoding utf8 | Where-Object { $_ -match '^\| `[^`]+` \|' })
$rows.Count
@($rows | Where-Object { $_ -match 'Migrada y verificada' }).Count
@($rows | Where-Object { $_ -match '\| Pendiente \|' }).Count
```

Salida verificada: **176 / 137 / 39**. `git diff --check` correcto. Registro Python verificado: **103** migradas principales y **34** PLT, de **49** entradas backend PLT; suma **137**. No se suman reglas frontend ni casos parametrizados. Pendientes: otros PLT, controles sin ID y deudas de homologacion, estados explicitos, persistencia/publicacion y overrides. Sin base real, despliegue ni commit.

## Etapa 26: campania y formato de fecha PLT estandar

Acumulado vigente: **139 entradas verificadas / 37 pendientes**, sobre 176 entradas inventariadas. Dos IDs backend migrados, evaluados solo en Excel estandar. No se crean columnas ni emisores en compacto/frontend y no se activa fecha futura.

| ID | Definicion / parametros / severidad | Evaluacion y consumidor |
| --- | --- | --- |
| ERR_PLT_CAMPANIA_RANGO | `backend/app/validation/definitions/plt_administrative.py:22-25`; min=2000, max=2050, CRITICA, activa | `evaluators/plt_administrative.py:5-11`; Excel estandar `utils/plt_validator.py:589-592` |
| ERR_PLT_FORMATO_FECHA_INVALIDO | `definitions/plt_administrative.py:26-29`; sin parametros de umbral, CRITICA, activa | `evaluators/plt_administrative.py:14-15`; Excel estandar `utils/plt_validator.py:594-597`; parser `backend/app/validation/plt_date_parsing.py:23-80` |

Rutas relativas a Sistema; las abreviadas definitions/evaluators pertenecen a backend/app/validation y utils a backend/app. Limites de campania declarados una vez en `definitions/plt_administrative.py:4-5`; fabrica y textos se proyectan desde parametros (`:8-18`). Scope backend y operacion excel_review; nuevas definiciones inactivas por defecto, activacion anterior explicita. El engine valida parametros exactos y limites enteros no booleanos, finitos/ordenados (`backend/app/validation/engine.py:29-30,90-91,190-193`, validacion numerica comun). Registro/categorias proyectados (`backend/app/core/rules_plt.py:82-83,195-196,306`); activacion/severidad reutilizan el registrador de filas y politica existente.

### Dos cambios intencionales sobre el comportamiento capturado

**Texto de campania:** la logica previa aceptaba 2000..2050, pero mensaje y categoria decian 2000..2035. Se conserva el intervalo evaluado y se corrigen esos textos para usar el mismo parametro max=2050 (`definitions/plt_administrative.py:4-5,22-25`; metadatos anteriores en `backend/tests/fixtures/plt_administrative_before_ssot.json:4831`). No se amplia el rango de datos aceptados. Editar el parametro y reconstruir/reiniciar actualiza evaluacion y textos juntos.

**Infinitos:** int(float(...)) antes lanzaba OverflowError para Infinity/-Infinity y abortaba la revision. La captura previa conserva ambas excepciones (`backend/tests/fixtures/plt_administrative_before_ssot.json:4639-4651`). Ahora se captura OverflowError y se emite ERR_PLT_CAMPANIA_RANGO con el valor original visible; no se convierte a otro anio, cero ni vacio (`evaluators/plt_administrative.py:5-11`; registrador de filas). Se verifica tambien notacion textual que desborda a infinito. Es manejo de dato invalido de una regla ya activa, no activacion de una regla nueva.

No se regenero la captura para ocultar esos deltas. Las pruebas comparan los diagnosticos previos completos con una transformacion esperada limitada al ultimo 2035 del mensaje de esta regla; las excepciones antiguas tienen tests separados que exigen diagnostico legible. Metadatos y catalogo exportado tambien verifican 2050. No se afirma paridad literal de mensajes ni paridad de excepciones en esos casos modificados intencionalmente.

### Semantica conservada y limites del bloque

Campania sigue convirtiendo str -> float -> int: conserva truncamiento de decimales y extremos inclusivos, por ejemplo 2050.9 se evalua como 2050 (`evaluators/plt_administrative.py:5-11`; casos capturados). Vacio conserva su obligatorio anterior; desactivar rango no altera valores, agrupacion ni otras incidencias. El bloque no cruza campania con el anio de fecha ni agrega un minimo/maximo de fechas.

El parser se extrae sin cambiar su algoritmo a `backend/app/validation/plt_date_parsing.py:7-80`: mapa de meses, datetime/Timestamp, serial Excel con origen 1899-12-30, formatos explicitos y fallback pandas dayfirst. La conversion de anios cortos, formatos y fallback permanecen implementacion de parser, no una nueva politica configurable en el descriptor. MONTH_MAP se expone como alias de los mismos datos y sanitize_date como fachada (`utils/plt_validator.py:40,133-135`). Los probes comparan resultado y texto completos con la captura anterior.

La fecha se prepara tambien para claves de agrupacion, antes de emitir errores; se conserva ese flujo (`utils/plt_validator.py`, preparacion de grupos y llamada de fila `:557`). Una fecha no parseable mantiene el texto devuelto por el parser; no se sustituye silenciosamente por una fecha valida. Esta regla solo comprueba el resultado de parsing cuando el campo no es vacio (`utils/plt_validator.py:594-597`). Las pruebas usan fechas completas/seriales reproducibles; no certifican toda cadena posible ni identica interpretacion entre versiones futuras de pandas.

El formato compacto no tiene estos campos ni emisores; se comprueba ausencia de ambos IDs. ERR_PLT_FECHA_FUTURA y ERR_PLT_TIPO_ENSAYO_CATALOGO conservan descriptores y siguen fuera del conjunto migrado. Busqueda desde raiz Mapeo:

```powershell
rg -n 'ERR_PLT_FECHA_FUTURA|ERR_PLT_TIPO_ENSAYO_CATALOGO' Sistema/backend/app
```

Solo aparecen en sus definiciones (`backend/app/core/rules_plt.py:197-208`). No se localizo emisor en app, no se inventa ni se activa. El test con fecha 2040 confirma que no se incorpora la regla de futuro por esta migracion. Tampoco se implementa QA/QC frontend para estas reglas.

Configuracion en Python, con reinicio/despliegue al editar. Activacion/severidad por ID conservadas; no hay persistencia, overrides por consumidor/formato ni nuevo preview remoto PLT. El control de finitud mejorado aqui no certifica otros numericos del modulo.

### Evidencia reproducible

Desde Sistema/backend:

```powershell
python -m pytest tests/test_plt_administrative_rules.py -q --tb=short
python -m pytest tests/test_plt_administrative_rules.py --collect-only -q
python tests/run_validation_isolated.py
python -c "import json; f=json.load(open('tests/fixtures/plt_administrative_before_ssot.json',encoding='utf-8')); print(len(f['cases']),len(f['date_probes']),len(f['previous_exceptions']),len(f['metadata']),len(f['categories']))"
python -c "from app.core.rules_plt import MIGRATED_RULES_PLT,RULES_REGISTRY_PLT; from app.validation.registry import MIGRATED_RULES; print(len(MIGRATED_RULES),len(MIGRATED_RULES_PLT),len(RULES_REGISTRY_PLT),len(MIGRATED_RULES)+len(MIGRATED_RULES_PLT))"
```

Bloque: **100 casos recogidos y ejecutados satisfactoriamente**. Captura previa inalterada: **43 diagnosticos, 26 probes de fecha, dos excepciones, dos metadatos y dos categorias**, con hashes anteriores en `backend/tests/fixtures/plt_administrative_before_ssot.json`. Casos de limites/decimales, vacios, texto, booleanos, bisiestos, meses en texto, anios cortos, seriales y datetime. Adicionales: parametros invalidos, cambios de limites, activacion/severidad/contadores, deltas intencionales, ausencia de nuevos emisores y XLSX sintetico exportado con catalogo coherente.

Suite acumulada: **15885 casos pasan**, con diez advertencias existentes de Pydantic. Son casos ejecutados, incluidos parametrizados, no funciones independientes ni recorridos UI. Runner aislado con SQL prohibido. Desde Sistema/frontend: `npm run build` correcto, con advertencia existente de bundle grande. Desde Sistema:

```powershell
node --test --test-concurrency=1 tests/test_validation_client.mjs tests/test_ssot_structure_ui.mjs
```

**35 comprobaciones pasan**: dieciocho de cliente/contrato/formato y diecisiete escenarios de interfaz. No se agrega escenario frontend de administracion PLT: se ejecuta la regresion existente. Chrome usa App construida, autenticacion sintetica y APIs interceptadas; no integra preview PLT remoto, evaluacion Python en navegador ni guardado real.

Conteo documental desde raiz Mapeo:

```powershell
$p='Sistema/docs/ssot-reglas/registro-migracion.md'
$rows=@(Get-Content -LiteralPath $p -Encoding utf8 | Where-Object { $_ -match '^\| `[^`]+` \|' })
$rows.Count
@($rows | Where-Object { $_ -match 'Migrada y verificada' }).Count
@($rows | Where-Object { $_ -match '\| Pendiente \|' }).Count
```

Salida verificada: **176 / 139 / 37**. `git diff --check` correcto. Registro Python verificado: **103** migradas principales y **36** PLT, de **49** entradas backend PLT; suma **139**. No se suman descriptores sin emisor, reglas frontend ni casos parametrizados. Pendientes: otros PLT, controles sin ID y deudas de homologacion, estados explicitos, persistencia/publicacion y overrides. Sin base real, despliegue ni commit.

## Etapa 27: nivel no numerico y maximo PLT estandar

Acumulado vigente: **141 entradas verificadas / 35 pendientes**, sobre 176 entradas inventariadas. Dos IDs backend migrados, solo Excel estandar. La regla de negativos no se activa ni se cuenta como migrada; compacto/frontend no reciben nuevos controles.

| ID | Definicion / parametros / severidad | Evaluacion y consumidor |
| --- | --- | --- |
| ERR_PLT_NIVEL_NO_NUMERICO | `backend/app/validation/definitions/plt_level.py:20-23`; range_min_digits=3, range_max_digits=4; CRITICA, activa | `evaluators/plt_level.py:6-12`; estandar `utils/plt_validator.py:605-612` |
| ERR_PLT_NIVEL_LIMITE_EXCEDIDO | `definitions/plt_level.py:24-27`; max=4999; CRITICA, activa | `evaluators/plt_level.py:15-17`; estandar `utils/plt_validator.py:615-616` |

Rutas relativas a Sistema; las abreviadas definitions/evaluators pertenecen a backend/app/validation y utils a backend/app. Parametros declarados una vez en `definitions/plt_level.py:4-6`; textos de maximo proyectados desde ese valor, fabrica inactiva por defecto y activacion anterior explicita (`:9-27`). Scope backend y operacion excel_review. El engine valida parametros exactos, digitos enteros no booleanos ordenados y maximo finito no negativo (`backend/app/validation/engine.py:31-32,92-93,194-200`, validacion numerica comun). Registro/categorias proyectados (`backend/app/core/rules_plt.py:93,97,208,215,295`), reutilizando activacion/severidad de filas.

### Contexto y semantica conservados

La sanitizacion sigue en el adaptador. Si produce numero, no se exige que sea entero; si produce None, se admite la notacion de dos extremos con digitos declarados y separador '-' o '/', con espacios exteriores/intermedios (`evaluators/plt_level.py:6-12`; `utils/plt_validator.py:605-616`). El patron conserva semantica de regex Python \d, incluidos los digitos Unicode caracterizados; la configuracion no contiene regex ejecutable arbitraria.

El maximo es estricto (>4999) sobre el escalar preparado. **No se aplica a extremos de rangos textuales:** 5000/6000 sigue admitido por estas dos reglas, y 4998.5 sigue pasando sin exigir entero. No se corrige esa exencion ni se interpreta rango como intervalo fisico validado. Comas/notacion cientifica mantienen sanitize_number previo, sin introducir otra normalizacion.

Vacios conservan su obligatorio. La clasificacion del nivel tambien alimenta el resumen del grupo antes de emitir incidencias (`utils/plt_validator.py:396,605-616`). Desactivar una de estas alertas no cambia ese dato, agrupacion ni otras incidencias; los tests comparan diagnostico completo descontando solo la incidencia/contador.

### Texto corregido y defecto de negativos no activado

El mensaje previo de NO_NUMERICO afirmaba tambien que el nivel no era un entero valido, aunque se admiten decimales. Se reemplaza por texto que describe numero o formato de rango admitido (`definitions/plt_level.py:22`; metadatos previos en `backend/tests/fixtures/plt_level_before_ssot.json:3141`). Es un **delta intencional de mensaje**, no una nueva validacion de integridad ni cambio de datos aceptados. La captura previa permanece inalterada; el test transforma exclusivamente ese sufijo esperado y compara todo lo demas.

**Defecto pendiente:** la rama negativa llama ERR_PLT_NIVEL_NEGATIVO, pero el catalogo define ERR_PLT_NIVEL_RANGO (`utils/plt_validator.py:613-614`; `backend/app/core/rules_plt.py:209-214`). El registrador omite IDs inexistentes (`utils/plt_validator.py:561-564`). Evidencia mecanica desde raiz Mapeo:

```powershell
rg -n 'ERR_PLT_NIVEL_NEGATIVO|ERR_PLT_NIVEL_RANGO' Sistema/backend/app
```

Salida: un uso de NEGATIVO en el validador y las referencias de definicion de RANGO en core/rules_plt.py. El fixture conserva el descriptor y la comprobacion de ausencia del ID emitido (`backend/tests/fixtures/plt_level_before_ssot.json:3171-3179`). Los tests verifican que -1, -0.1 y -Infinity siguen sin emitir ninguno de esos IDs. No se corrige el enlace durante esta migracion, porque introduciria una alerta hasta ahora ausente. La comparacion <0 sigue local/fuera del SSOT migrado y el descriptor RANGO queda pendiente.

No se homologa politica de no finitos: Infinity positivo llega al maximo, negativo sigue la rama defectuosa. El resumen puede conservar infinito preparado como antes; la captura usa el parser json de Python. No se certifica serializacion JSON estricta de esos resumenes ni recorrido real API/interfaz para esos valores. Corregir esos casos sigue siendo trabajo distinto de la migracion realizada.

Compacto no tiene emisor de nivel y se comprueba ausencia de estos IDs. No se modifica producto frontend ni se agrega un evaluador QA/QC de nivel. Configuracion sigue en Python con reinicio/despliegue; no hay persistencia, overrides por consumidor/formato ni preview remoto PLT.

### Evidencia reproducible

Desde Sistema/backend:

```powershell
python -m pytest tests/test_plt_level_rules.py -q --tb=short
python -m pytest tests/test_plt_level_rules.py --collect-only -q
python tests/run_validation_isolated.py
python -c "import json; f=json.load(open('tests/fixtures/plt_level_before_ssot.json',encoding='utf-8')); print(len(f['cases']),len(f['metadata']),len(f['categories']),f['negative_emitted_id_registered'])"
python -c "from app.core.rules_plt import MIGRATED_RULES_PLT,RULES_REGISTRY_PLT; from app.validation.registry import MIGRATED_RULES; print(len(MIGRATED_RULES),len(MIGRATED_RULES_PLT),len(RULES_REGISTRY_PLT),len(MIGRATED_RULES)+len(MIGRATED_RULES_PLT))"
```

Bloque: **59 casos recogidos y ejecutados satisfactoriamente**. Captura previa inalterada: **29 diagnosticos, dos metadatos y dos categorias**, con hashes anteriores en `backend/tests/fixtures/plt_level_before_ssot.json`; ID negativo emitido registrado: **False**. Incluye vacios, texto, booleanos, escalares negativos/decimales, limites, comas, rangos, notacion cientifica, infinitos y digitos Unicode. Adicionales: politica invalida, cambios de parametros que llegan al consumidor, activacion/severidad/contadores, ausencia de nuevo negativo/consumidor compacto y XLSX sintetico exportado.

Suite acumulada: **15944 casos pasan**, con diez advertencias existentes de Pydantic. Son casos ejecutados, incluidos parametrizados, no funciones independientes ni recorridos UI. Runner aislado con SQL prohibido. Desde Sistema/frontend: `npm run build` correcto, con advertencia existente de bundle grande. Desde Sistema:

```powershell
node --test --test-concurrency=1 tests/test_validation_client.mjs tests/test_ssot_structure_ui.mjs
```

**35 comprobaciones pasan**: dieciocho de cliente/contrato/formato y diecisiete escenarios de interfaz. Se ejecuta la regresion existente, sin un nuevo escenario frontend de nivel PLT. Chrome usa App construida, autenticacion sintetica y APIs interceptadas; no integra preview PLT remoto, evaluacion Python en navegador ni guardado real.

Conteo documental desde raiz Mapeo:

```powershell
$p='Sistema/docs/ssot-reglas/registro-migracion.md'
$rows=@(Get-Content -LiteralPath $p -Encoding utf8 | Where-Object { $_ -match '^\| `[^`]+` \|' })
$rows.Count
@($rows | Where-Object { $_ -match 'Migrada y verificada' }).Count
@($rows | Where-Object { $_ -match '\| Pendiente \|' }).Count
```

Salida verificada: **176 / 141 / 35**. `git diff --check` correcto. Registro Python verificado: **103** migradas principales y **38** PLT, de **49** entradas backend PLT; suma **141**. No se suman descriptor negativo sin enlace, reglas frontend ni casos parametrizados. Pendientes: otros PLT, controles sin ID y deudas de homologacion, estados explicitos, persistencia/publicacion y overrides. Sin base real, despliegue ni commit.

## Etapa 28: catalogo, combinacion y tipo litologico PLT

Acumulado vigente: **146 entradas verificadas / 30 pendientes**, sobre 176 entradas inventariadas. Cinco IDs backend migrados. Pertenencia/combinacion se evaluan en ambos Excel; coherencia del tipo solo en estandar. No se activa un nuevo catalogo de tipos ni frontend.

| ID | Definicion / parametros | Evaluacion y consumidores |
| --- | --- | --- |
| ERR_PLT_LITO1_NO_RECONOCIDO | `backend/app/validation/definitions/plt_lithology.py:12-15`; allow_intrusive=True | `evaluators/plt_lithology.py:5-8`; estandar `utils/plt_validator.py:562-565`, compacto `:1100-1103` |
| ERR_PLT_LITO2_NO_RECONOCIDO | `definitions/plt_lithology.py:16-19`; allow_intrusive=False | mismo predicado; estandar `utils/plt_validator.py:567-570`, compacto `:1105-1108` |
| ERR_PLT_LITO3_NO_RECONOCIDO | `definitions/plt_lithology.py:20-23`; allow_intrusive=False | mismo predicado; estandar `utils/plt_validator.py:572-575`, compacto `:1110-1113` |
| ERR_PLT_COMBINACION_LITOLOGICA_NO_VALIDA | `definitions/plt_lithology.py:24-27`; contexto esperado sin umbrales propios | `evaluators/plt_lithology.py:11-12`; estandar `utils/plt_validator.py:577-581`, compacto `:1115-1118` |
| ERR_PLT_TIPO_LITOLOGICO_INCONGRUENTE | `definitions/plt_lithology.py:28-31`; comparacion de hechos normalizados | `evaluators/plt_lithology.py:15-16`; solo estandar `utils/plt_validator.py:582-587` |

Rutas relativas a Sistema; las abreviadas definitions/evaluators pertenecen a backend/app/validation y utils a backend/app. Todas son CRITICA, activas explicitamente, scope backend y operacion excel_review; fabrica inactiva por defecto (`definitions/plt_lithology.py:5-31`). El engine valida esquema y allow_intrusive booleano (`backend/app/validation/engine.py:33-35,95-97,200-201`). Registro/categorias proyectados desde definicion (`backend/app/core/rules_plt.py:104-109,222-225,232,267`). No hay copia del catalogo geologico en cada regla ni expresiones ejecutables en configuracion.

### Contexto compartido y compatibilidad del resolver

El conjunto de codigos y complemento intrusivo se prepara una vez por invocacion del validador, antes del bucle de filas (`utils/plt_validator.py:463,1044`; `backend/app/validation/plt_lithology_context.py:11-25`). PltLithologyContext usa frozenset y no modifica catalogos ni datos de entrada. Sigue leyendo el catalogo por proyecto de core.catalogs, no la base real (`:16-25`; `backend/app/core/catalogs.py:391` y siguientes).

Se elimina la duplicacion de preparacion entre adaptadores. **La pertenencia sigue siendo amplia:** une codigos de Lito1/Lito2/Lito3, no restringe cada campo a su propia columna. Lito1 acepta ademas el complemento intrusivo. La combinacion se resuelve despues; no se convierte la regla de pertenencia en otra politica mas estricta durante la migracion.

Normalizacion de grupo y resolucion esperada de tipo/K se extraen conservando su codigo y prioridades a `plt_lithology_context.py:28-95`. El resolver mantiene primer match, campos de catalogo vacios como comodines, fuentes/fallbacks existentes y semantica k or factor_k. La seleccion de intrusivos del resolver no se reemplaza por la union de pertenencia; son preparaciones distintas. No se agrega aplicacion de aliases/overrides que el resolver anterior no aplicara.

Codigos intrusivos suplementarios y aliases canonicos quedan en `backend/app/validation/plt_lithology_policy.py`; se conservan sus valores. El catalogo por proyecto sigue siendo su fuente existente. Las fachadas normalize_lithology_group y resolve_expected_lithology preservan firmas/resultados (`utils/plt_validator.py:135-143`), por lo que K/UCS de la etapa 22 siguen usando el mismo contrato. No se afirma una optimizacion del recorrido de catalogo por fila.

La normalizacion escalar previa se mueve sin cambiar algoritmo a `backend/app/validation/plt_text.py:7-21` y se reexportan los nombres privados usados por compatibilidad. Se conservan NFD/sin acentos, limpieza de espacios y upper; el bloque compara probes de texto/grupo y el resolver contra salidas previas. No se certifica compatibilidad de monkeypatches externos de globals privados o de todo tipo de objeto no escalar.

### Gates y diferencias entre consumidores

Vacios conservan obligatorios; no se emite pertenencia para un campo vacio. Combinacion se comprueba solo cuando estan las tres litologias. Estandar exige tipo cuando la combinacion se resuelve y compara grupo normalizado; compacto no tiene emisor de coherencia de tipo (`utils/plt_validator.py:562-587,1100-1118`). No se agregan campos obligatorios ni nuevas columnas. Desactivar incidencia no cambia contexto, K resuelto, datos efectivos, otras reglas ni contadores ajenos.

Lito1/Lito2/Lito3 comparten CAT_PLT_LITO1_INVALIDA y texto legacy de categoria (`definitions/plt_lithology.py:12-23`; registro `core/rules_plt.py:104`). Diagnosticos admiten severidad por ID, pero el catalogo exportado exige una sola severidad por categoria: cambiar solo una a otra severidad provoca la validacion explicita existente (`core/rules_plt.py:284-292`). Se prueba el caso mixto rechazado y exportacion con cambio coherente de las tres. Esta agrupacion limita configuracion independiente; no se declara resuelta ni se oculta cambiando automaticamente las otras reglas.

ERR_PLT_TIPO_LITOLOGICO_CATALOGO sigue fuera del conjunto migrado, con metadatos sin cambios. Busqueda desde raiz Mapeo:

```powershell
rg -n 'ERR_PLT_TIPO_LITOLOGICO_CATALOGO' Sistema/backend/app
```

Solo aparecen sus referencias de definicion (`backend/app/core/rules_plt.py:226-231`). No se localizo emisor en app y no se inventa/activa para cerrar conteos. Tipo invalido aun puede generar incongruencia bajo el gate existente; la ausencia de este descriptor emitido no significa ausencia de toda validacion de tipo.

Frontend PLT_LITOLOGIA_DISTINTA_MAPEO compara contra la cabecera activa y emite ADVERTENCIA, no pertenencia al catalogo backend (`frontend/src/utils/pltQaQcRules.ts:305-308,409-423`). Sin cabecera o con cabecera que repite BAD/BAD/BAD no emite esa alerta aunque backend pueda rechazar la combinacion. Se verifica con `tests/test_validation_client.mjs:300`. No se marca ese ID frontend como migrado ni se homologa su contexto o el resolver K local.

Configuracion en Python con reinicio/despliegue; sin persistencia, overrides por consumidor/formato ni preview remoto PLT. Los catalogos y reglas migradas no equivalen a certificacion geologica externa; se contrasta el codigo y datos actuales.

### Evidencia reproducible

Desde Sistema/backend:

```powershell
python -m pytest tests/test_plt_lithology_rules.py -q --tb=short
python -m pytest tests/test_plt_lithology_rules.py --collect-only -q
python tests/run_validation_isolated.py
python -c "import json; from collections import Counter; f=json.load(open('tests/fixtures/plt_lithology_before_ssot.json',encoding='utf-8')); print(len(f['cases']),Counter((c['format'],c['project']) for c in f['cases']),len(f['resolver_probes']),len(f['group_probes']),len(f['text_probes']),len(f['metadata']),len(f['categories']))"
python -c "from app.core.rules_plt import MIGRATED_RULES_PLT,RULES_REGISTRY_PLT; from app.validation.registry import MIGRATED_RULES; print(len(MIGRATED_RULES),len(MIGRATED_RULES_PLT),len(RULES_REGISTRY_PLT),len(MIGRATED_RULES)+len(MIGRATED_RULES_PLT))"
```

Bloque: **472 casos recogidos y ejecutados satisfactoriamente**. Captura previa inalterada: **160 diagnosticos** (52 estandar y 28 compactos por cada proyecto), **202 probes de resolver, 66 de grupo, siete de texto, cinco metadatos y tres categorias**, con hashes previos de validador/registro/catalogos en `backend/tests/fixtures/plt_lithology_before_ssot.json`. El recorrido de probes incluye cada registro de ambos catalogos y combinaciones adicionales. No se regeneran expectativas tras migrar. Adicionales: parametros/contexto inmutable, activacion/severidad, pertenencia intrusiva configurable, categoria compartida y XLSX sintetico exportado.

Suite acumulada: **16416 casos pasan**, con diez advertencias existentes de Pydantic. Son casos ejecutados, incluidos parametrizados, no funciones independientes ni recorridos UI. Runner aislado con SQL prohibido. Desde Sistema/frontend: `npm run build` correcto, con advertencia existente de bundle grande. Desde Sistema:

```powershell
node --test --test-concurrency=1 tests/test_validation_client.mjs tests/test_ssot_structure_ui.mjs
```

**36 comprobaciones pasan**: diecinueve de cliente/contrato/formato y diecisiete escenarios de interfaz. El test nuevo contrasta logica local; Chrome usa App construida, autenticacion sintetica y APIs interceptadas, sin preview PLT remoto/evaluacion Python en navegador ni guardado real.

Conteo documental desde raiz Mapeo:

```powershell
$p='Sistema/docs/ssot-reglas/registro-migracion.md'
$rows=@(Get-Content -LiteralPath $p -Encoding utf8 | Where-Object { $_ -match '^\| `[^`]+` \|' })
$rows.Count
@($rows | Where-Object { $_ -match 'Migrada y verificada' }).Count
@($rows | Where-Object { $_ -match '\| Pendiente \|' }).Count
```

Salida verificada: **176 / 146 / 30**. `git diff --check` correcto. Registro Python verificado: **103** migradas principales y **43** PLT, de **49** entradas backend PLT; suma **146**. No se suman descriptores sin emisor, reglas frontend ni casos parametrizados. Pendientes: otros PLT, controles sin ID y deudas de homologacion, estados explicitos, persistencia/publicacion y overrides. Sin base real, despliegue ni commit.

## Etapa 29: obligatorios PLT y condiciones dependientes

Acumulado vigente: **147 entradas verificadas / 29 pendientes**, sobre 176 entradas inventariadas. Un ID backend: ERR_PLT_CAMPO_OBLIGATORIO_VACIO. Se migra la politica vigente, sin volver obligatorio ningun campo opcional ni activar reglas nuevas.

### Definicion, preparacion y evaluacion

| Pieza | Responsabilidad y evidencia |
| --- | --- |
| Definicion unica backend | `backend/app/validation/definitions/plt_required.py:4-37`: campo canonico, etiqueta, required por formato, detector missing y condicion when. Fabrica inactiva por defecto; instancia previa explicitamente activa, VACIO/backend/excel_review (`:41-54`). |
| Logica de evaluacion | `backend/app/validation/evaluators/plt_required.py:6-16`: plan del campo + formato + detector + condicion. No hay expresiones ejecutables en la configuracion. Engine registra/valida el tipo y nombres de handlers (`backend/app/validation/engine.py:36,96,202-218`). |
| Datos y dependencias | `backend/app/validation/plt_required_context.py:8-98`: adaptacion compacta, copia del dato, cache numerica y hechos derivados W/De/F/Is/Is50/K/UCS. Funciones matematicas reutilizadas, no formulas duplicadas en configuracion. Detectores y condiciones controlados (`:101-129`). |
| Integracion estandar | `backend/app/utils/plt_validator.py:462-474`: sujeto con valores originales por clave canonica; tipo/K resueltos antes de cualquier decision. Puente conserva emision/etiquetas/orden/counters existentes. Complemento de campos fuera de gates legacy al terminar fila (`:799-800`). |
| Integracion compacta | `backend/app/utils/plt_validator.py:1045-1059`: sujeto con rd ya preparado/heredado por parser. Identificadores canonicos explicitos en llamadas, sin confundir etiquetas con claves; complemento al terminar fila (`:1334-1335`). |
| Registro y catalogo exportado | Proyeccion de categoria/descriptor (`backend/app/core/rules_plt.py:48,88,186`), registro migrado y gates/severidad (`:263-275`). El descriptor antiguo deja de ser una segunda definicion de texto/severidad/columnas. |
| Compatibilidad escalar | `backend/app/validation/plt_values.py:6-27`: sanitize_number/is_blank extraidos sin cambiar algoritmo; nombres reexportados desde utils/plt_validator.py. No se corrige ni reemplaza el valor importado. |

Rutas relativas a Sistema. Hay **33 planes canonicos**, todos requeridos bajo su condicion en estandar; **24** presentes/requeridos bajo su condicion en compacto. Son campos de un ID, no otras 57 reglas ni todas obligatorias incondicionalmente. Conteo reproducible abajo.

### Semantica conservada y capacidad de configuracion

- Administrativos/coordenadas/dimensiones/P usan vacio escalar; litologias/flags/direccion/fractura/ISRM usan texto normalizado; muestra estandar normalizado+vacio. Celda/codigo conservan diferencias de blank/truthiness entre formatos (`definitions/plt_required.py:5-37`; `plt_required_context.py:101-116`). No se impone un solo sentinel por comodidad.
- Tipo litologico requiere combinacion resuelta; W requiere W1/W2; flags requieren dimensiones; De requiere producto D*W positivo; F requiere De positivo; Is requiere P y De positivo; Is50 requiere Is/F efectivos; UCS requiere Is50/K; ISRM requiere UCS (`plt_required_context.py:117-129`). Preparacion mantiene prioridad del valor ingresado y fallbacks previos (`:34-98`).
- K estandar usa numero ingresado y luego esperado; compacto usa esperado. Resolver conserva comportamiento de etapa 28. Se prepara antes de las incidencias para que una futura condicion temprana tambien tenga contexto (`utils/plt_validator.py:462-465,1045-1048`). Esto no homologa valores K ni parsing entre consumidores.
- De/F/Is/Is50/K/UCS no numericos siguen generando el texto legacy de obligatorio vacio cuando corresponde. No se confunde migracion con correccion de ese texto ni se convierte BAD a un dato valido (`definitions/plt_required.py:31-36`; `plt_values.py:6-18`).
- required admite flags independientes estandar/compacto para campos que sus adaptadores soportan. La condicion y detector se declaran por campo; los umbrales/formulas siguen perteneciendo a sus otras definiciones. Activacion/severidad global pertenecen al ID. No hay severidad individual por campo ni override Excel/QA/QC (`definitions/plt_required.py:4-54`; `engine.py:202-218`; `core/rules_plt.py:267-275`).
- El complemento final evalua planes que no llegaron a una llamada legacy; una condicion configurada mas amplia puede emitir al final sin cambiar gates de otras reglas. Conserva orden por defecto y evita duplicar campos ya intentados (`evaluators/plt_required.py:19-25`; `utils/plt_validator.py:799-800,1334-1335`). No se elimina aun el branching legacy de los adaptadores.
- La prueba de un nuevo campo opcional usa Observaciones desactivado y cambia temporalmente el flag solo con monkeypatch; no agrega ese requisito en produccion (`tests/test_plt_required_rules.py:130-141`). Observaciones por P alto sigue siendo otra regla ya migrada (`:167-170`).
- Configuracion en fuente Python: requiere cambio/reinicio/despliegue; no hay persistencia editable, publicacion caliente ni preview/QA remoto PLT. Las pruebas usan cambios temporales, no una API de administracion.

### Diferencias frontend que siguen pendientes

`frontend/src/utils/mandatoryRules.ts:57-103` conserva su lista local: **19 flags true**. Lito2/Lito3, ejecutado, derivados y otros siguen opcionales en la interfaz; no se modifica esa politica. Tipo frontend no tiene la condicion litologica backend. Front marca -1 vacio pero no N/A textual; backend acepta -1 como numero no vacio y trata N/A como vacio en detectores blank (`frontend/src/utils/mandatoryRules.ts:159-188`; `backend/app/validation/plt_values.py:6-27`). Observaciones P>60 sigue condicional local separada (`mandatoryRules.ts:190-203`). Cliente prueba esas diferencias, sin afirmar equivalencia (`tests/test_validation_client.mjs`, caso PLT local mandatory policy).

Permanece la metrica nominal **PLT_MANDATORY_COLS_COUNT=34**, que cuenta cabeceras canonicas incluyendo observaciones y no los planes efectivos/condicionales (`backend/app/utils/plt_validator.py:59,1381`). No se cambia el denominador del reporte durante esta migracion. Tampoco se declara corregida la deuda de claves de resumen para filas sin celda: la captura previa conserva resumen/contadores completos.

### Evidencia reproducible

Desde Sistema/backend:

```powershell
python -m pytest tests/test_plt_required_rules.py --collect-only -q
python tests/run_validation_isolated.py
python -c "import json; from collections import Counter; from app.validation.definitions.plt_required import PLT_REQUIRED_RULES; f=json.load(open('tests/fixtures/plt_required_before_ssot.json',encoding='utf-8')); p=PLT_REQUIRED_RULES[0].parameters['fields']; print(len(f['cases']),Counter(c['format'] for c in f['cases']),len(f['value_probes'])); print(len(p),{fmt:sum(v['required'].get(fmt,False) for v in p.values()) for fmt in ('standard','compact')})"
python -c "from app.core.rules_plt import MIGRATED_RULES_PLT,RULES_REGISTRY_PLT; from app.validation.registry import MIGRATED_RULES; print(len(MIGRATED_RULES),len(MIGRATED_RULES_PLT),len(RULES_REGISTRY_PLT),len(MIGRATED_RULES)+len(MIGRATED_RULES_PLT))"
python -c "from pathlib import Path; from app.utils.plt_validator import PLT_CANONICAL_COLUMNS,PLT_MANDATORY_COLS_COUNT; s=Path('../frontend/src/utils/mandatoryRules.ts').read_text(encoding='utf-8'); b=s.split('export const MANDATORY_FIELD_RULES')[1].split('export const PLT_FIELD_LABELS')[0]; print(sum(line.strip().endswith(': true,') or line.strip().endswith(': true') for line in b.splitlines())); print(len(PLT_CANONICAL_COLUMNS),PLT_MANDATORY_COLS_COUNT)"
```

Captura previa inalterada: **244 diagnosticos completos (140 estandar, 104 compactos), 12 probes escalares**, descriptor/categoria y hashes previos en `backend/tests/fixtures/plt_required_before_ssot.json`. Salida de conteos: planes 33 (estandar 33, compacto 24), frontend 19 flags true, cabeceras/constante nominal 34/34 y registro Python 103 principales + 44 PLT de 49 = 147. Casos por campo None/vacio/BAD/guion y combinaciones condicionales; no se regeneran expectativas despues de migrar. Pruebas adicionales de activacion/severidad/contadores, flags por formato, dependencia entre campos, condiciones fuera de gates legacy, contexto temprano, inmutabilidad, planes invalidos y catalogo XLSX sintetico (`backend/tests/test_plt_required_rules.py:35-204`).

Desde Sistema/frontend: `npm run build`. Desde Sistema:

```powershell
node --test --test-concurrency=1 tests/test_validation_client.mjs tests/test_ssot_structure_ui.mjs
```

**291 casos recogidos y ejecutados satisfactoriamente** en este bloque, incluidos los de contexto temprano. Suite final acumulada: **16707 casos pasan**, con diez advertencias existentes de Pydantic. Son casos ejecutados, incluidos parametrizados, no funciones independientes ni recorridos UI. Build correcto con advertencia existente de bundle grande. **37 comprobaciones cliente/UI pasan: veinte de cliente y diecisiete escenarios de interfaz.** Chrome utiliza App construida, autenticacion sintetica y APIs interceptadas; no ejecuta Python PLT ni guardado real. Runner backend impide SQL. Sin base real, despliegue ni commit.

Conteo documental desde raiz Mapeo:

```powershell
$p='Sistema/docs/ssot-reglas/registro-migracion.md'
$rows=@(Get-Content -LiteralPath $p -Encoding utf8 | Where-Object { $_ -match '^\| `[^`]+` \|' })
$rows.Count
@($rows | Where-Object { $_ -match 'Migrada y verificada' }).Count
@($rows | Where-Object { $_ -match '\| Pendiente \|' }).Count
```

Salida verificada: **176 / 147 / 29**. `git diff --check` correcto. Registro Python: **103 principales + 44 PLT = 147**, de 49 entradas backend PLT. Cinco descriptores PLT permanecen pendientes: fecha futura, tipo ensayo catalogo, nivel rango, WRN muestra letra y tipo litologico catalogo. No se inventan emisores ni se enlaza automaticamente el ID negativo defectuoso. Los veinte IDs frontend PLT y cuatro principales inactivos completan las 29 entradas pendientes; controles sin ID y deudas de homologacion/publicacion siguen fuera de esa suma. No se declara SSOT completo.


## Etapa 30: catalogos PLT compartidos con la interfaz

Acumulado vigente: **149 entradas verificadas / 27 pendientes**, sobre 176 inventariadas. Se conectan dos IDs existentes del frontend a las definiciones backend ya migradas; no se inventan conceptos ni se activan reglas de negocio nuevas. La respuesta es deliberadamente parcial: complete solo para su coverage, nunca aprobacion de todos los ensayos.

| ID frontend | Fuente y logica compartida | Consumidores integrados |
| --- | --- | --- |
| PLT_TIPO_FRACTURA_INVALIDO | ERR_PLT_TIPO_FRACTURA_CATALOGO; allowed/severidad/activacion en `backend/app/validation/definitions/plt_catalogs.py:14-24`; binding publico `:39-45`; predicado `evaluators/plt_catalogs.py:5-16` | Excel estandar/compacto existente; QA/QC reactivo, modal y prevalidacion de guardado de interfaz por nuevo servicio |
| PLT_DIRECCION_ROTURA_INVALIDA | ERR_PLT_DIRECCION_ROTURA_CATALOGO; misma familia; binding `definitions/plt_catalogs.py:46-51` | Mismos consumidores; lista admitida backend preservada |

Rutas relativas a Sistema. Configuracion de valores/severidad vive en la definicion Python; no hay segunda lista de validacion TS ni segunda funcion de pertenencia local para estos IDs. PLT_CATALOG_UI declara identidad/texto y etiquetas descriptivas por consumidor, no otra logica. Mensajes/opciones descriptivas se componen de los valores admitidos (`backend/app/validation/plt_preview.py:14-17,34-46`). Se conserva CRITICA en UI y su proyeccion ALERTA en Excel, sin subir/bajar bloqueos.

### Transporte y fronteras explicitas

- `GET /api/validation/plt/catalogs` publica metadatos, source_id, parametros, enabled, scope, operaciones y version. `POST /api/validation/plt/catalogs/preview` evalua solo esta cobertura. Ambos requieren dependencia de autenticacion existente (`backend/app/routers/validation.py:54-76`). Evaluacion pura sin SQL (`backend/app/validation/plt_preview.py:20-46`); la autenticacion real puede leer SQL, como la de ventanas. No se prueba contra autenticacion/base reales.
- Contrato de entrada limitado a strings direccion/fractura por fila; el cliente proyecta String(valor ?? '').trim(), igual que la frontera previa, sin modificar la fila original (`frontend/src/services/pltValidationApi.ts:5-9`). Pydantic limita longitud/cantidad y operaciones; no admite objetos o numeros sin proyectar (`backend/app/routers/validation.py:54-64`). No transporta columnas innecesarias ni datos de contexto de otras reglas.
- El servidor usa el predicado compartido con normalizacion UI explicita: upper y trim ECMAScript, sin quitar acentos ni reinterpretar -1. Python strip por defecto acepta separadores adicionales; se evita esa ampliacion involuntaria (`backend/app/validation/plt_preview.py:7-11,29-32`; `backend/tests/test_plt_ui_catalog_rules.py:64-70,99-101`). Excel conserva _norm_str; Pa con acento puede aprobar Excel y fallar UI, como antes. Compartir SSOT no implica declarar iguales las fronteras.
- Respuesta correlacionada con request_id/revision, version, row_count y coverage exacto; no contiene can_save. Cliente rechaza respuestas parciales, obsoletas, severidades/IDs/campos/indices invalidos (`frontend/src/services/pltValidationApi.ts:14-40`). Los IDs/fieldId del protocolo son enlaces de presentacion, no copias de parametros.
- Se agregan operaciones plt_preview y plt_save reconocidas por el engine, manteniendo intacto el conjunto por defecto de operaciones de ventanas (`backend/app/validation/contracts.py:5-6`; `engine.py:196`). Solo esta familia amplia scope/operaciones explicitamente (`definitions/plt_catalogs.py:17`). No entran reglas PLT al servicio/catalogo de ventanas por esa ampliacion.

### Interfaz, pendientes y guardado

Hook con debounce, cancelacion, rechazo de respuestas tardias e invalidacion inmediata por borrador proyectado/base URL (`frontend/src/hooks/usePltCatalogValidation.ts:5-24`). App combina resultados remotos con las reglas locales restantes y muestra pendiente/error sin considerar aprobada la revision (`frontend/src/App.tsx:699-702,741-747,761`). No existe fallback local que mantenga otra logica de estos catalogos.

Modal incorpora hallazgos remotos y bloquea confirmacion sin respuesta actual para filas presentes (`frontend/src/components/modals/SaveConfirmModal.tsx:20-23,42-45,81-82,101,294`; `App.tsx:2649-2651`). El aviso pendiente es informativo; el bloqueo responde a revision incompleta, no a una nueva obligatoriedad del dato. Lista de campos obligatorios PLT no cambia.

Tras confirmar se ejecuta revision fresca con operation=plt_save para los ensayos pendientes, manteniendo las otras comprobaciones locales (`App.tsx:1670-1727`). Se comprueba que borrador activo/ensayos/deltas no hayan cambiado mientras se esperaba; se fija el conjunto revisado y se comprueba otra vez el contenido antes del POST PLT posterior (`:1622-1623,1708-1713,1895-1915`). Un fallo/resultado critico detiene el flujo previo a escrituras de esa ejecucion. Si el dato cambia durante escrituras anteriores de ventanas, conserva pendiente PLT y detiene su POST; no se promete transaccion atomica de todas las celdas.

Esto es **prevalidacion del flujo de interfaz**, no implementacion de todas las validaciones en el endpoint de persistencia PLT. No se modifica ni verifica guardado real ni se afirma que un cliente directo no pueda omitir este preview. El estado completo de integridad/SQL y el guardado concurrente siguen fuera de la certificacion de este bloque.

### Limites que permanecen

- Los otros IDs PLT frontend siguen locales en `frontend/src/utils/pltQaQcRules.ts`; obligatorios siguen en mandatoryRules.ts. Resolver K, formulas y agrupacion locales no se homologan en esta etapa.
- **Opciones de edicion aun duplicadas:** `frontend/src/utils/geomecColumns.ts:286-287` conserva M/E/C y Pa/Pe/NA; direccion no ofrece N/A en ese selector aunque lo admite el motor. Esos arrays llegan a `features/grid/schema/pltColumns.ts:439-464`. El nuevo GET de metadatos esta disponible/probado, pero esta etapa no lo conecta a los selectores ni a ReglasCatalogoView. No se declara SSOT integral de todos los catalogos/front.
- Activacion comun y listas compartidas; operaciones permiten excluir preview/save de esta familia mediante fuente Python. Severidad unica por regla, sin override independiente Excel/QA. Sin persistencia editable, edicion sin despliegue, politica publicada ni cuatro estados de evaluacion. Fuente Python requiere reinicio/despliegue; frontend conectado requiere backend con el nuevo endpoint, sin aprobacion local silenciosa si falta.
- Los descriptores sin emisor no se activan. No se agrega obligatoriedad ni se corrige un dato para aprobarlo. Raw BAD se conserva visible en la prueba de App.

### Evidencia reproducible

Captura previa hecha antes de retirar los emisores locales: `backend/tests/fixtures/plt_ui_catalog_before_ssot.json`, con hash del TS anterior, metadatos y casos completos de catalogo. No se regenera tras migrar. El fixture de navegador es distinto: respuestas generadas por el motor actual y contrastadas contra el mismo en prueba (`backend/tests/test_plt_ui_catalog_rules.py:92-96`), nunca usado como captura previa.

Desde Sistema/backend:

```powershell
python -m pytest tests/test_plt_ui_catalog_rules.py --collect-only -q
python tests/run_validation_isolated.py
python -c "import json; from app.validation.definitions.plt_catalogs import PLT_CATALOG_UI; from app.core.rules_plt import MIGRATED_RULES_PLT; from app.validation.registry import MIGRATED_RULES; f=json.load(open('tests/fixtures/plt_ui_catalog_before_ssot.json',encoding='utf-8')); print(len(f['cases']),len(PLT_CATALOG_UI),len(MIGRATED_RULES),len(MIGRATED_RULES_PLT),len(MIGRATED_RULES)+len(MIGRATED_RULES_PLT)+len(PLT_CATALOG_UI))"
```

Conteos verificados: **51 casos previos, dos bindings UI, 103 IDs backend generales, 44 backend PLT; 149 entradas del inventario cubiertas al verificar los bindings.** Esas entradas no son 149 conceptos independientes: los bindings frontend corresponden a IDs backend ya contados. Bloque nuevo: **73 casos recogidos**; paridad de los casos previos, texto publico, parametros compartidos, XLSX reales sinteticos, activacion/scope/operaciones, severidad y espacios/sentinels. Pruebas de API autentificada/contratos en `backend/tests/test_validation_api.py:113-128`, con DB/auth sustituidos y sin arranque real.

Desde Sistema/frontend: `npm run build`. Desde Sistema:

```powershell
node --test --test-concurrency=1 tests/test_validation_client.mjs tests/test_ssot_structure_ui.mjs
node -e "const r=require('./tests/.cache/validation/utils/pltQaQcRules.js').PLT_QAQC_RULE_REGISTRY; console.log(Object.keys(r).length)"
```

Cliente contrasta transporte de captura previa y contratos/races (`tests/test_validation_client.mjs:142-155,331-380`). Escenario App con Chrome construido: alertas remotas, ediciones reales de selectores, descarte tardio, HTTP 503 con modal bloqueado, recuperacion y rechazo fresco al confirmar antes de cualquier POST de persistencia (`tests/test_ssot_structure_ui.mjs:321` y siguientes). Todas las APIs interceptadas, autenticacion sintetica; solo respuestas del motor capturadas, no evaluacion Python ni SQL en navegador. El escenario prohibe llamadas de escritura y espera el mensaje de rechazo, no solo la llegada de la peticion.

Resultados finales: **16786 casos backend pasan**, con diez advertencias existentes de Pydantic. Incluyen **73 casos** del bloque nuevo y los contratos API incorporados a su archivo existente. Son casos ejecutados, incluidos parametrizados, no funciones independientes ni recorridos UI. **41 comprobaciones cliente/interfaz pasan: 23 cliente y 18 escenarios de navegador.** Build correcto, con advertencia existente de bundle grande. Registro local restante: **18 IDs**, segun el comando Node anterior.

Conciliacion documental desde raiz Mapeo:

```powershell
$p='Sistema/docs/ssot-reglas/registro-migracion.md'
$rows=@(Get-Content -LiteralPath $p -Encoding utf8 | Where-Object { $_ -match '^\| `[^`]+` \|' })
$rows.Count
@($rows | Where-Object { $_ -match 'Migrada y verificada' }).Count
@($rows | Where-Object { $_ -match '\| Pendiente \|' }).Count
git -c core.whitespace=blank-at-eol,blank-at-eof,space-before-tab,cr-at-eol diff --check
```

Salida verificada: **176 / 149 / 27**. Revision de whitespace correcta, respetando CRLF original de App.tsx. El registro suma 147 IDs backend ya migrados y dos entradas frontend enlazadas a esa misma logica; no se cuentan esos enlaces como reglas de negocio nuevas. Pendientes inventariados: dieciocho IDs frontend, cinco descriptores PLT sin emisor correcto y cuatro principales inactivos. Las restricciones sin ID, selectores locales, persistencia/publicacion y otras deudas siguen fuera de esa suma. No se declara SSOT completo. Sin base real, despliegue ni commit.


## Etapa 31: opciones de direccion/fractura desde el SSOT

Se cierra la duplicacion de listas de edicion identificada en etapa 30. **El acumulado permanece en 149 verificadas / 27 pendientes de 176 entradas**: este bloque completa los selectores de los IDs ya migrados, no suma otras reglas. No se modifica ninguna definicion, limite, severidad, activacion ni lista de obligatorios del backend.

### Flujo real del catalogo hasta el editor

| Pieza | Comportamiento y evidencia |
| --- | --- |
| Fuente | Las listas siguen exclusivamente en `backend/app/validation/definitions/plt_catalogs.py:4-5`, proyectadas por `backend/app/validation/plt_preview.py:41-46` y servidas por `backend/app/routers/validation.py:66-69`. Estas piezas no cambian en esta etapa. |
| Contrato cliente | `frontend/src/services/pltValidationApi.ts:43-74`: GET autenticado, schema/version/identidad/campo y allowed validados; rechaza lista vacia, tipos invalidos, duplicados sin distincion de mayusculas, espacios exteriores y coberturas incompletas. Copia opciones sin modificar la respuesta ni el dato ingresado. |
| Carga y reintento | `frontend/src/hooks/usePltCatalogOptions.ts:5-25`: carga al montar la vista, token por base URL/intento, cancelacion, descarte de respuestas tardias, error y reintento explicito. Opciones memorizadas; no cache local persistente ni lista copiada de respaldo. |
| Vista | `frontend/src/App.tsx:2533-2535` entrega la base API; `components/views/PltEnsayosView.tsx:89-99,858-868` conecta hook/grilla y muestra carga/error con reintento. El aviso explica que conserva el dato existente. |
| Columnas | `frontend/src/features/grid/columnsDefinition.ts:47-54`: inyecta opciones recibidas solo en direccion/fractura; sin catalogo usa editor none para esos campos, dejando los demas editores disponibles. `VirtualizedGrid.tsx:506-512` actualiza columnas y cancela edicion de una columna temporalmente no editable; `:875` impide mostrar ese editor. |
| Original visible | `frontend/src/features/grid/FloatingEditor.tsx:77-79,112`: si el valor actual no aparece exactamente entre opciones, lo presenta como valor actual en opcion deshabilitada. Abrir/cancelar no lo borra, normaliza ni lo convierte en una opcion admitida. El hallazgo QA/QC sigue viniendo del servidor. |
| Listas retiradas | Se eliminan CAT_DIRECCION_ROTURA y CAT_TIPO_FRACTURA de geomecColumns.ts y sus imports. Los descriptores de columnas conservan claves/etiquetas/formato y options vacio, no otra lista de valores (`utils/geomecColumns.ts:326-327`; `features/grid/schema/pltColumns.ts:428-451`). La metadata legacy usada por import/export sigue disponible; no se modifica su parser ni se introduce validacion de pertenencia local. |

Rutas relativas a Sistema. La interfaz recibe ahora N/A entre las opciones de direccion, porque ya estaba admitido por la definicion/validacion anterior; antes faltaba en el selector. Se amplian las opciones visibles al contrato vigente, **no** la lista admitida por el motor. No se activan nuevos requisitos. Las ayudas textuales de columnas conservan explicaciones legacy de Pa/Pe/NA y M/E/C; no gobiernan las opciones ni la pertenencia.

Si el GET falla o devuelve metadata invalida, la vista permite consultar los registros y editar otras columnas, muestra el error y ofrece reintentar. Los campos existentes no se convierten a nulo ni se autoajustan. El fallo de opciones no crea una regla de negocio ni una obligatoriedad nueva; la aprobacion/rechazo de datos al guardar sigue en el preview fresco de etapa 30, independiente de que los selectores hayan cargado.

### Pruebas y limites

Cliente cubre contrato autenticado, metadata malformada/incompleta, listas, preservacion de respuesta, ausencia de fallback, columnas ajenas disponibles, invalidacion por base URL, respuesta tardia y reintento (`tests/test_validation_client.mjs:376-443`). No se escriben tests que dupliquen el predicado de validacion de catalogos.

El escenario de App construido se amplia sin contabilizarlo como otro recorrido: mantiene el GET pendiente, comprueba que no abra selector, edita Observaciones durante la espera, simula HTTP 503, reintenta y verifica opciones del servidor, valor BAD conservado y cancelacion sin reemplazo (`tests/test_ssot_structure_ui.mjs:321-436`). Incluye una opcion adicional REMOTE_ONLY **solo en respuesta interceptada de prueba** para demostrar que no hay lista TS fijada; no cambia configuracion backend ni valida geotecnicamente ese codigo. Mantiene las comprobaciones de alertas, respuesta obsoleta, fallo de preview, recuperacion y rechazo de guardado antes de SQL de etapa 30.

El fixture de navegador incorpora el GET producido por Python; `backend/tests/test_plt_ui_catalog_rules.py:92-97` comprueba esa metadata y los previews. La captura previa `plt_ui_catalog_before_ssot.json` permanece inalterada; no se reemplaza por el fixture de navegador.

Comandos ejecutados desde Sistema/backend:

```powershell
python -m pytest tests/test_plt_ui_catalog_rules.py -q --tb=short
```

**73 casos backend pasan**. Se ejecuta el bloque que verifica la metadata/fixture afectada; no se vuelve a ejecutar toda la suite backend, ya que no cambia codigo ni politica backend. El ultimo resultado de suite completa permanece documentado en etapa 30; no se presenta como ejecucion nueva de esta etapa.

Desde Sistema/frontend: `npm run build`, correcto con advertencia existente de bundle grande. Desde Sistema:

```powershell
node --test --test-concurrency=1 tests/test_validation_client.mjs tests/test_ssot_structure_ui.mjs
```

**44 comprobaciones pasan: 26 de cliente y 18 escenarios de navegador.** Chrome usa APIs interceptadas y autenticacion sintetica; ninguna escritura SQL ni evaluacion Python en el navegador. El reintento de opciones y el guardado rechazado se observan en la App real construida; no se prueba guardado exitoso contra servidor/base reales.

Conteos ejecutados desde raiz Mapeo:

```powershell
$matches=@(rg -n 'CAT_DIRECCION_ROTURA|CAT_TIPO_FRACTURA' Sistema/frontend/src)
$matches.Count
$p='Sistema/docs/ssot-reglas/registro-migracion.md'
$rows=@(Get-Content -LiteralPath $p -Encoding utf8 | Where-Object { $_ -match '^\| `[^`]+` \|' })
$rows.Count
@($rows | Where-Object { $_ -match 'Migrada y verificada' }).Count
@($rows | Where-Object { $_ -match '\| Pendiente \|' }).Count
git -c core.whitespace=blank-at-eol,blank-at-eof,space-before-tab,cr-at-eol diff --check
```

Salida verificada: **0 referencias a los nombres de listas retiradas; 176 / 149 / 27**. Whitespace correcto con saltos de linea originales preservados. No hay nuevos IDs migrados por eliminar esas listas.

Persisten las otras reglas/obligatorios PLT locales, selectores de otros dominios y la vista general de catalogos sin integracion de estos metadatos. No hay politica editable sin despliegue, sincronizacion atomica entre version de opciones y version de preview, publicacion caliente ni notificacion de cambio de opciones mientras la vista permanece montada. Los cambios de fuente backend se reciben al cargar la vista o reintentar una carga fallida; no se promete actualizacion instantanea por editar el servidor. Sin base real, guardado real, despliegue ni commit.


## Etapa 32: positividad PLT compartida con QA/QC

Acumulado vigente: **151 entradas verificadas / 25 pendientes**, sobre 176 inventariadas. Se migran dos IDs frontend existentes a los minimos/predicado backend ya migrados. No se activan reglas, campos obligatorios ni consumidores de ancho W reportado que no estuvieran validados antes.

| ID frontend | Definiciones que consume | Logica y operaciones |
| --- | --- | --- |
| PLT_DIMENSION_NO_POSITIVA | ERR_PLT_ESPESOR_D_RANGO, ERR_PLT_LONGITUD_L_RANGO, ERR_PLT_ANCHO_W1_RANGO, ERR_PLT_ANCHO_W2_RANGO; bindings `backend/app/validation/definitions/plt_positive.py:7-11` | min por campo, instancia activa/severidad CRITICA y operaciones declaradas por la misma fabrica (`:22-30`); predicado `evaluators/plt_positive.py:5-7`, Excel y nuevo preview UI |
| PLT_FUERZA_P_NO_POSITIVA | ERR_PLT_FUERZA_P_RANGO; binding con unidad de presentacion kN (`definitions/plt_positive.py:12`) | Mismo predicado/configuracion por campo, CRITICA en UI y proyeccion ALERTA en Excel |

Rutas relativas a Sistema. Son cinco bindings a definiciones existentes y dos IDs frontend, no cinco IDs adicionales en el inventario. El minimo comun de fabrica sigue en POSITIVE_MINIMUM (`definitions/plt_positive.py:4`); los evaluadores leen rule.parameters.min. La fabrica conserva desactivacion por defecto y solo amplia explicitamente scope/operaciones de los codigos enlazados (`:23-27`). ERR_PLT_ANCHO_W_RANGO conserva solo Excel; no se agrega validacion de W reportado al frontend.

### Preparacion y servicio

`frontend/src/utils/pltUiValues.ts:2-8` extrae el num anterior sin cambiar algoritmo: undefined/null, trim vacio y texto -1 no evaluables; conversion Number de JS y rechazo de no finitos. El resto de QA/QC local importa la misma preparacion (`utils/pltQaQcRules.ts:17`), no otra copia. Se retiran emisores/metadatos de estos dos IDs locales; las reglas de geometria y carga que permanecen no se marcan migradas.

La proyeccion envia por campo numero preparado y String(numero) para conservar exactamente texto de presentacion JS, incluidos exponentes (`frontend/src/services/pltPositiveValidationApi.ts:6-13`). No compara contra minimos en TS ni cambia el valor del registro. El texto proyectado no decide si falla: decide el numero y el predicado backend. El servidor evalua una proyeccion enviada por el cliente; esto no certifica el valor de una futura peticion independiente a persistencia.

`POST /api/validation/plt/positive/preview` es autenticado y acotado a los campos soportados. Modelos aceptan numeros preparados finitos o null, rechazan booleanos/strings sin proyectar y acotan filas/texto/operacion (`backend/app/routers/validation.py:79-103`). Los booleanos existentes en estado UI siguen el Number previo antes de enviar; por ejemplo false se prepara como cero, conservando la validacion antigua. El endpoint no convierte el dato de entrada en un numero para aprobarlo ni toca SQL; la autenticacion real mantiene su dependencia existente.

`backend/app/validation/plt_positive_preview.py:8-28` aplica activacion/scope/operacion, omite None como el QA/QC anterior y usa el predicado del motor con la misma definicion que Excel. No agrega politica nueva de finitud a Excel. Vacio/invalido/-1 siguen pudiendo tener resultados distintos segun frontera. W ingresado no se incorpora por proximidad ni se altera W derivado/geometria. Mensaje fuerza conserva kN; el contraste previo detecto esa unidad omitida durante desarrollo y se restauro antes del cierre.

La respuesta identifica revision, version, cantidad y cobertura; no contiene can_save. Cliente valida identidades y permite a la alerta de dimensiones apuntar solo a sus campos y a la de fuerza solo a fuerza (`frontend/src/services/pltPositiveValidationApi.ts:16-41`). Las constantes de campo/ID son enlaces de protocolo, no parametros de negocio. El orden de las incidencias dentro del bloque capturado se conserva; la intercalacion de familias en el panel pasa por resultados asincronos, no se promete el orden global previo de todo el QA/QC local.

### App, modal y prevalidacion de guardado

Hook con invalidacion inmediata, debounce/cancelacion, descarte tardio y estado de error; evalua la proyeccion ya preparada sin volver a prepararla como si fuera el registro original (`frontend/src/hooks/usePltPositiveValidation.ts:5-25`). App combina positivos remotos con catalogos y controles aun locales (`frontend/src/App.tsx:702,750-754,768`). No hay fallback local que mantenga otra comparacion de estos IDs.

Modal recibe propiedades generales pltRemoteAlerts/Pending/Error y exige resultados actuales de ambas familias para filas presentes (`App.tsx:2660-2662`; `components/modals/SaveConfirmModal.tsx:20-22,81-82,101,294`). No se aumenta ni reduce severidad de datos existentes. Pendiente de servidor es estado de revision, no una nueva obligatoriedad de una columna.

Antes de escribir, el flujo UI solicita en paralelo catalogos y positividad con operation=plt_save y agrega sus hallazgos bloqueantes a las verificaciones restantes (`App.tsx:1706-1713`). Conserva los chequeos de borrador/delta fresco y contenido antes de POST PLT de etapa 30. Un error o resultado critico detiene esa prevalidacion. El endpoint SQL PLT no se modifica: clientes directos, autenticacion SQL, exito real de guardado y atomicidad entre celdas no se verifican ni se declaran resueltos.

### Diferencias y hardcodes que quedan fuera

- **Grid mantiene otros limites:** minHard=0.1 en D/L/W1/W2 (`frontend/src/features/grid/schema/pltColumns.ts:284,298,312,326`) y minHard=0.01 en P (`:399`), ademas de positiveOnly. Son validaciones/indicaciones del esquema de grilla, no los dos IDs retirados del motor QA/QC. No se eliminan ni se homologan a cero durante esta migracion. Este hallazgo impide afirmar SSOT integral de todas las capas de interfaz; queda fuera del conteo por IDs.
- Carga P de precaucion/verificacion permanece local (`frontend/src/utils/pltQaQcRules.ts:459-477`), junto a la observacion condicional de mandatoryRules.ts. Backend verificacion conserva CRITICA; frontend conserva ADVERTENCIA. No se decide esa divergencia ni se implementa un override de severidad en esta etapa.
- Geometria, formulas, K, coordenadas, grupos y obligatorios locales restantes no se migran por extraer num. Los sentinels y la ausencia no se homologan con Excel. No se implementan cuatro estados por regla; None no evaluable sigue sin una incidencia de positividad, como antes.
- Minimo por campo y severidad se comparten entre consumidores; exclusiones se pueden declarar en scope/operaciones de fuente Python. No hay override de severidad por consumidor, persistencia editable ni publicacion caliente. W1/W2 y W conservan la restriccion previa de severidad coherente al compartir categoria Excel; este bloque no modifica esa politica del reporte.
- Transporte de catalogos y positivos sigue separado; no se promete una instantanea atomica de versiones entre todas las peticiones ni se expone una aprobacion global de todos los ensayos. La edicion/activacion de reglas continua requiriendo fuente/reinicio/despliegue.

### Evidencia reproducible

Captura antes de retirar emisores: `backend/tests/fixtures/plt_ui_positive_before_ssot.json` con hash del TS, metadatos, registros originales, proyecciones y alertas previas. No se regenera tras migrar. Incluye null/vacios, cero, negativos, fronteras, sentinel textual, notacion hexadecimal/binaria/exponente, texto invalido, booleanos y estructuras JSON que ya pasaban por Number. No se afirma compatibilidad de objetos JS personalizados ni de todo tipo de dato externo al contrato JSON.

Comandos desde Sistema/backend:

```powershell
python -m pytest tests/test_plt_ui_positive_rules.py -q --tb=short
python -m pytest tests/test_plt_ui_positive_rules.py --collect-only -q
python tests/run_validation_isolated.py
python -c "import json; from app.validation.definitions.plt_positive import PLT_POSITIVE_UI; from app.validation.definitions.plt_catalogs import PLT_CATALOG_UI; from app.core.rules_plt import MIGRATED_RULES_PLT; from app.validation.registry import MIGRATED_RULES; f=json.load(open('tests/fixtures/plt_ui_positive_before_ssot.json',encoding='utf-8')); print(len(f['cases']),len(PLT_POSITIVE_UI),len(set(v['id'] for v in PLT_POSITIVE_UI.values()))); print(len(MIGRATED_RULES)+len(MIGRATED_RULES_PLT)+len(PLT_CATALOG_UI)+len(set(v['id'] for v in PLT_POSITIVE_UI.values())))"
```

**118 casos previos**, cinco bindings, dos IDs frontend; total verificado **151** entradas migradas. **140 casos del bloque pasan**: paridad previa, activacion/scope/operaciones/severidad, configuracion independiente por campo comprobada contra ambos XLSX sinteticos y preview, exclusiones y fixture de navegador (`backend/tests/test_plt_ui_positive_rules.py:14-63`). API comprueba autenticacion/contratos y rechaza valores no finitos/sin proyectar (`backend/tests/test_validation_api.py:132-143`), con DB/auth sustituidos. Las expectativas previas no se ajustan al codigo migrado.

El fixture de navegador actual se regenera para la nueva version del motor, separado de la captura previa. Ambos tests de fixtures contrastan datos con Python (`tests/test_plt_ui_positive_rules.py:59-63`; `tests/test_plt_ui_catalog_rules.py:92-97`). No se usa una respuesta inventada del navegador para certificar paridad del algoritmo.

Desde Sistema/frontend: `npm run build` correcto, con advertencia existente de bundle grande. Desde Sistema:

```powershell
node --test --test-concurrency=1 tests/test_validation_client.mjs tests/test_ssot_structure_ui.mjs
node -e "console.log(Object.keys(require('./tests/.cache/validation/utils/pltQaQcRules.js').PLT_QAQC_RULE_REGISTRY).length)"
```

**47 comprobaciones pasan: 28 cliente y 19 escenarios de navegador.** Incluyen preparacion/proyeccion y transporte del contraste previo, cobertura/identidad/races, y App real con cero visible, correcciones, respuesta tardia y fallo/recuperacion de positividad. Se ejecutan recorridos separados para rechazo fresco del catalogo o de positividad, manteniendo la otra familia limpia. Esperan el mensaje de rechazo y prohiben escrituras de persistencia. APIs interceptadas, autenticacion sintetica; no Python ni SQL dentro del navegador.

Suite acumulada final: **16932 casos backend pasan**, con diez advertencias existentes de Pydantic. Son casos ejecutados, incluidos parametrizados, no funciones independientes ni recorridos UI. Runner aislado impide SQL. El registro local restante tiene **16 IDs** segun el comando Node anterior.

Conciliacion documental desde raiz Mapeo:

```powershell
$p='Sistema/docs/ssot-reglas/registro-migracion.md'
$rows=@(Get-Content -LiteralPath $p -Encoding utf8 | Where-Object { $_ -match '^\| `[^`]+` \|' })
$rows.Count
@($rows | Where-Object { $_ -match 'Migrada y verificada' }).Count
@($rows | Where-Object { $_ -match '\| Pendiente \|' }).Count
git -c core.whitespace=blank-at-eol,blank-at-eof,space-before-tab,cr-at-eol diff --check
```

Salida verificada: **176 / 151 / 25**. Whitespace correcto. Se conservan 147 IDs backend migrados y ahora cuatro entradas frontend enlazadas, sin contarlas como conceptos de negocio nuevos. Las 25 pendientes son dieciseis IDs frontend, cinco descriptores PLT sin emisor correcto y cuatro principales inactivos; los constraints visuales y controles sin ID siguen fuera de esa suma. No se declara SSOT completo ni se considera migrada la carga de advertencia/verificacion por compartir el campo P. Sin base real, despliegue ni commit.


## Etapa 33: carga PLT con severidad explicita por consumidor

Acumulado vigente: **153 entradas verificadas / 23 pendientes**, sobre 176 inventariadas. Se conectan PLT_CARGA_P_PRECAUCION y PLT_CARGA_P_VERIFICACION a las reglas backend ya migradas. Umbrales y predicado comunes; diferencias visibles preservadas, sin promover ni rebajar incidencias y sin activar nuevos obligatorios.

| ID frontend | Fuente compartida | Severidad vigente por operacion |
| --- | --- | --- |
| PLT_CARGA_P_PRECAUCION | WRN_PLT_CARGA_P_ALTA; warning_min < P <= verification_min | ADVERTENCIA en Excel, plt_preview y plt_save |
| PLT_CARGA_P_VERIFICACION | ERR_PLT_CARGA_P_VERIFICACION; P > verification_min | CRITICA en definicion/Excel (proyectada ALERTA); override ADVERTENCIA explicito en plt_preview y plt_save |

Las fuentes son `backend/app/validation/definitions/plt_load.py:4-19,27-45` y el predicado existente `evaluators/plt_load.py:5-15`. Los mensajes UI y enlaces publicos quedan junto a la definicion; no se copian los valores de limite a TS. La fabrica sigue inactiva por defecto y solo amplia operaciones/scope de los codigos enlazados (`definitions/plt_load.py:27-35`). Observacion obligatoria por carga alta sigue solo backend en esta familia; su validacion UI existente no se reemplaza ni se vuelve obligatoria por otra via.

### Excepciones de severidad declaradas y comprobadas

`ConsumerRule` extiende ReportRule con consumer_severities vacio por defecto; severity_for selecciona la excepcion de operacion o severity comun (`backend/app/validation/contracts.py:55-62`). No es un segundo evaluador ni otra regla con umbrales distintos. La excepcion previa de verificacion UI se declara en `definitions/plt_load.py:17-19`; si se cambia la severidad base en el futuro, ese override explicito seguira vigente hasta editarlo conscientemente.

El engine rechaza mapa invalido, valores de severidad desconocidos, operaciones ajenas a la regla y overrides en familias aun no integradas (`backend/app/validation/engine.py:202-207`). Esta capacidad se integra **solo para plt_load**, no se promete que otras familias lean excepciones por agregar un atributo. Nuevas definiciones/obligatoriedades no se activan al crear ese contrato.

Preview de carga usa severity_for con su operacion; Excel usa el mismo selector para diagnostico y categoria exportada (`backend/app/validation/plt_load_preview.py:8-26`; `backend/app/core/rules_plt.py:273-287`). Se conserva el mapeo CRITICA -> ALERTA del reporte. Hay prueba temporal con preview critico, guardado UI advertencia y Excel VACIO que comprueba diagnostico/categoria y XLSX de ambos formatos; **no** se persiste esa combinacion de prueba (`backend/tests/test_plt_ui_load_rules.py:51-74`). No se introduce una rebaja silenciosa en el reporte ni un bloqueo nuevo en UI. La independencia de severidad por operacion se comprueba en el motor; el modal conserva su bloqueo por hallazgos criticos del preview. Un override menos severo para plt_save no permite saltar ese bloqueo previo del modal.

### Servicio y flujo de interfaz

`POST /api/validation/plt/load/preview` reutiliza el contrato de numero preparado finito/texto y limites/correlacion de peticion de las etapas anteriores; autenticacion existente registrada (`backend/app/routers/validation.py:106-118`). Solo transporta P preparado. No observa ni escribe SQL; autenticacion real puede leer SQL, como antes. No devuelve can_save ni aprueba todo PLT.

La preparacion reutiliza pltUiNumber; no agrega cast de datos ni umbrales en TS. Cliente valida revision, version, coverage, severidad, fieldId de fuerza y cantidad de filas (`frontend/src/services/pltLoadValidationApi.ts:6-36`). El servidor conserva el predicado positivo/gates de carga y usa los mensajes declarados con limites actuales de rule.parameters (`backend/app/validation/plt_load_preview.py:8-28`). Vacios/invalidos/-1 UI continuan no evaluables en esta frontera, sin homologarlos con Excel.

Hook invalida al cambiar P, cancela y descarta respuestas tardias/errores anteriores (`frontend/src/hooks/usePltLoadValidation.ts:5-25`). App incorpora hallazgos y pendiente/error a QA/QC y modal (`frontend/src/App.tsx:705,757-761,775,2668-2670`). Al confirmar se revisan catalogos, positividad y carga en paralelo, y se usan solo los resultados frescos para sumar bloqueantes (`:1713-1721`). Una advertencia de P alto con Observaciones presente no bloquea; un servicio pendiente/fallido no se considera revision aprobada. El endpoint de persistencia SQL no se modifica ni se certifica validacion de clientes directos.

### Granularidad y limites reales

- Para las reglas de carga, hoy se puede declarar severidad independiente por operacion integrada (Excel, preview UI y prevalidacion UI de guardado), en fuente Python. Se prueba aislamiento entre operaciones. No hay editor/persistencia ni cambio soportado sin reinicio/despliegue.
- Activacion base y umbrales son comunes por regla; scope/operaciones permiten excluir consumidores. No se implementan overrides de tolerancia por consumidor ni politica editable. Configuracion compartida de limites vive en LOAD_LIMITS; sus valores se copian a las instancias al cargar, sin edicion en caliente.
- **Otros hardcodes siguen fuera:** observacion obligatoria UI conserva P>60 y texto local (`frontend/src/utils/mandatoryRules.ts:190-199`); el schema de grid conserva avisos P>60/P>55 y ayudas (`features/grid/schema/pltColumns.ts:405-426`). Estos controles no se migran por retirar los IDs del motor QA/QC. Si se cambia verification_min, esa obligatoriedad UI y esos avisos visuales aun requieren homologacion; no se promete actualizacion integral con un solo valor para todas las capas.
- Otros IDs PLT, formulas, resolver K, agrupacion, estados no_evaluable, controles sin ID y otras severidades por consumidor siguen pendientes. No se afirma H1 ni SSOT completo.
- Las familias remotas mantienen peticiones y versiones separadas. No hay snapshot atomico de politica entre preview/guardado/reportes ni transaccion atomica de todas las celdas. La prueba de interfaz observa rechazo previo a SQL; no guardado exitoso contra base real.

### Evidencia reproducible

Captura anterior a retirar emisores: `backend/tests/fixtures/plt_ui_load_before_ssot.json`, con hash del TS, metadatos, filas originales, proyeccion y alertas previas. No se regenera despues de migrar. El fixture del navegador se actualiza a la version actual del motor y sus respuestas de carga se contrastan con Python (`backend/tests/test_plt_ui_load_rules.py:96-99`); no sustituye la captura previa.

Desde Sistema/backend:

```powershell
python -m pytest tests/test_plt_ui_load_rules.py tests/test_plt_load_rules.py tests/test_validation_api.py -q --tb=short
python -m pytest tests/test_plt_ui_load_rules.py --collect-only -q
python tests/run_validation_isolated.py
python -c "import json; from app.validation.definitions.plt_load import PLT_LOAD_UI; from app.validation.definitions.plt_positive import PLT_POSITIVE_UI; from app.validation.definitions.plt_catalogs import PLT_CATALOG_UI; from app.core.rules_plt import MIGRATED_RULES_PLT; from app.validation.registry import MIGRATED_RULES; f=json.load(open('tests/fixtures/plt_ui_load_before_ssot.json',encoding='utf-8')); print(len(f['cases']),len(PLT_LOAD_UI),len(MIGRATED_RULES)+len(MIGRATED_RULES_PLT)+len(PLT_CATALOG_UI)+len(set(r['id'] for r in PLT_POSITIVE_UI.values()))+len(PLT_LOAD_UI))"
```

**31 casos previos**, dos bindings/IDs UI, **50 casos recogidos** en el nuevo bloque. Seleccion de regresion ejecutada: **274 casos pasan**, incluyendo carga Excel anterior y contratos API. Cobertura: limites alrededor de 55/60, tipos/sentinels/Number, mensajes, activacion/scope/operaciones, parametros compartidos contra ambos XLSX, severidad aislada y catalogo XLSX exportado, configuraciones invalidas y exclusiones. Son casos ejecutados, incluidos parametrizados, no funciones independientes.

Desde Sistema/frontend: `npm run build` correcto con advertencia existente de bundle grande. Desde Sistema:

```powershell
node --test --test-concurrency=1 tests/test_validation_client.mjs tests/test_ssot_structure_ui.mjs
node -e "console.log(Object.keys(require('./tests/.cache/validation/utils/pltQaQcRules.js').PLT_QAQC_RULE_REGISTRY).length)"
```

Cliente contrasta preparacion/transporte con las salidas previas, acepta la severidad enviada por servidor sin imponer otra local y rechaza respuestas incompletas/obsoletas. App real construida verifica P=65 con Observaciones y P=57 como advertencias que no bloquean confirmacion, correccion, respuesta tardia, fallo HTTP 503 y recuperacion. Los recorridos separan rechazo fresco por catalogo, por positividad o por indisponibilidad del servicio de carga; todos prohiben POST de persistencia y esperan el mensaje de rechazo. El caso de carga no cambia su severidad real para conseguir ese rechazo: simula HTTP 503 solo en prevalidacion de guardado. APIs interceptadas y autenticacion sintetica; sin Python ni SQL dentro del navegador.

Suite backend acumulada: **16983 casos pasan**, con diez advertencias existentes de Pydantic; runner aislado con SQL prohibido. Registro local restante: **14 IDs**, segun el comando Node anterior. Regresion completa de cliente/interfaz: **50 comprobaciones pasan, 30 cliente y 20 escenarios de navegador**. El test espera que el panel QA/QC este montado antes de abrirlo para observar la advertencia; no depende de que una respuesta asincrona llegue antes de una comprobacion inmediata de visibilidad. No se cambia producto para satisfacer ese ajuste de sincronizacion de prueba.

Conciliacion documental desde raiz Mapeo:

```powershell
$p='Sistema/docs/ssot-reglas/registro-migracion.md'
$rows=@(Get-Content -LiteralPath $p -Encoding utf8 | Where-Object { $_ -match '^\| `[^`]+` \|' })
$rows.Count
@($rows | Where-Object { $_ -match 'Migrada y verificada' }).Count
@($rows | Where-Object { $_ -match '\| Pendiente \|' }).Count
git -c core.whitespace=blank-at-eol,blank-at-eof,space-before-tab,cr-at-eol diff --check
```

Salida verificada: **176 / 153 / 23**. Whitespace correcto. El conteo conserva 147 IDs backend y ahora seis entradas frontend enlazadas a esa logica, no seis conceptos nuevos de negocio. Las pendientes inventariadas son catorce IDs frontend, cinco descriptores PLT sin emisor correcto y cuatro principales inactivos. Controles sin ID, avisos de grid, obligatorios y otras deudas no desaparecen de la arquitectura por este conteo. Sin base real, guardado real, despliegue ni commit.


## Etapa 34: Observaciones condicionales PLT desde el backend

Se integra en UI la regla existente ERR_PLT_OBSERVACION_OBLIGATORIA_CARGA_P, ya migrada para Excel. **El inventario permanece en 153 verificadas / 23 pendientes sobre 176 entradas**: la alerta UI anterior usaba el ID generico CAMPO_OBLIGATORIO_VACIO, compartido por obligatorios, y no era una entrada adicional de los IDs PLT inventariados. No se marca como migrada toda la lista de obligatorios por mover esta condicion.

### Fuente, identidad y datos

Binding en `backend/app/validation/definitions/plt_load.py:15-19`: consumidor UI de la misma regla, con mensaje/identidad previos, fieldId de Observaciones y severidad VACIO. El predicado continua en `evaluators/plt_load.py:5-15`; limite en LOAD_LIMITS y parametros de la instancia. La fabrica amplia explicitamente scope/operaciones solo de las reglas enlazadas; la activacion existente se preserva. No se activa otro obligatorio ni se exige comentario para P<=limite.

El backend devuelve la incidencia con ruleId CAMPO_OBLIGATORIO_VACIO y fieldId plt-observaciones-indice, preservando enlaces/foco y mensaje de interfaz. coverage identifica **ERR_PLT_OBSERVACION_OBLIGATORIA_CARGA_P**, para no confundir esta condicion con todos los obligatorios que comparten ese ID generico (`backend/app/validation/plt_load_preview.py:18-25`; `frontend/src/services/pltLoadValidationApi.ts:7-12,25-35`). La lista de advertencias y la cobertura del servicio se distinguen explicitamente.

La comparacion local P>60 se elimina de validatePltEnsayosList. Su detector de vacio se conserva sin cambiar algoritmo como isPltMandatoryBlank y se reutiliza para preparar observation_blank (`frontend/src/utils/mandatoryRules.ts:159-189`; `services/pltLoadValidationApi.ts:2,9-12`). El listado MANDATORY_FIELD_RULES sigue con sus mismos flags; Observaciones continua false en esa lista general, como antes: la condicion es independiente. Los demas obligatorios PLT siguen locales.

La bandera conserva semantica UI: None/null, undefined, vacio/espacios, -1 numerico/textual y NaN son vacios; N/A textual, guion, cero, booleanos, arrays u objetos conservan su conducta previa. No se usa el blank numerico de QA/QC ni el blank Excel para reinterpretar Observaciones. Excel sigue usando is_blank de `backend/app/validation/plt_values.py:20-27`. Por ello N/A puede evitar este VACIO en UI y seguir siendo vacio en Excel; no se homologa silenciosamente.

El endpoint exige observation_blank booleano estricto; omitirlo o enviar null/string/numero provoca error de contrato, no aprobacion por ausencia de contexto (`backend/app/routers/validation.py:106-112`; `backend/tests/test_validation_api.py`, casos test_plt_load_requires_explicit_observation_preparation y test_plt_observation_contract_preserves_legacy_vacio_identity). El servicio interno admite dicts preparados de sus llamadores, pero las peticiones HTTP atraviesan ese contrato. La bandera es contexto aportado por el cliente, no verificacion del valor real de una futura peticion de persistencia; no se modifica ni certifica el endpoint SQL.

### Configuracion que ahora llega a ambos consumidores

Excel tenia la incidencia de Observaciones anidada dentro de la rama de verificacion de carga alta. Se mueve su emision al mismo nivel para que su propio predicado/limite no dependa de entrar primero a otra regla (`backend/app/utils/plt_validator.py:695-700,1237-1242`). Con la configuracion vigente, las capturas completas anteriores conservan incidencias/orden/contadores; no aparecen obligaciones nuevas.

Las pruebas cambian temporalmente solo el umbral de Observaciones hacia abajo y hacia arriba: P=57 con limite=55 debe emitir tanto en Excel como UI aunque la regla de verificacion conserve 60; P=65 con limite=70 debe omitir esa incidencia aunque exista verificacion alta. Tambien comprueban igualdad exacta del limite y fraccion superior (`backend/tests/test_plt_ui_observation_rules.py:24-38`). Son configuraciones de prueba, no cambios persistidos en LOAD_LIMITS. Queda construida la capacidad sin cambiar el umbral de negocio actual.

Para activar/desactivar o cambiar severidad por consumidor se usan los mecanismos de ConsumerRule de etapa 33; esta regla mantiene VACIO sin override. Cambiar LOAD_LIMITS en fuente y reiniciar actualiza el umbral de la condicion y sus mensajes en backend/UI. No hay editor, persistencia publicada ni edicion soportada sin despliegue.

### Interfaz y barreras de guardado

El hook de carga ya usa la proyeccion como clave: cambiar Observaciones de vacio a presente invalida el resultado aunque P no cambie. La respuesta vuelve por el servicio existente y se incorpora al panel, modal y prevalidacion fresca, sin un emisor local de respaldo (`frontend/src/hooks/usePltLoadValidation.ts:5-25`; `services/pltLoadValidationApi.ts:9-12`; `App.tsx`, integracion de livePltLoad/remoteLoad de etapa 33).

El modal cuenta CRITICA y VACIO remotos como bloqueantes, ademas de los otros obligatorios locales; representa VACIO como Vacío, sin rebautizarlo como critico (`frontend/src/components/modals/SaveConfirmModal.tsx:85,100-101,306-313`). La condicion ya no figura en la lista local: no se duplica el contador por mantener ambos emisores. Puede cambiar la agrupacion de presentacion al venir del QA/QC remoto; identidad, mensaje, campo, severidad y bloqueo se conservan.

Los recorridos de App comprueban P alto con comentario (advertencia no bloqueante), borrado del comentario (VACIO remoto, etiqueta y confirmacion bloqueada), correccion del comentario sin tocar P (se retira VACIO) y rechazo fresco antes de SQL. El cuarto recorrido fuerza una incidencia VACIO en la respuesta interceptada de guardado para comprobar esa barrera; no representa una nueva politica ni una certificacion de ese resultado sobre datos de produccion. Todos los endpoints de persistencia estan prohibidos en estas pruebas.

### Evidencia y limites

Captura previa inalterada: `backend/tests/fixtures/plt_ui_observation_before_ssot.json`. Se genera **antes** de retirar la condicion local, usando el modulo JS compilado anterior, incluyendo su detector privado de vacios; guarda hash del TS anterior, filas, proyecciones y alertas observadas. No se deducen expectativas del codigo nuevo. Los probes no JSON (NaN/Infinity/undefined) se guardan por etiqueta y se reconstruyen en cliente.

Desde Sistema/backend:

```powershell
python -m pytest tests/test_plt_ui_observation_rules.py tests/test_plt_ui_load_rules.py tests/test_plt_load_rules.py tests/test_validation_api.py -q --tb=short
python -m pytest tests/test_plt_ui_observation_rules.py --collect-only -q
python tests/run_validation_isolated.py
python -c "import json; f=json.load(open('tests/fixtures/plt_ui_observation_before_ssot.json',encoding='utf-8')); print(len(f['cases']),len(f['blank_probes']))"
```

**100 casos previos y cuatro probes etiquetados**; **110 casos recogidos** en el bloque nuevo. La seleccion inicial de regresion pasa **393 casos**. Incluye paridad previa de mensaje/foco/VACIO y semantica de vacio, limites distintos del gate externo en ambos XLSX, contrato estricto y fixture de navegador contrastado con Python. Las capturas previas de carga/obligatorios y demas dominios siguen en la suite aislada.

Suite backend final: **17102 casos pasan**, con diez advertencias existentes de Pydantic y SQL prohibido por runner. Son casos ejecutados, incluidos parametrizados, no funciones independientes ni recorridos UI. No se cambia la expectativa previa para aceptar un resultado nuevo.

Desde Sistema/frontend: `npm run build`, correcto con advertencia existente de bundle grande. Desde Sistema:

```powershell
node --test --test-concurrency=1 tests/test_validation_client.mjs tests/test_ssot_structure_ui.mjs
```

Cliente prueba la proyeccion de vacio/carga, el contraste previo, ausencia de emision local, identificadores/cobertura/indices invalidos y nueva revision por cambiar comentario. Navegador usa App real construida, autenticacion sintetica y APIs interceptadas; no ejecuta Python ni toca SQL. Resultado final: **52 comprobaciones cliente/interfaz pasan, 31 cliente y 21 escenarios de navegador**, incluyendo la etiqueta Vacío y las barreras de guardado de la version construida final.

Conciliacion documental desde raiz Mapeo:

```powershell
$p='Sistema/docs/ssot-reglas/registro-migracion.md'
$rows=@(Get-Content -LiteralPath $p -Encoding utf8 | Where-Object { $_ -match '^\| `[^`]+` \|' })
$rows.Count
@($rows | Where-Object { $_ -match 'Migrada y verificada' }).Count
@($rows | Where-Object { $_ -match '\| Pendiente \|' }).Count
git -c core.whitespace=blank-at-eol,blank-at-eof,space-before-tab,cr-at-eol diff --check
```

Salida verificada: **176 / 153 / 23**. Whitespace correcto. El binding nuevo tiene un alias generico compartido, no otro ID PLT del inventario; el backend ya estaba contado. No se suma una entrada artificial ni se considera migrado CAMPO_OBLIGATORIO_VACIO para todos los campos. Las pendientes inventariadas siguen siendo catorce IDs frontend, cinco descriptores PLT sin emisor correcto y cuatro principales inactivos; lista general de obligatorios/controles sin ID y otros consumidores no quedan certificados por esa suma.

Persisten los avisos locales P>55/P>60 del schema del grid y sus textos (`frontend/src/features/grid/schema/pltColumns.ts:405-426`); no gobiernan la obligatoriedad recien migrada pero pueden mostrar limites visuales anteriores si se cambia la configuracion. Los otros obligatorios PLT, controles sin ID, reglas locales y deudas de version/persistencia/publicacion siguen pendientes. No se declara SSOT completo ni snapshot atomico entre peticiones. El contrato de carga ahora exige contexto de Observaciones y cobertura ampliada: frontend/backend deben contener esta version para operar juntos; no se prueba despliegue ni compatibilidad de un frontend anterior contra el endpoint actualizado. Sin base real, guardado real, despliegue ni commit.


## Etapa 35: identidad de muestras PLT en backend compartido

Acumulado vigente: **155 entradas verificadas / 21 pendientes**, sobre 176 inventariadas. Se conectan dos IDs frontend a las reglas de identidad ya migradas para Excel. Se preservan politicas distintas en forma declarada; no se decide una nueva lista de letras, severidad o politica de separadores.

| ID frontend | Fuente | Diferencia por consumidor preservada |
| --- | --- | --- |
| PLT_MUESTRA_INVALIDA | ERR_PLT_MUESTRA_LETRA_INVALIDA; allowed comun | ADVERTENCIA base/Excel; override CRITICA en plt_preview y plt_save |
| PLT_CODIGO_MUESTRA_SIN_GUION | ERR_PLT_CODIGO_MUESTRA_INCONGRUENTE | comparison_by_operation: compatible en Excel, strict en preview/guardado UI; severidad CRITICA comun |

Lista, comparadores por operacion, bindings/textos y excepciones en `backend/app/validation/definitions/plt_identity.py:4-21,26-43`. La fabrica ConsumerRule conserva enabled=False por defecto; solo las instancias anteriores mantienen activacion explicita. Se retiran las dos definiciones/emisiones locales de `frontend/src/utils/pltQaQcRules.ts`; sus constantes ABCD de agrupacion permanecen porque esos otros controles no se migran en esta etapa.

### Logica declarada, implementaciones separadas

`backend/app/validation/evaluators/plt_identity.py:21-32` selecciona una funcion conocida por el parametro comparison_by_operation. compatible conserva el helper previo: elimina espacios/guiones/underscore para comparar; strict compara el codigo con la concatenacion preparada celda+muestra sin quitar separadores adicionales. No hay expresiones ejecutables en configuracion ni una segunda comparacion de codigo en TS.

Strict no significa prohibir todo guion: si la celda ya lo contiene, forma parte del esperado, como en el frontend anterior. Se conserva el mensaje literal previo sin convertirlo en una regla mas estricta. El helper publico compatible y la extraccion legacy ABCDEF conservan firmas/algoritmos; el modo elegido por una regla no redefine esos helpers (`evaluators/plt_identity.py:11-18,35-55`; fachadas `backend/app/utils/plt_validator.py:132-140`). El descriptor WRN sin emisor no se enlaza/activa.

Engine valida mapa de comparadores completo para las operaciones de la regla y solo nombres compatible/strict (`backend/app/validation/engine.py:109,256-260`). Las excepciones de severidad se habilitan explicitamente para plt_sample_letter/plt_sample_code ademas de plt_load (`:202-207`); no se habilitan en las demas familias. El servicio usa severity_for; Excel sigue el selector integrado de etapa 33.

`backend/app/validation/plt_identity_preview.py:10-36` aplica activacion/scope/operacion y reutiliza los predicados. Preparacion UI conserva trim ECMAScript/upper sin quitar acentos. No se usa el strip de Python para borrar caracteres que la UI anterior retenia. La letra vacia no genera este ID en UI; los obligatorios existentes siguen independientes. La coherencia se comprueba con celda/letra/codigo presentes, incluso si la letra es invalida. Estandar Excel conserva su gate que omite coherencia cuando la letra no es admitida (`utils/plt_validator.py:535-544`); compacto mantiene extraccion/herencia y sus gates (`:1085-1098`). Compartir definicion/predicados no convierte esas fronteras en equivalentes.

### Transporte, App y guardado

Endpoint autenticado `POST /api/validation/plt/identity/preview`; contrato de strings preparados/correlacion/cantidad, con limites y operaciones heredados del modelo de peticion PLT (`backend/app/routers/validation.py:122-137`). No SQL desde evaluacion ni can_save global. La autenticacion real conserva su dependencia existente y no se prueba con base real.

Cliente prepara cell con String(celda || ''), muestra/codigo con String(valor ?? ''), y trim previo, preservando la diferencia de falsy/nullish del frontend anterior. Valida cobertura, revision/version/filas y correspondencia de ruleId con fieldId de muestra o codigo (`frontend/src/services/pltIdentityValidationApi.ts:5-38`). Las constantes TS son enlaces del protocolo, no una copia de letras permitidas o de comparadores.

Hook invalida por celda/letra/codigo y descarta respuestas tardias, sin reproyectar por segunda vez el DTO (`frontend/src/hooks/usePltIdentityValidation.ts:5-25`). App combina hallazgos/pendiente/error con las familias existentes y exige revision actual en modal (`frontend/src/App.tsx:708,764-768,782,2676-2678`). En la prevalidacion de guardado agrega identidad a las peticiones paralelas y a la suma de bloqueantes (`:1720-1729`). Se conservan comprobaciones de borrador/delta anterior a POST; no se certifica persistencia SQL, clientes directos ni transaccion atomica.

### Limitacion importante del dato original

**Esta etapa no resuelve la regeneracion previa del codigo de muestra.** `frontend/src/utils/geomecColumns.ts:376-382` copia la fila y sobrescribe codigo_muestra con celda+muestra en el objeto devuelto. La carga de App aplica esa funcion a los registros recibidos (`frontend/src/App.tsx:966`); el esquema/grid tambien mantiene codigo calculado (`features/grid/schema/pltColumns.ts:160-178`; `features/grid/gridStore.ts:32-53,122`). Por tanto validar el estado actual puede validar un codigo ya regenerado, sin diagnosticar el codigo original recibido.

Se caracteriza con prueba: el resultado de applyPltFormulas(CELL,A,WRONG) contiene CELLA, aunque el objeto argumento no se muta. **No es aprobacion de esa correccion silenciosa** ni prueba de conservacion del original en la app. No se cambia esa derivacion durante esta migracion; validacion del original importado, presentacion de ambos valores y materializacion al guardar siguen pendientes. Los tests de codigo inconsistente del motor usan el codigo entregado al evaluador; los fixtures de rechazo fresco en App son respuestas controladas para verificar transporte/barrera, no prueba de que el original sobreviva al preprocesado.

Ademas, selector/validador visual de muestra conservan ABCD (`frontend/src/features/grid/schema/pltColumns.ts:142-160`), metadata legacy/generacion de cuatro muestras siguen locales (`utils/geomecColumns.ts:305`; `components/views/PltEnsayosView.tsx`, handleGenerate4Samples), y agrupacion QA/QC conserva VALID_MUESTRAS (`utils/pltQaQcRules.ts:94-95,426-457`). Cambiar allowed actualiza el control individual migrado y Excel, pero no se promete actualizar automaticamente esos controles/grupos/selectores. No se marca SSOT integral ni se homologa agrupacion por fecha/celda.

### Evidencia reproducible

Captura previa a retirar emisores: `backend/tests/fixtures/plt_ui_identity_before_ssot.json`, con hash TS, metadatos, filas/proyecciones y alertas observadas. Incluye vacios, mayusculas, acentos, separadores, tipos JSON, valores falsy, espacios Unicode y filas multiples. No se regenera tras migrar.

Desde Sistema/backend:

```powershell
python -m pytest tests/test_plt_ui_identity_rules.py tests/test_plt_identity_rules.py tests/test_validation_api.py -q --tb=short
python -m pytest tests/test_plt_ui_identity_rules.py --collect-only -q
python tests/run_validation_isolated.py
python -c "import json; from app.validation.definitions.plt_identity import PLT_IDENTITY_UI; f=json.load(open('tests/fixtures/plt_ui_identity_before_ssot.json',encoding='utf-8')); print(len(f['cases']),len(PLT_IDENTITY_UI))"
```

**133 casos previos, dos bindings; 150 casos recogidos** en el bloque nuevo. Seleccion inicial: **404 casos pasan**. Se comprueban activacion/severidad por operacion, paridad previa, lista comun y cambio de comparador en ambos XLSX, operaciones desconocidas/configuraciones invalidas y exclusiones. Los cambios de parametros son temporales en prueba, sin persistir nuevas letras o comparadores vigentes. Fixture de navegador generado por motor actual y contrastado en `backend/tests/test_plt_ui_identity_rules.py:73-77`, separado de la captura previa.

Desde Sistema/frontend: `npm run build` correcto con advertencia existente de bundle grande. Desde Sistema:

```powershell
node --test --test-concurrency=1 tests/test_validation_client.mjs tests/test_ssot_structure_ui.mjs
node -e "console.log(Object.keys(require('./tests/.cache/validation/utils/pltQaQcRules.js').PLT_QAQC_RULE_REGISTRY).length)"
```

Cliente prueba proyeccion/transporte previo, ausencia de emisiones locales, contratos/races y caracteriza la derivacion previa del codigo. App construida muestra muestra E recibida, alerta remota critica y retiro al corregir A; verifica fallo/recuperacion y rechazo fresco por identidad antes de SQL. Para comprobar el error de servicio sin un grupo invalido permanente se intercambian A/B y se restauran: la regla de orden local puede advertir, pero no es el bloqueo del servicio. Codigo sigue calculado/no editable, no se manipula el dato original para hacerlo aparecer editable. El rechazo fresco de incoherencia usa una respuesta interceptada del motor para comprobar la barrera; no se ejecuta Python en navegador ni se certifica que ese resultado corresponda al estado regenerado actual. APIs interceptadas y autenticacion sintetica; POST de persistencia prohibidos.

Suite backend acumulada: **17257 casos pasan**, con diez advertencias existentes de Pydantic y SQL prohibido por runner. Son casos ejecutados, incluidos parametrizados, no funciones independientes ni recorridos UI. **55 comprobaciones cliente/interfaz pasan: 33 cliente y 22 escenarios de navegador.** Registro local restante: **12 IDs**, segun el comando Node anterior.

Conteo de bindings por IDs inventariados desde Sistema/backend:

```powershell
python -c "from app.validation.definitions.plt_identity import PLT_IDENTITY_UI; from app.validation.definitions.plt_load import PLT_LOAD_UI; from app.validation.definitions.plt_positive import PLT_POSITIVE_UI; from app.validation.definitions.plt_catalogs import PLT_CATALOG_UI; from app.validation.registry import MIGRATED_RULES; from app.core.rules_plt import MIGRATED_RULES_PLT; bindings=[*PLT_IDENTITY_UI.values(),*PLT_LOAD_UI.values(),*PLT_POSITIVE_UI.values(),*PLT_CATALOG_UI.values()]; ids={b['id'] for b in bindings if b['id'].startswith('PLT_')}; print(len(MIGRATED_RULES),len(MIGRATED_RULES_PLT),len(ids),len(MIGRATED_RULES)+len(MIGRATED_RULES_PLT)+len(ids))"
```

Salida: **103 / 44 / 8 / 155**. Se excluye el alias generico de Observaciones como nueva entrada del inventario; su regla backend ya estaba contada. Los enlaces no equivalen a conceptos nuevos de negocio.

Conciliacion documental desde raiz Mapeo:

```powershell
$p='Sistema/docs/ssot-reglas/registro-migracion.md'
$rows=@(Get-Content -LiteralPath $p -Encoding utf8 | Where-Object { $_ -match '^\| `[^`]+` \|' })
$rows.Count
@($rows | Where-Object { $_ -match 'Migrada y verificada' }).Count
@($rows | Where-Object { $_ -match '\| Pendiente \|' }).Count
git -c core.whitespace=blank-at-eol,blank-at-eof,space-before-tab,cr-at-eol diff --check
```

Salida verificada: **176 / 155 / 21**. Whitespace correcto. Pendientes inventariados: doce IDs frontend, cinco descriptores PLT sin emisor correcto y cuatro principales inactivos. La regeneracion previa de codigo, controles sin ID, selectores, grupos y deudas de persistencia/publicacion/version no quedan certificados por ese conteo. Sin base real, guardado real, despliegue ni commit.

## Etapa 36: grupos de muestras PLT en evaluacion remota

Acumulado vigente: **158 entradas verificadas / 18 pendientes**, sobre 176 inventariadas; conciliacion y comandos abajo. Esta etapa migra los tres IDs locales de duplicado, cantidad/composicion y orden. No introduce una nueva obligatoriedad de negocio: conserva la regla activa anterior de UI.

| ID frontend | Definicion y evaluacion | Relacion con Excel |
| --- | --- | --- |
| PLT_MUESTRA_DUPLICADA | ERR_PLT_MUESTRA_DUPLICADA_EN_CELDA; definitions/plt_groups.py:6-8,55-59; evaluators/plt_groups.py:19-21; plt_group_preview.py:31-39 | Predicado comun; UI solo considera letras canonicas y usa su agrupacion preparada |
| PLT_MUESTRAS_CANTIDAD_ABCD | definitions/plt_groups.py:9-14,73-78; evaluators/plt_groups.py:40-43; plt_group_preview.py:40-47 | Definicion propia frontend-only. No equivale exactamente a WRN_PLT_CELDA_INCOMPLETA/EXCEDENTE: tambien exige pertenencia canonica sin repeticiones |
| PLT_MUESTRAS_ORDEN_ABCD | WRN_PLT_SECUENCIA_DESORDEN; definitions/plt_groups.py:15-16,39-43; evaluators/plt_groups.py:5-8; plt_group_preview.py:48-52 | Predicado comun; UI solo emite si cantidad/composicion es valida |

Parametros/secuencia y severidades viven en definitions/plt_groups.py; CANONICAL_SAMPLE_SEQUENCE deriva de VALID_SAMPLE_LETTERS (:2-5). La fabrica conserva enabled=False por defecto y declara scope/operaciones segun consumidor (:20-35). Las instancias anteriores permanecen activas explicitamente. La cantidad propia UI no se incorpora al registro Excel ni cambia sus controles; prueba en backend/tests/test_plt_ui_group_rules.py:58-64. La severidad usa severity_for al emitir (plt_group_preview.py:20-24); engine incorpora explicitamente los kinds de grupos a las familias que admiten excepciones por operacion. La capacidad no constituye configuracion persistida ni hot reload.

La validacion de coherencia rechaza secuencias distintas entre las definiciones de grupos (definitions/plt_groups.py:63-69,78); engine valida tipos/valores. Cambiar la fuente requiere cargar las definiciones de nuevo. Las pruebas que sustituyen parametros son temporales; no se publica otra lista vigente.

### Contextos y orden de evaluacion preservados

La UI agrupa por clave de celda preparada y no separa por fecha. La normalizacion JS anterior se extrae sin cambiar algoritmo a frontend/src/utils/pltUiCells.ts:2; el cliente entrega group_key y display_cell (services/pltIdentityValidationApi.ts:9-12). Se conserva incluso la semantica parseInt/Number de segmentos numericos largos, sin imitarla mediante enteros Python. Los otros controles locales reutilizan el helper extraido (utils/pltQaQcRules.ts:17). La clave preparada es contexto del consumidor; no reemplaza el valor original almacenado.

El backend conserva indices originales, orden de primera aparicion y primera celda mostrada (plt_group_preview.py:14-18,26-39). Duplicados solo de letras canonicas: ABBA conserva el orden de emisiones previo por letra; XXXX no genera este duplicado, aunque puede generar otros errores. La clasificacion de cantidad/composicion se calcula independientemente de activar su emision: desactivar ese aviso no convierte AACD en un grupo apto para advertencia de orden (:40-52; pruebas :67-77).

Los adaptadores Excel conservan sus entradas, agrupaciones, herencia de celda y prioridad de errores de formula; no se homologa la frontera UI con ellos. El estandar agrupa por fecha/celda en backend/app/utils/plt_validator.py:291-292 y el compacto por celda en :888; la emision sigue en plt_group_reporting.py:4-9, documentada en etapa 24; la comprobacion temporal de secuencia compartida ejecuta ambos formatos en backend/tests/test_plt_ui_group_rules.py:36-49. Esta etapa comparte definiciones/predicados donde corresponde, no convierte la regla UI de composicion en un alias de cantidad Excel.

### Transporte y retirada local

Se amplia el POST existente /api/validation/plt/identity/preview: exige strings estrictos group_key/display_cell (backend/app/routers/validation.py:123-137). plt_sample_preview.py:6-12 combina identidad y grupos, comprueba version comun y suma cobertura/hallazgos. No se agrega otra peticion reactiva ni otro hook: el cliente exige cobertura conjunta (services/pltIdentityValidationApi.ts:7-11,27-28). El contrato requiere esta version coordinada de frontend/backend; no se certifica compatibilidad con clientes anteriores.

El hook, App, modal y prevalidacion fresca existentes reciben los nuevos IDs por el mismo transporte. Siguen siendo evaluaciones parciales, sin can_save global ni garantia transaccional de persistencia. Se retiran los emisores/metadata locales de estos grupos; el bloque que permanece local es duplicado de coordenadas (frontend/src/utils/pltQaQcRules.ts:369-386).

**Limites pendientes:** selector/validador visual de muestra y generacion de cuatro muestras siguen con ABCD local; cambiar la secuencia central no actualiza esas capas automaticamente (frontend/src/features/grid/schema/pltColumns.ts:142-160; components/views/PltEnsayosView.tsx, handleGenerate4Samples). Persiste la regeneracion previa de codigo_muestra, explicada en etapa 35 (utils/geomecColumns.ts:376-382; App.tsx:966). No se aprueba la correccion silenciosa ni se garantiza diagnosticar el codigo original importado. Tampoco se certifican otros obligatorios, controles sin ID, persistencia/versionado/publicacion de politica o SQL real.

### Evidencia reproducible y conciliacion

Captura previa inalterada: backend/tests/fixtures/plt_ui_groups_before_ssot.json, con hash del TS anterior, entradas, proyecciones y alertas observadas. Cubre permutaciones, faltantes, exceso, repeticiones, letras invalidas, vacios/tipos, celdas normalizadas y diferencias de fecha. El fixture de navegador actual se genera con el backend y se contrasta aparte; no sustituye esta captura previa (backend/tests/test_plt_ui_group_rules.py:12-19,80).

Desde Sistema/backend:

```powershell
python -m pytest tests/test_plt_ui_group_rules.py tests/test_plt_group_rules.py tests/test_validation_api.py -q --tb=short
python -m pytest tests/test_plt_ui_group_rules.py --collect-only -q
python tests/run_validation_isolated.py
python -c "import json; from app.validation.definitions.plt_groups import PLT_GROUP_UI,PLT_UI_GROUP_RULES; f=json.load(open('tests/fixtures/plt_ui_groups_before_ssot.json',encoding='utf-8')); print(len(f['cases']),len(PLT_GROUP_UI),len(PLT_UI_GROUP_RULES))"
```

Resultados: **306 casos focalizados pasan; 134 casos recogidos en el nuevo archivo; 17395 casos backend acumulados pasan**, con diez advertencias existentes de Pydantic. El runner impide SQL. Son casos ejecutados, incluidos parametrizados, no funciones independientes ni recorridos UI. Conteo de captura/bindings/definiciones exclusivas UI: **124 / 3 / 1**.

Desde Sistema/frontend: npm run build correcto, con aviso existente de bundle grande. Desde Sistema:

```powershell
node --test --test-concurrency=1 tests/test_validation_client.mjs tests/test_ssot_structure_ui.mjs
node -e "console.log(Object.keys(require('./tests/.cache/validation/utils/pltQaQcRules.js').PLT_QAQC_RULE_REGISTRY).length)"
```

Cliente verifica las proyecciones y salidas previas, ausencia de emisores locales y contratos de cobertura/foco. App construida en Chrome verifica duplicados/cantidad bloqueantes, intercambio A/B con advertencia de orden no bloqueante, correccion, fallos/recuperacion y rechazo fresco del grupo antes de persistir. APIs interceptadas y autenticacion sintetica; POST de persistencia prohibidos. La prueba de App comprueba transporte/barrera con respuestas controladas; la logica Python se verifica por separado. Resultado acumulado: **57 comprobaciones pasan, 34 de cliente y 23 escenarios de navegador**, sin fallos ni omisiones. El registro local conserva **9 IDs**, contados con el comando Node anterior.

Conteo de entradas migradas por fuentes, desde Sistema/backend:

```powershell
python -c "from app.validation.definitions.plt_groups import PLT_GROUP_UI; from app.validation.definitions.plt_identity import PLT_IDENTITY_UI; from app.validation.definitions.plt_load import PLT_LOAD_UI; from app.validation.definitions.plt_positive import PLT_POSITIVE_UI; from app.validation.definitions.plt_catalogs import PLT_CATALOG_UI; from app.validation.registry import MIGRATED_RULES; from app.core.rules_plt import MIGRATED_RULES_PLT; bindings=[*PLT_GROUP_UI.values(),*PLT_IDENTITY_UI.values(),*PLT_LOAD_UI.values(),*PLT_POSITIVE_UI.values(),*PLT_CATALOG_UI.values()]; ids={b['id'] for b in bindings if b['id'].startswith('PLT_')}; print(len(MIGRATED_RULES),len(MIGRATED_RULES_PLT),len(ids),len(MIGRATED_RULES)+len(MIGRATED_RULES_PLT)+len(ids))"
```

Salida **103 / 44 / 11 / 158**. La regla exclusiva UI de composicion ya esta contada entre los IDs frontend; no se suma otra vez como regla backend. El alias generico de Observaciones tampoco constituye otro ID inventariado. Estos conteos describen entradas originales del inventario, no conceptos unicos de negocio.

Desde raiz Mapeo:

```powershell
$p='Sistema/docs/ssot-reglas/registro-migracion.md'
$rows=@(Get-Content -LiteralPath $p -Encoding utf8 | Where-Object { $_ -match '^\| `[^`]+` \|' })
$rows.Count
@($rows | Where-Object { $_ -match 'Migrada y verificada' }).Count
@($rows | Where-Object { $_ -match '\| Pendiente \|' }).Count
git -c core.whitespace=blank-at-eol,blank-at-eof,space-before-tab,cr-at-eol diff --check
```

Conciliacion ejecutada: **176 / 158 / 18**. Whitespace correcto con el comando indicado. Pendientes inventariados: nueve IDs frontend, cinco descriptores PLT sin emisor correcto y cuatro principales inactivos. No se declara SSOT completo. Sin base real, guardado real, despliegue ni commit.

## Etapa 37: coordenadas PLT duplicadas, evaluacion remota

Acumulado vigente: **159 entradas verificadas / 17 pendientes**, sobre 176 inventariadas. La implementacion retira PLT_COORD_DUPLICADAS del QA local y enlaza con ERR_PLT_COORD_DUPLICADAS_EN_CELDA, ya existente en Excel. No se activa otra regla ni se modifica el dato recibido.

| Entrada frontend | Fuente/politica | Evaluacion y consumidores |
| --- | --- | --- |
| PLT_COORD_DUPLICADAS | backend/app/validation/definitions/plt_group_integrity.py:4-8,14-28: precision comun, binding/texto, CRITICA, activacion existente; fabrica disabled por defecto | Predicado comun evaluators/plt_group_integrity.py:15-16; preview/plt_save por plt_coordinate_preview.py:25-58; Excel conserva sus adaptadores y round Python |

La precision de Este/Norte/Elevacion se declara una vez en COORDINATE_PRECISION; frontend ya no redondea ni detecta duplicados. El modo de preparar la igualdad es distinto por consumidor: Excel conserva coordinate_key con round de Python (evaluators/plt_group_integrity.py:10-12), mientras UI usa la semantica anterior de Number.toFixed en Python (plt_coordinate_preview.py:9-22). La diferencia no se oculta ni se homologa silenciosamente: 1.125 a dos decimales es 1.12 en el helper Excel y 1.13 en UI (backend/tests/test_plt_ui_coordinate_duplicates.py:64-69). La tolerancia/precision es comun; no hay parametro de precision independiente por consumidor ni editor/persistencia de politica.

El helper UI opera sobre el binario IEEE de entrada con Decimal.from_float, redondeo de empate hacia mayor magnitud y signo de cero redondeado; -0 de entrada se normaliza como JS. Para magnitudes donde toFixed usa Number.toString, se compara igualdad numerica; no se necesita imitar su texto para agrupar. Estas funciones generan claves de comparacion, sin corregir coordenadas ni devolver valores sustituidos (plt_coordinate_preview.py:9-22). Los limites de precision existentes del engine permanecen; el kind de duplicados queda habilitado explicitamente para excepciones de severidad por operacion (engine.py:207,240-242). Fabrica ConsumerRule y scopes/operaciones en definitions/plt_group_integrity.py:14-20; severity_for al emitir en plt_coordinate_preview.py:55.

Se conserva la agrupacion preparada de UI por celda normalizada, sin fecha, primera celda mostrada, primer registro de referencia y orden de aparicion de cada clave de coordenadas. Solo se consideran filas con componentes numericos preparados presentes. El emisor conserva foco en Este de cada repeticion posterior y muestra los valores originales de la primera fila, no sus versiones redondeadas (plt_coordinate_preview.py:31-56). Excel conserva agrupacion estandar fecha/celda y compacta por celda (utils/plt_validator.py:291-292,888) y sus emisores de grupo; no se declaran equivalentes todas sus incidencias con UI.

### Frontera con interfaz

El POST existente de identidad/muestras suma coordenadas al mismo lote: PltCoordinateContext exige los componentes Este/Norte/Elevacion preparados; valores finitos estrictos o null, con texto de presentacion (backend/app/routers/validation.py:78-80,122-130). No acepta omitir el contexto como si no hubiera duplicados. La preparacion JS usa pltUiNumber, conservando sentinels y coerciones anteriores; display conserva String del valor fuente (frontend/src/services/pltIdentityValidationApi.ts:1,9-16). No se envia una clave redondeada calculada por frontend.

plt_sample_preview.py:7-14 combina identidad, grupos y duplicado de coordenadas, exige version comun y agrega cobertura. El cliente exige cobertura ampliada y foco/indice correspondientes (services/pltIdentityValidationApi.ts:9-10,26-37). No se agrega endpoint, hook ni otra peticion; la misma clave reactiva incorpora valores y textos preparados (hooks/usePltIdentityValidation.ts:5-7). La prueba de races incluye cambio de coordenada y de representacion con igual valor numerico (tests/test_validation_client.mjs:566-587).

El modal/QA y la prevalidacion fresca existentes reciben la regla remota. Es una evaluacion parcial sobre contexto cliente: no es certificacion SQL, can_save global, validacion de original importado ni transaccion atomica. Front/backend requieren esta version del contrato. Persisten controles locales de rangos FROM-TO, cotas y otras familias pendientes; tampoco se resuelven selector ABCD, derivacion previa del codigo de muestra o controles sin ID.

### Verificacion reproducible

Captura inalterada previa a retirar emisor: backend/tests/fixtures/plt_ui_coordinate_duplicates_before_ssot.json, con hash TS, metadata, entradas/proyecciones/salidas observadas y pruebas de toFixed de JS real. No se regenera con la implementacion nueva. Fixture actual de App separado y contrastado contra evaluate_plt_samples en backend/tests/test_plt_ui_coordinate_duplicates.py:80-83.

Desde Sistema/backend:

```powershell
python -m pytest tests/test_plt_ui_coordinate_duplicates.py tests/test_plt_ui_group_rules.py tests/test_plt_group_integrity_rules.py tests/test_validation_api.py -q --tb=short
python -m pytest tests/test_plt_ui_coordinate_duplicates.py --collect-only -q
python -c "import json; from app.validation.definitions.plt_group_integrity import PLT_COORDINATE_UI; f=json.load(open('tests/fixtures/plt_ui_coordinate_duplicates_before_ssot.json',encoding='utf-8')); print(len(f['cases']),len(f['rounding_probes']),len(PLT_COORDINATE_UI))"
python tests/run_validation_isolated.py
```

Resultados ya observados: **565 casos focalizados pasan**, diez avisos existentes de Pydantic; **181 casos recogidos** en archivo nuevo; captura **102 casos / 72 probes / un binding**. Se prueban paridad completa de alertas previas, activacion y severidad por operacion, precision temporal compartida con ambos Excel y ausencia de mutacion. La prueba de contexto de grupo se ajusta para proporcionar coordenadas validas y aislar el rechazo de la celda, en lugar de pasar por la nueva ausencia de coordenadas. **17584 casos backend acumulados pasan**, con diez avisos existentes de Pydantic; son casos ejecutados, incluidos parametrizados, no funciones de prueba independientes. SQL prohibido por stub. La comprobacion aislada del contexto de grupo ajustada tambien pasa: `python -m pytest tests/test_validation_api.py -k requires_explicit_group_context -q --tb=short` (tres casos).

Desde Sistema/frontend: npm run build correcto con aviso existente de bundle grande. Desde Sistema:

```powershell
node --test tests/test_validation_client.mjs
node --test --test-name-pattern='App PLT.*\(coordinates\)' tests/test_ssot_structure_ui.mjs
node --test --test-concurrency=1 tests/test_validation_client.mjs tests/test_ssot_structure_ui.mjs
```

**35 comprobaciones de cliente pasan** y el escenario focalizado Chrome pasa: duplicado visible, bloqueo del modal, retiro al editar coordenada y rechazo fresco antes de SQL. La suite incluye comprobacion del contrato/foco y descarte de respuesta obsoleta. APIs interceptadas y autenticacion sintetica, sin POST de persistencia permitido; la logica Python se contrasta aparte. Ejecucion completa: **59 comprobaciones pasan, 35 de cliente y 24 escenarios de navegador**, sin fallos ni omisiones. Whitespace correcto con el comando del cierre.

### Conteo acumulado

Desde Sistema/backend:

```powershell
python -c "from app.validation.definitions.plt_group_integrity import PLT_COORDINATE_UI; from app.validation.definitions.plt_groups import PLT_GROUP_UI; from app.validation.definitions.plt_identity import PLT_IDENTITY_UI; from app.validation.definitions.plt_load import PLT_LOAD_UI; from app.validation.definitions.plt_positive import PLT_POSITIVE_UI; from app.validation.definitions.plt_catalogs import PLT_CATALOG_UI; from app.validation.registry import MIGRATED_RULES; from app.core.rules_plt import MIGRATED_RULES_PLT; bindings=[*PLT_COORDINATE_UI.values(),*PLT_GROUP_UI.values(),*PLT_IDENTITY_UI.values(),*PLT_LOAD_UI.values(),*PLT_POSITIVE_UI.values(),*PLT_CATALOG_UI.values()]; ids={b['id'] for b in bindings if b['id'].startswith('PLT_')}; print(len(MIGRATED_RULES),len(MIGRATED_RULES_PLT),len(ids),len(MIGRATED_RULES)+len(MIGRATED_RULES_PLT)+len(ids))"
```

Salida: **103 / 44 / 12 / 159**. Se cuentan entradas inventariadas, no conceptos unicos; la definicion exclusiva UI de composicion sigue incluida entre sus IDs frontend y el alias generico de Observaciones no se suma otra vez.

Desde raiz Mapeo:

```powershell
$p='Sistema/docs/ssot-reglas/registro-migracion.md'
$rows=@(Get-Content -LiteralPath $p -Encoding utf8 | Where-Object { $_ -match '^\| `[^`]+` \|' })
$rows.Count
@($rows | Where-Object { $_ -match 'Migrada y verificada' }).Count
@($rows | Where-Object { $_ -match '\| Pendiente \|' }).Count
node -e "console.log(Object.keys(require('./Sistema/tests/.cache/validation/utils/pltQaQcRules.js').PLT_QAQC_RULE_REGISTRY).length)"
git -c core.whitespace=blank-at-eol,blank-at-eof,space-before-tab,cr-at-eol diff --check
```

Conciliacion ejecutada: **176 / 159 / 17**; registro local **8 IDs**. Pendientes inventariados: ocho IDs frontend, cinco descriptores PLT sin emisor correcto y cuatro principales inactivos; no se activa ninguno para cerrar el contador. Controles sin ID, selectores y otras deudas descritas no estan certificados por ese total. No se declara SSOT completo. Sin base real, guardado real, despliegue ni commit.

## Etapa 38: coordenadas y elevacion PLT contra cabecera de Mapeo

Acumulado vigente: **162 entradas verificadas / 14 pendientes**, sobre 176 inventariadas. Se migran los IDs existentes PLT_COORD_FUERA_FROM_TO, PLT_ELEVACION_FUERA_MAPEO y PLT_ELEVACION_VARIACION_MAPEO, retirando sus emisores locales. Son controles de interfaz frente a la cabecera elegida; no se incorporan como nuevas reglas de Excel ni se activan en otro consumidor.

| ID original | Definicion central | Logica y consumidores |
| --- | --- | --- |
| PLT_COORD_FUERA_FROM_TO | backend/app/validation/definitions/plt_mapping_bounds.py:12-15: tolerance=.01, CRITICA, activa explicitamente | evaluators/plt_mapping_bounds.py:5-8; plt_mapping_preview.py:38-46; plt_preview/plt_save, scope frontend |
| PLT_ELEVACION_FUERA_MAPEO | definitions/plt_mapping_bounds.py:4,16-18: critical_min=1.5, distancia a cuatro decimales, presentacion a dos, CRITICA | evaluators/plt_mapping_bounds.py:11-23; plt_mapping_preview.py:47-58; solo consumidores UI anteriores |
| PLT_ELEVACION_VARIACION_MAPEO | definitions/plt_mapping_bounds.py:4,19-22: warning_min=1.0, critical_min=1.5, ADVERTENCIA | evaluators/plt_mapping_bounds.py:26-28; plt_mapping_preview.py:47-58; solo consumidores UI anteriores |

Las referencias backend son relativas a backend/app/validation salvo indicacion. La fabrica mapping_rule mantiene enabled=False por defecto (definitions/plt_mapping_bounds.py:7-9). La activacion explicita migra controles que ya estaban activos; no agrega obligatoriedad. Parametros/textos/severidad quedan en definiciones, calculo en evaluadores y seleccion/preparacion en el servicio. No hay formulas ejecutables en config.

### Politica y preparacion preservadas

- Planimetria requiere las cuatro coordenadas FROM/TO presentes y que alguna sea distinta de cero. Ordena cada par por valor; compara Este y Norte independientemente y puede emitir ambos errores de una fila. La tolerancia se aplica a los extremos; no sustituye los limites mostrados (plt_mapping_preview.py:32-46; evaluators/plt_mapping_bounds.py:5-8).
- Cotas requieren ambos extremos presentes y alguno no cero. Se calcula la distancia fuera del intervalo y se conserva Math.round de UI a la precision declarada antes de clasificar. Critica si distancia>critical_min; advertencia si warning_min<=distancia<=critical_min (evaluators/plt_mapping_bounds.py:11-28). La implementacion evita sustituirla por round bancario de Python.
- La clasificacion critica persiste si se desactiva su emision: no se convierte ese caso en advertencia por activar la otra regla. Las bandas/precisiones provienen de ELEVATION_POLICY; definiciones incoherentes se rechazan (definitions/plt_mapping_bounds.py:4,26-32; plt_mapping_preview.py:51-58). Engine valida tolerancia no negativa, umbrales finitos/ordenados y precisiones enteras dentro del limite admitido; admite excepciones de severidad solo para estos kinds integrados (engine.py:101-102,213-223).
- Sin cabecera no se ejecutan estos controles, como antes. Una celda de fila vacia o una celda de cabecera vacia permite aplicar la cabecera disponible; si ambas tienen clave, deben coincidir (plt_mapping_preview.py:31-37). Se conserva esa permisividad anterior; no se inventa relacion verificada con SQL.

No equivalen a los rangos absolutos ERR_PLT_ESTE_RANGO/NORTE_RANGO/ELEVACION_RANGO: estos siguen definidos aparte y consumidos por Excel (definitions/plt_coordinates.py:16-29). La busqueda `rg -n 'este_from|cota_from|COORD_FUERA_FROM_TO|ELEVACION_FUERA_MAPEO|ELEVACION_VARIACION_MAPEO' Sistema/backend/app/utils/plt_validator.py Sistema/backend/app/validation Sistema/backend/app/services/plt_excel_exporter.py`, realizada antes de agregar estos modulos, no encontro estos emisores relativos en los adaptadores PLT leidos. No se afirma equivalencia de alcance con cualquier otro servicio no revisado.

### Cabecera como parte del borrador validado

El endpoint de muestras existente requiere mapping_header preparado o null explicito; omitirlo no equivale a declarar ausencia. Exige celda y extremos tipados, ademas de coordinate_text para presentar los numeros preparados de cada fila (backend/app/routers/validation.py:128-163). Frontend/backend requieren la version coordinada del contrato; no se certifica compatibilidad de clientes anteriores. El DTO diferencia texto original usado en duplicados de texto numerico que mostraba el control relativo: no reemplaza coordenadas fuente (frontend/src/services/pltIdentityValidationApi.ts:11-21). Coerciones/sentinels siguen en pltUiNumber; JS solo prepara numeros/presentacion y normaliza claves, no decide si hay error.

El lote agrega cobertura y resultados de las tres reglas, con comprobacion de version comun (backend/app/validation/plt_sample_preview.py:8-16). No agrega otra peticion ni hook. El cliente reconoce foco Este/Norte para la regla planimetrica y solo Elevacion para las otras, exige cobertura/correlacion y rechaza resultados incompletos (services/pltIdentityValidationApi.ts, validatePltIdentityPrepared).

La clave reactiva incluye cabecera preparada; cambios en extremos/celda invalidan una respuesta aunque las muestras sean iguales (frontend/src/hooks/usePltIdentityValidation.ts:5-15). App entrega activeWindow.header al preview y cellHeader a la prevalidacion de guardado (App.tsx:708,1724). Se conserva la resolucion anterior de cabecera activa, ventana pendiente o cache para PLT de otras celdas (App.tsx:1706-1718). Esto usa contexto del borrador/cache, no una consulta de integridad a SQL ni snapshot atomico de todas las cabeceras cacheadas. Se mantienen los guards anteriores de borrador activo/filas/deltas, sin certificar transaccion ni endpoint de persistencia.

Los mensajes se construyen con parametros vigentes. El rango de advertencia conserva 1.0–1.5 por defecto, pero admite mostrar umbrales con mas decimales sin redondearlos silenciosamente a una decima (definitions/plt_mapping_bounds.py:22; plt_mapping_preview.py:56-58). Las sustituciones de politica en pruebas son temporales; no se modifica la configuracion de negocio vigente.

### Evidencia reproducible

Captura previa inalterada: backend/tests/fixtures/plt_ui_mapping_bounds_before_ssot.json, con hash TS, metadata, filas/cabeceras/proyecciones y alertas reales del emisor anterior. Incluye limites, ventanas invertidas/incompletas/cero, coerciones/sentinels, celdas distintas/vacias, desvios al borde y multiples filas/campos. No se regenera tras migrar. Fixture de navegador actual separado y comparado con el motor en backend/tests/test_plt_ui_mapping_bounds.py:85-89.

Desde Sistema/backend:

```powershell
python -m pytest tests/test_plt_ui_mapping_bounds.py tests/test_plt_ui_group_rules.py tests/test_plt_ui_coordinate_duplicates.py tests/test_validation_api.py -q --tb=short
python -m pytest tests/test_plt_ui_mapping_bounds.py --collect-only -q
python -m pytest tests/test_validation_api.py -k 'mapping or explicit_header' -q --tb=short
python -m pytest tests/test_plt_ui_mapping_bounds.py -k shared_elevation_bands -q
python -c "import json; from app.validation.definitions.plt_mapping_bounds import PLT_MAPPING_RULES; f=json.load(open('tests/fixtures/plt_ui_mapping_bounds_before_ssot.json',encoding='utf-8')); print(len(f['cases']),len(PLT_MAPPING_RULES))"
python tests/run_validation_isolated.py
```

Seleccion inicial: **553 casos pasan**; bloque nuevo **193 casos recogidos**. Nuevas pruebas de API/cabecera: **cinco pasan**, incluido endpoint real con dependencias sustituidas. Captura y reglas: **176 casos previos / tres definiciones**, segun comando anterior. Son casos de la captura, independientes del total de entradas del inventario. Cambio temporal de bandas 1.65/2.05 y su texto: **un caso pasa** con el comando focalizado indicado. Se contrasta salida previa completa y ausencia de mutacion; activacion/severidad por operacion; cambios temporales de tolerancia/bandas; configuracion invalida/incoherente; exclusion de Excel y fabrica inactiva. **17782 casos backend acumulados pasan**, con diez advertencias existentes de Pydantic y SQL prohibido por runner. Los casos incluyen parametrizados; no son funciones independientes ni recorridos de interfaz.

Desde Sistema/frontend: npm run build correcto, con aviso existente de bundle grande. Desde Sistema:

```powershell
node --test tests/test_validation_client.mjs
node --test --test-name-pattern='App PLT.*\(mapping\)' tests/test_ssot_structure_ui.mjs
node --test --test-concurrency=1 tests/test_validation_client.mjs tests/test_ssot_structure_ui.mjs
```

Cliente: **37 comprobaciones pasan**. Hook prueba cambio de cabecera/respuesta obsoleta; transporte prueba preview y cabecera de guardado sin mutar fuente. Chrome focalizado pasa: error FROM-TO bloqueante, advertencia de elevacion no bloqueante, exceso critico bloqueante, correcciones y rechazo fresco antes de persistir. La prueba se ajusto para desplegar el panel al aparecer advertencias tras corregir un error; no se cambio la UI para satisfacerla. APIs interceptadas/autenticacion sintetica; no SQL real ni POST de persistencia. **62 comprobaciones acumuladas pasan: 37 de cliente y 25 escenarios de navegador**, sin fallos ni omisiones.

Persisten cinco IDs locales PLT (litologia frente a Mapeo, K y geometria/diametro), otros obligatorios/controles sin ID, selector ABCD y regeneracion previa de codigo. No se declaran resueltos por esta etapa, ni politica persistida/editor/publicacion/hot reload. Sin base real, guardado real, despliegue ni commit.

### Conteo y limites del cierre

Desde Sistema/backend:

```powershell
python -c "from app.validation.definitions.plt_mapping_bounds import PLT_MAPPING_RULES; from app.validation.definitions.plt_group_integrity import PLT_COORDINATE_UI; from app.validation.definitions.plt_groups import PLT_GROUP_UI; from app.validation.definitions.plt_identity import PLT_IDENTITY_UI; from app.validation.definitions.plt_load import PLT_LOAD_UI; from app.validation.definitions.plt_positive import PLT_POSITIVE_UI; from app.validation.definitions.plt_catalogs import PLT_CATALOG_UI; from app.validation.registry import MIGRATED_RULES; from app.core.rules_plt import MIGRATED_RULES_PLT; bindings=[*PLT_COORDINATE_UI.values(),*PLT_GROUP_UI.values(),*PLT_IDENTITY_UI.values(),*PLT_LOAD_UI.values(),*PLT_POSITIVE_UI.values(),*PLT_CATALOG_UI.values()]; ids={b['id'] for b in bindings if b['id'].startswith('PLT_')}|{r.code for r in PLT_MAPPING_RULES}; print(len(MIGRATED_RULES),len(MIGRATED_RULES_PLT),len(ids),len(MIGRATED_RULES)+len(MIGRATED_RULES_PLT)+len(ids))"
```

Salida: **103 / 44 / 15 / 162**. Las nuevas definiciones de controles UI ya estan entre sus IDs frontend; no se suman otra vez como backend Excel. El alias generico de Observaciones sigue excluido como nueva entrada. Son entradas del inventario, no conceptos de negocio unicos.

Desde raiz Mapeo:

```powershell
$p='Sistema/docs/ssot-reglas/registro-migracion.md'
$rows=@(Get-Content -LiteralPath $p -Encoding utf8 | Where-Object { $_ -match '^\| `[^`]+` \|' })
$rows.Count
@($rows | Where-Object { $_ -match 'Migrada y verificada' }).Count
@($rows | Where-Object { $_ -match '\| Pendiente \|' }).Count
node -e "console.log(Object.keys(require('./Sistema/tests/.cache/validation/utils/pltQaQcRules.js').PLT_QAQC_RULE_REGISTRY).length)"
git -c core.whitespace=blank-at-eol,blank-at-eof,space-before-tab,cr-at-eol diff --check
```

Salida ejecutada: **176 / 162 / 14**; registro QA local: **cinco IDs**. Pendientes inventariados: esos cinco IDs frontend, cinco descriptores PLT sin emisor correcto y cuatro principales inactivos. Se conserva la distincion entre entradas inventariadas y controles sin ID/deudas de datos originales; no se declara SSOT completo. Whitespace correcto. Sin base real, guardado real, despliegue ni commit.

Cierre de documentacion de codigo: se actualiza el comentario de QA local para describir sus pendientes reales y se conserva el docstring del engine al integrar el import. El hash de reglas del fixture actual se actualiza por ese cambio de fuente; no se regenera la captura previa. Contraste final con motor actual:

```powershell
python -m pytest tests/test_plt_ui_mapping_bounds.py tests/test_plt_ui_coordinate_duplicates.py tests/test_plt_ui_group_rules.py tests/test_plt_ui_identity_rules.py tests/test_plt_ui_load_rules.py tests/test_plt_ui_observation_rules.py tests/test_plt_ui_positive_rules.py tests/test_plt_ui_catalog_rules.py -k fixture -q --tb=short
```

**Ocho comprobaciones de fixtures pasan** tras actualizar el hash. No hay cambios de logica posteriores a la regresion acumulada. Los cambios temporales de parametros en pruebas no se persisten como politica vigente.
