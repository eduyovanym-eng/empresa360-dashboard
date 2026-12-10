# Empresa 360 · Dashboard Ejecutivo

Este directorio contiene el dashboard interactivo construido con la base `Base_Datos_Empresa (4).xlsx`. La experiencia está diseñada para uso online en navegador y procesa la carga de nuevos Excel en el cliente, sin subir el archivo a un servidor externo.

## Incluye

El dashboard tiene cuatro pestañas navegables: Visión general, Recursos humanos, Análisis financiero y Marketing. Cada pestaña incluye KPIs, gráficos Chart.js, tablas, filtros combinables por departamento y sector, análisis narrativo y estrategias accionables. También incluye modo claro/oscuro, carga y previsualización de `.xlsx`/`.xls`, control de calidad, exportación CSV de empleados y un chatbot preprogramado para consultas de salarios, ROI, clientes y productividad.

## Ejecutar en local

Desde la carpeta raíz del proyecto:

```bash
python3 -m http.server 4173
```

Después abre `http://localhost:4173/dashboard/`. Es necesario usar un servidor HTTP porque el dashboard carga `data-default.json` con `fetch`.

## Actualizar la base

Usa el botón **Cargar base de datos**, selecciona un archivo Excel, revisa la vista previa y confirma **Reemplazar snapshot**. El archivo se analiza en memoria en el navegador y se recalculan los módulos sin recargar la página. El botón **Limpiar filtros** devuelve el alcance completo.

## Trazabilidad

- `data-default.json`: snapshot normalizado de la base original y resumen calculado.
- `strategies.json`: análisis profundo y propuestas por panel.
- `audit-report.json`: resultado de las tres pasadas de auditoría.
- `design-decisions.md`: sistema visual aprobado y reglas analíticas.
- `../build_data.py`: script reproducible para volver a exportar el snapshot desde el Excel original.

## Limitaciones documentadas

La hoja `Ventas` no contiene `Departamento` ni `Sector`. El filtro de departamento puede relacionar ventas con empleados mediante el nombre exacto del ejecutivo. El filtro de sector se limita a la hoja `Clientes` y a los módulos de cartera; no se asigna un sector a las ventas por prefijo porque la clave de cliente no es única. El ROI de marketing se muestra como campo fuente, ya que el Excel no documenta su fórmula de atribución.


## Publicación

Esta carpeta es la versión pública anonimizada. No contiene el Excel original ni campos de contacto personal.
