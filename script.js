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

  // TR / EN Dil Değiştirici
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

  // EmailJS Ayarları
  var EMAILJS_PUBLIC_KEY = 'DVL6JpL9Cfb1aJmGk';
  var EMAILJS_SERVICE_ID = 'service_3ur11jo';
  var EMAILJS_MSG_TEMPLATE_ID = 'template_cjr1yjl';
  var EMAILJS_OTP_TEMPLATE_ID = 'template_1jf2pev';

  if (window.emailjs) {
    emailjs.init({ publicKey: EMAILJS_PUBLIC_KEY });
  }

  // İki Aşamalı E-posta Doğrulamalı İletişim Formu
  var form = document.getElementById('contactForm');
  if (!form) return;

  var feedback = document.getElementById('formFeedback');
  var otpBox = document.getElementById('otpBox');
  var otpInput = document.getElementById('otpCode');
  var emailInput = document.getElementById('email');
  var submitBtn = form.querySelector('button[type="submit"]');
  var resendBtn = document.getElementById('resendOtpBtn');
  var resendTimer = null;

  var generatedOtp = null;
  var verifiedEmail = '';
  var otpExpiresAt = 0;

  function startResendCooldown() {
    if (!resendBtn) return;
    resendBtn.style.display = 'inline-block';
    resendBtn.disabled = true;
    var seconds = 10;
    resendBtn.textContent = (currentLang === 'tr' ? 'Tekrar (' : 'Resend (') + seconds + 's)';
    clearInterval(resendTimer);
    resendTimer = setInterval(function () {
      seconds--;
      resendBtn.textContent = (currentLang === 'tr' ? 'Tekrar (' : 'Resend (') + seconds + 's)';
      if (seconds <= 0) {
        clearInterval(resendTimer);
        resendBtn.disabled = false;
        resendBtn.textContent = currentLang === 'tr' ? 'Tekrar Gönder' : 'Resend';
      }
    }, 1000);
  }

  function sendOtpCode(targetEmail, isResend) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(targetEmail)) {
      feedback.textContent = currentLang === 'tr' ? 'Geçerli bir e-posta adresi girin.' : 'Please enter a valid email address.';
      feedback.className = 'form-feedback error';
      return;
    }

    generatedOtp = String(Math.floor(100000 + Math.random() * 900000));
    verifiedEmail = targetEmail;
    otpExpiresAt = Date.now() + 15 * 60 * 1000;
    var expireTimeStr = new Date(otpExpiresAt).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });

    submitBtn.disabled = true;
    if (resendBtn && isResend) {
      resendBtn.disabled = true;
      resendBtn.textContent = currentLang === 'tr' ? 'Gönderiliyor...' : 'Sending...';
    } else {
      submitBtn.textContent = currentLang === 'tr' ? 'Kod Gönderiliyor...' : 'Sending Code...';
    }

    emailjs.send(EMAILJS_SERVICE_ID, EMAILJS_OTP_TEMPLATE_ID, {
      email: targetEmail,
      passcode: generatedOtp,
      time: expireTimeStr
    }).then(function () {
      if (otpBox) otpBox.style.display = 'block';
      if (otpInput) otpInput.value = '';
      startResendCooldown();
      feedback.textContent = currentLang === 'tr'
        ? targetEmail + ' adresine 6 haneli doğrulama kodu gönderildi.'
        : 'A 6-digit verification code has been sent to ' + targetEmail + '.';
      feedback.className = 'form-feedback success';
      submitBtn.textContent = currentLang === 'tr' ? 'Kodu Onayla ve Mesajı Gönder' : 'Verify Code & Send Message';
    }).catch(function () {
      generatedOtp = null;
      feedback.textContent = currentLang === 'tr' ? 'Doğrulama kodu gönderilemedi, tekrar deneyin.' : 'Failed to send verification code, please try again.';
      feedback.className = 'form-feedback error';
      submitBtn.textContent = currentLang === 'tr' ? 'Doğrulama Kodu Gönder' : 'Send Verification Code';
      if (resendBtn) {
        resendBtn.disabled = false;
        resendBtn.textContent = currentLang === 'tr' ? 'Tekrar Gönder' : 'Resend';
      }
    }).finally(function () {
      submitBtn.disabled = false;
    });
  }

  if (resendBtn) {
    resendBtn.addEventListener('click', function () {
      var currentEmail = emailInput.value.trim();
      sendOtpCode(currentEmail, true);
    });
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    feedback.textContent = '';
    feedback.className = 'form-feedback';

    var honeypot = document.getElementById('website');
    if (honeypot && honeypot.value) return;

    var name = document.getElementById('name').value.trim();
    var email = emailInput.value.trim();
    var message = document.getElementById('message').value.trim();

    if (!name || !email || !message) {
      feedback.textContent = currentLang === 'tr' ? 'Lütfen tüm alanları doldurun.' : 'Please fill in all fields.';
      feedback.classList.add('error');
      return;
    }

    if (!generatedOtp) {
      sendOtpCode(email, false);
      return;
    }

    if (email !== verifiedEmail) {
      feedback.textContent = currentLang === 'tr'
        ? 'E-posta adresini değiştirdiniz. Lütfen "Tekrar Gönder" butonuna basarak yeni adrese kod isteyin.'
        : 'You changed the email address. Please click "Resend" to send a code to the new address.';
      feedback.classList.add('error');
      return;
    }

    var enteredCode = otpInput ? otpInput.value.trim() : '';

    if (Date.now() > otpExpiresAt) {
      generatedOtp = null;
      if (otpBox) otpBox.style.display = 'none';
      if (resendBtn) { resendBtn.style.display = 'none'; clearInterval(resendTimer); }
      feedback.textContent = currentLang === 'tr' ? 'Kodun süresi doldu. Lütfen tekrar kod isteyin.' : 'Code expired. Please request a new code.';
      feedback.classList.add('error');
      submitBtn.textContent = currentLang === 'tr' ? 'Doğrulama Kodu Gönder' : 'Send Verification Code';
      return;
    }

    if (enteredCode !== generatedOtp) {
      feedback.textContent = currentLang === 'tr' ? 'Doğrulama kodu hatalı, mailinizi kontrol edin.' : 'Invalid verification code, please check your email.';
      feedback.classList.add('error');
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = currentLang === 'tr' ? 'Mesaj Gönderiliyor...' : 'Sending Message...';

    emailjs.send(EMAILJS_SERVICE_ID, EMAILJS_MSG_TEMPLATE_ID, {
      name: name,
      email: email,
      time: new Date().toLocaleString('tr-TR'),
      message: message
    }).then(function () {
      feedback.textContent = currentLang === 'tr' ? 'E-postanız doğrulandı ve mesajınız gönderildi, teşekkürler!' : 'Email verified and message sent, thank you!';
      feedback.classList.add('success');
      form.reset();
      generatedOtp = null;
      verifiedEmail = '';
      if (otpBox) otpBox.style.display = 'none';
      if (resendBtn) { resendBtn.style.display = 'none'; clearInterval(resendTimer); }
      submitBtn.textContent = currentLang === 'tr' ? 'Doğrulama Kodu Gönder' : 'Send Verification Code';
    }).catch(function () {
      feedback.textContent = currentLang === 'tr' ? 'Mesaj gönderilemedi, lütfen tekrar deneyin.' : 'Could not send message, please try again.';
      feedback.classList.add('error');
      submitBtn.textContent = currentLang === 'tr' ? 'Kodu Onayla ve Mesajı Gönder' : 'Verify Code & Send Message';
    }).finally(function () {
      submitBtn.disabled = false;
    });
  });
});
