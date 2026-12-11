document.addEventListener('DOMContentLoaded', function () {
  // 1. Footer yılı
  var yearEl = document.getElementById('year');
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  // 2. Navbar scroll efekti
  var nav = document.getElementById('mainNav');
  if (nav) {
    window.addEventListener('scroll', function () {
      nav.classList.toggle('scrolled', window.scrollY > 10);
    });
  }

  // 3. Mobil menü linke tıklanınca kapansın
  var navLinks = document.querySelectorAll('#navMenu .nav-link');
  var collapseEl = document.getElementById('navMenu');
  navLinks.forEach(function (link) {
    link.addEventListener('click', function () {
      if (collapseEl && collapseEl.classList.contains('show') && window.bootstrap) {
        bootstrap.Collapse.getOrCreateInstance(collapseEl).hide();
      }
    });
  });

  // 4. Scroll sırasında aktif menü vurgusu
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

  // 5. TR / EN Dil Değiştirici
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

  // 6. EmailJS Ayarları
  var EMAILJS_PUBLIC_KEY = 'DVL6JpL9Cfb1aJmGk';
  var EMAILJS_SERVICE_ID = 'service_3ur11jo';
  var EMAILJS_MSG_TEMPLATE_ID = 'template_cjr1yjl'; // Sana gelen mesaj şablonu
  var EMAILJS_OTP_TEMPLATE_ID = 'template_1jf2pev'; // Ziyaretçiye giden 6 haneli kod şablonu

  if (window.emailjs) {
    emailjs.init({ publicKey: EMAILJS_PUBLIC_KEY });
  }

  // 7. İki Aşamalı E-posta Doğrulamalı İletişim Formu
  var form = document.getElementById('contactForm');
  if (!form) return;

  var feedback = document.getElementById('formFeedback');
  var otpBox = document.getElementById('otpBox');
  var otpInput = document.getElementById('otpCode');
  var submitBtn = form.querySelector('button[type="submit"]');
  var resendBtn = document.getElementById('resendOtpBtn');
  var resendTimer = null;

  var generatedOtp = null;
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

  if (resendBtn) {
    resendBtn.addEventListener('click', function () {
      var email = document.getElementById('email').value.trim();
      if (!email) return;

      generatedOtp = String(Math.floor(100000 + Math.random() * 900000));
      otpExpiresAt = Date.now() + 15 * 60 * 1000;
      var expireTimeStr = new Date(otpExpiresAt).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });

      resendBtn.disabled = true;
      resendBtn.textContent = currentLang === 'tr' ? 'Gönderiliyor...' : 'Sending...';

      emailjs.send(EMAILJS_SERVICE_ID, EMAILJS_OTP_TEMPLATE_ID, {
        email: email,
        passcode: generatedOtp,
        time: expireTimeStr
      }).then(function () {
        feedback.textContent = currentLang === 'tr'
          ? 'Yeni doğrulama kodu e-posta adresinize tekrar gönderildi.'
          : 'A new verification code has been resent to your email.';
        feedback.className = 'form-feedback success';
        startResendCooldown();
      }).catch(function () {
        feedback.textContent = currentLang === 'tr'
          ? 'Kod tekrar gönderilemedi, lütfen bekleyip deneyin.'
          : 'Failed to resend code, please try again.';
        feedback.className = 'form-feedback error';
        resendBtn.disabled = false;
        resendBtn.textContent = currentLang === 'tr' ? 'Tekrar Gönder' : 'Resend';
      });
    });
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    feedback.textContent = '';
    feedback.className = 'form-feedback';

    var honeypot = document.getElementById('website');
    if (honeypot && honeypot.value) return;

    var name = document.getElementById('name').value.trim();
    var email = document.getElementById('email').value.trim();
    var message = document.getElementById('message').value.trim();

    if (!name || !email || !message) {
      feedback.textContent = currentLang === 'tr' ? 'Lütfen tüm alanları doldurun.' : 'Please fill in all fields.';
      feedback.classList.add('error');
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      feedback.textContent = currentLang === 'tr' ? 'Geçerli bir e-posta adresi girin.' : 'Please enter a valid email address.';
      feedback.classList.add('error');
      return;
    }

    // AŞAMA 1: Henüz doğrulama kodu gönderilmediyse mailine 6 haneli kod yolla
    if (!generatedOtp) {
      generatedOtp = String(Math.floor(100000 + Math.random() * 900000));
      otpExpiresAt = Date.now() + 15 * 60 * 1000;

      var expireTimeStr = new Date(otpExpiresAt).toLocaleTimeString('tr-TR', {
        hour: '2-digit',
        minute: '2-digit'
      });

      submitBtn.disabled = true;
      submitBtn.textContent = currentLang === 'tr' ? 'Kod Gönderiliyor...' : 'Sending Code...';

      emailjs.send(EMAILJS_SERVICE_ID, EMAILJS_OTP_TEMPLATE_ID, {
        email: email,
        passcode: generatedOtp,
        time: expireTimeStr
      }).then(function () {
        if (otpBox) otpBox.style.display = 'block';
        document.getElementById('email').readOnly = true;
        startResendCooldown();
        feedback.textContent = currentLang === 'tr'
          ? 'E-posta adresinize 6 haneli doğrulama kodu gönderildi. Lütfen kodu girip onaylayın.'
          : 'A 6-digit verification code has been sent to your email. Please enter it to confirm.';
        feedback.classList.add('success');
        submitBtn.textContent = currentLang === 'tr' ? 'Kodu Onayla ve Mesajı Gönder' : 'Verify Code & Send Message';
      }).catch(function () {
        generatedOtp = null;
        feedback.textContent = currentLang === 'tr' ? 'Doğrulama kodu gönderilemedi, tekrar deneyin.' : 'Failed to send verification code, please try again.';
        feedback.classList.add('error');
        submitBtn.textContent = currentLang === 'tr' ? 'Doğrulama Kodu Gönder' : 'Send Verification Code';
      }).finally(function () {
        submitBtn.disabled = false;
      });

      return;
    }

    // AŞAMA 2: Kod gönderildiyse girilen kodu kontrol et ve mesajı gönder
    var enteredCode = otpInput ? otpInput.value.trim() : '';

    if (Date.now() > otpExpiresAt) {
      generatedOtp = null;
      if (otpBox) otpBox.style.display = 'none';
      if (resendBtn) { resendBtn.style.display = 'none'; clearInterval(resendTimer); }
      document.getElementById('email').readOnly = false;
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
      if (otpBox) otpBox.style.display = 'none';
      if (resendBtn) { resendBtn.style.display = 'none'; clearInterval(resendTimer); }
      document.getElementById('email').readOnly = false;
      submitBtn.textContent = currentLang === 'tr' ? 'Doğrulama Kodu Gönder' : 'Send Verification Code';
    }).catch(function () {
      feedback.textContent = currentLang === 'tr' ? 'Mesaj gönderilemedi, lütfen tekrar deneyin.' : 'Could not send message, please try again.';
      feedback.classList.add('error')
      submitBtn.textContent = currentLang === 'tr' ? 'Kodu Onayla ve Mesajı Gönder' : 'Verify Code & Send Message';
}).finally(function () {
submitBtn.disabled = false;
});
});
});
