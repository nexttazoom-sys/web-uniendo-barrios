<?php
/**
 * Capa de base de datos SQL (SQLite en servidor o MySQL vía PDO), sesiones firmadas
 * y utilidades de seguridad para uniendobarrios.cl.
 * Compatible con PHP 7.4+.
 */

declare(strict_types=1);

define('UB_DATA_DIR', __DIR__ . '/data');
define('UB_UPLOADS_DIR', dirname(__DIR__) . '/uploads');
define('UB_ADMIN_USER_HASH', '869d1c9e85778dd6a2a73383e5cbaa894cb1ce211467c2c1e4b4116691ac435e');
define('UB_ADMIN_PASS_HASH', 'a32fa0701b20480bcdadabc6c555f6dc6be6dba75d35520ff101a63268f3e049');

function ub_json($data, int $status = 200): void {
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store, no-cache, must-revalidate');
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function ub_read_json_body(): array {
    $raw = file_get_contents('php://input');
    if ($raw === false || trim($raw) === '') {
        return [];
    }
    $decoded = json_decode($raw, true);
    return is_array($decoded) ? $decoded : [];
}

function ub_uuid(): string {
    $data = random_bytes(16);
    $data[6] = chr((ord($data[6]) & 0x0f) | 0x40);
    $data[8] = chr((ord($data[8]) & 0x3f) | 0x80);
    return vsprintf('%s%s-%s-%s-%s-%s%s%s', str_split(bin2hex($data), 4));
}

function ub_now_iso(): string {
    return gmdate('Y-m-d\TH:i:s\Z');
}

function ub_client_ip(): string {
    if (!empty($_SERVER['HTTP_CF_CONNECTING_IP'])) {
        return trim((string)$_SERVER['HTTP_CF_CONNECTING_IP']);
    }
    if (!empty($_SERVER['HTTP_X_FORWARDED_FOR'])) {
        $parts = explode(',', (string)$_SERVER['HTTP_X_FORWARDED_FOR']);
        return trim($parts[0]);
    }
    return (string)($_SERVER['REMOTE_ADDR'] ?? 'unknown');
}

function ub_secret_key(): string {
    if (!is_dir(UB_DATA_DIR)) {
        @mkdir(UB_DATA_DIR, 0750, true);
    }
    $keyFile = UB_DATA_DIR . '/secret.key';
    if (is_file($keyFile)) {
        $existing = trim((string)file_get_contents($keyFile));
        if (strlen($existing) >= 32) {
            return $existing;
        }
    }
    $secret = bin2hex(random_bytes(32));
    @file_put_contents($keyFile, $secret);
    @chmod($keyFile, 0600);
    return $secret;
}

function ub_sign_token(array $payload): string {
    $json = json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    $b64 = rtrim(strtr(base64_encode((string)$json), '+/', '-_'), '=');
    $sig = hash_hmac('sha256', $b64, ub_secret_key());
    return $b64 . '.' . $sig;
}

function ub_verify_token(?string $token): ?array {
    if (!$token || strpos($token, '.') === false) {
        return null;
    }
    $parts = explode('.', $token, 2);
    $b64 = $parts[0];
    $sig = $parts[1];
    $expected = hash_hmac('sha256', $b64, ub_secret_key());
    if (!hash_equals($expected, $sig)) {
        return null;
    }
    $pad = strlen($b64) % 4;
    if ($pad > 0) {
        $b64 .= str_repeat('=', 4 - $pad);
    }
    $decoded = json_decode((string)base64_decode(strtr($b64, '-_', '+/')), true);
    if (!is_array($decoded)) {
        return null;
    }
    if (isset($decoded['exp']) && time() > (int)$decoded['exp']) {
        return null;
    }
    return $decoded;
}

function ub_is_https(): bool {
    if (!empty($_SERVER['HTTPS']) && strtolower((string)$_SERVER['HTTPS']) !== 'off') {
        return true;
    }
    if (!empty($_SERVER['HTTP_X_FORWARDED_PROTO']) && strtolower((string)$_SERVER['HTTP_X_FORWARDED_PROTO']) === 'https') {
        return true;
    }
    return false;
}

function ub_set_cookie(string $name, string $value, int $ttlSeconds): void {
    setcookie($name, $value, [
        'expires' => $ttlSeconds > 0 ? time() + $ttlSeconds : time() - 3600,
        'path' => '/',
        'secure' => ub_is_https(),
        'httponly' => true,
        'samesite' => 'Lax',
    ]);
}

function ub_current_admin(): ?array {
    $token = isset($_COOKIE['ub_admin_session']) ? (string)$_COOKIE['ub_admin_session'] : null;
    $payload = ub_verify_token($token);
    if (!$payload || ($payload['role'] ?? '') !== 'admin') {
        return null;
    }
    return $payload;
}

function ub_current_user(PDO $pdo): ?array {
    $token = isset($_COOKIE['ub_user_session']) ? (string)$_COOKIE['ub_user_session'] : null;
    $payload = ub_verify_token($token);
    if (!$payload || empty($payload['uid'])) {
        return null;
    }
    $stmt = $pdo->prepare('SELECT id, email, full_name, avatar_url, role FROM profiles WHERE id = :id LIMIT 1');
    $stmt->execute([':id' => (string)$payload['uid']]);
    $row = $stmt->fetch(PDO::FETCH_ASSOC);
    return $row ?: null;
}

function ub_google_config(): ?array {
    $file = __DIR__ . '/google-config.php';
    if (!is_file($file)) {
        return null;
    }
    $cfg = include $file;
    if (!is_array($cfg)) {
        return null;
    }
    $clientId = trim((string)($cfg['client_id'] ?? ''));
    $clientSecret = trim((string)($cfg['client_secret'] ?? ''));
    $redirectUri = trim((string)($cfg['redirect_uri'] ?? 'https://uniendobarrios.cl/api/auth-google-callback.php'));
    if ($clientId === '' || $clientSecret === '' || strpos($clientId, 'TU_GOOGLE_') === 0) {
        return null;
    }
    return [
        'client_id' => $clientId,
        'client_secret' => $clientSecret,
        'redirect_uri' => $redirectUri,
    ];
}

function ub_db(): PDO {
    static $pdo = null;
    if ($pdo instanceof PDO) {
        return $pdo;
    }

    if (!is_dir(UB_DATA_DIR)) {
        @mkdir(UB_DATA_DIR, 0750, true);
    }

    $dbConfigFile = __DIR__ . '/db-config.php';
    if (is_file($dbConfigFile)) {
        $cfg = include $dbConfigFile;
        if (is_array($cfg) && ($cfg['driver'] ?? '') === 'mysql') {
            $dsn = sprintf(
                'mysql:host=%s;port=%d;dbname=%s;charset=utf8mb4',
                (string)($cfg['host'] ?? '127.0.0.1'),
                (int)($cfg['port'] ?? 3306),
                (string)($cfg['database'] ?? '')
            );
            $pdo = new PDO($dsn, (string)($cfg['username'] ?? ''), (string)($cfg['password'] ?? ''), [
                PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            ]);
            ub_init_schema($pdo, 'mysql');
            return $pdo;
        }
    }

    $sqlitePath = UB_DATA_DIR . '/uniendobarrios.sqlite';
    $pdo = new PDO('sqlite:' . $sqlitePath, null, null, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    ]);
    $pdo->exec('PRAGMA foreign_keys = ON;');
    $pdo->exec('PRAGMA journal_mode = WAL;');
    ub_init_schema($pdo, 'sqlite');
    return $pdo;
}

function ub_init_schema(PDO $pdo, string $driver): void {
    $idType = $driver === 'mysql' ? 'VARCHAR(64) PRIMARY KEY' : 'TEXT PRIMARY KEY';
    $str = $driver === 'mysql' ? 'VARCHAR(255)' : 'TEXT';
    $short = $driver === 'mysql' ? 'VARCHAR(100)' : 'TEXT';
    $long = $driver === 'mysql' ? 'LONGTEXT' : 'TEXT';

    $pdo->exec("
        CREATE TABLE IF NOT EXISTS profiles (
            id $idType,
            google_sub $str UNIQUE,
            email $str UNIQUE,
            full_name $str NOT NULL DEFAULT '',
            avatar_url $long,
            role $short NOT NULL DEFAULT 'usuario',
            created_at $short NOT NULL
        );
    ");

    $pdo->exec("
        CREATE TABLE IF NOT EXISTS economic_categories (
            id $idType,
            name $short NOT NULL UNIQUE,
            slug $short NOT NULL UNIQUE,
            icon $short NOT NULL DEFAULT 'tag',
            sort_order INTEGER NOT NULL DEFAULT 0,
            created_at $short NOT NULL
        );
    ");

    $pdo->exec("
        CREATE TABLE IF NOT EXISTS economic_ads (
            id $idType,
            user_id $short NOT NULL,
            category_id $short NOT NULL,
            title $str NOT NULL,
            description $long NOT NULL,
            price REAL NULL,
            sector $short NOT NULL,
            contact_phone $short NOT NULL,
            images_json $long NOT NULL DEFAULT '[]',
            status $short NOT NULL DEFAULT 'pendiente',
            is_featured INTEGER NOT NULL DEFAULT 0,
            expires_at $short NOT NULL,
            created_at $short NOT NULL,
            updated_at $short NOT NULL
        );
    ");

    $pdo->exec("
        CREATE TABLE IF NOT EXISTS economic_ad_reports (
            id $idType,
            ad_id $short NOT NULL,
            reason $str NOT NULL,
            details $long NOT NULL DEFAULT '',
            reporter_id $short NULL,
            created_at $short NOT NULL
        );
    ");

    $pdo->exec("
        CREATE TABLE IF NOT EXISTS banners (
            id $idType,
            title $str NOT NULL,
            label $str NOT NULL DEFAULT '',
            body $long NOT NULL DEFAULT '',
            link $str NOT NULL DEFAULT '/historia',
            emoji $short NOT NULL DEFAULT '',
            image $long NOT NULL DEFAULT '',
            sort_order INTEGER NOT NULL DEFAULT 0,
            active INTEGER NOT NULL DEFAULT 1,
            starts_at $short NULL,
            ends_at $short NULL,
            status $short NOT NULL DEFAULT 'draft',
            publish_at $short NOT NULL,
            created_at $short NOT NULL
        );
    ");

    $pdo->exec("
        CREATE TABLE IF NOT EXISTS news (
            id $idType,
            title $str NOT NULL,
            slug $str NOT NULL UNIQUE,
            body $long NOT NULL DEFAULT '',
            category $short NOT NULL DEFAULT 'Comunidad',
            image $long NOT NULL DEFAULT '',
            gallery_json $long NOT NULL DEFAULT '[]',
            youtube_url $long NOT NULL DEFAULT '',
            sort_order INTEGER NOT NULL DEFAULT 0,
            status $short NOT NULL DEFAULT 'draft',
            publish_at $short NOT NULL,
            created_at $short NOT NULL
        );
    ");

    $pdo->exec("
        CREATE TABLE IF NOT EXISTS entrepreneurs (
            id $idType,
            title $str NOT NULL,
            slug $str NOT NULL UNIQUE,
            body $long NOT NULL DEFAULT '',
            category $short NOT NULL DEFAULT 'Emprendimiento local',
            youtube_url $long NOT NULL DEFAULT '',
            image $long NOT NULL DEFAULT '',
            sort_order INTEGER NOT NULL DEFAULT 0,
            status $short NOT NULL DEFAULT 'draft',
            publish_at $short NOT NULL,
            created_at $short NOT NULL
        );
    ");

    $pdo->exec("
        CREATE TABLE IF NOT EXISTS collaborators (
            id $idType,
            title $str NOT NULL,
            category $short NOT NULL DEFAULT 'Aliado comunitario',
            image $long NOT NULL DEFAULT '',
            sort_order INTEGER NOT NULL DEFAULT 0,
            status $short NOT NULL DEFAULT 'draft',
            publish_at $short NOT NULL,
            created_at $short NOT NULL
        );
    ");

    $pdo->exec("
        CREATE TABLE IF NOT EXISTS contact_submissions (
            id $idType,
            name $str NOT NULL,
            email $str NOT NULL,
            reason $short NOT NULL,
            message $long NOT NULL,
            created_at $short NOT NULL
        );
    ");

    $pdo->exec("
        CREATE TABLE IF NOT EXISTS login_attempts (
            id $idType,
            ip $short NOT NULL,
            attempted_at INTEGER NOT NULL
        );
    ");

    ub_seed_defaults($pdo);
}

function ub_seed_defaults(PDO $pdo): void {
    $now = ub_now_iso();

    // 1. Seed 8 categorías de Económicos
    $catCount = (int)$pdo->query('SELECT COUNT(*) FROM economic_categories')->fetchColumn();
    if ($catCount === 0) {
        $cats = [
            ['cat-vehiculos', 'Vehículos', 'vehiculos', 'car', 0],
            ['cat-propiedades', 'Propiedades y Arriendos', 'propiedades-y-arriendos', 'home', 1],
            ['cat-empleos', 'Empleos', 'empleos', 'briefcase', 2],
            ['cat-servicios', 'Servicios y Oficios', 'servicios-y-oficios', 'wrench', 3],
            ['cat-compraventa', 'Compra y Venta', 'compra-y-venta', 'shopping-bag', 4],
            ['cat-emprendimientos', 'Emprendimientos Locales', 'emprendimientos-locales', 'store', 5],
            ['cat-mascotas', 'Mascotas', 'mascotas', 'paw-print', 6],
            ['cat-otros', 'Otros', 'otros', 'tag', 7],
        ];
        $stmt = $pdo->prepare('INSERT INTO economic_categories (id, name, slug, icon, sort_order, created_at) VALUES (?, ?, ?, ?, ?, ?)');
        foreach ($cats as $c) {
            $stmt->execute([$c[0], $c[1], $c[2], $c[3], $c[4], $now]);
        }
    }

    // 2. Seed perfil institucional
    $profExists = (int)$pdo->query("SELECT COUNT(*) FROM profiles WHERE id = 'seed-admin'")->fetchColumn();
    if ($profExists === 0) {
        $stmt = $pdo->prepare('INSERT INTO profiles (id, google_sub, email, full_name, avatar_url, role, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)');
        $stmt->execute(['seed-admin', null, 'contacto@uniendobarrios.cl', 'Agrupación Uniendo Barrios', '/images/logo-uniendo-barrios.jpg', 'admin', $now]);
    }

    // 3. Seed avisos iniciales de Económicos
    $adCount = (int)$pdo->query('SELECT COUNT(*) FROM economic_ads')->fetchColumn();
    if ($adCount === 0) {
        $expires = gmdate('Y-m-d\TH:i:s\Z', time() + 30 * 86400);
        $d1 = gmdate('Y-m-d\TH:i:s\Z', time() - 86400);
        $d2 = gmdate('Y-m-d\TH:i:s\Z', time() - 2 * 86400);
        $d3 = gmdate('Y-m-d\TH:i:s\Z', time() - 3 * 86400);
        $d4 = gmdate('Y-m-d\TH:i:s\Z', time() - 4 * 86400);

        $ads = [
            [
                'ad-destacado-uniendo-barrios',
                'seed-admin',
                'cat-emprendimientos',
                'Espacio Destacado para Emprendedores de Estación Paipote',
                "Difunde tu pyme, oficio o emprendimiento local ante vecinos de Estación Paipote, Paipote, Copiapó y Tierra Amarilla.\n\nPublica gratis con tu cuenta de Gmail o escríbenos por WhatsApp para destacar tu aviso comunitario junto a Agrupación Cultural Uniendo Barrios.",
                null,
                'Estación Paipote',
                '+56951409184',
                json_encode(['/images/og-social.jpg']),
                'aprobado',
                1,
                $expires,
                $d1,
                $d1,
            ],
            [
                'ad-servicios-gasfiteria',
                'seed-admin',
                'cat-servicios',
                'Gasfitería y reparaciones domiciliarias en Paipote y Copiapó',
                "Instalación de calefont, destape de cañerías, cambios de llaves y reparaciones de emergencia a domicilio en Estación Paipote, Paipote y Copiapó.\n\nPresupuesto sin compromiso por WhatsApp. Atención de lunes a sábado.",
                25000,
                'Paipote',
                '+56951409184',
                '[]',
                'aprobado',
                0,
                $expires,
                $d2,
                $d2,
            ],
            [
                'ad-flete-regional',
                'seed-admin',
                'cat-vehiculos',
                'Fletes y traslados Copiapó – Estación Paipote – Tierra Amarilla',
                "Servicio de flete en camioneta amplia para mudanzas pequeñas, materiales de construcción y encomiendas locales.\n\nPuntualidad y tarifa justa para vecinos del sector.",
                18000,
                'Copiapó',
                '+56951409184',
                '[]',
                'aprobado',
                0,
                $expires,
                $d3,
                $d3,
            ],
            [
                'ad-panaderia-tierra-amarilla',
                'seed-admin',
                'cat-emprendimientos',
                'Pan amasado y empanadas caseras a pedido los fines de semana',
                "Elaboración artesanal cada sábado y domingo: pan amasado tibio, empanadas de pino al horno y sopaipillas.\n\nEntregas coordinadas en Tierra Amarilla y Estación Paipote.",
                2200,
                'Tierra Amarilla',
                '+56951409184',
                '[]',
                'aprobado',
                0,
                $expires,
                $d4,
                $d4,
            ],
        ];
        $stmt = $pdo->prepare('INSERT INTO economic_ads (id, user_id, category_id, title, description, price, sector, contact_phone, images_json, status, is_featured, expires_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
        foreach ($ads as $a) {
            $stmt->execute($a);
        }
    }

    // 4. Seed Banners iniciales
    $bannerCount = (int)$pdo->query('SELECT COUNT(*) FROM banners')->fetchColumn();
    if ($bannerCount === 0) {
        $stmt = $pdo->prepare('INSERT INTO banners (id, title, label, body, link, emoji, image, sort_order, active, starts_at, ends_at, status, publish_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
        $stmt->execute([
            '00000000-0000-4000-8000-000000000101',
            'Rescatando la memoria de Paipote',
            'ENCUENTRO COMUNITARIO',
            'Conociendo y rescatando la memoria, la historia y la identidad de Paipote. Juntos reconociéndolos en la historia.',
            '/historia',
            '',
            '/images/afiche-paipote.jpg',
            0,
            1,
            null,
            null,
            'published',
            '2026-01-01T12:00:00Z',
            '2026-01-01T12:00:00Z',
        ]);
        $stmt->execute([
            '00000000-0000-4000-8000-000000000103',
            'Oferta de temporada',
            'SÚMATE A UNIENDO BARRIOS',
            'Promociones especiales para familias y grupos en nuestros talleres comunitarios. ¡Cupos limitados!',
            '/contacto',
            '🎁',
            '/images/og-social.jpg',
            1,
            1,
            null,
            null,
            'published',
            '2026-01-01T12:00:00Z',
            '2026-01-01T12:00:00Z',
        ]);
    }

    // 5. Seed Noticias iniciales
    $newsCount = (int)$pdo->query('SELECT COUNT(*) FROM news')->fetchColumn();
    if ($newsCount === 0) {
        $stmt = $pdo->prepare('INSERT INTO news (id, title, slug, body, category, image, gallery_json, youtube_url, sort_order, status, publish_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
        $stmt->execute([
            '00000000-0000-4000-8000-000000000301',
            'Un encuentro con la memoria de nuestro Paipote',
            'un-encuentro-con-la-memoria',
            "Nos reunimos en comunidad para reconocer nuestra historia y compartir la identidad que nos une en Paipote.\n\nLa iniciativa cuenta con el auspicio de **Kinross** y la participación de las agrupaciones comunitarias de Paipote.",
            'Cultura',
            '/images/afiche-paipote.jpg',
            json_encode(['/images/afiche-paipote.jpg']),
            '',
            0,
            'published',
            '2026-12-09T12:00:00Z',
            '2026-12-09T12:00:00Z',
        ]);
    }

    // 6. Seed Colaboradores iniciales
    $collabCount = (int)$pdo->query('SELECT COUNT(*) FROM collaborators')->fetchColumn();
    if ($collabCount === 0) {
        $stmt = $pdo->prepare('INSERT INTO collaborators (id, title, category, image, sort_order, status, publish_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
        $stmt->execute([
            '00000000-0000-4000-8000-000000000501',
            'Kalambrester United Fútbol Club',
            'Agrupación fundadora',
            '',
            0,
            'published',
            '2026-01-01T12:00:00Z',
            '2026-01-01T12:00:00Z',
        ]);
        $stmt->execute([
            '00000000-0000-4000-8000-000000000502',
            'Kinross',
            'Auspiciador',
            '',
            1,
            'published',
            '2026-01-01T12:00:00Z',
            '2026-01-01T12:00:00Z',
        ]);
    }
}

function ub_handle_image_upload(string $subdir, bool $allowSvg = false): string {
    if (empty($_FILES['file']) || !is_uploaded_file($_FILES['file']['tmp_name'])) {
        ub_json(['ok' => false, 'error' => 'No se recibió ninguna imagen válida.'], 400);
    }

    $file = $_FILES['file'];
    if (($file['error'] ?? UPLOAD_ERR_OK) !== UPLOAD_ERR_OK) {
        ub_json(['ok' => false, 'error' => 'Error al recibir el archivo en el servidor.'], 400);
    }
    if ((int)$file['size'] > 6 * 1024 * 1024) {
        ub_json(['ok' => false, 'error' => 'La imagen supera el máximo de 6 MB.'], 400);
    }

    $tmp = (string)$file['tmp_name'];
    $ext = '';
    $imgInfo = @getimagesize($tmp);
    if ($imgInfo !== false) {
        $mime = (string)($imgInfo['mime'] ?? '');
        if ($mime === 'image/jpeg') $ext = 'jpg';
        elseif ($mime === 'image/png') $ext = 'png';
        elseif ($mime === 'image/webp') $ext = 'webp';
        elseif ($mime === 'image/gif') $ext = 'gif';
    } elseif ($allowSvg) {
        $raw = (string)file_get_contents($tmp, false, null, 0, 2048);
        if (stripos($raw, '<svg') !== false && stripos($raw, '<script') === false) {
            $ext = 'svg';
        }
    }

    if ($ext === '') {
        ub_json(['ok' => false, 'error' => 'Formato de imagen no permitido (usa JPG, PNG o WebP).'], 400);
    }

    $cleanSub = preg_replace('/[^a-z0-9_-]/', '', strtolower($subdir)) ?: 'general';
    $destDir = UB_UPLOADS_DIR . '/' . $cleanSub;
    if (!is_dir($destDir)) {
        @mkdir($destDir, 0755, true);
    }

    $fileName = date('Ymd-His') . '-' . bin2hex(random_bytes(5)) . '.' . $ext;
    $destPath = $destDir . '/' . $fileName;
    if (!move_uploaded_file($tmp, $destPath)) {
        ub_json(['ok' => false, 'error' => 'No pudimos guardar la imagen en el servidor.'], 500);
    }

    return '/uploads/' . $cleanSub . '/' . $fileName;
}
