# Empresa 360 · Design decisions

## Design Read

- **Artefacto:** dashboard empresarial online, responsive, de alta densidad informativa controlada.
- **Audiencia:** mixta; gerencia y jefaturas de área.
- **Lenguaje visual:** Command Center Ejecutivo + Boardroom Dark, tecnológico sobrio, glassmorphism funcional, capas y profundidad 3D sutil.
- **Modo:** greenfield.
- **Variación visual:** 7/10.
- **Intensidad de motion:** 4/10; entradas suaves y hover corto.
- **Densidad de información:** 8/10 en escritorio, 5/10 en móvil.
- **Dependencia de assets:** 2/10; el contenido principal es dato real y gráficos.
- **Fidelidad de marca:** 3/10; no se proporcionó identidad corporativa.

## Sistema visual

- **Fondo:** `#EEF3F8` con textura radial azul bruma.
- **Superficie:** blanco translúcido `rgba(255,255,255,.74)` con blur.
- **Superficie oscura:** `#0D1B2A` / `#12263A` para sidebar, alertas y profundidad.
- **Texto principal:** `#102A43`.
- **Texto secundario:** `#526679`.
- **Primario:** azul cobalto `#1D4ED8`.
- **Acento tecnológico:** cyan mineral `#0F7490`.
- **Éxito:** verde salvia `#047857`.
- **Advertencia:** amarillo ámbar `#F59E0B`.
- **Error:** terracota `#B91C1C`.
- **Tipografía:** Space Grotesk para titulares y DM Sans para cuerpo/interfaz; fallbacks sans-serif.
- **Espaciado:** base de 4 px, composición en múltiplos de 8 px.
- **Radios:** 16 px para cards; 10 px para controles; 999 px para pills.
- **Sombras:** 3 niveles, suaves; el 3D se usa en perspectiva de cards y barras CSS, no para distorsionar escalas.
- **Motion:** `cubic-bezier(.2,.7,.2,1)`, 200–380 ms; respeta `prefers-reduced-motion`.

## Arquitectura

- Sidebar con marca Empresa 360, navegación por 4 pestañas y estado del dataset.
- Cabecera con selector de periodo visual, filtros globales por departamento y sector, limpiar filtros y carga de Excel.
- Área principal con KPIs, gráficos específicos por pestaña, tablas ordenables y bloque de análisis profundo.
- Chatbot contextual en esquina inferior derecha; respuestas preprogramadas sobre el dataset cargado.
- Panel de calidad visible en la pestaña Visión General.

## Decisiones analíticas

- Se preservan las filas y valores originales; la carga de Excel reemplaza el snapshot en memoria después de previsualizar y confirmar.
- El filtro de departamento impacta empleados, proyectos, presupuesto y ventas cuando el ejecutivo tiene coincidencia exacta con Empleados.
- El filtro de sector impacta Clientes y los módulos de clientes; no se asigna sector a Ventas porque la hoja Ventas no tiene una clave única compatible con Clientes.
- ROI Campaña (%) se presenta como valor fuente y se marca como métrica a auditar, pues el Excel no documenta la fórmula de atribución.
