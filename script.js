document.addEventListener('DOMContentLoaded', function () {
  var yearEl = document.getElementById('year');
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  var nav = document.getElementById('mainNav');
  if (nav) {
    window.addEventListener('scroll', function () {
      nav.classList.toggle('scrolled', window.scrollY > 10);
    });
  }

  var navLinks = document.querySelectorAll('#navMenu .nav-link');
  var collapseEl = document.getElementById('navMenu');
  navLinks.forEach(function (link) {
    link.addEventListener('click', function () {
      if (collapseEl && collapseEl.classList.contains('show') && window.bootstrap) {
        bootstrap.Collapse.getOrCreateInstance(collapseEl).hide();
      }
    });
  });

  var sections = document.querySelectorAll('section[id], header[id]');
  if ('IntersectionObserver' in window && sections.length) {
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          var id = entry.target.getAttribute('id');
          navLinks.forEach(function (link) {
            link.classList.toggle('active', link.getAttribute('href') === '#' + id);
          });
        }
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    sections.forEach(function (sec) { observer.observe(sec); });
  }

  var currentLang = localStorage.getItem('siteLang') || 'tr';
  var langBtn = document.getElementById('langToggle');

  function applyLanguage(lang) {
    currentLang = lang;
    localStorage.setItem('siteLang', lang);
    document.documentElement.lang = lang;

    document.querySelectorAll('[data-tr][data-en]').forEach(function (el) {
      el.textContent = el.getAttribute('data-' + lang);
    });

    document.querySelectorAll('[data-tr-placeholder][data-en-placeholder]').forEach(function (el) {
      el.placeholder = el.getAttribute('data-' + lang + '-placeholder');
    });

    if (langBtn) {
      langBtn.textContent = lang === 'tr' ? 'EN' : 'TR';
    }
  }

  if (langBtn) {
    langBtn.addEventListener('click', function () {
      applyLanguage(currentLang === 'tr' ? 'en' : 'tr');
    });
    applyLanguage(currentLang);
  }

  var MAIL_ENDPOINT = 'mail.php';

  function postMail(data) {
    var body = new FormData();
    Object.keys(data).forEach(function (k) { body.append(k, data[k]); });
    body.append('lang', currentLang);
    return fetch(MAIL_ENDPOINT, { method: 'POST', body: body, credentials: 'same-origin' })
      .then(function (res) {
        return res.json().catch(function () { return { ok: false, code: 'server_error' }; });
      })
      .catch(function () { return { ok: false, code: 'network_error' }; });
  }

  var MESSAGES = {
    invalid_email: ['Geçerli bir e-posta adresi girin.', 'Please enter a valid email address.'],
    cooldown: ['Lütfen birkaç saniye bekleyip tekrar deneyin.', 'Please wait a few seconds and try again.'],
    too_many_requests: ['Çok fazla kod istendi, lütfen daha sonra tekrar deneyin.', 'Too many code requests, please try again later.'],
    otp_send_failed: ['Doğrulama kodu gönderilemedi, tekrar deneyin.', 'Failed to send verification code, please try again.'],
    missing_fields: ['Lütfen tüm alanları doldurun.', 'Please fill in all fields.'],
    invalid_input: ['Girilen bilgiler geçersiz veya çok uzun.', 'The entered information is invalid or too long.'],
    no_code: ['Doğrulama kodu bulunamadı. Lütfen tekrar kod isteyin.', 'No verification code found. Please request a new code.'],
    code_expired: ['Kodun süresi doldu. Lütfen tekrar kod isteyin.', 'Code expired. Please request a new code.'],
    email_changed: ['E-posta adresini değiştirdiniz. Lütfen "Tekrar Gönder" butonuna basarak yeni adrese kod isteyin.', 'You changed the email address. Please click "Resend" to send a code to the new address.'],
    invalid_code: ['Doğrulama kodu hatalı, mailinizi kontrol edin.', 'Invalid verification code, please check your email.'],
    too_many_attempts: ['Çok fazla hatalı deneme. Lütfen yeni kod isteyin.', 'Too many wrong attempts. Please request a new code.'],
    send_failed: ['Mesaj gönderilemedi, lütfen tekrar deneyin.', 'Could not send message, please try again.'],
    network_error: ['Bağlantı hatası, lütfen tekrar deneyin.', 'Connection error, please try again.'],
    server_error: ['Sunucu hatası, lütfen daha sonra tekrar deneyin.', 'Server error, please try again later.']
  };

  function msg(code) {
    var m = MESSAGES[code] || MESSAGES.server_error;
    return currentLang === 'tr' ? m[0] : m[1];
  }

  var form = document.getElementById('contactForm');
  if (!form) return;

  var feedback = document.getElementById('formFeedback');
  var otpBox = document.getElementById('otpBox');
  var otpInput = document.getElementById('otpCode');
  var emailInput = document.getElementById('email');
  var submitBtn = form.querySelector('button[type="submit"]');
  var resendBtn = document.getElementById('resendOtpBtn');
  var resendTimer = null;

  var otpSent = false;

  function setFeedback(text, type) {
    feedback.textContent = text;
    feedback.className = 'form-feedback' + (type ? ' ' + type : '');
  }

  function label(tr, en) { return currentLang === 'tr' ? tr : en; }

  function resetOtpState() {
    otpSent = false;
    if (otpBox) otpBox.style.display = 'none';
    if (resendBtn) { resendBtn.style.display = 'none'; clearInterval(resendTimer); }
    submitBtn.textContent = label('Doğrulama Kodu Gönder', 'Send Verification Code');
  }

  function startResendCooldown(seconds) {
    if (!resendBtn) return;
    resendBtn.style.display = 'inline-block';
    resendBtn.disabled = true;
    seconds = seconds || 10;
    resendBtn.textContent = label('Tekrar (', 'Resend (') + seconds + 's)';
    clearInterval(resendTimer);
    resendTimer = setInterval(function () {
      seconds--;
      resendBtn.textContent = label('Tekrar (', 'Resend (') + seconds + 's)';
      if (seconds <= 0) {
        clearInterval(resendTimer);
        resendBtn.disabled = false;
        resendBtn.textContent = label('Tekrar Gönder', 'Resend');
      }
    }, 1000);
  }

  function sendOtpCode(targetEmail, isResend) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(targetEmail)) {
      setFeedback(msg('invalid_email'), 'error');
      return;
    }

    submitBtn.disabled = true;
    if (resendBtn && isResend) {
      resendBtn.disabled = true;
      resendBtn.textContent = label('Gönderiliyor...', 'Sending...');
    } else {
      submitBtn.textContent = label('Kod Gönderiliyor...', 'Sending Code...');
    }

    postMail({
      action: 'send_otp',
      email: targetEmail,
      website: document.getElementById('website') ? document.getElementById('website').value : ''
    }).then(function (res) {
      if (res.ok) {
        otpSent = true;
        if (otpBox) otpBox.style.display = 'block';
        if (otpInput) otpInput.value = '';
        startResendCooldown(10);
        setFeedback(label(
          targetEmail + ' adresine 6 haneli doğrulama kodu gönderildi.',
          'A 6-digit verification code has been sent to ' + targetEmail + '.'
        ), 'success');
        submitBtn.textContent = label('Kodu Onayla ve Mesajı Gönder', 'Verify Code & Send Message');
      } else {
        setFeedback(msg(res.code), 'error');
        if (res.code === 'cooldown' && otpSent) {
          startResendCooldown(res.wait || 10);
        } else if (!otpSent) {
          submitBtn.textContent = label('Doğrulama Kodu Gönder', 'Send Verification Code');
        } else if (resendBtn) {
          resendBtn.disabled = false;
          resendBtn.textContent = label('Tekrar Gönder', 'Resend');
        }
      }
    }).finally(function () {
      submitBtn.disabled = false;
    });
  }

  if (resendBtn) {
    resendBtn.addEventListener('click', function () {
      sendOtpCode(emailInput.value.trim(), true);
    });
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    setFeedback('', '');

    var honeypot = document.getElementById('website');
    if (honeypot && honeypot.value) return;

    var name = document.getElementById('name').value.trim();
    var email = emailInput.value.trim();
    var message = document.getElementById('message').value.trim();

    if (!name || !email || !message) {
      setFeedback(msg('missing_fields'), 'error');
      return;
    }

    if (!otpSent) {
      sendOtpCode(email, false);
      return;
    }

    var enteredCode = otpInput ? otpInput.value.trim() : '';
    if (!/^\d{6}$/.test(enteredCode)) {
      setFeedback(msg('invalid_code'), 'error');
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = label('Mesaj Gönderiliyor...', 'Sending Message...');

    postMail({
      action: 'send_message',
      name: name,
      email: email,
      message: message,
      code: enteredCode
    }).then(function (res) {
      if (res.ok) {
        setFeedback(label('E-postanız doğrulandı ve mesajınız gönderildi, teşekkürler!', 'Email verified and message sent, thank you!'), 'success');
        form.reset();
        resetOtpState();
        return;
      }
      setFeedback(msg(res.code), 'error');
      if (res.code === 'code_expired' || res.code === 'no_code' || res.code === 'too_many_attempts') {
        resetOtpState();
      } else {
        submitBtn.textContent = label('Kodu Onayla ve Mesajı Gönder', 'Verify Code & Send Message');
      }
    }).finally(function () {
      submitBtn.disabled = false;
    });
  });
});
