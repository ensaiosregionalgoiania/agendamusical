        const firebaseConfig = {
            apiKey: "AIzaSyDbs_UqBP8Ny3-bfjSjCC3KgH0SqrT6Xx0",
            authDomain: "agendamusical.firebaseapp.com",
            projectId: "agendamusical",
            storageBucket: "agendamusical.firebasestorage.app",
            messagingSenderId: "520688333374",
            appId: "1:520688333374:web:0d1e8b4623519ec568d76f",
            measurementId: "G-CZ90WP8FZC"
        };

        if (!firebase.apps.length) firebase.initializeApp(firebaseConfig);
        const auth = firebase.auth();
        const db = firebase.firestore();

        const agendaApp = document.getElementById('agendaApp');

        // ================= AGENDA =================
const feriadosMunicipaisRef = db.collection("feriadomunicipal");
const ensaiosRegionaisRef  = db.collection("ensaioregional");
const ensaiosLocaisRef     = db.collection("ensaiolocal");
const igrejasRef           = db.collection("igreja");
const horasRef             = db.collection("hora");
const reunioesRef          = db.collection("reuniao");
const tiposReuniaoRef      = db.collection("tiporeuniao");
const reuniaoPublicoAlvoRef = db.collection("reuniaopublicoalvo");
const publicoAlvoRef        = db.collection("publicoalvo");
const cidadesRef            = db.collection("cidade");
const funcoesRef            = db.collection("funcao");
const usuarioFuncaoRef      = db.collection("usuariofuncao");
const usuariosRef           = db.collection("usuario");
const setoresRef            = db.collection("setor");

// ===== Cache de cidades: { id: cid_nome } =====
let CIDADES_CACHE = {};

async function carregarCidadesCache() {
  try {
    const snap = await cidadesRef.get();
    CIDADES_CACHE = {};
    snap.forEach(d => {
      const c = d.data();
      CIDADES_CACHE[d.id] = c.cid_nome || "";
      // vínculo igreja.igr_cid_id = cidade.cidade_id
      if (c.cidade_id !== undefined) CIDADES_CACHE[c.cidade_id] = c.cid_nome || "";
    });
  } catch (err) {
    console.error('Erro ao carregar cidades:', err);
    CIDADES_CACHE = {};
  }
}

const SECAO = document.body.dataset.secao;

// ===== Constantes do calendário =====
const MESES = ['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
const DIAS_SEMANA = ['DOM','SEG','TER','QUA','QUI','SEX','SÁB'];
const NOMES_DIAS_SEMANA = ['domingo','segunda-feira','terça-feira','quarta-feira','quinta-feira','sexta-feira','sábado'];
const NOMES_MESES_CAP = ['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];
const MESES_ABREV = ['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
const ANO = 2027;

// ===== Cálculo da Páscoa (algoritmo de Gauss) =====
function calcularPascoa(ano) {
  const a = ano % 19;
  const b = Math.floor(ano / 100);
  const c = ano % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31);
  const dia = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(ano, mes - 1, dia);
}

function somarDias(data, dias) {
  const d = new Date(data);
  d.setDate(d.getDate() + dias);
  return d;
}

// ===== Feriados nacionais fixos =====
const FERIADOS_NACIONAIS_FIXOS = [
  { mes: 1,  dia: 1,  nome: 'Confraternização Universal' },
  { mes: 4,  dia: 21, nome: 'Tiradentes' },
  { mes: 5,  dia: 1,  nome: 'Dia do Trabalho' },
  { mes: 9,  dia: 7,  nome: 'Independência do Brasil' },
  { mes: 10, dia: 12, nome: 'Nossa Senhora Aparecida' },
  { mes: 11, dia: 2,  nome: 'Finados' },
  { mes: 11, dia: 15, nome: 'Proclamação da República' },
  { mes: 11, dia: 20, nome: 'Dia da Consciência Negra' },
  { mes: 12, dia: 25, nome: 'Natal' }
];

const PONTOS_FACULTATIVOS_MANUAIS = [];

// ===== Feriados municipais/estaduais =====
let FERIADOS_MUNICIPAIS = [];

async function carregarFeriadosMunicipais() {
  try {
    const snap = await feriadosMunicipaisRef.get();
    FERIADOS_MUNICIPAIS = [];
    snap.forEach(d => {
      const f = d.data();
      if (!f.fermun_data || !f.fermun_descricao) return;
      const partes = String(f.fermun_data).split('/');
      if (partes.length !== 2) return;
      const dia = Number(partes[0]);
      const mes = Number(partes[1]);
      if (!dia || !mes) return;
      FERIADOS_MUNICIPAIS.push({ mes, dia, nome: f.fermun_descricao, tipo: 'municipal' });
    });
  } catch (err) {
    console.error('Erro ao carregar feriados municipais:', err);
    FERIADOS_MUNICIPAIS = [];
  }
}

// ===== Parser de data genérico =====
function parseDataGenerica(str) {
  const s = String(str || '').trim();
  let partes = s.split('/');
  if (partes.length === 3) {
    const dia = Number(partes[0]);
    const mes = Number(partes[1]);
    const ano = Number(partes[2]);
    if (dia && mes && ano) return { dia, mes, ano };
  }
  partes = s.split('-');
  if (partes.length === 3) {
    const ano = Number(partes[0]);
    const mes = Number(partes[1]);
    const dia = Number(partes[2]);
    if (dia && mes && ano) return { dia, mes, ano };
  }
  return null;
}

function formatarDataBR(str) {
  const s = String(str || '').trim();
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(s)) return s;
  const p = s.split('-');
  if (p.length === 3) return `${p[2]}/${p[1]}/${p[0]}`;
  return s;
}

function escapeHtml(s) {
  return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

// ===== Ensaios regionais (calendário) =====
let ENSAIOS_REGIONAIS_CALENDARIO = {};

async function carregarEnsaiosRegionaisCalendario() {
  try {
    const igrejasSnap = await igrejasRef.get();
    const igrejasCache = {};
    igrejasSnap.forEach(d => {
      const ig = d.data();
      igrejasCache[d.id] = {
        nome: ig.igr_nome || ig.igreja_nome || ig.ig_nome || ig.nome || d.id,
        cidadeId: ig.igr_cid_id || "",
        cidade: CIDADES_CACHE[ig.igr_cid_id] || "",
        localizacao: ig.igr_localizacao || ""
      };
    });

    const snap = await ensaiosRegionaisRef.get();
    ENSAIOS_REGIONAIS_CALENDARIO = {};

    snap.forEach(d => {
      const e = d.data();
      const parsed = parseDataGenerica(e.ensreg_data);
      if (!parsed) return;
      if (parsed.ano !== ANO) return;
      const chave = `${parsed.mes}-${parsed.dia}`;
      const igreja = igrejasCache[e.ensreg_igreja_id] || { nome: "(igreja não encontrada)", cidade: "", localizacao: "" };
      if (!ENSAIOS_REGIONAIS_CALENDARIO[chave]) ENSAIOS_REGIONAIS_CALENDARIO[chave] = [];
      ENSAIOS_REGIONAIS_CALENDARIO[chave].push({
        hora: e.ensreg_hora || "",
        igreja: igreja.nome,
        cidade: igreja.cidade,
        localizacao: igreja.localizacao
      });
    });

    Object.values(ENSAIOS_REGIONAIS_CALENDARIO).forEach(lista => {
      lista.sort((a, b) => String(a.hora).localeCompare(String(b.hora)));
    });
  } catch (err) {
    console.error('Erro ao carregar ensaios regionais:', err);
    ENSAIOS_REGIONAIS_CALENDARIO = {};
  }
}

// ===== Ensaios locais (calendário) =====
let ENSAIOS_LOCAIS_CALENDARIO = {};

function mesesPorPeriodicidade(periodicidade) {
  switch (String(periodicidade || '').toUpperCase()) {
    case 'T':   return [1,2,3,4,5,6,7,8,9,10,11,12];
    case 'I':   return [1,3,5,7,9,11];
    case 'P':   return [2,4,6,8,10,12];
    case '3M1': return [1,4,7,10];
    case '3M2': return [2,5,8,11];
    case '3M3': return [3,6,9,12];
    default:    return [];
  }
}

function diasNoMes(ano, mes) { return new Date(ano, mes, 0).getDate(); }

function calcularDiaDoMes(ano, mes, diaSemana, semana) {
  const primeiro = new Date(ano, mes - 1, 1);
  const primeiroDiaSemana = primeiro.getDay();
  const offset = (diaSemana - primeiroDiaSemana + 7) % 7;
  const diaBase = 1 + offset;
  if (semana === 1) return diaBase <= diasNoMes(ano, mes) ? diaBase : null;
  if (semana >= 2 && semana <= 4) {
    const dia = diaBase + (semana - 1) * 7;
    return dia <= diasNoMes(ano, mes) ? dia : null;
  }
  if (semana === 5) {
    const dia5 = diaBase + 4 * 7;
    if (dia5 <= diasNoMes(ano, mes)) return dia5;
    const dia4 = diaBase + 3 * 7;
    return dia4 <= diasNoMes(ano, mes) ? dia4 : null;
  }
  return null;
}

async function carregarEnsaiosLocaisCalendario() {
  try {
    const igrejasSnap = await igrejasRef.get();
    const igrejasCache = {};
    igrejasSnap.forEach(d => {
      const ig = d.data();
      igrejasCache[d.id] = {
        nome: ig.igr_nome || ig.igreja_nome || ig.ig_nome || ig.nome || d.id,
        cidadeId: ig.igr_cid_id || "",
        cidade: CIDADES_CACHE[ig.igr_cid_id] || "",
        localizacao: ig.igr_localizacao || ""
      };
    });

    const horasSnap = await horasRef.get();
    const horasCache = {};
    horasSnap.forEach(d => {
      const h = d.data();
      horasCache[d.id] = h.hor_hora || "";
    });

    const snap = await ensaiosLocaisRef.get();
    ENSAIOS_LOCAIS_CALENDARIO = {};

    snap.forEach(d => {
      const e = d.data();
      const diaSemana = Number(e.ensloc_dia_semana);
      const semana = Number(e.ensloc_semana);
      const periodicidade = e.ensloc_periodicidade;
      if (isNaN(diaSemana) || diaSemana < 0 || diaSemana > 6) return;
      if (isNaN(semana) || semana < 1 || semana > 5) return;
      const meses = mesesPorPeriodicidade(periodicidade);
      if (!meses.length) return;

      const hora = horasCache[e.ensloc_hora] || "";
      const igreja = igrejasCache[e.ensloc_igreja_id] || { nome: "(local não encontrado)", cidade: "", localizacao: "" };

      meses.forEach(mes => {
        const dia = calcularDiaDoMes(ANO, mes, diaSemana, semana);
        if (!dia) return;
        const chave = `${mes}-${dia}`;
        if (!ENSAIOS_LOCAIS_CALENDARIO[chave]) ENSAIOS_LOCAIS_CALENDARIO[chave] = [];
        ENSAIOS_LOCAIS_CALENDARIO[chave].push({
          hora,
          nome: igreja.nome,
          cidade: igreja.cidade,
          localizacao: igreja.localizacao
        });
      });
    });

    Object.values(ENSAIOS_LOCAIS_CALENDARIO).forEach(lista => {
      lista.sort((a, b) => String(a.hora).localeCompare(String(b.hora)));
    });
  } catch (err) {
    console.error('Erro ao carregar ensaios locais:', err);
    ENSAIOS_LOCAIS_CALENDARIO = {};
  }
}

// ===== Reuniões (calendário) =====
let REUNIOES_CALENDARIO = {};

async function carregarReunioesCalendario() {
  try {
    const igrejasSnap = await igrejasRef.get();
    const igrejasCache = {};
    igrejasSnap.forEach(d => {
      const ig = d.data();
      igrejasCache[d.id] = ig.igr_nome || ig.igreja_nome || ig.ig_nome || ig.nome || d.id;
    });

    const tiposSnap = await tiposReuniaoRef.get();
    const tiposCache = {};
    tiposSnap.forEach(d => {
      const t = d.data();
      tiposCache[d.id] = t.tipreu_nome || t.tipo_nome || t.nome || t.tipreu_descricao || d.id;
    });

    const snap = await reunioesRef.get();
    REUNIOES_CALENDARIO = {};

    snap.forEach(d => {
      const r = d.data();
      const data = parseDataGenerica(r.reu_data);
      if (!data) return;
      if (data.ano !== ANO) return;
      const chave = `${data.mes}-${data.dia}`;
      const igrejaNome = igrejasCache[r.reu_igreja] || "(igreja não encontrada)";
      const tipoNome = tiposCache[r.reu_tipreu_id] || "";
      if (!REUNIOES_CALENDARIO[chave]) REUNIOES_CALENDARIO[chave] = [];
      REUNIOES_CALENDARIO[chave].push({ hora: r.reu_hora || "", igreja: igrejaNome, tipo: tipoNome });
    });

    Object.values(REUNIOES_CALENDARIO).forEach(lista => {
      lista.sort((a, b) => String(a.hora).localeCompare(String(b.hora)));
    });
  } catch (err) {
    console.error('Erro ao carregar reuniões:', err);
    REUNIOES_CALENDARIO = {};
  }
}

// ===== Monta FERIADOS do ano =====
function montarFeriadosDoAno(ano) {
  const feriados = {};
  function adicionar(mes, dia, nome, tipo) {
    if (!feriados[mes]) feriados[mes] = {};
    feriados[mes][dia] = { nome, tipo };
  }
  FERIADOS_NACIONAIS_FIXOS.forEach(f => adicionar(f.mes, f.dia, f.nome, 'nacional'));

  const pascoa = calcularPascoa(ano);
  const carnavalSegunda = somarDias(pascoa, -48);
  const carnavalTerca   = somarDias(pascoa, -47);
  const sextaSanta      = somarDias(pascoa, -2);
  const corpusChristi   = somarDias(pascoa, 60);
  adicionar(carnavalSegunda.getMonth() + 1, carnavalSegunda.getDate(), 'Carnaval (segunda-feira)', 'ponto-facultativo');
  adicionar(carnavalTerca.getMonth() + 1,   carnavalTerca.getDate(),   'Carnaval (terça-feira)',   'ponto-facultativo');
  adicionar(sextaSanta.getMonth() + 1,      sextaSanta.getDate(),      'Paixão de Cristo',         'nacional');
  adicionar(corpusChristi.getMonth() + 1,   corpusChristi.getDate(),   'Corpus Christi',           'ponto-facultativo');

  FERIADOS_MUNICIPAIS.forEach(f => adicionar(f.mes, f.dia, f.nome, f.tipo));
  PONTOS_FACULTATIVOS_MANUAIS.forEach(f => adicionar(f.mes, f.dia, f.nome, 'ponto-facultativo'));
  return feriados;
}

let FERIADOS = {};

// ===== Estado do calendário (mês visível) =====
let mesVisivel = 1; // 1..12

// ===== Renderiza UM mês =====
function renderizarMesUnico(mes) {
  const container = document.getElementById('mesesContainer');
  const primeiroDia = new Date(ANO, mes - 1, 1).getDay();
  const diasNoMesQtd = new Date(ANO, mes, 0).getDate();

  let html = '';
  html += `<div class="mx-auto max-w-xl overflow-hidden rounded-md border border-foreground/70">`;
  html += `<h3 class="bg-primary py-2 text-center text-lg font-bold text-primary-foreground">${MESES[mes-1]} ${ANO}</h3>`;
  html += `<div class="grid grid-cols-7 bg-secondary text-center text-xs font-medium">`;
  DIAS_SEMANA.forEach(d => html += `<span class="py-1 text-[0.7rem] font-semibold">${d}</span>`);
  html += `</div><div class="grid grid-cols-7 p-2">`;

  for (let i = 0; i < primeiroDia; i++) html += `<span></span>`;

  for (let dia = 1; dia <= diasNoMesQtd; dia++) {
    const feriado = FERIADOS[mes] && FERIADOS[mes][dia];
    const chave = `${mes}-${dia}`;
    const ensaiosRegionais = ENSAIOS_REGIONAIS_CALENDARIO[chave] || [];
    const ensaiosLocais = ENSAIOS_LOCAIS_CALENDARIO[chave] || [];
    const reunioes = REUNIOES_CALENDARIO[chave] || [];

    const temLocal = ensaiosLocais.length > 0;
    const temRegional = ensaiosRegionais.length > 0;
    const temReuniao = reunioes.length > 0;

    let classes = 'dia-btn';

    if (feriado) {
      if (feriado.tipo === 'nacional') classes += ' dia-feriado';
      else if (feriado.tipo === 'ponto-facultativo') classes += ' dia-ponto-facultativo';
      else if (feriado.tipo === 'estadual' || feriado.tipo === 'municipal') classes += ' dia-feriado';
    }

    if (temLocal) classes += ' dia-ensaio-local';
    if (temLocal && feriado) classes += ' dia-feriado-local';
    if (temRegional) classes += ' dia-ensaio-regional';
    if (temReuniao) classes += ' dia-reuniao';

    html += `<button type="button" aria-label="${dia} de ${MESES[mes-1]}" aria-pressed="false" class="${classes}" data-dia="${dia}" data-mes="${mes}">${dia}</button>`;
  }

  const totalCelulas = primeiroDia + diasNoMesQtd;
  const restantes = (7 - (totalCelulas % 7)) % 7;
  for (let i = 0; i < restantes; i++) html += `<span></span>`;
  html += `</div>`;

  const feriadosMes = FERIADOS[mes] || {};
  const chaves = Object.keys(feriadosMes).map(Number).sort((a, b) => a - b);
  if (chaves.length) {
    html += `<ul class="border-t border-border px-2 py-1.5 text-xs">`;
    chaves.forEach(d => {
      const f = feriadosMes[d];
      const dd = String(d).padStart(2, '0');
      const mm = String(mes).padStart(2, '0');
      let sufixo = '';
      if (f.tipo === 'nacional') sufixo = 'Nacional';
      else if (f.tipo === 'ponto-facultativo') sufixo = 'Ponto Facultativo - Nacional';
      else if (f.tipo === 'estadual') sufixo = 'Estadual';
      else if (f.tipo === 'municipal') sufixo = 'Municipal';
      html += `<li><button type="button" class="flex w-full gap-2 py-0.5 text-left hover:text-primary" data-dia="${d}" data-mes="${mes}"><span class="shrink-0 font-bold text-destructive">${dd}/${mm}</span><span class="min-w-0">${f.nome} - ${sufixo}</span></button></li>`;
    });
    html += `</ul>`;
  }

  html += `</div>`;
  container.innerHTML = html;

  container.querySelectorAll('button[data-dia]').forEach(btn => {
    btn.addEventListener('click', () => selecionarDia(Number(btn.dataset.mes), Number(btn.dataset.dia)));
  });
}

// ===== Atualiza o rótulo do mês e o seletor =====
function atualizarCabecalhoMes() {
  document.getElementById('mesAnoAtual').textContent = `${MESES[mesVisivel-1]} de ${ANO}`;
}

// ===== Renderiza o seletor (11 meses anteriores + atual + 11 próximos) =====
function renderizarSeletorMeses() {
  const lista = document.getElementById('listaMeses');
  let html = '';
  for (let offset = -11; offset <= 11; offset++) {
    let m = mesVisivel + offset;
    let ano = ANO;
    while (m < 1) { m += 12; ano -= 1; }
    while (m > 12) { m -= 12; ano += 1; }
    const atual = offset === 0;
    html += `<li role="option" aria-selected="${atual}">`;
    html += `<button type="button" data-mes="${m}" data-ano="${ano}" class="flex w-full items-center justify-between rounded-sm px-2 py-1.5 text-left text-sm ${atual ? 'bg-primary text-primary-foreground' : 'hover:bg-secondary'}">`;
    html += `<span>${MESES[m-1]} ${ano}</span>`;
    if (atual) html += `<span aria-hidden="true">✓</span>`;
    html += `</button></li>`;
  }
  lista.innerHTML = html;

  lista.querySelectorAll('button[data-mes]').forEach(btn => {
    btn.addEventListener('click', () => {
      mesVisivel = Number(btn.dataset.mes);
      fecharSeletor();
      renderizarMesUnico(mesVisivel);
      atualizarCabecalhoMes();
    });
  });
}

function abrirSeletor() {
  const lista = document.getElementById('listaMeses');
  const btn = document.getElementById('btnSeletorMes');
  renderizarSeletorMeses();
  lista.classList.remove('hidden');
  btn.setAttribute('aria-expanded', 'true');
}
function fecharSeletor() {
  document.getElementById('listaMeses').classList.add('hidden');
  document.getElementById('btnSeletorMes').setAttribute('aria-expanded', 'false');
}

// ===== Navegação =====
function irParaMesAnterior() {
  if (mesVisivel > 1) mesVisivel--;
  renderizarMesUnico(mesVisivel);
  atualizarCabecalhoMes();
}
function irParaMesProximo() {
  if (mesVisivel < 12) mesVisivel++;
  renderizarMesUnico(mesVisivel);
  atualizarCabecalhoMes();
}

// ===== Inicializa a navegação (chamar uma vez) =====
function inicializarNavegacaoCalendario() {
  document.getElementById('btnMesAnterior').addEventListener('click', irParaMesAnterior);
  document.getElementById('btnMesProximo').addEventListener('click', irParaMesProximo);
  document.getElementById('btnSeletorMes').addEventListener('click', (e) => {
    e.stopPropagation();
    const lista = document.getElementById('listaMeses');
    if (lista.classList.contains('hidden')) abrirSeletor(); else fecharSeletor();
  });
  document.addEventListener('click', (e) => {
    const lista = document.getElementById('listaMeses');
    if (!lista.classList.contains('hidden') && !lista.contains(e.target) && e.target.id !== 'btnSeletorMes') {
      fecharSeletor();
    }
  });
}

// ===== Compatibilidade: função antiga agora renderiza o mês visível =====
function renderizarMeses() {
  renderizarMesUnico(mesVisivel);
  atualizarCabecalhoMes();
}

// ===== Selecionar dia =====
function selecionarDia(mes, dia) {
  diaAtual = { mes, dia };
  document.querySelectorAll('#mesesContainer .dia-btn').forEach(b => {
    b.setAttribute('aria-pressed', 'false');
    b.classList.remove('dia-selecionado');
  });
  const btn = document.querySelector(`#mesesContainer .dia-btn[data-mes="${mes}"][data-dia="${dia}"]`);
  if (btn) { btn.setAttribute('aria-pressed', 'true'); btn.classList.add('dia-selecionado'); }

  const data = new Date(ANO, mes - 1, dia);
  document.getElementById('diaSemana').textContent = NOMES_DIAS_SEMANA[data.getDay()];
  document.getElementById('dataSelecionada').textContent = `${dia} de ${MESES[mes-1]} de ${ANO}`;

  const painel = document.getElementById('painelDia');
  let html = '';

  const feriado = FERIADOS[mes] && FERIADOS[mes][dia];
  if (feriado) {
    const sufixo = feriado.tipo === 'nacional' ? 'Nacional'
      : feriado.tipo === 'ponto-facultativo' ? 'Ponto facultativo - Nacional'
      : feriado.tipo === 'estadual' ? 'Estadual' : 'Municipal';
    html += `<p class="font-semibold text-destructive">${feriado.nome} <span class="font-normal">· ${sufixo}</span></p>`;
  }

  const chave = `${mes}-${dia}`;

  const ensaiosRegionais = ENSAIOS_REGIONAIS_CALENDARIO[chave] || [];
  html += `<div><h3 class="mb-1 text-base font-bold uppercase text-foreground">Ensaios regionais (${ensaiosRegionais.length})</h3>`;
  if (ensaiosRegionais.length) {
    html += `<ul>` + ensaiosRegionais.map(e =>
      `<li class="flex gap-3 border-b border-border py-1.5 last:border-0">
        <span class="w-11 shrink-0 font-semibold tabular-nums">${e.hora}</span>
        <span class="min-w-0">${e.localizacao
          ? `<a href="https://maps.app.goo.gl/${encodeURIComponent(e.localizacao)}" target="_blank" rel="noreferrer" class="font-semibold text-primary underline underline-offset-2 hover:text-primary/80">${escapeHtml(e.igreja)}</a>`
          : escapeHtml(e.igreja)}${e.cidade ? `<span class="block text-xs text-muted-foreground">${escapeHtml(e.cidade)}</span>` : ''}</span>
      </li>`
    ).join('') + `</ul>`;
  } else {
    html += `<p class="text-muted-foreground">Nenhum neste dia.</p>`;
  }
  html += `</div>`;

  const ensaiosLocais = ENSAIOS_LOCAIS_CALENDARIO[chave] || [];
  html += `<div><h3 class="mb-1 text-base font-bold uppercase text-foreground">Ensaios locais (${ensaiosLocais.length})</h3>`;
  if (ensaiosLocais.length) {
    html += `<ul>` + ensaiosLocais.map(l =>
      `<li class="flex gap-3 border-b border-border py-1.5 last:border-0">
        <span class="w-11 shrink-0 font-semibold tabular-nums">${l.hora}</span>
        <span class="min-w-0">${l.localizacao
          ? `<a href="https://maps.app.goo.gl/${encodeURIComponent(l.localizacao)}" target="_blank" rel="noreferrer" class="font-semibold text-primary underline underline-offset-2 hover:text-primary/80">${escapeHtml(l.nome)}</a>`
          : escapeHtml(l.nome)}${l.cidade ? `<span class="block text-xs text-muted-foreground">${escapeHtml(l.cidade)}</span>` : ''}</span>
      </li>`
    ).join('') + `</ul>`;
  } else {
    html += `<p class="text-muted-foreground">Nenhum neste dia.</p>`;
  }
  html += `</div>`;

  const reunioes = REUNIOES_CALENDARIO[chave] || [];
  html += `<div><h3 class="mb-1 text-base font-bold uppercase text-foreground">Reuniões (${reunioes.length})</h3>`;
  if (reunioes.length) {
    html += `<ul>` + reunioes.map(r =>
      `<li class="flex gap-3 border-b border-border py-1.5 last:border-0"><span class="w-11 shrink-0 font-semibold tabular-nums">${r.hora}</span><span class="min-w-0">${r.tipo}${r.igreja ? `<span class="block text-xs text-muted-foreground">${r.igreja}</span>` : ''}</span></li>`
    ).join('') + `</ul>`;
  } else {
    html += `<p class="text-muted-foreground">Nenhuma neste dia.</p>`;
  }
  html += `</div>`;

  painel.innerHTML = html;
}

// ===== SEÇÃO ENSAIOS REGIONAIS =====
async function carregarEnsaiosRegionaisSecao() {
  const container = document.getElementById('ensaiosRegionaisContainer');
  container.innerHTML = '<p class="text-muted-foreground">Carregando ensaios regionais...</p>';

  try {
    const igrejasSnap = await igrejasRef.get();
    const igrejasCache = {};
    igrejasSnap.forEach(d => {
      const ig = d.data();
      igrejasCache[d.id] = {
        nome: ig.igr_nome || ig.igreja_nome || ig.ig_nome || ig.nome || d.id,
        cidadeId: ig.igr_cid_id || "",
        cidade: CIDADES_CACHE[ig.igr_cid_id] || "",
        localizacao: ig.igr_localizacao || ""
      };
    });

    const snap = await ensaiosRegionaisRef.get();
    const porMes = {};
    snap.forEach(d => {
      const e = d.data();
      const parsed = parseDataGenerica(e.ensreg_data);
      if (!parsed) return;
      if (parsed.ano !== ANO) return;
      const igreja = igrejasCache[e.ensreg_igreja_id] || { nome: "(igreja não encontrada)", cidade: "", localizacao: "" };
      if (!porMes[parsed.mes]) porMes[parsed.mes] = [];
      porMes[parsed.mes].push({
        dia: parsed.dia,
        hora: e.ensreg_hora || "",
        local: igreja.nome,
        cidade: igreja.cidade,
        localizacao: igreja.localizacao
      });
    });

    Object.values(porMes).forEach(lista => {
      lista.sort((a, b) => {
        if (a.dia !== b.dia) return a.dia - b.dia;
        return String(a.hora).localeCompare(String(b.hora));
      });
    });

    let html = '';
    for (let mes = 1; mes <= 12; mes++) {
      const itens = porMes[mes] || [];
      html += `<section class="overflow-hidden rounded-md border border-foreground/70">`;
      html += `<h2 class="bg-secondary py-1.5 text-center text-lg font-bold">${NOMES_MESES_CAP[mes-1]}</h2>`;
      html += `<table class="w-full text-sm"><tbody>`;

      if (!itens.length) {
        html += `<tr><td colspan="3" class="px-2 py-4 text-center text-muted-foreground">Nenhum ensaio neste mês.</td></tr>`;
      } else {
        itens.forEach(it => {
          const feriado = FERIADOS[mes] && FERIADOS[mes][it.dia];
          const tdDataClass = `w-20 px-2 py-1.5 font-bold tabular-nums whitespace-nowrap ${feriado ? 'text-destructive' : ''}`;
          const dd = String(it.dia).padStart(2, '0');
          const mm = String(mes).padStart(2, '0');
          html += `<tr class="border-t border-border">`;
          html += `<td class="${tdDataClass}">${dd}/${mm}</td>`;
          html += `<td class="w-12 px-1 py-1.5 font-semibold tabular-nums">${escapeHtml(it.hora)}</td>`;
          html += `<td class="px-2 py-1.5">${it.localizacao
            ? `<a href="https://maps.app.goo.gl/${encodeURIComponent(it.localizacao)}" target="_blank" rel="noreferrer" class="font-semibold text-primary underline underline-offset-2 hover:text-primary/80">${escapeHtml(it.local)}</a>`
            : escapeHtml(it.local)}${it.cidade ? `<span class="block text-xs text-muted-foreground">${escapeHtml(it.cidade)}</span>` : ''}</td>`;
          html += `</tr>`;
        });
      }

      html += `</tbody></table>`;

      const feriadosMes = FERIADOS[mes] || {};
      const chaves = Object.keys(feriadosMes).map(Number).sort((a, b) => a - b);
      if (chaves.length) {
        html += `<ul class="border-t border-border bg-muted px-2 py-2 text-xs font-semibold text-destructive">`;
        chaves.forEach(d => {
          const f = feriadosMes[d];
          const dd = String(d).padStart(2, '0');
          const mm = String(mes).padStart(2, '0');
          let sufixo = '';
          if (f.tipo === 'nacional') sufixo = 'Nacional';
          else if (f.tipo === 'ponto-facultativo') sufixo = 'Ponto facultativo - Nacional';
          else if (f.tipo === 'estadual') sufixo = 'Estadual';
          else if (f.tipo === 'municipal') sufixo = 'Municipal';
          html += `<li>${dd}/${mm} – ${escapeHtml(f.nome)} (${sufixo})</li>`;
        });
        html += `</ul>`;
      }

      html += `</section>`;
    }

    container.innerHTML = html;
  } catch (err) {
    console.error('Erro ao carregar ensaios regionais (seção):', err);
    container.innerHTML = `<p class="text-destructive">Erro ao carregar ensaios regionais: ${escapeHtml(err.message)}</p>`;
  }
}

// ===== SEÇÃO REUNIÕES MINISTERIAIS =====
async function carregarReunioesMinisteriais() {
  const container = document.getElementById('reunioesContainer');
  container.innerHTML = '<p class="text-muted-foreground">Carregando reuniões...</p>';

  try {
    const tiposSnap = await tiposReuniaoRef.get();
    const tiposCache = {};
    tiposSnap.forEach(d => {
      const t = d.data();
      tiposCache[d.id] = t.tipreu_nome || t.tipo_nome || t.nome || t.tipreu_descricao || d.id;
    });

    const publicosSnap = await publicoAlvoRef.get();
    const publicosCache = {};
    publicosSnap.forEach(d => {
      const p = d.data();
      publicosCache[d.id] = p.pubalv_publicoalvo || d.id;
    });

    const vinculosSnap = await reuniaoPublicoAlvoRef.get();
    const vinculosPorReuniao = {};
    vinculosSnap.forEach(d => {
      const v = d.data();
      if (!vinculosPorReuniao[v.reupubalv_reuniao_id]) vinculosPorReuniao[v.reupubalv_reuniao_id] = [];
      vinculosPorReuniao[v.reupubalv_reuniao_id].push(v.reupubalv_publicoalvo_id);
    });

    const reunioesSnap = await reunioesRef.get();
    const porTipo = {};
    reunioesSnap.forEach(d => {
      const r = d.data();
      const tipoId = r.reu_tipreu_id || "";
      if (!tipoId) return;
      const dataReu = parseDataGenerica(r.reu_data);
      if (!dataReu || dataReu.ano !== ANO) return;
      const pubIds = vinculosPorReuniao[d.id] || [];
      const pubNomes = pubIds.map(id => publicosCache[id] || "(público não encontrado)");
      if (!porTipo[tipoId]) porTipo[tipoId] = [];
      porTipo[tipoId].push({ data: r.reu_data || "", hora: r.reu_hora || "", publicos: pubNomes });
    });

    Object.values(porTipo).forEach(lista => {
      lista.sort((a, b) => {
        const chaveData = x => { const p = parseDataGenerica(x.data); return `${p.ano}-${String(p.mes).padStart(2,'0')}-${String(p.dia).padStart(2,'0')} ${x.hora}`; };
        const da = chaveData(a);
        const db = chaveData(b);
        return da.localeCompare(db);
      });
    });

    const tiposIds = Object.keys(porTipo).sort((a, b) => {
      const na = tiposCache[a] || a;
      const nb = tiposCache[b] || b;
      return na.localeCompare(nb, "pt-BR");
    });

    if (!tiposIds.length) {
      container.innerHTML = '<p class="text-muted-foreground">Nenhuma reunião cadastrada.</p>';
      return;
    }

    let html = '';
    tiposIds.forEach(tipoId => {
      const tipoNome = tiposCache[tipoId] || "(tipo não encontrado)";
      const lista = porTipo[tipoId];
      html += `<section class="overflow-hidden rounded-md border border-foreground/70 mb-8">`;
      html += `<h2 class="bg-secondary px-4 py-3 text-lg font-bold text-primary">${escapeHtml(tipoNome)}</h2>`;
      html += `<table class="w-full text-sm">`;
      html += `<thead class="bg-muted"><tr>`;
      html += `<th scope="col" class="px-2 py-3 text-left sm:px-4">Data</th>`;
      html += `<th scope="col" class="px-2 py-3 text-left sm:px-4">Horário</th>`;
      html += `<th scope="col" class="px-2 py-3 text-left sm:px-4">Público-Alvo</th>`;
      html += `</tr></thead><tbody>`;
      lista.forEach(r => {
        const pubTexto = r.publicos.length ? r.publicos.join(" _ ") : "(nenhum)";
        html += `<tr class="border-t border-border">`;
        html += `<td class="whitespace-nowrap px-2 py-3 font-bold tabular-nums align-top sm:px-4">${escapeHtml(formatarDataBR(r.data))}</td>`;
        html += `<td class="whitespace-nowrap px-2 py-3 font-semibold tabular-nums align-top sm:px-4">${escapeHtml(r.hora)}</td>`;
        html += `<td class="px-2 py-3 leading-relaxed sm:px-4">${escapeHtml(pubTexto)}</td>`;
        html += `</tr>`;
      });
      html += `</tbody></table></section>`;
    });

    container.innerHTML = html;
  } catch (err) {
    console.error('Erro ao carregar reuniões ministeriais:', err);
    container.innerHTML = `<p class="text-destructive">Erro ao carregar reuniões: ${escapeHtml(err.message)}</p>`;
  }
}

// ===== SEÇÃO ENSAIOS LOCAIS =====
let mesAtivoEnsaiosLocais = 1;
let cidadeFiltro = '';
let buscaFiltro = '';
let cidadesCache = {};

async function carregarCidades() {
  try {
    const snap = await cidadesRef.get();
    cidadesCache = {};
    snap.forEach(d => {
      const c = d.data();
      cidadesCache[d.id] = c.cid_nome || d.id;
    });
  } catch (err) {
    console.error('Erro ao carregar cidades:', err);
    cidadesCache = {};
  }
}

function preencherFiltroCidades() {
  const select = document.getElementById('filtroCidade');
  const nomes = Object.values(cidadesCache).filter(Boolean).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  let html = '<option value="">Todas as cidades</option>';
  nomes.forEach(nome => {
    html += `<option value="${escapeHtml(nome)}">${escapeHtml(nome)}</option>`;
  });
  select.innerHTML = html;

  // mantém a cidade filtrada; se ela não existir mais, volta para "Todas"
  if (!nomes.includes(cidadeFiltro)) cidadeFiltro = '';
  select.value = cidadeFiltro;
}

function renderizarBotoesMes() {
  const container = document.getElementById('botoesMes');
  let html = '';
  for (let m = 1; m <= 12; m++) {
    const ativo = m === mesAtivoEnsaiosLocais;
    const cls = ativo
      ? 'shrink-0 rounded-sm border px-3 py-1.5 text-sm font-medium capitalize border-primary bg-primary text-primary-foreground hover:bg-primary'
      : 'shrink-0 rounded-sm border border-border px-3 py-1.5 text-sm font-medium capitalize hover:bg-secondary';
    html += `<button type="button" aria-pressed="${ativo}" class="${cls}" data-mes="${m}">${MESES_ABREV[m-1]}</button>`;
  }
  container.innerHTML = html;
  container.querySelectorAll('button').forEach(btn => {
    btn.addEventListener('click', () => {
      mesAtivoEnsaiosLocais = Number(btn.dataset.mes);
      renderizarBotoesMes();
      renderizarEnsaiosLocais();
    });
  });
}

function renderizarEnsaiosLocais() {
  const container = document.getElementById('ensaiosLocaisContainer');
  const contador = document.getElementById('contadorEnsaios');

  const dias = [];
  for (let dia = 1; dia <= 31; dia++) {
    const chave = `${mesAtivoEnsaiosLocais}-${dia}`;
    if (ENSAIOS_LOCAIS_CALENDARIO[chave]) dias.push({ dia, chave });
  }
  dias.sort((a, b) => a.dia - b.dia);

  let total = 0;
  let html = '';

  dias.forEach(({ dia, chave }) => {
    let itens = ENSAIOS_LOCAIS_CALENDARIO[chave] || [];
    if (cidadeFiltro) itens = itens.filter(i => i.cidade === cidadeFiltro);
    if (buscaFiltro) {
      const q = buscaFiltro.toLowerCase();
      itens = itens.filter(i => String(i.nome || '').toLowerCase().includes(q));
    }
    if (!itens.length) return;
    total += itens.length;

    const dataObj = new Date(ANO, mesAtivoEnsaiosLocais - 1, dia);
    const diaSemana = NOMES_DIAS_SEMANA[dataObj.getDay()];
    const feriado = FERIADOS[mesAtivoEnsaiosLocais] && FERIADOS[mesAtivoEnsaiosLocais][dia];
    const spanDataClass = feriado ? 'text-destructive' : '';
    const spanInfo = feriado ? `${diaSemana} · ${feriado.nome}` : diaSemana;

    html += `<section class="overflow-hidden rounded-md border border-border">`;
    html += `<h2 class="flex flex-wrap items-baseline gap-x-3 bg-secondary px-3 py-2 text-lg font-bold">`;
    html += `<span class="${spanDataClass}">${String(dia).padStart(2, '0')}/${String(mesAtivoEnsaiosLocais).padStart(2, '0')}</span>`;
    html += `<span class="text-sm font-medium text-muted-foreground">${escapeHtml(spanInfo)}</span>`;
    html += `</h2>`;
    html += `<ul class="grid sm:grid-cols-2 lg:grid-cols-3">`;
    itens.forEach(it => {
      html += `<li class="flex gap-3 border-t border-border px-3 py-2 text-sm">`;
      html += `<span class="w-11 shrink-0 font-semibold tabular-nums">${escapeHtml(it.hora)}</span>`;
      html += `<span class="min-w-0">${it.localizacao
        ? `<a href="https://maps.app.goo.gl/${encodeURIComponent(it.localizacao)}" target="_blank" rel="noreferrer" class="font-semibold text-primary underline underline-offset-2 hover:text-primary/80">${escapeHtml(it.nome)}</a>`
        : escapeHtml(it.nome)}${it.cidade ? `<span class="block text-xs text-muted-foreground">${escapeHtml(it.cidade)}</span>` : ''}</span>`;
      html += `</li>`;
    });
    html += `</ul></section>`;
  });

  container.innerHTML = html || `<p class="text-muted-foreground">Nenhum ensaio local encontrado para os filtros selecionados.</p>`;
  contador.textContent = `${total} ensaios em ${MESES[mesAtivoEnsaiosLocais-1]} de ${ANO}`;
}

// ===== SEÇÃO MINISTÉRIO (dinâmica) =====
async function carregarMinisterioSecao() {
  const container = document.getElementById('ministerioContainer');
  container.innerHTML = '<p class="text-muted-foreground">Carregando ministério...</p>';

  try {
    const funcoesSnap = await funcoesRef.get();
    const funcoesMinisterio = [];
    funcoesSnap.forEach(d => {
      const f = d.data();
      if (String(f.fun_tipofuncao || '').toUpperCase() === 'M') {
        funcoesMinisterio.push({ id: d.id, nome: f.fun_nome || d.id });
      }
    });
    funcoesMinisterio.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));

    const vinculosSnap = await usuarioFuncaoRef.get();
    const usuariosPorFuncao = {};
    vinculosSnap.forEach(d => {
      const v = d.data();
      if (!v.usufun_funcao_id || !v.usufun_usuario_id) return;
      if (!usuariosPorFuncao[v.usufun_funcao_id]) usuariosPorFuncao[v.usufun_funcao_id] = [];
      usuariosPorFuncao[v.usufun_funcao_id].push(v.usufun_usuario_id);
    });

    const usuariosSnap = await usuariosRef.get();
    const usuariosCache = {};
    usuariosSnap.forEach(d => {
      const u = d.data();
      usuariosCache[d.id] = {
        nome: u.usu_nome || d.id,
        funcaoTexto: String(u.usu_funcao || "").trim(),
        igrId: u.usu_igr_id || ""
      };
    });

    const igrejasSnap = await igrejasRef.get();
    const igrejasCache = {};
    const setorDaIgreja = {};
    igrejasSnap.forEach(d => {
      const ig = d.data();
      setorDaIgreja[d.id] = ig.igr_set_id;
      igrejasCache[d.id] = ig.igr_nome || ig.igreja_nome || ig.ig_nome || ig.nome || d.id;
    });

    // setor do usuário: usuario.usu_igr_id -> igreja.igr_set_id -> setor.set_nome
    const setoresSnap = await firebase.firestore().collection('setor').get();
    const setores = {};
    setoresSnap.forEach(d => {
      const st = d.data();
      setores[d.id] = st.set_nome || '';
      if (st.setor_id !== undefined) setores[st.setor_id] = st.set_nome || '';
    });
    const semAcento = t => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').toUpperCase();
    const FUNCOES_COM_SETOR = ['ANCIAES QUE ASSISTEM', 'ENCARREGADOS REGIONAIS', 'EXAMINADORAS DE ORGANISTAS'];

    if (!funcoesMinisterio.length) {
      container.innerHTML = '<p class="text-muted-foreground">Nenhuma função do tipo Ministério cadastrada.</p>';
      return;
    }

    let html = '';
    funcoesMinisterio.forEach(funcao => {
      const usuarioIds = usuariosPorFuncao[funcao.id] || [];
      const linhas = usuarioIds.map(usuId => {
        const u = usuariosCache[usuId] || {};
        const igrejaId = u.igrId || "";
        return {
          nome: u.nome || "(usuário não encontrado)",
          local: igrejasCache[igrejaId] || "(igreja não encontrada)",
          setor: u.funcaoTexto || setores[setorDaIgreja[igrejaId]] || "-"
        };
      }).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));

      const mostraSetor = FUNCOES_COM_SETOR.some(n => semAcento(funcao.nome).includes(n));
      html += `<section>`;
      html += `<h2 class="text-2xl font-bold uppercase text-primary">${escapeHtml(funcao.nome)} <span class="text-base font-semibold text-muted-foreground">(${linhas.length})</span></h2>`;
      html += `<div class="mt-3 overflow-x-auto rounded-md border border-foreground/70">`;
      html += `<table class="w-full min-w-[34rem] text-sm">`;
      html += `<thead class="bg-secondary text-left"><tr><th class="w-10 px-2 py-2"></th>`;
      html += `<th class="px-2 py-2 font-bold">Nome completo</th>`;
      html += `<th class="px-2 py-2 font-bold">Comum Congregação</th>`;
      if (mostraSetor) html += `<th class="px-2 py-2 font-bold">Setor</th>`;
      html += `</tr></thead><tbody>`;

      if (!linhas.length) {
        html += `<tr><td colspan="${mostraSetor ? 4 : 3}" class="px-2 py-4 text-center text-muted-foreground">Nenhum registro encontrado.</td></tr>`;
      } else {
        linhas.forEach((it, idx) => {
          html += `<tr class="border-t border-border">`;
          html += `<td class="px-2 py-1.5 font-bold tabular-nums">${idx + 1}</td>`;
          html += `<td class="px-2 py-1.5 font-semibold">${escapeHtml(it.nome)}</td>`;
          html += `<td class="px-2 py-1.5">${escapeHtml(it.local)}</td>`;
          if (mostraSetor) html += `<td class="px-2 py-1.5">${escapeHtml(it.setor)}</td>`;
          html += `</tr>`;
        });
      }

      html += `</tbody></table></div></section>`;
    });

    container.innerHTML = html;
  } catch (err) {
    console.error('Erro ao carregar ministério:', err);
    container.innerHTML = `<p class="text-destructive">Erro ao carregar ministério: ${escapeHtml(err.message)}</p>`;
  }
}

// ===== SEÇÃO SECRETÁRIOS (dinâmica) =====
async function carregarSecretariosSecao() {
  const container = document.getElementById('secretariosContainer');
  container.innerHTML = '<p class="text-muted-foreground">Carregando secretários...</p>';

  try {
    // 1) Funções do tipo Secretário (fun_tipofuncao = 'S')
    const funcoesSnap = await funcoesRef.get();
    const funcoesSecretario = [];
    funcoesSnap.forEach(d => {
      const f = d.data();
      if (String(f.fun_tipofuncao || '').toUpperCase() === 'S') {
        funcoesSecretario.push({ id: d.id, nome: f.fun_nome || d.id });
      }
    });
    funcoesSecretario.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));

    // 2) Vínculos usuario-função
    const vinculosSnap = await usuarioFuncaoRef.get();
    const usuariosPorFuncao = {};
    vinculosSnap.forEach(d => {
      const v = d.data();
      if (!v.usufun_funcao_id || !v.usufun_usuario_id) return;
      if (!usuariosPorFuncao[v.usufun_funcao_id]) usuariosPorFuncao[v.usufun_funcao_id] = [];
      usuariosPorFuncao[v.usufun_funcao_id].push(v.usufun_usuario_id);
    });

    // 3) Usuários (id → { nome, whatsapp, igrId, funcao })
    const usuariosSnap = await usuariosRef.get();
    const usuariosCache = {};
    usuariosSnap.forEach(d => {
      const u = d.data();
      usuariosCache[d.id] = {
        nome: u.usu_nome || d.id,
        whatsapp: u.usu_whatsapp || "",
        igrId: u.usu_igr_id || "",
        funcao: u.usu_funcao || ""
      };
    });

    // 4) Igrejas (id → setorId)
    const igrejasSnap = await igrejasRef.get();
    const igrejaSetorId = {};
    igrejasSnap.forEach(d => {
      const ig = d.data();
      igrejaSetorId[d.id] = ig.igr_set_id || ig.igreja_set_id || "";
    });

    // 5) Setores (id → nome)
    const setoresSnap = await setoresRef.get();
    const setoresCache = {};
    setoresSnap.forEach(d => {
      const s = d.data();
      setoresCache[d.id] = s.set_nome || d.id;
    });

    if (!funcoesSecretario.length) {
      container.innerHTML = '<p class="text-muted-foreground">Nenhuma função do tipo Secretário cadastrada.</p>';
      return;
    }

    let html = '';
    funcoesSecretario.forEach(funcao => {
      const usuarioIds = usuariosPorFuncao[funcao.id] || [];

      // Decide o critério da 3ª coluna pela função da tabela
      const nomeFuncaoNorm = String(funcao.nome || '').trim().toUpperCase();
      const usarUsuFuncao = nomeFuncaoNorm.includes("SECRETÁRIOS REGIONAIS");

      const linhas = usuarioIds.map(usuId => {
        const u = usuariosCache[usuId] || {};

        let setorTexto = "";
        if (usarUsuFuncao) {
          // Para "Secretários Regionais": mostra usu_funcao (se existir e não vazio)
          setorTexto = (u.funcao && String(u.funcao).trim()) ? u.funcao.trim() : "";
        } else {
          // Demais casos: busca o setor via igreja
          const setorId = igrejaSetorId[u.igrId] || "";
          setorTexto = setoresCache[setorId] || "";
        }

        return {
          nome: u.nome || "(usuário não encontrado)",
          telefone: u.whatsapp || "",
          setor: setorTexto
        };
      }).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));

      html += `<section>`;
      html += `<h2 class="text-2xl font-bold uppercase text-primary">${escapeHtml(funcao.nome)} <span class="text-base font-semibold text-muted-foreground">(${linhas.length})</span></h2>`;
      html += `<div class="mt-3 overflow-x-auto rounded-md border border-foreground/70">`;
      html += `<table class="w-full min-w-[34rem] text-sm">`;
      html += `<thead class="bg-secondary text-left"><tr><th class="w-10 px-2 py-2"></th>`;
      html += `<th class="px-2 py-2 font-bold">Nome completo</th>`;
      html += `<th class="px-2 py-2 font-bold">Contato telefônico</th>`;
      html += `<th class="px-2 py-2 font-bold">Setor da Regional</th>`;
      html += `</tr></thead><tbody>`;

      if (!linhas.length) {
        html += `<tr><td colspan="4" class="px-2 py-4 text-center text-muted-foreground">Nenhum registro encontrado.</td></tr>`;
      } else {
        linhas.forEach((it, idx) => {
          html += `<tr class="border-t border-border">`;
          html += `<td class="px-2 py-1.5 font-bold tabular-nums">${idx + 1}</td>`;
          html += `<td class="px-2 py-1.5 font-semibold">${escapeHtml(it.nome)}</td>`;
          html += `<td class="px-2 py-1.5">${escapeHtml(it.telefone)}</td>`;
          html += `<td class="px-2 py-1.5">${escapeHtml(it.setor)}</td>`;
          html += `</tr>`;
        });
      }

      html += `</tbody></table></div></section>`;
    });

    container.innerHTML = html;
  } catch (err) {
    console.error('Erro ao carregar secretários:', err);
    container.innerHTML = `<p class="text-destructive">Erro ao carregar secretários: ${escapeHtml(err.message)}</p>`;
  }
}

// ===== Carga da agenda (executa toda vez que a agenda é aberta) =====
let agendaCarregando = false;
let diaAtual = { mes: 1, dia: 1 };

async function iniciarAgenda() {
  if (agendaCarregando) return; // evita duas cargas ao mesmo tempo (clique duplo)
  agendaCarregando = true;

  let status = document.getElementById('statusAtualizacao');
  if (!status) {
    agendaApp.querySelector('header').insertAdjacentHTML('beforeend',
      '<p id="statusAtualizacao" class="px-3 py-1 text-right text-xs print:hidden"></p>');
    status = document.getElementById('statusAtualizacao');
  }
  status.textContent = 'Atualizando...';

  try {
    if (['calendario', 'ensaios-regionais', 'ensaios-locais'].includes(SECAO)) {
      await carregarCidadesCache(); // precisa vir antes de montar as listas
      await carregarFeriadosMunicipais();
      FERIADOS = montarFeriadosDoAno(ANO);
    }
    if (SECAO === 'calendario') {
      await carregarEnsaiosRegionaisCalendario();
      await carregarEnsaiosLocaisCalendario();
      await carregarReunioesCalendario();
      renderizarMeses();
      selecionarDia(diaAtual.mes, diaAtual.dia);
    }
    if (SECAO === 'ensaios-regionais') await carregarEnsaiosRegionaisSecao();
    if (SECAO === 'reunioes') await carregarReunioesMinisteriais();
    if (SECAO === 'ministerio') await carregarMinisterioSecao();
    if (SECAO === 'secretarios') await carregarSecretariosSecao();
    if (SECAO === 'ensaios-locais') {
      await carregarEnsaiosLocaisCalendario();
      await carregarCidades();
      preencherFiltroCidades();
      renderizarBotoesMes();
      renderizarEnsaiosLocais();
    }
    status.textContent = 'Atualizado às ' + new Date().toLocaleTimeString('pt-BR');
  } catch (err) {
    status.textContent = 'Não foi possível atualizar a agenda.';
    console.error('Erro ao carregar a agenda:', err);
  } finally {
    agendaCarregando = false;
  }
}

document.getElementById('filtroCidade')?.addEventListener('change', (e) => { cidadeFiltro = e.target.value; renderizarEnsaiosLocais(); });
document.getElementById('filtroBusca')?.addEventListener('input', (e) => { buscaFiltro = e.target.value.trim(); renderizarEnsaiosLocais(); });
// ===== Só mostra a agenda para quem está logado =====
auth.onAuthStateChanged((user) => {
  if (!user) {
    if (window.parent === window) window.location.href = 'index.html';
    return;
  }
  const perfil = JSON.parse(sessionStorage.getItem('usuarioLogado') || '{}');
  // usuários sem menu (não-admin) saem pelo botão da própria agenda
  if (window.parent !== window && !perfil.admin) document.getElementById('logoutAgenda').style.display = '';
  iniciarAgenda();
});

if (SECAO === 'calendario') inicializarNavegacaoCalendario();

// ===== Menu (celular e computador): botão "Menu" com as mesmas opções em lista vertical =====
(function criarMenuCelular() {
  const nav = document.querySelector('nav[aria-label="Seções da agenda"]');
  if (!nav) return;
  const horizontal = nav.firstElementChild;
  horizontal.id = 'menuHorizontal';

  const estilo = document.createElement('style');
  estilo.textContent = `
    nav[aria-label="Seções da agenda"] { display: flex; align-items: flex-start; position: relative;
      max-width: 72rem; margin: 0 auto; }
    #menuHorizontal { flex: 1; min-width: 0; margin: 0; flex-wrap: nowrap; overflow-x: auto; white-space: nowrap; }
    #menuCelular { flex-shrink: 0; padding: 8px 0 6px 8px; }
    #btnMenuCelular { display: flex; height: 28px; align-items: center; gap: 4px; padding: 0 8px;
      border-radius: 4px; font-size: 12px; font-weight: 600; cursor: pointer; }
    #painelMenuCelular { position: absolute; left: 0; right: 0; top: 100%; z-index: 60; padding: 8px 12px;
      max-height: calc(100vh - 150px); max-height: calc(100dvh - 150px); overflow-y: auto; overscroll-behavior: contain;
      background: var(--background); box-shadow: 0 12px 24px rgba(0,0,0,.25); }
    #painelMenuCelular[hidden] { display: none; }
    #painelMenuCelular a { display: flex; min-height: 44px; align-items: center; }
    @media (min-width: 768px) {
      #menuHorizontal { padding-left: 6px; padding-right: 6px; }
      #menuHorizontal a { padding-left: 7px; padding-right: 7px; font-size: 13px; }
      #painelMenuCelular { left: 8px; right: auto; width: 20rem; border: 1px solid var(--border); border-radius: 6px; }
    }
    @media print { #menuCelular { display: none; } }`;
  document.head.appendChild(estilo);

  const caixa = document.createElement('div');
  caixa.id = 'menuCelular';
  caixa.innerHTML = '<button type="button" id="btnMenuCelular" class="bg-primary text-primary-foreground" aria-expanded="false" aria-controls="painelMenuCelular"><span aria-hidden="true">☰</span> Menu</button><div id="painelMenuCelular" hidden></div>';
  const botao = caixa.querySelector('button');
  const painel = caixa.querySelector('#painelMenuCelular');
  horizontal.querySelectorAll('a.agenda-link').forEach(a => painel.appendChild(a.cloneNode(true)));
  nav.insertBefore(caixa, horizontal);

  function abrir(sim) {
    painel.hidden = !sim;
    botao.setAttribute('aria-expanded', String(sim));
  }
  botao.addEventListener('click', () => abrir(painel.hidden));
  document.addEventListener('click', e => { if (!caixa.contains(e.target)) abrir(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') abrir(false); });
})();
