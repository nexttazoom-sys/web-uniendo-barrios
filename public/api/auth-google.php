<?php
/**
 * Inicia el flujo OAuth 2.0 directo con Google (Gmail) sin Supabase.
 * Compatible con PHP 7.4+.
 */

declare(strict_types=1);
require_once __DIR__ . '/db.php';

$cfg = ub_google_config();
if (!$cfg) {
    header('Location: /economicos?oauth=pending');
    exit;
}

$state = bin2hex(random_bytes(16));
ub_set_cookie('ub_oauth_state', ub_sign_token(['state' => $state, 'exp' => time() + 600]), 600);

$params = http_build_query([
    'client_id' => $cfg['client_id'],
    'redirect_uri' => $cfg['redirect_uri'],
    'response_type' => 'code',
    'scope' => 'openid email profile',
    'state' => $state,
    'prompt' => 'select_account',
]);

header('Location: https://accounts.google.com/o/oauth2/v2/auth?' . $params);
exit;
