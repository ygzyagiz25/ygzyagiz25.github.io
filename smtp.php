<?php

if (basename($_SERVER['SCRIPT_FILENAME'] ?? '') === basename(__FILE__)) {
    http_response_code(403);
    exit;
}

class SimpleMailer
{
    private array $cfg;
    private $sock = null;

    public function __construct(array $cfg)
    {
        $this->cfg = $cfg;
    }

    public function send(string $to, string $subject, string $html, ?string $replyTo = null, ?string $replyName = null): void
    {
        $fromEmail = self::clean($this->cfg['from_email']);
        $fromName  = self::clean($this->cfg['from_name'] ?? '');
        $to        = self::clean($to);

        $domain = substr(strrchr($fromEmail, '@') ?: '@localhost', 1);
        $headers = [
            'Date: ' . date('r'),
            'From: ' . self::addr($fromEmail, $fromName),
            'To: ' . self::addr($to, ''),
            'Subject: ' . self::encodeHeader($subject),
            'Message-ID: <' . bin2hex(random_bytes(12)) . '@' . $domain . '>',
            'MIME-Version: 1.0',
            'Content-Type: text/html; charset=UTF-8',
            'Content-Transfer-Encoding: base64',
        ];
        if ($replyTo) {
            $headers[] = 'Reply-To: ' . self::addr(self::clean($replyTo), self::clean($replyName ?? ''));
        }
        $body = rtrim(chunk_split(base64_encode($html), 76, "\r\n"));

        if (($this->cfg['transport'] ?? 'smtp') === 'mail') {
            $extra = array_values(array_filter($headers, function ($h) {
                return stripos($h, 'To:') !== 0 && stripos($h, 'Subject:') !== 0;
            }));
            $ok = mail($to, self::encodeHeader($subject), $body, implode("\r\n", $extra), '-f' . $fromEmail);
            if (!$ok) {
                throw new RuntimeException('mail() başarısız');
            }
            return;
        }

        $this->smtpSend($fromEmail, $to, implode("\r\n", $headers) . "\r\n\r\n" . $body);
    }

    private function smtpSend(string $from, string $to, string $data): void
    {
        $host   = $this->cfg['smtp_host'];
        $port   = (int) $this->cfg['smtp_port'];
        $secure = strtolower((string) ($this->cfg['smtp_secure'] ?? ''));
        $scheme = $secure === 'ssl' ? 'ssl://' : 'tcp://';

        $ctx = stream_context_create(['ssl' => [
            'verify_peer' => true,
            'verify_peer_name' => true,
            'SNI_enabled' => true,
            'peer_name' => $host,
        ]]);
        $this->sock = @stream_socket_client($scheme . $host . ':' . $port, $errno, $errstr, 15, STREAM_CLIENT_CONNECT, $ctx);
        if (!$this->sock) {
            throw new RuntimeException("SMTP bağlantı hatası: $errstr ($errno)");
        }
        stream_set_timeout($this->sock, 15);

        try {
            $this->expect([220]);
            $ehlo = 'EHLO ' . ($_SERVER['SERVER_NAME'] ?? 'localhost');
            $this->cmd($ehlo, [250]);

            if ($secure === 'tls') {
                $this->cmd('STARTTLS', [220]);
                $method = STREAM_CRYPTO_METHOD_TLS_CLIENT;
                if (defined('STREAM_CRYPTO_METHOD_TLSv1_2_CLIENT')) $method |= STREAM_CRYPTO_METHOD_TLSv1_2_CLIENT;
                if (defined('STREAM_CRYPTO_METHOD_TLSv1_3_CLIENT')) $method |= STREAM_CRYPTO_METHOD_TLSv1_3_CLIENT;
                if (!stream_socket_enable_crypto($this->sock, true, $method)) {
                    throw new RuntimeException('STARTTLS başarısız');
                }
                $this->cmd($ehlo, [250]);
            }

            if (($this->cfg['smtp_user'] ?? '') !== '') {
                $this->cmd('AUTH LOGIN', [334]);
                $this->cmd(base64_encode($this->cfg['smtp_user']), [334]);
                $this->cmd(base64_encode($this->cfg['smtp_pass']), [235]);
            }

            $this->cmd("MAIL FROM:<$from>", [250]);
            $this->cmd("RCPT TO:<$to>", [250, 251]);
            $this->cmd('DATA', [354]);
            $this->write($data . "\r\n.\r\n");
            $this->expect([250]);
            @fwrite($this->sock, "QUIT\r\n");
        } finally {
            fclose($this->sock);
            $this->sock = null;
        }
    }

    private function cmd(string $line, array $codes): void
    {
        $this->write($line . "\r\n");
        $this->expect($codes);
    }

    private function write(string $s): void
    {
        if (fwrite($this->sock, $s) === false) {
            throw new RuntimeException('SMTP yazma hatası');
        }
    }

    private function expect(array $codes): void
    {
        $resp = '';
        while (($line = fgets($this->sock, 1024)) !== false) {
            $resp .= $line;
            if (strlen($line) < 4 || $line[3] === ' ') break;
        }
        $code = (int) substr($resp, 0, 3);
        if (!in_array($code, $codes, true)) {
            throw new RuntimeException('SMTP hatası: ' . trim($resp));
        }
    }

    private static function clean(string $s): string
    {
        return trim(str_replace(["\r", "\n", "\0"], '', $s));
    }

    private static function encodeHeader(string $s): string
    {
        $s = self::clean($s);
        return preg_match('/[^\x20-\x7E]/', $s) ? '=?UTF-8?B?' . base64_encode($s) . '?=' : $s;
    }

    private static function addr(string $email, string $name): string
    {
        if ($name === '') return "<$email>";
        $name = preg_match('/[^\x20-\x7E]/', $name)
            ? self::encodeHeader($name)
            : '"' . addcslashes($name, '"\\') . '"';
        return "$name <$email>";
    }
}
