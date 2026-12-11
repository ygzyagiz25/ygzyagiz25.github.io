document.addEventListener('DOMContentLoaded', function () {
  // Footer yılı
  var yearEl = document.getElementById('year');
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  // Navbar: scroll edince arka planı belirginleştir
  var nav = document.getElementById('mainNav');
  window.addEventListener('scroll', function () {
    nav.classList.toggle('scrolled', window.scrollY > 10);
  });

  // Mobil menüde bir linke tıklanınca menüyü kapat
  var navLinks = document.querySelectorAll('#navMenu .nav-link');
  var collapseEl = document.getElementById('navMenu');
  navLinks.forEach(function (link) {
    link.addEventListener('click', function () {
      if (collapseEl.classList.contains('show') && window.bootstrap) {
        bootstrap.Collapse.getOrCreateInstance(collapseEl).hide();
      }
    });
  });

  // Scroll sırasında aktif bölümün linkini vurgula
  var sections = document.querySelectorAll('section[id], header[id]');
  if ('IntersectionObserver' in window) {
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

  // ---- EmailJS ayarları ----
  // https://www.emailjs.com üzerinden ücretsiz hesap açıp Gmail'inizi bağlayın,
  // bir şablon oluşturun ve aşağıdaki 3 değeri kendi bilgilerinizle değiştirin.
  var EMAILJS_PUBLIC_KEY = 'DVL6JpL9Cfb1aJmGk';
  var EMAILJS_SERVICE_ID = 'service_3ur11jo';
  var EMAILJS_TEMPLATE_ID = 'template_cjr1yjl';
  if (window.emailjs) {
    emailjs.init({ publicKey: EMAILJS_PUBLIC_KEY });
  }

  // --- İLETİŞİM FORMU: rastgele matematik doğrulaması + EmailJS ile gönderim ---
  var num1, num2;
  var captchaLabel = document.getElementById('captchaLabel');
  var captchaInput = document.getElementById('captcha');
  var feedback = document.getElementById('formFeedback');
  var form = document.getElementById('contactForm');

  function newCaptcha() {
    num1 = Math.floor(Math.random() * 9) + 1;
    num2 = Math.floor(Math.random() * 9) + 1;
    captchaLabel.textContent = 'Doğrulama: ' + num1 + ' + ' + num2 + ' = ?';
    captchaInput.value = '';
  }
  newCaptcha();

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    feedback.textContent = '';
    feedback.className = 'form-feedback';

    // Honeypot alanı doluysa bot kabul edip sessizce çık
    var honeypot = document.getElementById('website').value;
    if (honeypot) return;

    var name = document.getElementById('name').value.trim();
    var email = document.getElementById('email').value.trim();
    var message = document.getElementById('message').value.trim();
    var answer = parseInt(captchaInput.value, 10);

    if (!name || !email || !message) {
      feedback.textContent = 'Lütfen tüm alanları doldurun.';
      feedback.classList.add('error');
      return;
    }

    if (answer !== num1 + num2) {
      feedback.textContent = 'Doğrulama hatalı, lütfen tekrar deneyin.';
      feedback.classList.add('error');
      newCaptcha();
      return;
    }

    var submitBtn = form.querySelector('button[type="submit"]');
    submitBtn.disabled = true;
    feedback.textContent = 'Gönderiliyor...';

    emailjs.send(EMAILJS_SERVICE_ID, EMAILJS_TEMPLATE_ID, {
      name: name,
      email: email,
      time: new Date().toLocaleString('tr-TR'),
      message: message
    }).then(function () {
      feedback.textContent = 'Mesajınız gönderildi, teşekkürler!';
      feedback.className = 'form-feedback success';
      form.reset();
      newCaptcha();
    }).catch(function () {
      feedback.textContent = 'Bir şeyler ters gitti, lütfen tekrar deneyin.';
      feedback.className = 'form-feedback error';
    }).finally(function () {
      submitBtn.disabled = false;
    });
  });
});
