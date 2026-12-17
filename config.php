<?php

if (basename($_SERVER['SCRIPT_FILENAME'] ?? '') === basename(__FILE__)) {
    http_response_code(403);
    exit;
}

date_default_timezone_set('Europe/Istanbul');

return [
    'transport'   => 'smtp',

    'smtp_host'   => 'smtp.gmail.com',
    'smtp_port'   => 465,
    'smtp_secure' => 'ssl',
    'smtp_user'   => 'ygzgokdenizz@gmail.com',
    'smtp_pass'   => 'mhyxcbhvimyyqdzr',

    'from_email'  => 'ygzgokdenizz@gmail.com',
    'from_name'   => 'Yağız Gökdeniz',

    'otp_ttl_minutes'   => 15,
    'otp_max_attempts'  => 5,
    'resend_cooldown'   => 10,
    'max_otp_per_hour'  => 6,
];
