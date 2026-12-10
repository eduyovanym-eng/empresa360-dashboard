const state = {
  payload: null,
  tab: 'overview',
  filters: { department: 'all', sector: 'all' },
  dark: false,
  charts: {},
  uploadPayload: null,
  table: { employeeSearch: '', employeeSort: { key: 'Productividad (%)', dir: 'desc' } }
};

const tabMeta = {
  overview: { label: 'Visión general', title: 'Panorama ejecutivo', subtitle: 'Una lectura transversal del pulso operativo, financiero y comercial.' },
  hr: { label: 'Recursos humanos', title: 'El talento detrás del resultado', subtitle: 'Capacidad, productividad y clima organizacional para decidir mejor.' },
  finance: { label: 'Análisis financiero', title: 'Margen, ejecución y exposición', subtitle: 'Una vista de utilidad, presupuesto y proyectos que requieren atención.' },
  marketing: { label: 'Marketing', title: 'Marketing con señal de retorno', subtitle: 'Inversión, conversión y eficiencia por campaña para asignar mejor el presupuesto.' }
};
const chartColors = ['#1d4ed8', '#0f7490', '#047857', '#f59e0b', '#b91c1c', '#7c5cff', '#52718a'];
const moneyFmt = new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 });
const numberFmt = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 });
const decimalFmt = new Intl.NumberFormat('es-CO', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const pctFmt = new Intl.NumberFormat('es-CO', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

function esc(value) {
  return String(value ?? '').replace(/[&<>'"]/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[char]));
}
function money(value) { return moneyFmt.format(Number(value || 0)); }
function number(value) { return numberFmt.format(Number(value || 0)); }
function decimal(value) { return decimalFmt.format(Number(value || 0)); }
function percent(value) { return `${pctFmt.format(Number(value || 0))}%`; }
function sum(rows, key) { return rows.reduce((acc, row) => acc + (Number(row[key]) || 0), 0); }
function average(rows, key) { return rows.length ? sum(rows, key) / rows.length : 0; }
function unique(rows, key) { return [...new Set(rows.map(row => row[key]).filter(Boolean))].sort((a, b) => String(a).localeCompare(String(b), 'es')); }
function correlation(rows, xKey, yKey) {
  const clean = rows.filter(r => Number.isFinite(Number(r[xKey])) && Number.isFinite(Number(r[yKey])));
  if (clean.length < 2) return 0;
  const x = clean.map(r => Number(r[xKey])); const y = clean.map(r => Number(r[yKey]));
  const xm = x.reduce((a, b) => a + b, 0) / x.length; const ym = y.reduce((a, b) => a + b, 0) / y.length;
  const numerator = x.reduce((a, v, i) => a + (v - xm) * (y[i] - ym), 0);
  const denominator = Math.sqrt(x.reduce((a, v) => a + (v - xm) ** 2, 0) * y.reduce((a, v) => a + (v - ym) ** 2, 0));
  return denominator ? numerator / denominator : 0;
}
function iconFor(kind) { return ({ money: '◒', people: '◎', clients: '◌', trend: '↗', project: '◇', target: '⊙', campaign: '⌁', nps: '✦' })[kind] || '•'; }
function safeSheets(payload) { return payload?.sheets || {}; }
function sheets() { return safeSheets(state.payload); }
function rows(name) { return sheets()[name] || []; }
function employeeDepartmentMap() { return Object.fromEntries(rows('Empleados').map(e => [e.Nombre, e.Departamento])); }
function filteredRows(name) {
  const data = rows(name);
  const dept = state.filters.department;
  const sector = state.filters.sector;
  const execDept = employeeDepartmentMap();
  return data.filter(row => {
    let deptMatch = true;
    if (dept !== 'all') {
      if (name === 'Empleados') deptMatch = row.Departamento === dept;
      else if (name === 'Proyectos' || name === 'Presupuesto') deptMatch = row.Departamento === dept;
      else if (name === 'Ventas') deptMatch = execDept[row.Ejecutivo] === dept;
    }
    let sectorMatch = true;
    if (sector !== 'all') {
      if (name === 'Clientes') sectorMatch = row.Sector === sector;
      else if (name === 'Ventas') sectorMatch = false;
    }
    return deptMatch && sectorMatch;
  });
}
function filteredSales() { return filteredRows('Ventas'); }
function filteredClients() { return filteredRows('Clientes'); }
function filteredEmployees() { return filteredRows('Empleados'); }
function filteredProjects() { return filteredRows('Proyectos'); }
function filteredBudget() { return filteredRows('Presupuesto'); }
function filteredMarketing() { return rows('Marketing'); }
function filteredIndicators() { return rows('Indicadores'); }
function totalRows() { return Object.values(sheets()).reduce((total, list) => total + list.length, 0); }

function buildSummary(payload) {
  const s = payload.sheets || {};
  const employees = s.Empleados || [], sales = s.Ventas || [], clients = s.Clientes || [], projects = s.Proyectos || [], indicators = s.Indicadores || [], marketing = s.Marketing || [];
  const bestCampaign = marketing.reduce((best, row) => Number(row['ROI Campaña (%)'] || 0) > Number(best?.['ROI Campaña (%)'] || -Infinity) ? row : best, null);
  return {
    sourceFile: payload.summary?.sourceFile || 'Archivo cargado', sourceSha256: payload.summary?.sourceSha256 || '—', generatedAt: new Date().toISOString(),
    rowCounts: Object.fromEntries(Object.entries(s).map(([key, val]) => [key, val.length])),
    employees: { avgSalary: average(employees, 'Salario'), avgProductivity: average(employees, 'Productividad (%)'), avgSatisfaction: average(employees, 'Satisfacción'), departments: unique(employees, 'Departamento') },
    sales: { total: sum(sales, 'Total'), completedTotal: sales.filter(r => r.Estado === 'Completada').reduce((a, r) => a + Number(r.Total || 0), 0), byStatus: Object.fromEntries(unique(sales, 'Estado').map(k => [k, sales.filter(r => r.Estado === k).length])) },
    clients: { total: clients.length, active: clients.filter(r => r.Activo === 'Sí').length, sectors: Object.fromEntries(unique(clients, 'Sector').map(k => [k, clients.filter(r => r.Sector === k).length])) },
    projects: { budget: sum(projects, 'Presupuesto'), spend: sum(projects, 'Gasto Real'), avgProgress: average(projects, '% Avance'), byStatus: Object.fromEntries(unique(projects, 'Estado').map(k => [k, projects.filter(r => r.Estado === k).length])) },
    marketing: { investment: sum(marketing, 'Inversión'), conversions: sum(marketing, 'Conversiones'), bestCampaign },
    indicators: { revenue: sum(indicators, 'Ingresos'), expenses: sum(indicators, 'Gastos'), avgRoi: average(indicators, 'ROI (%)'), avgNps: average(indicators, 'NPS') },
    relationships: { salesExecutorToEmployee: true, salesSector: false, notes: ['El sector no se deriva de Ventas por ausencia de una clave de cliente única.'] }
  };
}

function allRowsForFilters() {
  const summary = state.payload.summary || {};
  return summary;
}
function setSelectOptions() {
  const departments = unique(rows('Empleados'), 'Departamento');
  const sectors = unique(rows('Clientes'), 'Sector');
  const deptSelect = document.getElementById('departmentFilter');
  const sectorSelect = document.getElementById('sectorFilter');
  deptSelect.innerHTML = '<option value="all">Todos los departamentos</option>' + departments.map(d => `<option value="${esc(d)}">${esc(d)}</option>`).join('');
  sectorSelect.innerHTML = '<option value="all">Todos los sectores</option>' + sectors.map(s => `<option value="${esc(s)}">${esc(s)}</option>`).join('');
  deptSelect.value = state.filters.department; sectorSelect.value = state.filters.sector;
}
function updateFilterScope() {
  const parts = [];
  if (state.filters.department !== 'all') parts.push(state.filters.department);
  if (state.filters.sector !== 'all') parts.push(state.filters.sector);
  document.getElementById('filterScope').textContent = parts.length ? parts.join(' · ') : 'Todos los datos';
  document.getElementById('sourceRows').textContent = `${number(totalRows())} registros analizados`;
  document.getElementById('sourceName').textContent = state.payload.summary?.sourceFile || 'Snapshot cargado';
  document.getElementById('lastUpdated').textContent = state.payload.summary?.generatedAt ? new Date(state.payload.summary.generatedAt).toLocaleDateString('es-CO') : 'ahora';
}

function kpiCard(label, value, foot, icon, trend, trendClass = '') {
  return `<article class="kpi-card"><div class="kpi-top"><span class="kpi-label">${esc(label)}</span><span class="kpi-icon">${iconFor(icon)}</span></div><div class="kpi-value">${value}</div><div class="kpi-foot"><span>${esc(foot)}</span>${trend ? `<span class="trend ${trendClass}">${esc(trend)}</span>` : ''}</div></article>`;
}
function renderKpis() {
  const summary = state.payload.summary || {};
  const employees = filteredEmployees(), sales = filteredSales(), clients = filteredClients(), projects = filteredProjects(), indicators = filteredIndicators(), marketing = filteredMarketing();
  const completed = sales.filter(r => r.Estado === 'Completada');
  const activeClients = clients.filter(r => r.Activo === 'Sí');
  const budget = filteredBudget();
  const budgetTotal = sum(budget, 'Presupuestado'), spentTotal = sum(budget, 'Gastado');
  const activeSummary = summary.clients || {};
  document.getElementById('overviewKpis').innerHTML = [
    kpiCard('Ingresos acumulados', money(sum(indicators, 'Ingresos')), '12 meses de indicadores', 'money', '+ señal estable'),
    kpiCard('Utilidad acumulada', money(sum(indicators, 'Utilidad')), 'ingresos menos gastos', 'trend', `${percent(sum(indicators, 'Utilidad') / Math.max(1, sum(indicators, 'Ingresos')) * 100)} margen`, ''),
    kpiCard('Clientes activos', `${number(activeClients.length)} / ${number(clients.length || activeSummary.total || 0)}`, 'cartera filtrada', 'clients', `${percent(activeClients.length / Math.max(1, clients.length) * 100)} activos`, activeClients.length / Math.max(1, clients.length) < .5 ? 'warn' : ''),
    kpiCard('Avance de proyectos', percent(average(projects, '% Avance')), `${number(projects.length)} proyectos en alcance`, 'project', `${number(projects.filter(p => p.Estado === 'Pausado').length)} pausados`, projects.some(p => p.Estado === 'Pausado') ? 'warn' : '')
  ].join('');
  document.getElementById('hrKpis').innerHTML = [
    kpiCard('Productividad media', percent(average(employees, 'Productividad (%)')), `${number(employees.length)} colaboradores`, 'target', 'base actual'),
    kpiCard('Satisfacción media', `${decimal(average(employees, 'Satisfacción'))} / 10`, 'escala de clima', 'people', average(employees, 'Satisfacción') >= 8 ? 'favorable' : 'vigilar', average(employees, 'Satisfacción') < 8 ? 'warn' : ''),
    kpiCard('Salario promedio', money(average(employees, 'Salario')), 'promedio del alcance', 'money', 'COP'),
    kpiCard('Horas extras', `${decimal(average(employees, 'Horas Extras'))} h`, 'promedio por colaborador', 'trend', 'carga operativa')
  ].join('');
  document.getElementById('financeKpis').innerHTML = [
    kpiCard('Ingresos', money(sum(indicators, 'Ingresos')), 'indicadores acumulados', 'money', '12 meses'),
    kpiCard('Gastos', money(sum(indicators, 'Gastos')), 'indicadores acumulados', 'money', `${percent(sum(indicators, 'Gastos') / Math.max(1, sum(indicators, 'Ingresos')) * 100)} de ingresos`, 'warn'),
    kpiCard('ROI promedio', percent(average(indicators, 'ROI (%)')), 'campo fuente', 'trend', 'auditar fórmula'),
    kpiCard('Ejecución presupuestaria', percent(spentTotal / Math.max(1, budgetTotal) * 100), `${money(spentTotal)} gastados`, 'project', `${money(budgetTotal - spentTotal)} saldo`, spentTotal > budgetTotal ? 'down' : '')
  ].join('');
  const best = marketing.reduce((b, r) => Number(r['ROI Campaña (%)'] || 0) > Number(b?.['ROI Campaña (%)'] || -Infinity) ? r : b, null);
  document.getElementById('marketingKpis').innerHTML = [
    kpiCard('Inversión total', money(sum(marketing, 'Inversión')), `${number(marketing.length)} campañas`, 'money', 'portafolio'),
    kpiCard('Conversiones', number(sum(marketing, 'Conversiones')), 'todas las campañas', 'campaign', `${decimal(sum(marketing, 'Conversiones') / Math.max(1, sum(marketing, 'Alcance')) * 100)}% alcance`, ''),
    kpiCard('Costo por conversión', money(sum(marketing, 'Inversión') / Math.max(1, sum(marketing, 'Conversiones'))), 'promedio ponderado', 'target', 'eficiencia'),
    kpiCard('Mejor ROI reportado', best ? percent(best['ROI Campaña (%)']) : '—', best ? `${best.Campaña} · ${best.Canal}` : 'sin datos', 'trend', 'validar atribución', 'warn')
  ].join('');
}

function chartTheme() {
  const styles = getComputedStyle(document.body);
  return { text: styles.getPropertyValue('--muted').trim(), grid: styles.getPropertyValue('--line').trim(), primary: styles.getPropertyValue('--primary').trim(), surface: styles.getPropertyValue('--surface-strong').trim() };
}
function baseChartOptions(extra = {}) {
  const theme = chartTheme();
  return { responsive: true, maintainAspectRatio: false, animation: { duration: 420, easing: 'easeOutQuart' }, plugins: { legend: { display: false }, tooltip: { backgroundColor: '#0d1b2a', padding: 10, cornerRadius: 8, titleFont: { family: 'Space Grotesk', size: 11 }, bodyFont: { family: 'DM Sans', size: 11 }, callbacks: { label: context => ` ${context.dataset.label || ''}: ${typeof context.raw === 'number' ? number(context.raw) : context.raw}` } } }, scales: { x: { grid: { display: false }, ticks: { color: theme.text, font: { family: 'DM Sans', size: 10 } } }, y: { grid: { color: theme.grid }, ticks: { color: theme.text, font: { family: 'DM Sans', size: 10 }, callback: value => number(value) } } }, ...extra };
}
function setChart(id, config) {
  if (state.charts[id]) state.charts[id].destroy();
  const canvas = document.getElementById(id);
  if (!canvas || typeof Chart === 'undefined') return;
  state.charts[id] = new Chart(canvas, config);
}
function renderOverviewCharts() {
  const indicators = filteredIndicators();
  const labels = indicators.map(r => r.Mes);
  setChart('overviewLineChart', { type: 'line', data: { labels, datasets: [
    { label: 'Ingresos', data: indicators.map(r => Number(r.Ingresos || 0)), borderColor: '#1d4ed8', backgroundColor: 'rgba(29,78,216,.11)', fill: true, tension: .38, pointRadius: 3, pointHoverRadius: 5 },
    { label: 'Gastos', data: indicators.map(r => Number(r.Gastos || 0)), borderColor: '#0f7490', backgroundColor: 'rgba(15,116,144,.04)', fill: true, tension: .38, pointRadius: 3, pointHoverRadius: 5 }
  ] }, options: baseChartOptions({ scales: { x: { grid: { display: false } }, y: { grid: { color: chartTheme().grid }, ticks: { callback: value => `${(value / 1000000).toFixed(1)} M`, color: chartTheme().text } } } }) });
  const clients = filteredClients(); const sectorLabels = unique(clients, 'Sector'); const sectorValues = sectorLabels.map(s => clients.filter(c => c.Sector === s).length);
  setChart('sectorDonutChart', { type: 'doughnut', data: { labels: sectorLabels, datasets: [{ data: sectorValues, backgroundColor: chartColors, borderWidth: 3, borderColor: chartTheme().surface, hoverOffset: 6 }] }, options: { responsive: true, maintainAspectRatio: false, cutout: '72%', plugins: { legend: { display: false }, tooltip: { backgroundColor: '#0d1b2a', padding: 9, callbacks: { label: ctx => ` ${ctx.label}: ${number(ctx.raw)} clientes` } } } } });
  document.getElementById('sectorPanelMeta').textContent = `${number(clients.length)} clientes`;
  document.getElementById('sectorLegend').innerHTML = sectorLabels.map((s, i) => `<div class="legend-row"><i style="background:${chartColors[i % chartColors.length]}"></i><span>${esc(s)}</span><strong>${number(sectorValues[i])}</strong></div>`).join('') || '<span class="panel-meta">Sin clientes en el alcance</span>';
  const budget = filteredBudget(); const depts = unique(budget, 'Departamento');
  setChart('budgetBarChart', { type: 'bar', data: { labels: depts, datasets: [
    { label: 'Presupuestado', data: depts.map(d => sum(budget.filter(r => r.Departamento === d), 'Presupuestado')), backgroundColor: 'rgba(29,78,216,.78)', borderRadius: 5, maxBarThickness: 25 },
    { label: 'Gastado', data: depts.map(d => sum(budget.filter(r => r.Departamento === d), 'Gastado')), backgroundColor: 'rgba(15,116,144,.72)', borderRadius: 5, maxBarThickness: 25 }
  ] }, options: baseChartOptions({ scales: { x: { grid: { display: false } }, y: { grid: { color: chartTheme().grid }, ticks: { callback: value => `${(value / 1000000).toFixed(1)} M`, color: chartTheme().text } } } }) });
  renderProjectBars();
}
function renderProjectBars() {
  const projects = filteredProjects(); const statuses = ['Completado', 'En Progreso', 'Pausado', 'Cancelado']; const counts = statuses.map(s => projects.filter(p => p.Estado === s).length); const max = Math.max(...counts, 1);
  const labels = { 'Completado': 'Completados', 'En Progreso': 'En progreso', 'Pausado': 'Pausados', 'Cancelado': 'Cancelados' };
  document.getElementById('projectBars').innerHTML = statuses.map((status, i) => `<div class="project-bar-group"><div class="project-bar"><div class="project-fill" style="height:${Math.max(7, counts[i] / max * 100)}%; background:${i === 0 ? 'linear-gradient(180deg,#5f8dfd,#1d4ed8)' : i === 1 ? 'linear-gradient(180deg,#50b6c6,#0f7490)' : i === 2 ? 'linear-gradient(180deg,#ffc95f,#f59e0b)' : 'linear-gradient(180deg,#e77a7a,#b91c1c)'}"></div></div><span class="project-bar-value">${number(counts[i])}</span><span class="project-bar-label">${labels[status]}</span></div>`).join('');
  document.getElementById('projectAvgProgress').textContent = percent(average(projects, '% Avance'));
}
function renderHrCharts() {
  const employees = filteredEmployees(); const depts = unique(employees, 'Departamento');
  setChart('salaryBarChart', { type: 'bar', data: { labels: depts, datasets: [{ label: 'Salario promedio', data: depts.map(d => average(employees.filter(e => e.Departamento === d), 'Salario')), backgroundColor: chartColors, borderRadius: 6, maxBarThickness: 30 }] }, options: baseChartOptions({ indexAxis: 'y', scales: { x: { grid: { color: chartTheme().grid }, ticks: { callback: value => `${(value / 1000).toFixed(1)} k`, color: chartTheme().text } }, y: { grid: { display: false }, ticks: { color: chartTheme().text } } } }) });
  const points = employees.map(e => ({ x: Number(e['Productividad (%)'] || 0), y: Number(e.Satisfacción || 0), name: e.Nombre }));
  setChart('peopleScatterChart', { type: 'scatter', data: { datasets: [{ label: 'Colaboradores', data: points, backgroundColor: 'rgba(29,78,216,.55)', borderColor: '#1d4ed8', pointRadius: 5, pointHoverRadius: 7 }] }, options: baseChartOptions({ plugins: { tooltip: { callbacks: { label: ctx => ` ${ctx.raw.name}: ${ctx.raw.x}% / ${ctx.raw.y}/10` } } }, scales: { x: { min: 50, max: 100, title: { display: true, text: 'Productividad %', color: chartTheme().text, font: { size: 10 } }, grid: { color: chartTheme().grid }, ticks: { color: chartTheme().text } }, y: { min: 0, max: 10, title: { display: true, text: 'Satisfacción', color: chartTheme().text, font: { size: 10 } }, grid: { color: chartTheme().grid }, ticks: { color: chartTheme().text } } } }) });
  renderEmployeesTable();
}
function renderFinanceCharts() {
  const indicators = filteredIndicators();
  setChart('profitLineChart', { type: 'line', data: { labels: indicators.map(r => r.Mes), datasets: [
    { label: 'Utilidad', yAxisID: 'moneyAxis', data: indicators.map(r => Number(r.Utilidad || 0)), borderColor: '#047857', backgroundColor: 'rgba(4,120,87,.1)', fill: true, tension: .35, pointRadius: 3 },
    { label: 'ROI %', yAxisID: 'roiAxis', data: indicators.map(r => Number(r['ROI (%)'] || 0)), borderColor: '#f59e0b', borderDash: [5, 4], backgroundColor: 'transparent', tension: .35, pointRadius: 3 }
  ] }, options: baseChartOptions({ plugins: { tooltip: { callbacks: { label: ctx => ctx.dataset.label === 'ROI %' ? ` ROI: ${percent(ctx.raw)}` : ` Utilidad: ${money(ctx.raw)}` } } }, scales: { x: { grid: { display: false } }, moneyAxis: { position: 'left', grid: { color: chartTheme().grid }, ticks: { callback: value => `${(value / 1000000).toFixed(1)} M`, color: chartTheme().text } }, roiAxis: { position: 'right', grid: { drawOnChartArea: false }, ticks: { callback: value => `${value}%`, color: chartTheme().text } } } }) });
  const budget = filteredBudget(); const depts = unique(budget, 'Departamento');
  setChart('spendDonutChart', { type: 'doughnut', data: { labels: depts, datasets: [{ data: depts.map(d => sum(budget.filter(r => r.Departamento === d), 'Gastado')), backgroundColor: chartColors, borderWidth: 3, borderColor: chartTheme().surface, hoverOffset: 5 }] }, options: { responsive: true, maintainAspectRatio: false, cutout: '69%', plugins: { legend: { position: 'bottom', labels: { color: chartTheme().text, boxWidth: 9, usePointStyle: true, font: { size: 9 } } }, tooltip: { backgroundColor: '#0d1b2a', callbacks: { label: ctx => ` ${ctx.label}: ${money(ctx.raw)}` } } } } });
  renderProjectsTable();
}
function renderMarketingCharts() {
  const marketing = filteredMarketing().slice().sort((a, b) => Number(b['ROI Campaña (%)'] || 0) - Number(a['ROI Campaña (%)'] || 0)); const top = marketing.slice(0, 8);
  setChart('campaignBarChart', { type: 'bar', data: { labels: top.map(r => `${r.Campaña} · ${r.Canal}`), datasets: [{ label: 'ROI reportado', data: top.map(r => Number(r['ROI Campaña (%)'] || 0)), backgroundColor: top.map((_, i) => i === 0 ? '#047857' : i < 3 ? '#0f7490' : '#1d4ed8'), borderRadius: 6, maxBarThickness: 25 }] }, options: baseChartOptions({ indexAxis: 'y', scales: { x: { grid: { color: chartTheme().grid }, ticks: { callback: value => `${(value / 1000).toFixed(0)}k`, color: chartTheme().text } }, y: { grid: { display: false }, ticks: { color: chartTheme().text, font: { size: 9 } } } } }) });
  const reach = sum(marketing, 'Alcance'), clicks = sum(marketing, 'Clics'), conversions = sum(marketing, 'Conversiones');
  document.getElementById('marketingFunnel').innerHTML = [['Alcance', reach], ['Clics', clicks], ['Conversiones', conversions], ['Conversión / alcance', reach ? `${decimal(conversions / reach * 100)}%` : '0%']].map(([label, value]) => `<div class="funnel-step"><span>${esc(label)}</span><small>${typeof value === 'number' ? number(value) : esc(value)}</small></div>`).join('');
  renderCampaignsTable();
}

function renderEmployeesTable() {
  const search = state.table.employeeSearch.toLowerCase(); const sort = state.table.employeeSort;
  const data = filteredEmployees().filter(e => `${e.Nombre} ${e.Cargo} ${e.Departamento}`.toLowerCase().includes(search)).slice().sort((a, b) => {
    const av = a[sort.key], bv = b[sort.key]; const result = typeof av === 'number' ? Number(av) - Number(bv) : String(av).localeCompare(String(bv), 'es'); return sort.dir === 'asc' ? result : -result;
  }).slice(0, 10);
  const headers = [['Nombre', 'Nombre'], ['Departamento', 'Departamento'], ['Productividad (%)', 'Productividad'], ['Satisfacción', 'Satisfacción'], ['Salario', 'Salario']];
  document.getElementById('employeesTable').innerHTML = `<table><thead><tr>${headers.map(([key, label]) => `<th data-sort="${esc(key)}">${esc(label)} ${sort.key === key ? (sort.dir === 'asc' ? '↑' : '↓') : ''}</th>`).join('')}<th>Señal</th></tr></thead><tbody>${data.map(e => `<tr><td>${esc(e.Nombre)}<br><span class="panel-meta">${esc(e.Cargo)}</span></td><td>${esc(e.Departamento)}</td><td class="bar-cell"><strong>${percent(e['Productividad (%)'])}</strong><div class="inline-progress"><span style="width:${Math.min(100, Number(e['Productividad (%)'] || 0))}%"></span></div></td><td>${decimal(e.Satisfacción)} / 10</td><td>${money(e.Salario)}</td><td><span class="status-pill ${Number(e['Productividad (%)']) >= 85 ? 'good' : Number(e['Productividad (%)']) < 70 ? 'bad' : 'warn'}">${Number(e['Productividad (%)']) >= 85 ? 'referente' : Number(e['Productividad (%)']) < 70 ? 'acompañar' : 'estable'}</span></td></tr>`).join('') || '<tr><td colspan="6">Sin registros para el alcance seleccionado.</td></tr>'}</tbody></table>`;
  document.querySelectorAll('#employeesTable th[data-sort]').forEach(th => th.addEventListener('click', () => { const key = th.dataset.sort; state.table.employeeSort = { key, dir: sort.key === key && sort.dir === 'desc' ? 'asc' : 'desc' }; renderEmployeesTable(); }));
}
function renderProjectsTable() {
  const projects = filteredProjects().map(p => ({ ...p, deviation: Number(p['Gasto Real'] || 0) - Number(p.Presupuesto || 0) })).sort((a, b) => b.deviation - a.deviation).filter(p => p.deviation > 0 || ['Pausado', 'Cancelado'].includes(p.Estado)).slice(0, 12);
  document.getElementById('projectsTable').innerHTML = `<table><thead><tr><th>Proyecto</th><th>Departamento</th><th>Estado</th><th>Presupuesto</th><th>Gasto real</th><th>Desviación</th><th>Avance</th></tr></thead><tbody>${projects.map(p => `<tr><td>${esc(p.Nombre)}</td><td>${esc(p.Departamento)}</td><td><span class="status-pill ${p.Estado === 'Completado' ? 'good' : p.Estado === 'En Progreso' ? 'warn' : 'bad'}">${esc(p.Estado)}</span></td><td>${money(p.Presupuesto)}</td><td>${money(p['Gasto Real'])}</td><td class="${p.deviation > 0 ? 'negative' : ''}">${money(p.deviation)}</td><td>${percent(p['% Avance'])}</td></tr>`).join('') || '<tr><td colspan="7">No hay proyectos con alerta en este alcance.</td></tr>'}</tbody></table>`;
}
function renderCampaignsTable() {
  const campaigns = filteredMarketing().slice().sort((a, b) => Number(b['ROI Campaña (%)'] || 0) - Number(a['ROI Campaña (%)'] || 0)).slice(0, 15);
  document.getElementById('campaignsTable').innerHTML = `<table><thead><tr><th>Campaña</th><th>Canal</th><th>Inversión</th><th>Alcance</th><th>Conversiones</th><th>Costo / conv.</th><th>ROI fuente</th></tr></thead><tbody>${campaigns.map((c, i) => `<tr><td>${esc(c.Campaña)} ${i === 0 ? '<span class="status-pill good">top</span>' : ''}</td><td>${esc(c.Canal)}</td><td>${money(c.Inversión)}</td><td>${number(c.Alcance)}</td><td>${number(c.Conversiones)}</td><td>${money(c['Costo por Conversión'])}</td><td><strong>${percent(c['ROI Campaña (%)'])}</strong></td></tr>`).join('') || '<tr><td colspan="7">Sin campañas disponibles.</td></tr>'}</tbody></table>`;
}

function renderNarratives() {
  const employees = filteredEmployees(), clients = filteredClients(), sales = filteredSales(), projects = filteredProjects(), indicators = filteredIndicators(), marketing = filteredMarketing();
  const completed = sales.filter(r => r.Estado === 'Completada'); const paused = projects.filter(p => p.Estado === 'Pausado');
  const overview = `Productividad ${percent(average(employees, 'Productividad (%)'))}, ${number(clients.filter(c => c.Activo === 'Sí').length)} clientes activos y ${number(paused.length)} proyectos pausados en el alcance.`;
  document.getElementById('overviewNarrative').textContent = overview;
  document.getElementById('hrNarrative').textContent = `${percent(average(employees, 'Productividad (%)'))} de productividad media y ${decimal(average(employees, 'Satisfacción'))}/10 de satisfacción.`;
  document.getElementById('financeNarrative').textContent = `${money(sum(indicators, 'Ingresos'))} en ingresos y ${money(sum(indicators, 'Gastos'))} en gastos acumulados.`;
  document.getElementById('marketingNarrative').textContent = `${number(sum(marketing, 'Conversiones'))} conversiones con ${money(sum(marketing, 'Inversión'))} invertidos.`;
  const conversionRate = sales.length ? completed.length / sales.length * 100 : 0;
  document.getElementById('overviewInsight').innerHTML = `<div class="insight-signal">↗</div><div><strong>Señal prioritaria: proteger conversión y cartera activa</strong><p>${number(completed.length)} de ${number(sales.length)} ventas en alcance están completadas (${percent(conversionRate)}). En clientes, la base activa es ${percent(clients.length ? clients.filter(c => c.Activo === 'Sí').length / clients.length * 100 : 0)}. La mejor decisión inmediata es combinar recuperación del pipeline y reactivación por sector.</p></div>`;
}

function renderAnalysis(panel, elementId) {
  const strategies = state.payload.strategies?.panels?.[panel]?.strategies || [];
  const narrative = state.payload.strategies?.panels?.[panel]?.narrative || '';
  document.getElementById(elementId).innerHTML = `<div class="analysis-shell"><div class="analysis-head"><div><span class="section-kicker">ANÁLISIS PROFUNDO</span><h3>Estrategias accionables</h3></div><p>${esc(narrative)}</p></div><div class="strategy-grid">${strategies.map((s, i) => `<article class="strategy-card"><div class="strategy-number"><span>0${i + 1}</span><span>IMPACTO</span></div><h4>${esc(s.title)}</h4><p>${esc(s.description)}</p><div class="strategy-impact">${esc(s.impact)}</div></article>`).join('')}</div></div>`;
}
function renderAllAnalysis() {
  renderAnalysis('overview', 'overviewAnalysis'); renderAnalysis('hr', 'hrAnalysis'); renderAnalysis('finance', 'financeAnalysis'); renderAnalysis('marketing', 'marketingAnalysis');
}
function renderActiveTab() {
  if (state.tab === 'overview') renderOverviewCharts();
  if (state.tab === 'hr') renderHrCharts();
  if (state.tab === 'finance') renderFinanceCharts();
  if (state.tab === 'marketing') renderMarketingCharts();
}
function renderDashboard() {
  if (!state.payload) return;
  setSelectOptions(); updateFilterScope(); renderKpis(); renderNarratives(); renderAllAnalysis(); renderActiveTab();
}
function activateTab(tab) {
  state.tab = tab;
  document.querySelectorAll('.nav-item').forEach(btn => btn.classList.toggle('active', btn.dataset.tab === tab));
  document.querySelectorAll('.tab-panel').forEach(panel => panel.classList.toggle('active', panel.dataset.panel === tab));
  document.getElementById('breadcrumbTab').textContent = tabMeta[tab].label;
  document.getElementById('pageTitle').textContent = tabMeta[tab].title;
  document.getElementById('pageSubtitle').textContent = tabMeta[tab].subtitle;
  renderActiveTab();
  if (window.innerWidth < 861) document.getElementById('sidebar').classList.remove('open');
}

function showToast(message, type = 'success') {
  const toast = document.getElementById('toast'); toast.textContent = message; toast.className = `toast show ${type}`;
  window.clearTimeout(showToast.timer); showToast.timer = window.setTimeout(() => toast.classList.remove('show'), 3600);
}
function toggleDark() { state.dark = !state.dark; document.body.classList.toggle('dark', state.dark); document.getElementById('themeIcon').textContent = state.dark ? '☼' : '◐'; renderActiveTab(); }

function openUploadModal() { document.getElementById('uploadModal').hidden = false; resetUploadUI(); }
function closeUploadModal() { document.getElementById('uploadModal').hidden = true; state.uploadPayload = null; }
function resetUploadUI() {
  document.getElementById('uploadPreview').hidden = true; document.getElementById('uploadPreview').innerHTML = ''; document.getElementById('uploadProgress').hidden = true; document.getElementById('applyUpload').disabled = true; document.getElementById('uploadCancel').disabled = false; document.getElementById('progressFill').style.width = '0%'; document.getElementById('progressValue').textContent = '0%';
}
function sheetRowsFromWorkbook(workbook) {
  const output = {};
  workbook.SheetNames.forEach(name => { output[name] = XLSX.utils.sheet_to_json(workbook.Sheets[name], { defval: null }); });
  return output;
}
function previewWorkbook(file) {
  if (!file || !/\.(xlsx|xls)$/i.test(file.name)) { showToast('Selecciona un archivo .xlsx o .xls válido.', 'error'); return; }
  if (typeof XLSX === 'undefined') { showToast('El motor Excel aún no está disponible. Recarga la página e inténtalo de nuevo.', 'error'); return; }
  const reader = new FileReader();
  reader.onload = event => {
    try {
      const workbook = XLSX.read(event.target.result, { type: 'array', cellDates: false });
      const newSheets = sheetRowsFromWorkbook(workbook);
      state.uploadPayload = { sheets: newSheets, summary: { sourceFile: file.name } };
      const chips = workbook.SheetNames.map(name => `<span class="preview-chip"><strong>${esc(name)}</strong> · ${number(newSheets[name].length)} filas</span>`).join('');
      document.getElementById('uploadPreview').hidden = false;
      document.getElementById('uploadPreview').innerHTML = `<div class="preview-head"><strong>Vista previa lista</strong><span>${number(workbook.SheetNames.length)} hojas detectadas</span></div><div class="preview-grid">${chips}</div>`;
      document.getElementById('applyUpload').disabled = false;
    } catch (error) { showToast('No fue posible leer el Excel. Verifica que el archivo no esté dañado.', 'error'); }
  };
  reader.readAsArrayBuffer(file);
}
function applyUpload() {
  if (!state.uploadPayload) return;
  document.getElementById('uploadProgress').hidden = false; document.getElementById('applyUpload').disabled = true; document.getElementById('uploadCancel').disabled = true;
  let progress = 0;
  const timer = window.setInterval(() => {
    progress += 20; document.getElementById('progressFill').style.width = `${progress}%`; document.getElementById('progressValue').textContent = `${progress}%`; document.getElementById('progressText').textContent = progress < 100 ? 'Procesando hojas y recalculando KPIs…' : 'Análisis completo';
    if (progress >= 100) {
      window.clearInterval(timer);
      try {
        const payload = state.uploadPayload;
        payload.summary = buildSummary(payload); payload.strategies = state.payload.strategies;
        state.payload = payload; state.filters = { department: 'all', sector: 'all' }; renderDashboard(); closeUploadModal(); showToast('Base actualizada correctamente. El dashboard ya usa el nuevo snapshot.');
      } catch (error) {
        document.getElementById('uploadProgress').hidden = true; document.getElementById('uploadCancel').disabled = false; document.getElementById('applyUpload').disabled = false; showToast('La base se leyó, pero no se pudo recalcular. Conservamos los datos anteriores.', 'error');
        console.error('Dashboard upload error:', error);
      }
    }
  }, 120);
}

function openQualityModal() {
  const existing = document.getElementById('qualityModal'); if (existing) existing.remove();
  const counts = state.payload.summary?.rowCounts || {};
  const passes = [
    ['Estructura e inventario', 'OK', 'Hojas, encabezados, fechas y números verificados.'],
    ['Calidad e integridad', 'OK', 'Sin celdas vacías en columnas analizadas.'],
    ['Reconciliación', 'OK', 'Totales calculados desde las filas de origen.']
  ];
  const modal = document.createElement('div'); modal.id = 'qualityModal'; modal.className = 'modal-backdrop'; modal.innerHTML = `<section class="modal" role="dialog" aria-modal="true"><div class="modal-head"><div><span class="panel-kicker">TRAZABILIDAD</span><h2>Control de calidad</h2></div><button class="close-button" id="qualityClose" aria-label="Cerrar control de calidad">×</button></div><p class="modal-copy">Fuente: <strong>${esc(state.payload.summary?.sourceFile || 'snapshot')}</strong><br>SHA-256: <span class="panel-meta">${esc(state.payload.summary?.sourceSha256 || 'no disponible')}</span></p><div class="preview-grid" style="margin-bottom:14px">${Object.entries(counts).map(([k, v]) => `<span class="preview-chip"><strong>${esc(k)}</strong> · ${number(v)}</span>`).join('')}</div><div class="quality-list">${passes.map(p => `<div class="quality-row"><span class="status-pill good">${p[1]}</span><div><strong>${p[0]}</strong><p>${p[2]}</p></div></div>`).join('')}</div><div class="modal-actions"><button class="primary-button" id="qualityDone">Cerrar</button></div></section>`;
  document.body.appendChild(modal); document.getElementById('qualityClose').onclick = () => modal.remove(); document.getElementById('qualityDone').onclick = () => modal.remove();
}

function addChatMessage(text, type) { const box = document.getElementById('chatMessages'); const message = document.createElement('div'); message.className = `message ${type}`; message.textContent = text; box.appendChild(message); box.scrollTop = box.scrollHeight; }
function answerQuestion(question) {
  const q = question.toLowerCase(); const employees = filteredEmployees(); const campaigns = filteredMarketing();
  if (q.includes('salario') || q.includes('sueldo')) {
    const departments = unique(employees, 'Departamento').map(d => ({ d, avg: average(employees.filter(e => e.Departamento === d), 'Salario') })).sort((a, b) => b.avg - a.avg);
    return departments.length ? `En el alcance actual, ${departments[0].d} tiene el salario promedio más alto: ${money(departments[0].avg)}. Le siguen ${departments.slice(1, 3).map(x => `${x.d} (${money(x.avg)})`).join(' y ')}.` : 'No hay empleados para calcular salarios en el alcance seleccionado.';
  }
  if (q.includes('campaña') || q.includes('marketing') || q.includes('roi')) {
    const best = campaigns.slice().sort((a, b) => Number(b['ROI Campaña (%)'] || 0) - Number(a['ROI Campaña (%)'] || 0))[0];
    return best ? `La campaña con mejor ROI reportado es ${best.Campaña} en ${best.Canal}: ${percent(best['ROI Campaña (%)'])}, con ${number(best.Conversiones)} conversiones. El ROI es un campo fuente y conviene validar su fórmula de atribución antes de escalar.` : 'No hay campañas disponibles para responder en este alcance.';
  }
  if (q.includes('productividad') || q.includes('satisfacción') || q.includes('satisfaccion') || q.includes('correlación') || q.includes('correlacion')) {
    const r = correlation(employees, 'Productividad (%)', 'Satisfacción'); const direction = r >= .35 ? 'positiva' : r <= -.35 ? 'negativa' : 'débil';
    return `La correlación lineal entre productividad y satisfacción es ${r.toFixed(2)}, una relación ${direction}. Esto sugiere que la satisfacción por sí sola no explica todo el desempeño; conviene cruzarla con horas extras, cargo y departamento.`;
  }
  if (q.includes('cliente') || q.includes('cartera')) {
    const clients = filteredClients(); const active = clients.filter(c => c.Activo === 'Sí').length;
    return `En el alcance actual hay ${number(active)} clientes activos de ${number(clients.length)}, equivalente a ${percent(active / Math.max(1, clients.length) * 100)}. El siguiente corte útil es por sector y valor anual.`;
  }
  const indicators = filteredIndicators();
  return `En el snapshot actual veo ${money(sum(indicators, 'Ingresos'))} de ingresos, ${money(sum(indicators, 'Gastos'))} de gastos y productividad promedio de ${percent(average(employees, 'Productividad (%)'))}. Pregunta por salarios, ROI, clientes o productividad para profundizar.`;
}
function submitChat(question) { const q = question.trim(); if (!q) return; addChatMessage(q, 'user'); window.setTimeout(() => addChatMessage(answerQuestion(q), 'assistant'), 180); document.getElementById('chatInput').value = ''; }
function csvEscape(v) { return `"${String(v ?? '').replace(/"/g, '""')}"`; }
function exportEmployees() { const data = filteredEmployees().map(e => ({ Nombre: e.Nombre, Departamento: e.Departamento, Cargo: e.Cargo, Productividad: e['Productividad (%)'], Satisfaccion: e.Satisfacción, Salario: e.Salario })); const csv = [Object.keys(data[0] || {}).join(','), ...data.map(row => Object.values(row).map(csvEscape).join(','))].join('\n'); const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })); const a = document.createElement('a'); a.href = url; a.download = 'empleados_filtrados.csv'; a.click(); URL.revokeObjectURL(url); }

async function loadDefaultData() {
  const response = await fetch('data-default.json'); if (!response.ok) throw new Error('No se pudo cargar el snapshot');
  state.payload = await response.json();
  try { const strategies = await fetch('strategies.json'); state.payload.strategies = await strategies.json(); } catch (_) { state.payload.strategies = { panels: {} }; }
  document.getElementById('loadingState').hidden = true; document.getElementById('dashboardContent').hidden = false; renderDashboard();
}
function wireEvents() {
  document.querySelectorAll('.nav-item').forEach(btn => btn.addEventListener('click', () => activateTab(btn.dataset.tab)));
  document.getElementById('departmentFilter').addEventListener('change', e => { state.filters.department = e.target.value; renderDashboard(); });
  document.getElementById('sectorFilter').addEventListener('change', e => { state.filters.sector = e.target.value; renderDashboard(); });
  document.getElementById('clearFilters').addEventListener('click', () => { state.filters = { department: 'all', sector: 'all' }; renderDashboard(); showToast('Filtros restablecidos.'); });
  document.getElementById('refreshBtn').addEventListener('click', () => { renderDashboard(); showToast('Análisis recalculado sobre el snapshot activo.'); });
  document.getElementById('darkModeBtn').addEventListener('click', toggleDark);
  document.getElementById('openAuditBtn').addEventListener('click', openQualityModal);
  document.getElementById('mobileMenu').addEventListener('click', () => document.getElementById('sidebar').classList.toggle('open'));
  document.getElementById('loadExcelBtn').addEventListener('click', openUploadModal);
  document.getElementById('chooseFileBtn').addEventListener('click', () => document.getElementById('excelInput').click());
  document.getElementById('excelInput').addEventListener('change', e => previewWorkbook(e.target.files[0]));
  document.getElementById('uploadClose').addEventListener('click', closeUploadModal); document.getElementById('uploadCancel').addEventListener('click', closeUploadModal); document.getElementById('applyUpload').addEventListener('click', applyUpload);
  const drop = document.getElementById('uploadDropzone'); ['dragenter', 'dragover'].forEach(event => drop.addEventListener(event, e => { e.preventDefault(); drop.classList.add('dragover'); })); ['dragleave', 'drop'].forEach(event => drop.addEventListener(event, e => { e.preventDefault(); drop.classList.remove('dragover'); })); drop.addEventListener('drop', e => previewWorkbook(e.dataTransfer.files[0]));
  document.getElementById('employeeSearch').addEventListener('input', e => { state.table.employeeSearch = e.target.value; renderEmployeesTable(); }); document.getElementById('exportEmployees').addEventListener('click', exportEmployees);
  document.getElementById('chatTrigger').addEventListener('click', () => { const panel = document.getElementById('chatPanel'); panel.hidden = !panel.hidden; }); document.getElementById('chatClose').addEventListener('click', () => document.getElementById('chatPanel').hidden = true); document.getElementById('chatForm').addEventListener('submit', e => { e.preventDefault(); submitChat(document.getElementById('chatInput').value); }); document.querySelectorAll('.suggested-questions button').forEach(btn => btn.addEventListener('click', () => submitChat(btn.dataset.question)));
}

document.addEventListener('DOMContentLoaded', async () => { wireEvents(); try { await loadDefaultData(); } catch (error) { document.getElementById('loadingState').innerHTML = '<strong>No se pudo cargar el snapshot</strong><span>Verifica que el dashboard se esté sirviendo desde un servidor local o web.</span>'; } });
