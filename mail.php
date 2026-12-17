<?php
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-store');

function respond(bool $ok, string $code = '', int $status = 200, array $extra = []): void
{
    http_response_code($status);
    echo json_encode(['ok' => $ok, 'code' => $code] + $extra, JSON_UNESCAPED_UNICODE);
    exit;
}

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    respond(false, 'method_not_allowed', 405);
}

$config = require __DIR__ . '/config.php';
require __DIR__ . '/smtp.php';

foreach (['from_email'] as $k) {
    if (empty($config[$k]) || $config[$k] === 'DOLDUR') {
        error_log("[contact] config.php içinde '$k' doldurulmamış");
        respond(false, 'server_error', 500);
    }
}

$https = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') || (($_SERVER['SERVER_PORT'] ?? '') == 443);
session_name('contact_sess');
session_set_cookie_params(['lifetime' => 0, 'path' => '/', 'httponly' => true, 'secure' => $https, 'samesite' => 'Strict']);
session_start();

$action = (string) ($_POST['action'] ?? '');
$lang   = (($_POST['lang'] ?? 'tr') === 'en') ? 'en' : 'tr';

if (!empty($_POST['website'])) {
    respond(true, 'ok');
}

$h = function (string $s): string {
    return htmlspecialchars($s, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
};

$mailer = new SimpleMailer($config);

if ($action === 'send_otp') {
    $email = trim((string) ($_POST['email'] ?? ''));
    if (!filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($email) > 254) {
        respond(false, 'invalid_email', 422);
    }

    $now = time();
    $sent = array_values(array_filter($_SESSION['otp_sends'] ?? [], function ($t) use ($now) {
        return $t > $now - 3600;
    }));
    $last = end($sent) ?: 0;
    if ($now - $last < (int) $config['resend_cooldown']) {
        respond(false, 'cooldown', 429, ['wait' => (int) $config['resend_cooldown'] - ($now - $last)]);
    }
    if (count($sent) >= (int) $config['max_otp_per_hour']) {
        respond(false, 'too_many_requests', 429);
    }

    $otp = (string) random_int(100000, 999999);
    $ttl = (int) $config['otp_ttl_minutes'] * 60;
    $expireStr = date('H:i', $now + $ttl);

    $subject = $lang === 'tr' ? 'Doğrulama Kodunuz: ' . $otp : 'Your Verification Code: ' . $otp;
    $t = $lang === 'tr'
        ? [
            'title'   => 'Doğrulama Kodunuz',
            'intro'   => 'İletişim formundaki mesajınızı göndermek için aşağıdaki kodu forma girin.',
            'valid'   => 'Kod <b style="color:#f3f3f1">' . $expireStr . '</b> saatine kadar geçerlidir.',
            'ignore'  => 'Bu isteği siz yapmadıysanız bu e-postayı yok sayabilirsiniz.',
        ]
        : [
            'title'   => 'Your Verification Code',
            'intro'   => 'Enter the code below in the contact form to send your message.',
            'valid'   => 'This code is valid until <b style="color:#f3f3f1">' . $expireStr . '</b> (Istanbul time).',
            'ignore'  => 'If you did not request this, you can ignore this email.',
        ];

    $digits = '';
    foreach (str_split($otp) as $d) {
        $digits .= '<td style="padding:0 4px"><div style="width:44px;height:56px;line-height:56px;background:#1b1e25;border:1px solid #2c3039;border-radius:10px;font-family:\'Sora\',Arial,sans-serif;font-size:28px;font-weight:700;color:#f3f3f1;text-align:center">' . $d . '</div></td>';
    }

    $html = '<!DOCTYPE html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="dark"><meta name="supported-color-schemes" content="dark"></head>'
        . '<body style="margin:0;padding:0;background:#0b0c0f">'
        . '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#0b0c0f" style="background:#0b0c0f"><tr><td align="center" style="padding:40px 16px">'
        . '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#15171c" style="max-width:480px;background:#15171c;border:1px solid #23262d;border-radius:14px;overflow:hidden">'
        . '<tr><td height="4" bgcolor="#ff7a33" style="height:4px;line-height:4px;font-size:0;background:#ff7a33;background-image:linear-gradient(90deg,#ff7a33 0%,#ff7a33 45%,#3ddc84 75%,#ff4d6d 100%)">&nbsp;</td></tr>'
        . '<tr><td align="center" style="padding:36px 32px 8px;font-family:\'Sora\',Arial,sans-serif;font-size:13px;font-weight:600;letter-spacing:2px;text-transform:uppercase;color:#ff7a33">Yağız Gökdeniz</td></tr>'
        . '<tr><td align="center" style="padding:0 32px;font-family:\'Sora\',Arial,sans-serif;font-size:24px;font-weight:700;color:#f3f3f1">' . $t['title'] . '</td></tr>'
        . '<tr><td align="center" style="padding:12px 32px 0;font-family:\'Manrope\',Arial,sans-serif;font-size:15px;line-height:1.6;color:#9aa0ac">' . $t['intro'] . '</td></tr>'
        . '<tr><td align="center" style="padding:28px 24px"><table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center"><tr>' . $digits . '</tr></table></td></tr>'
        . '<tr><td align="center" style="padding:0 32px 32px;font-family:\'Manrope\',Arial,sans-serif;font-size:14px;color:#9aa0ac">' . $t['valid'] . '</td></tr>'
        . '<tr><td style="padding:0 32px"><div style="height:1px;line-height:1px;font-size:0;background:#23262d">&nbsp;</div></td></tr>'
        . '<tr><td align="center" style="padding:20px 32px 28px;font-family:\'Manrope\',Arial,sans-serif;font-size:12px;line-height:1.6;color:#6b7280">' . $t['ignore'] . '</td></tr>'
        . '</table>'
        . '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:480px"><tr><td align="center" style="padding:20px 16px 0;font-family:\'Manrope\',Arial,sans-serif;font-size:12px;color:#4b5060">&copy; ' . date('Y') . ' Yağız Gökdeniz</td></tr></table>'
        . '</td></tr></table></body></html>';

    try {
        $mailer->send($email, $subject, $html);
    } catch (Throwable $e) {
        error_log('[contact] OTP gönderilemedi: ' . $e->getMessage());
        respond(false, 'otp_send_failed', 502);
    }

    $sent[] = $now;
    $_SESSION['otp_sends'] = $sent;
    $_SESSION['otp'] = [
        'hash'     => password_hash($otp, PASSWORD_DEFAULT),
        'email'    => strtolower($email),
        'expires'  => $now + $ttl,
        'attempts' => 0,
    ];
    respond(true, 'otp_sent');
}

if ($action === 'send_message') {
    $name    = trim((string) ($_POST['name'] ?? ''));
    $email   = trim((string) ($_POST['email'] ?? ''));
    $message = trim((string) ($_POST['message'] ?? ''));
    $code    = trim((string) ($_POST['code'] ?? ''));

    if ($name === '' || $email === '' || $message === '') {
        respond(false, 'missing_fields', 422);
    }
    if (mb_strlen($name) > 100 || mb_strlen($message) > 5000 || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
        respond(false, 'invalid_input', 422);
    }

    $otp = $_SESSION['otp'] ?? null;
    if (!$otp) {
        respond(false, 'no_code', 400);
    }
    if (time() > $otp['expires']) {
        unset($_SESSION['otp']);
        respond(false, 'code_expired', 400);
    }
    if (strtolower($email) !== $otp['email']) {
        respond(false, 'email_changed', 400);
    }
    if (!password_verify($code, $otp['hash'])) {
        $_SESSION['otp']['attempts'] = ++$otp['attempts'];
        if ($otp['attempts'] >= (int) $config['otp_max_attempts']) {
            unset($_SESSION['otp']);
            respond(false, 'too_many_attempts', 400);
        }
        respond(false, 'invalid_code', 400);
    }

    $time = date('d.m.Y H:i');
    $html = '<div style="font-family:Arial,sans-serif;font-size:15px;color:#222">'
        . '<h2 style="margin:0 0 12px">Yeni iletişim formu mesajı</h2>'
        . '<p><b>Ad Soyad:</b> ' . $h($name) . '<br>'
        . '<b>E-posta:</b> ' . $h($email) . ' <span style="color:#2a8">(doğrulandı)</span><br>'
        . '<b>Tarih:</b> ' . $time . '</p>'
        . '<div style="white-space:pre-wrap;border-left:3px solid #ddd;padding:8px 12px;background:#fafafa">'
        . $h($message) . '</div>'
        . '<p style="color:#888;font-size:13px">Bu e-postayı yanıtladığınızda cevabınız doğrudan gönderene gider.</p></div>';

    try {
        $mailer->send($config['from_email'], 'İletişim Formu: ' . $name, $html, $email, $name);
    } catch (Throwable $e) {
        error_log('[contact] Mesaj gönderilemedi: ' . $e->getMessage());
        respond(false, 'send_failed', 502);
    }

    unset($_SESSION['otp']);
    respond(true, 'message_sent');
}

respond(false, 'unknown_action', 400);
