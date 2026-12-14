(function () {
  'use strict';

  var WA_BASE = 'https://wa.me/5511998816709?text=';

  function brl(val) {
    return (Number(val) || 0).toLocaleString('pt-BR', {
      style: 'currency',
      currency: 'BRL'
    });
  }

  function parseMoney(inputId) {
    var raw = String(document.getElementById(inputId)?.value || '').trim();
    if (!raw) return 0;
    // Aceita "2500", "2500.50", "2.500,50"
    if (raw.indexOf(',') >= 0) {
      raw = raw.replace(/\./g, '').replace(',', '.');
    }
    var n = parseFloat(raw.replace(/[^\d.-]/g, ''));
    return isFinite(n) && n > 0 ? n : 0;
  }

  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  function waButton(label, message) {
    var a = document.createElement('a');
    a.className = 'btn btn-wa';
    a.href = WA_BASE + encodeURIComponent(message);
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.textContent = label;
    return a;
  }

  // =========================================================================
  // Alternância de abas / âncoras das calculadoras
  // =========================================================================
  var tabButtons = Array.prototype.slice.call(document.querySelectorAll('.calc-tab-btn'));
  var panels = Array.prototype.slice.call(document.querySelectorAll('.calc-panel'));

  function activateCalc(id, updateHash) {
    if (!tabButtons.length || !panels.length) return;
    var valid = panels.some(function (p) { return p.id === id; });
    var targetId = valid ? id : panels[0].id;

    tabButtons.forEach(function (btn) {
      var active = btn.getAttribute('data-calc-target') === targetId;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    });

    panels.forEach(function (panel) {
      panel.classList.toggle('is-active', panel.id === targetId);
    });

    if (updateHash && history.replaceState) {
      history.replaceState(null, '', '#' + targetId);
    }
  }

  tabButtons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      activateCalc(btn.getAttribute('data-calc-target'), true);
    });
  });

  window.addEventListener('hashchange', function () {
    var h = location.hash.replace('#', '');
    if (h) activateCalc(h, false);
  });

  if (location.hash) {
    activateCalc(location.hash.replace('#', ''), false);
  }

  // =========================================================================
  // 1. CALCULADORA TRABALHISTA DE RESCISÃO (CLT)
  // =========================================================================
  function parseIsoDate(id) {
    var v = document.getElementById(id)?.value || '';
    var m = v.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return null;
    return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  }

  function addDays(date, days) {
    var d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    d.setDate(d.getDate() + days);
    return d;
  }

  function fullYearsBetween(start, end) {
    var years = end.getFullYear() - start.getFullYear();
    var m = end.getMonth() - start.getMonth();
    if (m < 0 || (m === 0 && end.getDate() < start.getDate())) years--;
    return Math.max(0, years);
  }

  function countMonthsBetween(start, end) {
    var months = (end.getFullYear() - start.getFullYear()) * 12 + (end.getMonth() - start.getMonth());
    if (end.getDate() - start.getDate() + 1 >= 15) months += 1;
    return Math.max(1, months);
  }

  function count13thAvos(admDate, refDate) {
    var year = refDate.getFullYear();
    var avos = 0;
    for (var m = 0; m <= 11; m++) {
      var monthStart = new Date(year, m, 1);
      var monthEnd = new Date(year, m + 1, 0);
      var effStart = admDate > monthStart ? admDate : monthStart;
      var effEnd = refDate < monthEnd ? refDate : monthEnd;
      if (effEnd >= effStart) {
        var days = Math.floor((effEnd - effStart) / 86400000) + 1;
        if (days >= 15) avos++;
      }
    }
    return Math.min(12, Math.max(0, avos));
  }

  function countVacationAvos(admDate, refDate) {
    if (refDate < admDate) return 0;
    var lastAnniv = new Date(refDate.getFullYear(), admDate.getMonth(), admDate.getDate());
    if (lastAnniv > refDate) {
      lastAnniv = new Date(refDate.getFullYear() - 1, admDate.getMonth(), admDate.getDate());
    }
    if (lastAnniv < admDate) lastAnniv = admDate;

    var avos = 0;
    var cursor = new Date(lastAnniv.getFullYear(), lastAnniv.getMonth(), lastAnniv.getDate());
    for (var i = 0; i < 12; i++) {
      var next = new Date(cursor.getFullYear(), cursor.getMonth() + 1, cursor.getDate());
      var periodEnd = addDays(next, -1);
      if (refDate < cursor) break;
      var effEnd = refDate < periodEnd ? refDate : periodEnd;
      var days = Math.floor((effEnd - cursor) / 86400000) + 1;
      if (days >= 15) avos++;
      cursor = next;
    }
    return Math.min(12, avos);
  }

  var rescisaoForm = document.getElementById('formRescisao');
  var rescisaoOut = document.getElementById('resRescisao');

  // Preenche datas padrão úteis para teste rápido
  var rAdmInput = document.getElementById('rAdmissao');
  var rDemInput = document.getElementById('rDemissao');
  if (rAdmInput && !rAdmInput.value) rAdmInput.value = '2023-03-01';
  if (rDemInput && !rDemInput.value) rDemInput.value = '2026-12-10';

  function renderRescisao() {
    if (!rescisaoOut) return;
    var salario = parseMoney('rSalario');
    var adm = parseIsoDate('rAdmissao');
    var dem = parseIsoDate('rDemissao');
    var motivo = document.getElementById('rMotivo')?.value || 'sem_justa_causa';
    var avisoTipo = document.getElementById('rAviso')?.value || 'indenizado';
    var feriasVenc = document.getElementById('rFeriasVencidas')?.value === 'sim';
    var fgtsSaldoInfo = parseMoney('rFgtsSaldo');

    rescisaoOut.replaceChildren();

    if (!salario || !adm || !dem || dem < adm) {
      var warn = el('p', 'calc-note', 'Informe um salário válido e datas de admissão e desligamento coerentes para calcular a rescisão.');
      rescisaoOut.append(warn);
      return;
    }

    var years = fullYearsBetween(adm, dem);
    var totalMonths = countMonthsBetween(adm, dem);
    var avisoDaysTotal = 30 + Math.min(60, years * 3); // Lei 12.506/2011

    // Dias trabalhados no mês da rescisão (base 30)
    var daysInMonth = Math.min(30, dem.getDate());
    var saldoSalario = (salario / 30) * daysInMonth;

    // Aviso prévio
    var avisoValor = 0;
    var avisoDesconto = 0;
    var projDate = dem;

    if (motivo === 'sem_justa_causa' || motivo === 'rescisao_indireta') {
      if (avisoTipo === 'indenizado') {
        avisoValor = (salario / 30) * avisoDaysTotal;
        projDate = addDays(dem, avisoDaysTotal);
      }
    } else if (motivo === 'acordo_mutuo') {
      if (avisoTipo === 'indenizado') {
        avisoValor = ((salario / 30) * avisoDaysTotal) * 0.5;
        projDate = addDays(dem, Math.round(avisoDaysTotal * 0.5));
      }
    } else if (motivo === 'pedido_demissao') {
      if (avisoTipo === 'nao_cumprido') {
        avisoDesconto = salario; // até 30 dias descontados
      }
    }

    // 13º proporcional (considerando projeção apenas para dispensa pelo empregador / rescisão indireta / acordo)
    var avos13Base = (motivo === 'justa_causa') ? 0 : count13thAvos(adm, dem);
    var avos13Proj = (motivo === 'sem_justa_causa' || motivo === 'rescisao_indireta' || motivo === 'acordo_mutuo')
      ? count13thAvos(adm, projDate)
      : avos13Base;
    var decimoTerceiro = (salario / 12) * avos13Proj;

    // Férias vencidas + 1/3 (devidas em todas as modalidades)
    var feriasVencValor = feriasVenc ? salario * (4 / 3) : 0;

    // Férias proporcionais + 1/3 (não devidas na justa causa)
    var avosFerias = (motivo === 'justa_causa') ? 0 : countVacationAvos(adm, projDate);
    var feriasPropValor = (motivo === 'justa_causa') ? 0 : ((salario / 12) * avosFerias) * (4 / 3);

    // FGTS estimado + Multa do FGTS (40% ou 20%)
    var fgtsBaseEstimada = fgtsSaldoInfo > 0 ? fgtsSaldoInfo : (salario * 0.08 * totalMonths);
    // Soma 8% aproximado sobre verbas rescisórias salariais (saldo + 13º + aviso) quando estimado
    var fgtsBaseParaMulta = fgtsSaldoInfo > 0
      ? fgtsBaseEstimada
      : fgtsBaseEstimada + (saldoSalario + decimoTerceiro + avisoValor) * 0.08;

    var multaPct = 0;
    if (motivo === 'sem_justa_causa' || motivo === 'rescisao_indireta') multaPct = 0.40;
    else if (motivo === 'acordo_mutuo') multaPct = 0.20;
    var multaFgts = fgtsBaseParaMulta * multaPct;

    var totalRescisorio = saldoSalario + avisoValor + decimoTerceiro + feriasVencValor + feriasPropValor - avisoDesconto;
    var totalComMulta = totalRescisorio + multaFgts;

    var motivoLabels = {
      sem_justa_causa: 'Dispensa sem justa causa',
      pedido_demissao: 'Pedido de demissão',
      acordo_mutuo: 'Acordo mútuo (art. 484-A CLT)',
      rescisao_indireta: 'Rescisão indireta',
      justa_causa: 'Dispensa por justa causa'
    };

    var banner = el('div', 'calc-total-banner');
    banner.append(
      el('div', 'calc-total-label', 'Estimativa bruta total (verbas + multa FGTS)'),
      el('div', 'calc-total-value', brl(totalComMulta))
    );
    rescisaoOut.append(banner);

    var tempoBadge = el('span', 'calc-pill calc-pill--info',
      'Tempo de casa: ' + years + (years === 1 ? ' ano' : ' anos') + ' (' + totalMonths + ' meses aprox.) · Aviso proporcional: ' + avisoDaysTotal + ' dias'
    );
    rescisaoOut.append(tempoBadge);

    var table = el('table', 'calc-table');
    var tbody = document.createElement('tbody');
    var rows = [
      ['Saldo de salário (' + daysInMonth + ' dias)', brl(saldoSalario), false]
    ];
    if (avisoValor > 0) {
      rows.push(['Aviso prévio indenizado (' + (motivo === 'acordo_mutuo' ? '50% de ' + avisoDaysTotal + 'd' : avisoDaysTotal + ' dias') + ')', brl(avisoValor), false]);
    }
    if (avisoDesconto > 0) {
      rows.push(['Desconto de aviso prévio não cumprido (30 dias)', '- ' + brl(avisoDesconto), true]);
    }
    rows.push(['13º salário proporcional (' + avos13Proj + '/12 avos)', brl(decimoTerceiro), false]);
    if (feriasVenc) {
      rows.push(['Férias vencidas + 1/3 constitucional', brl(feriasVencValor), false]);
    }
    rows.push(['Férias proporcionais (' + avosFerias + '/12) + 1/3', brl(feriasPropValor), false]);
    rows.push(['Subtotal das verbas rescisórias (TRCT)', brl(totalRescisorio), false]);
    if (multaPct > 0) {
      rows.push(['Multa do FGTS (' + Math.round(multaPct * 100) + '% sobre ' + (fgtsSaldoInfo > 0 ? 'saldo informado' : 'saldo estimado') + ')', brl(multaFgts), false]);
    }

    rows.forEach(function (r) {
      var tr = document.createElement('tr');
      if (r[2]) tr.className = 'is-deduction';
      tr.append(el('td', '', r[0]), el('td', '', r[1]));
      tbody.append(tr);
    });
    table.append(tbody);
    rescisaoOut.append(table);

    var fgtsInfo = '';
    if (motivo === 'sem_justa_causa' || motivo === 'rescisao_indireta') {
      fgtsInfo = 'Saque integral do FGTS + possível direito ao Seguro-Desemprego (conforme carência de meses trabalhados).';
    } else if (motivo === 'acordo_mutuo') {
      fgtsInfo = 'Permite saque de até 80% do saldo do FGTS; não dá direito ao Seguro-Desemprego.';
    } else {
      fgtsInfo = 'Não libera saque imediato do FGTS nem Seguro-Desemprego (salvo hipóteses legais específicas).';
    }
    rescisaoOut.append(el('p', 'calc-note', 'Direitos acessórios: ' + fgtsInfo));
    rescisaoOut.append(el('p', 'calc-note', 'Estimativa bruta antes de descontos legais de INSS/IRRF. Horas extras, adicionais (insalubridade/periculosidade/noturno), comissões ou eventual saldo de banco de horas aumentam o valor real e exigem conferência do TRCT e holerites.'));

    var msg = 'Olá, Dr. Adriano! Fiz uma simulação na Calculadora de Rescisão Trabalhista do site Advocacia AVM:\n' +
      '- Motivo: ' + (motivoLabels[motivo] || motivo) + '\n' +
      '- Salário base: ' + brl(salario) + '\n' +
      '- Tempo de casa: ' + years + ' ano(s)\n' +
      '- Estimativa bruta (com multa FGTS): ' + brl(totalComMulta) + '\n' +
      'Gostaria de conferir meu TRCT e verificar eventuais diferenças.';
    rescisaoOut.append(waButton('Conferir meu TRCT pelo WhatsApp', msg));
  }

  if (rescisaoForm) {
    rescisaoForm.addEventListener('submit', function (e) {
      e.preventDefault();
      renderRescisao();
    });
    renderRescisao();
  }

  // =========================================================================
  // 2. CALCULADORA DE APOSENTADORIA INSS (EC 103/2019 — REF. 2026)
  // =========================================================================
  var aposForm = document.getElementById('formAposentadoria');
  var aposOut = document.getElementById('resAposentadoria');

  function renderAposentadoria() {
    if (!aposOut) return;
    var sexo = document.getElementById('aSexo')?.value || 'M';
    var idade = Number(document.getElementById('aIdade')?.value || 0);
    var tAnos = Number(document.getElementById('aTempoAnos')?.value || 0);
    var tMeses = Number(document.getElementById('aTempoMeses')?.value || 0);
    var media = parseMoney('aMedia');

    aposOut.replaceChildren();

    if (!idade || idade < 18 || (!tAnos && !tMeses)) {
      aposOut.append(el('p', 'calc-note', 'Informe sua idade e o tempo aproximado de contribuição para simular as regras do INSS.'));
      return;
    }

    var tempo = tAnos + Math.min(11, Math.max(0, tMeses)) / 12;
    var pontos = idade + tempo;

    // Parâmetros de transição 2026 (EC 103/2019)
    var reqIdadeProg = sexo === 'F' ? 59.5 : 64.5;
    var reqTempoProg = sexo === 'F' ? 30 : 35;
    var reqPontos = sexo === 'F' ? 93 : 103;
    var reqIdadeComum = sexo === 'F' ? 62 : 65;
    var reqTempoComum = 15; // carência mínima urbana (regra geral / transição)
    var reqIdadePed100 = sexo === 'F' ? 57 : 60;

    var okIdadeComum = idade >= reqIdadeComum && tempo >= reqTempoComum;
    var okPontos = pontos >= reqPontos && tempo >= reqTempoProg;
    var okProg = idade >= reqIdadeProg && tempo >= reqTempoProg;
    var okPed100Hint = idade >= reqIdadePed100 && tempo >= reqTempoProg;

    var elegivel = okIdadeComum || okPontos || okProg;

    var pill = el('span', elegivel ? 'calc-pill calc-pill--ok' : 'calc-pill calc-pill--warn',
      elegivel ? 'Indício de cumprimento de regra em 2026' : 'Em construção de requisitos (análise CNIS recomendada)'
    );
    aposOut.append(pill);

    // Coeficiente EC 103/2019 (60% + 2% acima de 15a M / 20a H)
    var baseAnos = sexo === 'F' ? 15 : 20;
    var anosExcedentes = Math.max(0, Math.floor(tempo) - baseAnos);
    var coef = 60 + anosExcedentes * 2;

    var banner = el('div', 'calc-total-banner');
    banner.append(
      el('div', 'calc-total-label', 'Pontuação atual · Coeficiente estimado (EC 103/2019)'),
      el('div', 'calc-total-value', pontos.toFixed(1).replace('.', ',') + ' pts · ' + coef + '% da média')
    );
    aposOut.append(banner);

    var table = el('table', 'calc-table');
    var tbody = document.createElement('tbody');

    function statusRegra(ok, faltaTxt) {
      return ok ? 'Requisitos atingidos' : faltaTxt;
    }

    var fIdade = Math.max(0, reqIdadeComum - idade);
    var fTempoC = Math.max(0, reqTempoComum - tempo);
    var fPontos = Math.max(0, reqPontos - pontos);
    var fProgIdade = Math.max(0, reqIdadeProg - idade);
    var fProgTempo = Math.max(0, reqTempoProg - tempo);

    var rows = [
      ['Por Idade (' + reqIdadeComum + 'a + ' + reqTempoComum + 'a contrib.)',
        statusRegra(okIdadeComum, 'Falta(m) ' + fIdade.toFixed(1).replace('.', ',') + 'a idade / ' + fTempoC.toFixed(1).replace('.', ',') + 'a contrib.')],
      ['Pontos 2026 (' + reqPontos + ' pts + ' + reqTempoProg + 'a contrib.)',
        statusRegra(okPontos, 'Faltam ' + fPontos.toFixed(1).replace('.', ',') + ' pts' + (fProgTempo > 0 ? ' e ' + fProgTempo.toFixed(1).replace('.', ',') + 'a' : ''))],
      ['Idade Mínima Progressiva 2026 (' + String(reqIdadeProg).replace('.', ',') + 'a + ' + reqTempoProg + 'a)',
        statusRegra(okProg, 'Falta(m) ' + fProgIdade.toFixed(1).replace('.', ',') + 'a idade / ' + fProgTempo.toFixed(1).replace('.', ',') + 'a contrib.')],
      ['Pedágio 100% (' + reqIdadePed100 + 'a + ' + reqTempoProg + 'a + pedágio de 2019)',
        okPed100Hint ? 'Verificar saldo de 13/11/2019 no CNIS (RMI 100%)' : 'Exige ' + reqIdadePed100 + 'a de idade e tempo mínimo + pedágio']
    ];

    if (media > 0) {
      var rmiEst = Math.max(1621, media * (coef / 100));
      rows.push(['Estimativa de benefício (sobre média ' + brl(media) + ')', brl(rmiEst) + ' (aprox.)']);
    }

    rows.forEach(function (r) {
      var tr = document.createElement('tr');
      tr.append(el('td', '', r[0]), el('td', '', r[1]));
      tbody.append(tr);
    });
    table.append(tbody);
    aposOut.append(table);

    aposOut.append(el('p', 'calc-note', 'Importante: atividades especiais (insalubridade/periculosidade), períodos rurais, trabalho sem registro ou com erro no CNIS e eventual direito adquirido antes de 13/11/2019 podem antecipar sua aposentadoria ou elevar o valor.'));

    var msg = 'Olá, Dr. Adriano! Simulei minha aposentadoria na Advocacia AVM:\n' +
      '- Idade: ' + idade + ' anos | Tempo: ' + tAnos + 'a ' + tMeses + 'm\n' +
      '- Pontuação aproximada: ' + pontos.toFixed(1) + ' pts (coeficiente ' + coef + '%)\n' +
      'Gostaria de agendar uma auditoria do meu CNIS.';
    aposOut.append(waButton('Analisar meu CNIS pelo WhatsApp', msg));
  }

  if (aposForm) {
    aposForm.addEventListener('submit', function (e) {
      e.preventDefault();
      renderAposentadoria();
    });
    renderAposentadoria();
  }

  // =========================================================================
  // 3. VERIFICADOR DE AUXÍLIO-ACIDENTE
  // =========================================================================
  var auxForm = document.getElementById('formAuxilio');
  var auxOut = document.getElementById('resAuxilio');

  function renderAuxilio() {
    if (!auxOut) return;
    var q1 = document.getElementById('xAcidente')?.value === 'sim';
    var q2 = document.getElementById('xQualidade')?.value === 'sim';
    var q3 = document.getElementById('xSequela')?.value === 'sim';
    var q4 = document.getElementById('xReducao')?.value === 'sim';

    auxOut.replaceChildren();
    var score = (q1 ? 1 : 0) + (q2 ? 1 : 0) + (q3 ? 1 : 0) + (q4 ? 1 : 0);

    var title, cls, desc;
    if (score === 4) {
      cls = 'calc-pill--ok';
      title = 'Forte indício dos 4 requisitos legais';
      desc = 'Seu relato reúne os elementos principais analisados para o Auxílio-Acidente (benefício mensal de caráter indenizatório, que pode ser recebido mesmo voltando a trabalhar e é cumulativo com salário).';
    } else if (score >= 2) {
      cls = 'calc-pill--warn';
      title = 'Caso merece conferência documental';
      desc = 'Parte dos requisitos foi marcada. Em muitos casos, o período de graça mantém a qualidade de segurado ou exames médicos detalham o grau da sequela para o trabalho habitual.';
    } else {
      cls = 'calc-pill--info';
      title = 'Requisitos iniciais não preenchidos no relato';
      desc = 'Com as respostas marcadas, o Auxílio-Acidente pode não se aplicar diretamente — porém outro benefício (como auxílio por incapacidade ou BPC/LOAS) pode ser avaliado conforme o laudo.';
    }

    auxOut.append(el('span', 'calc-pill ' + cls, title));
    auxOut.append(el('p', '', desc));
    auxOut.append(el('p', 'calc-note', 'Documentos essenciais: laudos e exames médicos com CID, prontuário/boletim do acidente ou CAT, além do extrato CNIS da época do ocorrido.'));

    var msg = 'Olá, Dr. Adriano! Respondi ao verificador de Auxílio-Acidente no site Advocacia AVM (' + score + '/4 requisitos) e gostaria de avaliar meu caso.';
    auxOut.append(waButton('Avaliar meu laudo no WhatsApp', msg));
  }

  if (auxForm) {
    auxForm.addEventListener('submit', function (e) {
      e.preventDefault();
      renderAuxilio();
    });
    renderAuxilio();
  }

  // =========================================================================
  // 4. VERIFICADOR DE BPC / LOAS
  // =========================================================================
  var bpcForm = document.getElementById('formBpc');
  var bpcOut = document.getElementById('resBpc');

  function renderBpc() {
    if (!bpcOut) return;
    var perfil = document.getElementById('bPerfil')?.value || 'pcd';
    var rendaTotal = parseMoney('bRenda');
    var moradores = Math.max(1, Number(document.getElementById('bMoradores')?.value || 1));
    var cad = document.getElementById('bCadunico')?.value === 'sim';

    bpcOut.replaceChildren();

    var smRef = 1621; // Salário mínimo nacional referência 2026
    var quartoSm = smRef / 4;
    var meioSm = smRef / 2;
    var perCapita = rendaTotal / moradores;

    var banner = el('div', 'calc-total-banner');
    banner.append(
      el('div', 'calc-total-label', 'Renda bruta por pessoa (per capita estimada)'),
      el('div', 'calc-total-value', brl(perCapita))
    );
    bpcOut.append(banner);

    var pillCls, pillTxt, explain;
    if (perCapita <= quartoSm) {
      pillCls = 'calc-pill--ok';
      pillTxt = 'Dentro do critério objetivo de 1/4 do salário mínimo (' + brl(quartoSm) + ')';
      explain = 'A renda informada está dentro do limite legal administrativo. ' +
        (cad ? 'Com o CadÚnico atualizado, o próximo passo é conferir a documentação ' + (perfil === 'pcd' ? 'médica com CID e impedimento de longo prazo.' : 'pessoal dos 65 anos ou mais.') : 'É indispensável atualizar o CadÚnico no CRAS antes do pedido no INSS.');
    } else if (perCapita <= meioSm) {
      pillCls = 'calc-pill--warn';
      pillTxt = 'Entre 1/4 e 1/2 salário mínimo — cabe análise de deduções';
      explain = 'Mesmo acima de 1/4 do salário mínimo, a lei e os tribunais permitem abater gastos contínuos com saúde (medicamentos, fraldas, alimentação especial, tratamentos não fornecidos pelo SUS) e excluir outro BPC ou aposentadoria de 1 salário mínimo de idoso/PcD na mesma casa.';
    } else {
      pillCls = 'calc-pill--info';
      pillTxt = 'Acima do limite padrão — verificar exclusões familiares';
      explain = 'A renda bruta informada supera 1/2 salário mínimo por pessoa. Caso existam outros benefícios mínimos de idoso/PcD na residência ou elevados gastos médicos comprovados, vale uma conferência jurídica.';
    }

    bpcOut.append(el('span', 'calc-pill ' + pillCls, pillTxt));
    bpcOut.append(el('p', '', explain));
    bpcOut.append(el('p', 'calc-note', 'Referência usada para simulação: salário mínimo de ' + brl(smRef) + '. A concessão final depende de avaliação social (e perícia médica, no caso de PcD/TEA) e conferência do CadÚnico.'));

    var msg = 'Olá, Dr. Adriano! Fiz a simulação de BPC/LOAS no site Advocacia AVM:\n' +
      '- Perfil: ' + (perfil === 'pcd' ? 'Pessoa com deficiência / TEA' : 'Pessoa idosa (65+)') + '\n' +
      '- Renda per capita estimada: ' + brl(perCapita) + ' (' + moradores + ' morador(es))\n' +
      '- CadÚnico atualizado: ' + (cad ? 'Sim' : 'Não / Em atualização') + '\n' +
      'Gostaria de orientação sobre o pedido.';
    bpcOut.append(waButton('Analisar BPC/LOAS no WhatsApp', msg));
  }

  if (bpcForm) {
    bpcForm.addEventListener('submit', function (e) {
      e.preventDefault();
      renderBpc();
    });
    renderBpc();
  }

  // =========================================================================
  // 5. VERIFICADOR DE REVISÃO DE APOSENTADORIA
  // =========================================================================
  var revForm = document.getElementById('formRevisao');
  var revOut = document.getElementById('resRevisao');

  function renderRevisao() {
    if (!revOut) return;
    var anoDib = Number(document.getElementById('vAno')?.value || 0);
    var checks = Array.prototype.slice.call(document.querySelectorAll('input[name="vMotivo"]:checked'));

    revOut.replaceChildren();

    var currentYear = new Date().getFullYear();
    if (!anoDib || anoDib < 1988 || anoDib > currentYear) {
      revOut.append(el('p', 'calc-note', 'Informe o ano aproximado do primeiro pagamento da aposentadoria e marque os itens aplicáveis.'));
      return;
    }

    var anosDecorridos = currentYear - anoDib;
    var dentroPrazo = anosDecorridos <= 10;

    var pill = el('span', dentroPrazo ? 'calc-pill calc-pill--ok' : 'calc-pill calc-pill--warn',
      dentroPrazo
        ? 'Dentro ou no limite do prazo de 10 anos (aprox. ' + anosDecorridos + ' ano(s) desde a concessão)'
        : 'Mais de 10 anos da concessão — verificar exceções (ex.: sentença trabalhista recente)'
    );
    revOut.append(pill);

    var motivoTextos = checks.map(function (c) { return c.value; });
    var summary = document.createElement('p');
    if (motivoTextos.length) {
      summary.textContent = 'Foram sinalizados ' + motivoTextos.length + ' ponto(s) de revisão (' + motivoTextos.join('; ') + '). ' +
        (dentroPrazo
          ? 'Vale realizar o cálculo completo da Carta de Concessão e do Processo Administrativo para conferir se há aumento na renda mensal e atrasados dos últimos 5 anos.'
          : 'Embora o prazo decadencial geral seja de 10 anos, hipóteses como decisão trabalhista recente ou revisão de erro material/fato novo merecem verificação específica da data exata do trânsito em julgado.');
    } else {
      summary.textContent = 'Marque uma ou mais hipóteses ao lado — ou envie sua Carta de Concessão e CNIS para conferência matemática do valor inicial do benefício.';
    }
    revOut.append(summary);
    revOut.append(el('p', 'calc-note', 'O prazo decadencial de 10 anos (art. 103 da Lei 8.213/91) é contado a partir do dia 1º do mês seguinte ao do recebimento da primeira prestação.'));

    var msg = 'Olá, Dr. Adriano! Verifiquei meu caso na Calculadora de Revisão de Aposentadoria:\n' +
      '- Ano aproximado do benefício: ' + anoDib + '\n' +
      '- Pontos marcados: ' + (motivoTextos.length ? motivoTextos.join(', ') : 'Conferência geral da Carta de Concessão') + '\n' +
      'Gostaria de saber se há viabilidade de revisão.';
    revOut.append(waButton('Conferir minha Carta de Concessão', msg));
  }

  if (revForm) {
    revForm.addEventListener('submit', function (e) {
      e.preventDefault();
      renderRevisao();
    });
    renderRevisao();
  }
})();
