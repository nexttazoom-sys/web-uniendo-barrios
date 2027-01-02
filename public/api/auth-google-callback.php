<?php
/**
 * Callback OAuth 2.0 de Google (Gmail):
 * Intercambia el código por perfil verificado, crea/actualiza el usuario en SQL `profiles`
 * y emite cookie de sesión HttpOnly firmada. Compatible con PHP 7.4+.
 */

declare(strict_types=1);
require_once __DIR__ . '/db.php';

$cfg = ub_google_config();
if (!$cfg) {
    header('Location: /economicos?oauth=pending');
    exit;
}

$code = trim((string)($_GET['code'] ?? ''));
$state = trim((string)($_GET['state'] ?? ''));
$cookieState = ub_verify_token(isset($_COOKIE['ub_oauth_state']) ? (string)$_COOKIE['ub_oauth_state'] : null);
ub_set_cookie('ub_oauth_state', '', 0);

if ($code === '' || !$cookieState || !hash_equals((string)($cookieState['state'] ?? ''), $state)) {
    header('Location: /economicos?oauth=error');
    exit;
}

// 1. Intercambiar authorization code por access_token
$ch = curl_init('https://oauth2.googleapis.com/token');
curl_setopt_array($ch, [
    CURLOPT_POST => true,
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_TIMEOUT => 15,
    CURLOPT_POSTFIELDS => http_build_query([
        'code' => $code,
        'client_id' => $cfg['client_id'],
        'client_secret' => $cfg['client_secret'],
        'redirect_uri' => $cfg['redirect_uri'],
        'grant_type' => 'authorization_code',
    ]),
]);
$tokenResp = curl_exec($ch);
$httpCode = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
curl_close($ch);

$tokenData = is_string($tokenResp) ? json_decode($tokenResp, true) : null;
$accessToken = is_array($tokenData) ? (string)($tokenData['access_token'] ?? '') : '';
if ($httpCode !== 200 || $accessToken === '') {
    header('Location: /economicos?oauth=error');
    exit;
}

// 2. Obtener perfil verificado de Google
$ch2 = curl_init('https://openidconnect.googleapis.com/v1/userinfo');
curl_setopt_array($ch2, [
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_TIMEOUT => 15,
    CURLOPT_HTTPHEADER => ['Authorization: Bearer ' . $accessToken],
]);
$userResp = curl_exec($ch2);
$httpCode2 = (int)curl_getinfo($ch2, CURLINFO_HTTP_CODE);
curl_close($ch2);

$info = is_string($userResp) ? json_decode($userResp, true) : null;
if ($httpCode2 !== 200 || !is_array($info) || empty($info['sub']) || empty($info['email'])) {
    header('Location: /economicos?oauth=error');
    exit;
}

$sub = (string)$info['sub'];
$email = strtolower(trim((string)$info['email']));
$fullName = trim((string)($info['name'] ?? '')) ?: explode('@', $email)[0];
$avatar = !empty($info['picture']) ? (string)$info['picture'] : null;

$pdo = ub_db();
$stmt = $pdo->prepare('SELECT id FROM profiles WHERE google_sub = ? OR email = ? LIMIT 1');
$stmt->execute([$sub, $email]);
$existing = $stmt->fetch();

if ($existing) {
    $uid = (string)$existing['id'];
    $pdo->prepare('UPDATE profiles SET google_sub = ?, email = ?, full_name = ?, avatar_url = ? WHERE id = ?')
        ->execute([$sub, $email, $fullName, $avatar, $uid]);
} else {
    $uid = ub_uuid();
    $pdo->prepare("INSERT INTO profiles (id, google_sub, email, full_name, avatar_url, role, created_at) VALUES (?, ?, ?, ?, ?, 'usuario', ?)")
        ->execute([$uid, $sub, $email, $fullName, $avatar, ub_now_iso()]);
}

$sessionToken = ub_sign_token([
    'uid' => $uid,
    'iat' => time(),
    'exp' => time() + 14 * 86400,
]);
ub_set_cookie('ub_user_session', $sessionToken, 14 * 86400);

header('Location: /economicos?oauth=ok');
exit;
