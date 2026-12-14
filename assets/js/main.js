(function () {
  'use strict';

  var yearEl = document.getElementById('currentYear');
  if (yearEl) {
    yearEl.textContent = String(new Date().getFullYear());
  }

  // Menu mobile acessível
  var toggleBtn = document.getElementById('navToggle');
  var mainNav = document.getElementById('mainNav');

  if (toggleBtn && mainNav) {
    var closeMenu = function () {
      mainNav.classList.remove('is-open');
      toggleBtn.setAttribute('aria-expanded', 'false');
    };

    toggleBtn.addEventListener('click', function () {
      var willOpen = !mainNav.classList.contains('is-open');
      mainNav.classList.toggle('is-open', willOpen);
      toggleBtn.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
    });

    mainNav.querySelectorAll('a').forEach(function (link) {
      link.addEventListener('click', closeMenu);
    });

    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && mainNav.classList.contains('is-open')) {
        closeMenu();
        toggleBtn.focus();
      }
    });
  }

  // Formulário de contato -> WhatsApp ou E-mail
  var contactForm = document.getElementById('avmContactForm');
  var feedbackEl = document.getElementById('formFeedback');
  var emailBtn = document.getElementById('sendEmailBtn');

  function collectFormData() {
    return {
      nome: (document.getElementById('cNome')?.value || '').trim(),
      telefone: (document.getElementById('cTelefone')?.value || '').trim(),
      cidade: (document.getElementById('cCidade')?.value || '').trim(),
      area: (document.getElementById('cArea')?.value || '').trim(),
      modalidade: (document.getElementById('cModalidade')?.value || '').trim(),
      mensagem: (document.getElementById('cMensagem')?.value || '').trim()
    };
  }

  function buildMessageText(data) {
    var lines = [
      'Olá, Dr. Adriano! Gostaria de agendar um atendimento pela Advocacia AVM.',
      '',
      'Nome: ' + data.nome,
      'Cidade / Região: ' + (data.cidade || 'Não informada'),
      'Área de interesse: ' + (data.area || 'A definir'),
      'Preferência: ' + (data.modalidade || 'Presencial em Santo André ou Online')
    ];
    if (data.telefone) {
      lines.push('Telefone de contato: ' + data.telefone);
    }
    if (data.mensagem) {
      lines.push('Resumo do caso: ' + data.mensagem);
    }
    return lines.join('\n');
  }

  if (contactForm) {
    contactForm.addEventListener('submit', function (event) {
      event.preventDefault();
      var data = collectFormData();
      if (!data.nome || !data.mensagem) {
        if (feedbackEl) {
          feedbackEl.textContent = 'Por favor, informe seu nome e um breve resumo da sua solicitação.';
        }
        return;
      }
      var waUrl = 'https://wa.me/5511998816709?text=' + encodeURIComponent(buildMessageText(data));
      if (feedbackEl) {
        feedbackEl.textContent = 'Abrindo conversa no WhatsApp (11) 99881-6709 com os dados preenchidos...';
      }
      window.open(waUrl, '_blank', 'noopener,noreferrer');
    });
  }

  if (emailBtn) {
    emailBtn.addEventListener('click', function () {
      var data = collectFormData();
      if (!data.nome || !data.mensagem) {
        if (feedbackEl) {
          feedbackEl.textContent = 'Preencha seu nome e um breve resumo antes de abrir o e-mail.';
        }
        return;
      }
      var subject = 'Contato Jurídico — ' + (data.area || 'Atendimento') + ' (' + data.nome + ')';
      var mailUrl = 'mailto:adrianovieiramartins@adv.oabsp.org.br?subject=' +
        encodeURIComponent(subject) + '&body=' + encodeURIComponent(buildMessageText(data));
      if (feedbackEl) {
        feedbackEl.textContent = 'Abrindo seu aplicativo de e-mail para envio ao escritório...';
      }
      window.location.href = mailUrl;
    });
  }
})();
