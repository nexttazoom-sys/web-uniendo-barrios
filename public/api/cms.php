<?php
/**
 * API REST del CMS de Agrupación Cultural Uniendo Barrios (Portada, Noticias,
 * Emprendedores, Colaboradores, Contacto y Sesión de Administrador).
 * 100% SQL en el servidor (sin Supabase). Compatible con PHP 7.4+.
 */

declare(strict_types=1);
require_once __DIR__ . '/db.php';

$pdo = ub_db();
$action = (string)($_GET['action'] ?? '');
$method = strtoupper((string)($_SERVER['REQUEST_METHOD'] ?? 'GET'));

function ub_allowed_cms_tables(): array {
    return ['banners', 'news', 'entrepreneurs', 'collaborators'];
}

function ub_format_cms_row(string $table, array $row): array {
    if ($table === 'banners') {
        $row['active'] = (bool)((int)($row['active'] ?? 1));
    }
    if ($table === 'news') {
        $gal = json_decode((string)($row['gallery_json'] ?? '[]'), true);
        $row['gallery'] = is_array($gal) ? $gal : [];
        unset($row['gallery_json']);
    }
    $row['sort_order'] = (int)($row['sort_order'] ?? 0);
    return $row;
}

function ub_require_admin(): array {
    $admin = ub_current_admin();
    if (!$admin) {
        ub_json(['ok' => false, 'error' => 'Acceso restringido.'], 401);
    }
    return $admin;
}

function ub_is_banner_visible(array $b, int $nowTs): bool {
    if (($b['status'] ?? '') !== 'published') return false;
    if (empty($b['active'])) return false;
    $pub = strtotime((string)($b['publish_at'] ?? ''));
    if ($pub === false || $pub > $nowTs) return false;
    if (!empty($b['starts_at'])) {
        $s = strtotime((string)$b['starts_at']);
        if ($s !== false && $s > $nowTs) return false;
    }
    if (!empty($b['ends_at'])) {
        $e = strtotime((string)$b['ends_at']);
        if ($e !== false && $e < $nowTs) return false;
    }
    return true;
}

// 1. Contenidos públicos
if ($action === 'public' && $method === 'GET') {
    $nowTs = time();
    $result = [];

    foreach (ub_allowed_cms_tables() as $table) {
        $rows = $pdo->query("SELECT * FROM $table ORDER BY sort_order ASC, publish_at DESC")->fetchAll();
        $out = [];
        foreach ($rows as $r) {
            $item = ub_format_cms_row($table, $r);
            if ($table === 'banners') {
                if (ub_is_banner_visible($item, $nowTs)) {
                    $out[] = $item;
                }
            } else {
                $pub = strtotime((string)($item['publish_at'] ?? ''));
                if (($item['status'] ?? '') === 'published' && $pub !== false && $pub <= $nowTs) {
                    $out[] = $item;
                }
            }
        }
        $result[$table] = $out;
    }

    ub_json(['ok' => true, 'content' => $result]);
}

// 2. Formulario de contacto público
if ($action === 'contact' && $method === 'POST') {
    $body = ub_read_json_body();
    if (!empty($body['trap'])) {
        ub_json(['ok' => true]);
    }
    $name = trim((string)($body['name'] ?? ''));
    $email = trim((string)($body['email'] ?? ''));
    $reason = trim((string)($body['reason'] ?? ''));
    $message = trim((string)($body['message'] ?? ''));

    if (mb_strlen($name) < 2 || mb_strlen($name) > 100) {
        ub_json(['ok' => false, 'error' => 'Ingresa tu nombre (al menos 2 caracteres).'], 400);
    }
    if (!filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($email) > 255) {
        ub_json(['ok' => false, 'error' => 'Ingresa un correo electrónico válido.'], 400);
    }
    if (mb_strlen($reason) < 2 || mb_strlen($reason) > 100) {
        ub_json(['ok' => false, 'error' => 'Selecciona un motivo de contacto.'], 400);
    }
    if (mb_strlen($message) < 10 || mb_strlen($message) > 5000) {
        ub_json(['ok' => false, 'error' => 'Cuéntanos un poco más (al menos 10 caracteres).'], 400);
    }

    $stmt = $pdo->prepare('INSERT INTO contact_submissions (id, name, email, reason, message, created_at) VALUES (?, ?, ?, ?, ?, ?)');
    $stmt->execute([ub_uuid(), $name, $email, $reason, $message, ub_now_iso()]);
    ub_json(['ok' => true]);
}

// 3. Login administrador con límite de intentos en SQL
if ($action === 'admin_login' && $method === 'POST') {
    $ip = ub_client_ip();
    $windowStart = time() - 15 * 60;
    $pdo->prepare('DELETE FROM login_attempts WHERE attempted_at < ?')->execute([$windowStart]);
    $cntStmt = $pdo->prepare('SELECT COUNT(*) FROM login_attempts WHERE ip = ? AND attempted_at >= ?');
    $cntStmt->execute([$ip, $windowStart]);
    if ((int)$cntStmt->fetchColumn() >= 5) {
        ub_json([
            'ok' => false,
            'message' => 'Demasiados intentos fallidos. Espera unos minutos antes de volver a intentarlo.',
        ], 429);
    }

    $body = ub_read_json_body();
    $username = trim((string)($body['username'] ?? ''));
    $password = (string)($body['password'] ?? '');

    $userHash = hash('sha256', $username);
    $passHash = hash('sha256', $password);

    if (hash_equals(UB_ADMIN_USER_HASH, $userHash) && hash_equals(UB_ADMIN_PASS_HASH, $passHash)) {
        $pdo->prepare('DELETE FROM login_attempts WHERE ip = ?')->execute([$ip]);
        $token = ub_sign_token([
            'role' => 'admin',
            'user' => $username,
            'iat' => time(),
            'exp' => time() + 7 * 86400,
        ]);
        ub_set_cookie('ub_admin_session', $token, 7 * 86400);
        ub_json(['ok' => true]);
    }

    $pdo->prepare('INSERT INTO login_attempts (id, ip, attempted_at) VALUES (?, ?, ?)')->execute([ub_uuid(), $ip, time()]);
    ub_json([
        'ok' => false,
        'message' => 'No pudimos iniciar sesión. Revisa tus datos e inténtalo nuevamente.',
    ], 401);
}

if ($action === 'admin_session' && $method === 'GET') {
    $admin = ub_current_admin();
    ub_json(['ok' => true, 'authenticated' => $admin !== null]);
}

if ($action === 'admin_logout' && $method === 'POST') {
    ub_set_cookie('ub_admin_session', '', 0);
    ub_json(['ok' => true]);
}

// 4. Datos completos de administración
if ($action === 'admin_data' && $method === 'GET') {
    ub_require_admin();
    $content = [];
    foreach (ub_allowed_cms_tables() as $table) {
        $rows = $pdo->query("SELECT * FROM $table ORDER BY sort_order ASC, created_at DESC")->fetchAll();
        $content[$table] = array_map(function ($r) use ($table) {
            return ub_format_cms_row($table, $r);
        }, $rows);
    }
    $messages = $pdo->query('SELECT * FROM contact_submissions ORDER BY created_at DESC LIMIT 200')->fetchAll();
    ub_json([
        'ok' => true,
        'mode' => 'server-sql',
        'content' => $content,
        'messages' => $messages,
    ]);
}

// 5. Crear o editar registro CMS
if ($action === 'admin_save' && $method === 'POST') {
    ub_require_admin();
    $body = ub_read_json_body();
    $table = (string)($body['table'] ?? '');
    $id = isset($body['id']) ? trim((string)$body['id']) : '';
    $rec = is_array($body['record'] ?? null) ? $body['record'] : [];

    if (!in_array($table, ub_allowed_cms_tables(), true)) {
        ub_json(['ok' => false, 'error' => 'Tabla no permitida.'], 400);
    }

    $title = trim((string)($rec['title'] ?? ''));
    if (mb_strlen($title) < 2 || mb_strlen($title) > 200) {
        ub_json(['ok' => false, 'error' => 'El título debe tener entre 2 y 200 caracteres.'], 400);
    }

    $status = (($rec['status'] ?? 'draft') === 'published') ? 'published' : 'draft';
    $publishAt = trim((string)($rec['publish_at'] ?? '')) ?: ub_now_iso();
    $sortOrder = max(0, (int)($rec['sort_order'] ?? 0));
    $image = trim((string)($rec['image'] ?? ''));
    $now = ub_now_iso();

    try {
        if ($table === 'banners') {
            $label = trim((string)($rec['label'] ?? ''));
            $textBody = (string)($rec['body'] ?? '');
            $link = trim((string)($rec['link'] ?? '/historia')) ?: '/historia';
            $emoji = trim((string)($rec['emoji'] ?? ''));
            $active = !empty($rec['active']) ? 1 : 0;
            $startsAt = !empty($rec['starts_at']) ? (string)$rec['starts_at'] : null;
            $endsAt = !empty($rec['ends_at']) ? (string)$rec['ends_at'] : null;

            if ($id !== '') {
                $stmt = $pdo->prepare('UPDATE banners SET title=?, label=?, body=?, link=?, emoji=?, image=?, sort_order=?, active=?, starts_at=?, ends_at=?, status=?, publish_at=? WHERE id=?');
                $stmt->execute([$title, $label, $textBody, $link, $emoji, $image, $sortOrder, $active, $startsAt, $endsAt, $status, $publishAt, $id]);
            } else {
                $stmt = $pdo->prepare('INSERT INTO banners (id, title, label, body, link, emoji, image, sort_order, active, starts_at, ends_at, status, publish_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
                $stmt->execute([ub_uuid(), $title, $label, $textBody, $link, $emoji, $image, $sortOrder, $active, $startsAt, $endsAt, $status, $publishAt, $now]);
            }
        } elseif ($table === 'news') {
            $slug = strtolower(trim((string)($rec['slug'] ?? '')));
            if (!preg_match('/^[a-z0-9-]+$/', $slug)) {
                ub_json(['ok' => false, 'error' => 'Enlace único (slug) inválido.'], 400);
            }
            $category = trim((string)($rec['category'] ?? 'Comunidad')) ?: 'Comunidad';
            $textBody = (string)($rec['body'] ?? '');
            $gallery = is_array($rec['gallery'] ?? null) ? array_slice($rec['gallery'], 0, 10) : [];
            $youtubeUrl = trim((string)($rec['youtube_url'] ?? ''));

            if ($id !== '') {
                $stmt = $pdo->prepare('UPDATE news SET title=?, slug=?, body=?, category=?, image=?, gallery_json=?, youtube_url=?, sort_order=?, status=?, publish_at=? WHERE id=?');
                $stmt->execute([$title, $slug, $textBody, $category, $image, json_encode($gallery), $youtubeUrl, $sortOrder, $status, $publishAt, $id]);
            } else {
                $stmt = $pdo->prepare('INSERT INTO news (id, title, slug, body, category, image, gallery_json, youtube_url, sort_order, status, publish_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
                $stmt->execute([ub_uuid(), $title, $slug, $textBody, $category, $image, json_encode($gallery), $youtubeUrl, $sortOrder, $status, $publishAt, $now]);
            }
        } elseif ($table === 'entrepreneurs') {
            $slug = strtolower(trim((string)($rec['slug'] ?? '')));
            if (!preg_match('/^[a-z0-9-]+$/', $slug)) {
                ub_json(['ok' => false, 'error' => 'Enlace único (slug) inválido.'], 400);
            }
            $category = trim((string)($rec['category'] ?? 'Emprendimiento local')) ?: 'Emprendimiento local';
            $textBody = (string)($rec['body'] ?? '');
            $youtubeUrl = trim((string)($rec['youtube_url'] ?? ''));
            if ($youtubeUrl === '') {
                ub_json(['ok' => false, 'error' => 'Ingresa el enlace de YouTube del reportaje.'], 400);
            }

            if ($id !== '') {
                $stmt = $pdo->prepare('UPDATE entrepreneurs SET title=?, slug=?, body=?, category=?, youtube_url=?, image=?, sort_order=?, status=?, publish_at=? WHERE id=?');
                $stmt->execute([$title, $slug, $textBody, $category, $youtubeUrl, $image, $sortOrder, $status, $publishAt, $id]);
            } else {
                $stmt = $pdo->prepare('INSERT INTO entrepreneurs (id, title, slug, body, category, youtube_url, image, sort_order, status, publish_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
                $stmt->execute([ub_uuid(), $title, $slug, $textBody, $category, $youtubeUrl, $image, $sortOrder, $status, $publishAt, $now]);
            }
        } elseif ($table === 'collaborators') {
            $category = trim((string)($rec['category'] ?? 'Aliado comunitario')) ?: 'Aliado comunitario';
            if ($id !== '') {
                $stmt = $pdo->prepare('UPDATE collaborators SET title=?, category=?, image=?, sort_order=?, status=?, publish_at=? WHERE id=?');
                $stmt->execute([$title, $category, $image, $sortOrder, $status, $publishAt, $id]);
            } else {
                $stmt = $pdo->prepare('INSERT INTO collaborators (id, title, category, image, sort_order, status, publish_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
                $stmt->execute([ub_uuid(), $title, $category, $image, $sortOrder, $status, $publishAt, $now]);
            }
        }
    } catch (PDOException $e) {
        ub_json(['ok' => false, 'error' => 'No pudimos guardar. Verifica que el enlace único (slug) no esté repetido.'], 400);
    }

    ub_json(['ok' => true]);
}

// 6. Reordenar registros CMS
if ($action === 'admin_reorder' && $method === 'POST') {
    ub_require_admin();
    $body = ub_read_json_body();
    $table = (string)($body['table'] ?? '');
    $items = is_array($body['items'] ?? null) ? $body['items'] : [];
    if (!in_array($table, ub_allowed_cms_tables(), true)) {
        ub_json(['ok' => false, 'error' => 'Tabla no permitida.'], 400);
    }
    $stmt = $pdo->prepare("UPDATE $table SET sort_order = ? WHERE id = ?");
    foreach ($items as $it) {
        if (isset($it['id'])) {
            $stmt->execute([max(0, (int)($it['sort_order'] ?? 0)), (string)$it['id']]);
        }
    }
    ub_json(['ok' => true]);
}

// 7. Eliminar registro CMS o mensaje
if ($action === 'admin_delete' && $method === 'POST') {
    ub_require_admin();
    $body = ub_read_json_body();
    $table = (string)($body['table'] ?? '');
    $id = trim((string)($body['id'] ?? ''));
    $allowed = array_merge(ub_allowed_cms_tables(), ['contact_submissions']);
    if (!in_array($table, $allowed, true) || $id === '') {
        ub_json(['ok' => false, 'error' => 'Parámetros inválidos.'], 400);
    }
    $pdo->prepare("DELETE FROM $table WHERE id = ?")->execute([$id]);
    ub_json(['ok' => true]);
}

// 8. Subida de imágenes al servidor (/uploads/cms/...)
if ($action === 'admin_upload' && $method === 'POST') {
    ub_require_admin();
    $table = (string)($_POST['table'] ?? 'cms');
    $url = ub_handle_image_upload('cms-' . $table, $table === 'collaborators');
    ub_json(['ok' => true, 'path' => $url, 'previewUrl' => $url]);
}

ub_json(['ok' => false, 'error' => 'Acción no encontrada.'], 404);
