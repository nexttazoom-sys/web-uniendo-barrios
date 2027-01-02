<?php
/**
 * API REST de "Los Económicos de Uniendo Barrios" sobre SQL en el servidor.
 * Estación Paipote, Paipote, Copiapó y Tierra Amarilla.
 * Compatible con PHP 7.4+.
 */

declare(strict_types=1);
require_once __DIR__ . '/db.php';

$pdo = ub_db();
$action = (string)($_GET['action'] ?? '');
$method = strtoupper((string)($_SERVER['REQUEST_METHOD'] ?? 'GET'));

function ub_allowed_sectors(): array {
    return ['Estación Paipote', 'Paipote', 'Copiapó', 'Tierra Amarilla'];
}

function ub_allowed_statuses(): array {
    return ['pendiente', 'aprobado', 'pausado', 'rechazado'];
}

function ub_normalize_phone(string $raw): ?string {
    $digits = preg_replace('/\D+/', '', $raw);
    if (preg_match('/^569\d{8}$/', $digits)) return '+' . $digits;
    if (preg_match('/^9\d{8}$/', $digits)) return '+56' . $digits;
    if (preg_match('/^09\d{8}$/', $digits)) return '+56' . substr($digits, 1);
    return null;
}

function ub_slugify(string $text): string {
    $map = [
        'á' => 'a', 'é' => 'e', 'í' => 'i', 'ó' => 'o', 'ú' => 'u', 'ü' => 'u', 'ñ' => 'n',
        'Á' => 'a', 'É' => 'e', 'Í' => 'i', 'Ó' => 'o', 'Ú' => 'u', 'Ü' => 'u', 'Ñ' => 'n',
    ];
    $s = strtolower(strtr(trim($text), $map));
    $s = preg_replace('/[^a-z0-9]+/', '-', $s);
    return trim((string)$s, '-');
}

function ub_format_ad(array $row): array {
    $images = json_decode((string)($row['images_json'] ?? '[]'), true);
    return [
        'id' => (string)$row['id'],
        'user_id' => (string)$row['user_id'],
        'category_id' => (string)$row['category_id'],
        'title' => (string)$row['title'],
        'description' => (string)$row['description'],
        'price' => $row['price'] === null ? null : (float)$row['price'],
        'sector' => (string)$row['sector'],
        'contact_phone' => (string)$row['contact_phone'],
        'images' => is_array($images) ? $images : [],
        'status' => (string)$row['status'],
        'is_featured' => (bool)((int)$row['is_featured']),
        'expires_at' => (string)$row['expires_at'],
        'created_at' => (string)$row['created_at'],
        'updated_at' => (string)$row['updated_at'],
        'author_name' => (string)($row['author_name'] ?? 'Vecino de la comunidad'),
        'author_avatar' => $row['author_avatar'] ?? null,
    ];
}

function ub_is_econ_admin(PDO $pdo): bool {
    if (ub_current_admin() !== null) {
        return true;
    }
    $user = ub_current_user($pdo);
    return $user !== null && ($user['role'] ?? '') === 'admin';
}

// 1. Listado público (solo aprobados vigentes)
if ($action === 'public' && $method === 'GET') {
    $cats = $pdo->query('SELECT id, name, slug, icon, sort_order FROM economic_categories ORDER BY sort_order ASC, name ASC')->fetchAll();
    foreach ($cats as &$c) {
        $c['sort_order'] = (int)$c['sort_order'];
    }
    unset($c);

    $now = ub_now_iso();
    $stmt = $pdo->prepare("
        SELECT a.*, p.full_name AS author_name, p.avatar_url AS author_avatar
        FROM economic_ads a
        LEFT JOIN profiles p ON p.id = a.user_id
        WHERE a.status = 'aprobado' AND a.expires_at > ?
        ORDER BY a.is_featured DESC, a.created_at DESC
        LIMIT 200
    ");
    $stmt->execute([$now]);
    $ads = array_map('ub_format_ad', $stmt->fetchAll());

    ub_json([
        'ok' => true,
        'mode' => 'server-sql',
        'categories' => $cats,
        'ads' => $ads,
    ]);
}

// 2. Detalle de aviso
if ($action === 'detail' && $method === 'GET') {
    $id = trim((string)($_GET['id'] ?? ''));
    if ($id === '') {
        ub_json(['ok' => false, 'error' => 'Falta el identificador del aviso.'], 400);
    }

    $cats = $pdo->query('SELECT id, name, slug, icon, sort_order FROM economic_categories ORDER BY sort_order ASC, name ASC')->fetchAll();
    foreach ($cats as &$c) {
        $c['sort_order'] = (int)$c['sort_order'];
    }
    unset($c);

    $stmt = $pdo->prepare('
        SELECT a.*, p.full_name AS author_name, p.avatar_url AS author_avatar
        FROM economic_ads a
        LEFT JOIN profiles p ON p.id = a.user_id
        WHERE a.id = ?
        LIMIT 1
    ');
    $stmt->execute([$id]);
    $row = $stmt->fetch();

    if (!$row) {
        ub_json(['ok' => true, 'ad' => null, 'categories' => $cats, 'related' => []]);
    }

    $user = ub_current_user($pdo);
    $isOwner = $user && ($user['id'] === $row['user_id']);
    $isAdmin = ub_is_econ_admin($pdo);
    $isApprovedAndActive = ($row['status'] === 'aprobado') && ((string)$row['expires_at'] > ub_now_iso());

    if (!$isApprovedAndActive && !$isOwner && !$isAdmin) {
        ub_json(['ok' => true, 'ad' => null, 'categories' => $cats, 'related' => []]);
    }

    $ad = ub_format_ad($row);
    $relStmt = $pdo->prepare("
        SELECT a.*, p.full_name AS author_name, p.avatar_url AS author_avatar
        FROM economic_ads a
        LEFT JOIN profiles p ON p.id = a.user_id
        WHERE a.status = 'aprobado' AND a.expires_at > ? AND a.category_id = ? AND a.id <> ?
        ORDER BY a.is_featured DESC, a.created_at DESC
        LIMIT 3
    ");
    $relStmt->execute([ub_now_iso(), $ad['category_id'], $ad['id']]);
    $related = array_map('ub_format_ad', $relStmt->fetchAll());

    ub_json([
        'ok' => true,
        'ad' => $ad,
        'categories' => $cats,
        'related' => $related,
    ]);
}

// 3. Sesión de usuario Gmail actual + estado de Google OAuth
if ($action === 'me' && $method === 'GET') {
    $user = ub_current_user($pdo);
    ub_json([
        'ok' => true,
        'user' => $user,
        'google_oauth_configured' => ub_google_config() !== null,
    ]);
}

if ($action === 'logout' && $method === 'POST') {
    ub_set_cookie('ub_user_session', '', 0);
    ub_json(['ok' => true]);
}

// 4. Mis Avisos (usuario Gmail logueado)
if ($action === 'my_ads' && $method === 'GET') {
    $user = ub_current_user($pdo);
    if (!$user) {
        ub_json(['ok' => false, 'error' => 'Inicia sesión con Gmail para ver tus avisos.'], 401);
    }
    $stmt = $pdo->prepare('
        SELECT a.*, p.full_name AS author_name, p.avatar_url AS author_avatar
        FROM economic_ads a
        LEFT JOIN profiles p ON p.id = a.user_id
        WHERE a.user_id = ?
        ORDER BY a.created_at DESC
        LIMIT 100
    ');
    $stmt->execute([$user['id']]);
    $ads = array_map('ub_format_ad', $stmt->fetchAll());
    ub_json(['ok' => true, 'ads' => $ads]);
}

// 5. Crear o editar aviso (usuario Gmail o admin)
if ($action === 'save_ad' && $method === 'POST') {
    $user = ub_current_user($pdo);
    $isAdmin = ub_is_econ_admin($pdo);
    if (!$user && !$isAdmin) {
        ub_json(['ok' => false, 'error' => 'Debes iniciar sesión con Gmail antes de publicar un aviso.'], 401);
    }

    $body = ub_read_json_body();
    $id = isset($body['id']) ? trim((string)$body['id']) : '';
    $categoryId = trim((string)($body['category_id'] ?? ''));
    $title = trim((string)($body['title'] ?? ''));
    $description = trim((string)($body['description'] ?? ''));
    $sector = trim((string)($body['sector'] ?? ''));
    $phone = ub_normalize_phone((string)($body['contact_phone'] ?? ''));
    $rawPrice = $body['price'] ?? null;
    $price = ($rawPrice === null || $rawPrice === '') ? null : (float)$rawPrice;
    $images = is_array($body['images'] ?? null) ? array_slice(array_values($body['images']), 0, 3) : [];

    if (mb_strlen($title) < 3 || mb_strlen($title) > 80) {
        ub_json(['ok' => false, 'error' => 'El título debe tener entre 3 y 80 caracteres.'], 400);
    }
    if (mb_strlen($description) < 10 || mb_strlen($description) > 3000) {
        ub_json(['ok' => false, 'error' => 'La descripción debe tener al menos 10 caracteres.'], 400);
    }
    if (!in_array($sector, ub_allowed_sectors(), true)) {
        ub_json(['ok' => false, 'error' => 'Selecciona un sector válido.'], 400);
    }
    if ($phone === null) {
        ub_json(['ok' => false, 'error' => 'Ingresa un WhatsApp chileno válido (ej. +56912345678).'], 400);
    }
    if ($price !== null && $price < 0) {
        ub_json(['ok' => false, 'error' => 'El precio no puede ser negativo.'], 400);
    }

    $catCheck = $pdo->prepare('SELECT COUNT(*) FROM economic_categories WHERE id = ?');
    $catCheck->execute([$categoryId]);
    if ((int)$catCheck->fetchColumn() === 0) {
        ub_json(['ok' => false, 'error' => 'Categoría inválida.'], 400);
    }

    $now = ub_now_iso();
    if ($id !== '') {
        $existingStmt = $pdo->prepare('SELECT * FROM economic_ads WHERE id = ? LIMIT 1');
        $existingStmt->execute([$id]);
        $existing = $existingStmt->fetch();
        if (!$existing) {
            ub_json(['ok' => false, 'error' => 'Aviso no encontrado.'], 404);
        }
        if (!$isAdmin && (!$user || $existing['user_id'] !== $user['id'])) {
            ub_json(['ok' => false, 'error' => 'Solo puedes editar tus propios avisos.'], 403);
        }
        $nextStatus = (string)$existing['status'];
        if (!$isAdmin && $nextStatus === 'rechazado') {
            $nextStatus = 'pendiente';
        }
        $stmt = $pdo->prepare('UPDATE economic_ads SET category_id=?, title=?, description=?, price=?, sector=?, contact_phone=?, images_json=?, status=?, updated_at=? WHERE id=?');
        $stmt->execute([$categoryId, $title, $description, $price, $sector, $phone, json_encode($images), $nextStatus, $now, $id]);
    } else {
        $ownerId = $user ? (string)$user['id'] : 'seed-admin';
        $initialStatus = $isAdmin ? 'aprobado' : 'pendiente';
        $expires = gmdate('Y-m-d\TH:i:s\Z', time() + 30 * 86400);
        $stmt = $pdo->prepare('INSERT INTO economic_ads (id, user_id, category_id, title, description, price, sector, contact_phone, images_json, status, is_featured, expires_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?)');
        $stmt->execute([ub_uuid(), $ownerId, $categoryId, $title, $description, $price, $sector, $phone, json_encode($images), $initialStatus, $expires, $now, $now]);
    }

    ub_json(['ok' => true]);
}

// 6. Pausar / reactivar aviso propio
if ($action === 'user_status' && $method === 'POST') {
    $user = ub_current_user($pdo);
    $isAdmin = ub_is_econ_admin($pdo);
    if (!$user && !$isAdmin) {
        ub_json(['ok' => false, 'error' => 'Debes iniciar sesión.'], 401);
    }

    $body = ub_read_json_body();
    $id = trim((string)($body['id'] ?? ''));
    $status = trim((string)($body['status'] ?? ''));
    if (!in_array($status, ['pausado', 'aprobado'], true)) {
        ub_json(['ok' => false, 'error' => 'Estado no permitido.'], 400);
    }

    $stmt = $pdo->prepare('SELECT * FROM economic_ads WHERE id = ? LIMIT 1');
    $stmt->execute([$id]);
    $ad = $stmt->fetch();
    if (!$ad) {
        ub_json(['ok' => false, 'error' => 'Aviso no encontrado.'], 404);
    }
    if (!$isAdmin && (!$user || $ad['user_id'] !== $user['id'])) {
        ub_json(['ok' => false, 'error' => 'No tienes permiso sobre este aviso.'], 403);
    }
    if (!$isAdmin && in_array($ad['status'], ['pendiente', 'rechazado'], true) && $status === 'aprobado') {
        ub_json(['ok' => false, 'error' => 'Un aviso pendiente o rechazado requiere aprobación del administrador.'], 403);
    }

    $pdo->prepare('UPDATE economic_ads SET status = ?, updated_at = ? WHERE id = ?')->execute([$status, ub_now_iso(), $id]);
    ub_json(['ok' => true]);
}

// 7. Eliminar aviso (dueño o admin)
if ($action === 'delete_ad' && $method === 'POST') {
    $user = ub_current_user($pdo);
    $isAdmin = ub_is_econ_admin($pdo);
    if (!$user && !$isAdmin) {
        ub_json(['ok' => false, 'error' => 'Debes iniciar sesión.'], 401);
    }

    $body = ub_read_json_body();
    $id = trim((string)($body['id'] ?? ''));
    $stmt = $pdo->prepare('SELECT user_id FROM economic_ads WHERE id = ? LIMIT 1');
    $stmt->execute([$id]);
    $ad = $stmt->fetch();
    if (!$ad) {
        ub_json(['ok' => true]);
    }
    if (!$isAdmin && (!$user || $ad['user_id'] !== $user['id'])) {
        ub_json(['ok' => false, 'error' => 'Solo puedes eliminar tus propios avisos.'], 403);
    }

    $pdo->prepare('DELETE FROM economic_ads WHERE id = ?')->execute([$id]);
    $pdo->prepare('DELETE FROM economic_ad_reports WHERE ad_id = ?')->execute([$id]);
    ub_json(['ok' => true]);
}

// 8. Subir imagen de aviso económico al servidor (/uploads/economicos/)
if ($action === 'upload_image' && $method === 'POST') {
    $user = ub_current_user($pdo);
    $isAdmin = ub_is_econ_admin($pdo);
    if (!$user && !$isAdmin) {
        ub_json(['ok' => false, 'error' => 'Inicia sesión para subir fotografías.'], 401);
    }
    $url = ub_handle_image_upload('economicos', false);
    ub_json(['ok' => true, 'url' => $url]);
}

// 9. Reportar aviso (público o autenticado)
if ($action === 'report' && $method === 'POST') {
    $body = ub_read_json_body();
    $adId = trim((string)($body['adId'] ?? ''));
    $reason = trim((string)($body['reason'] ?? ''));
    $details = mb_substr(trim((string)($body['details'] ?? '')), 0, 1000);
    if ($adId === '' || mb_strlen($reason) < 3) {
        ub_json(['ok' => false, 'error' => 'Selecciona un motivo válido.'], 400);
    }
    $user = ub_current_user($pdo);
    $stmt = $pdo->prepare('INSERT INTO economic_ad_reports (id, ad_id, reason, details, reporter_id, created_at) VALUES (?, ?, ?, ?, ?, ?)');
    $stmt->execute([ub_uuid(), $adId, $reason, $details, $user ? $user['id'] : null, ub_now_iso()]);
    ub_json(['ok' => true]);
}

// ===== ACCIONES EXCLUSIVAS DE ADMIN =====

if ($action === 'admin_list' && $method === 'GET') {
    if (!ub_is_econ_admin($pdo)) {
        ub_json(['ok' => false, 'error' => 'Acceso restringido.'], 401);
    }
    $cats = $pdo->query('SELECT id, name, slug, icon, sort_order FROM economic_categories ORDER BY sort_order ASC, name ASC')->fetchAll();
    foreach ($cats as &$c) {
        $c['sort_order'] = (int)$c['sort_order'];
    }
    unset($c);

    $adsRows = $pdo->query('
        SELECT a.*, p.full_name AS author_name, p.avatar_url AS author_avatar
        FROM economic_ads a
        LEFT JOIN profiles p ON p.id = a.user_id
        ORDER BY a.created_at DESC
        LIMIT 300
    ')->fetchAll();
    $ads = array_map('ub_format_ad', $adsRows);

    $reports = $pdo->query('SELECT id, ad_id, reason, details, created_at FROM economic_ad_reports ORDER BY created_at DESC LIMIT 150')->fetchAll();

    ub_json([
        'ok' => true,
        'mode' => 'server-sql',
        'categories' => $cats,
        'ads' => $ads,
        'reports' => $reports,
    ]);
}

if ($action === 'admin_moderate' && $method === 'POST') {
    if (!ub_is_econ_admin($pdo)) {
        ub_json(['ok' => false, 'error' => 'Acceso restringido.'], 401);
    }
    $body = ub_read_json_body();
    $id = trim((string)($body['id'] ?? ''));
    if ($id === '') {
        ub_json(['ok' => false, 'error' => 'Falta el ID del aviso.'], 400);
    }

    $fields = [];
    $params = [];
    if (isset($body['status'])) {
        $status = (string)$body['status'];
        if (!in_array($status, ub_allowed_statuses(), true)) {
            ub_json(['ok' => false, 'error' => 'Estado inválido.'], 400);
        }
        $fields[] = 'status = ?';
        $params[] = $status;
    }
    if (array_key_exists('is_featured', $body)) {
        $fields[] = 'is_featured = ?';
        $params[] = !empty($body['is_featured']) ? 1 : 0;
    }
    if (empty($fields)) {
        ub_json(['ok' => true]);
    }
    $fields[] = 'updated_at = ?';
    $params[] = ub_now_iso();
    $params[] = $id;

    $pdo->prepare('UPDATE economic_ads SET ' . implode(', ', $fields) . ' WHERE id = ?')->execute($params);
    ub_json(['ok' => true]);
}

if ($action === 'admin_save_category' && $method === 'POST') {
    if (!ub_is_econ_admin($pdo)) {
        ub_json(['ok' => false, 'error' => 'Acceso restringido.'], 401);
    }
    $body = ub_read_json_body();
    $id = isset($body['id']) ? trim((string)$body['id']) : '';
    $name = trim((string)($body['name'] ?? ''));
    $icon = trim((string)($body['icon'] ?? 'tag')) ?: 'tag';
    $slug = ub_slugify($name);
    if (mb_strlen($name) < 2 || $slug === '') {
        ub_json(['ok' => false, 'error' => 'Nombre de categoría inválido.'], 400);
    }
    try {
        if ($id !== '') {
            $pdo->prepare('UPDATE economic_categories SET name = ?, slug = ?, icon = ? WHERE id = ?')->execute([$name, $slug, $icon, $id]);
        } else {
            $maxOrder = (int)$pdo->query('SELECT COALESCE(MAX(sort_order), 0) FROM economic_categories')->fetchColumn();
            $pdo->prepare('INSERT INTO economic_categories (id, name, slug, icon, sort_order, created_at) VALUES (?, ?, ?, ?, ?, ?)')->execute([ub_uuid(), $name, $slug, $icon, $maxOrder + 1, ub_now_iso()]);
        }
    } catch (PDOException $e) {
        ub_json(['ok' => false, 'error' => 'Ya existe una categoría con ese nombre.'], 400);
    }
    ub_json(['ok' => true]);
}

if ($action === 'admin_delete_category' && $method === 'POST') {
    if (!ub_is_econ_admin($pdo)) {
        ub_json(['ok' => false, 'error' => 'Acceso restringido.'], 401);
    }
    $body = ub_read_json_body();
    $id = trim((string)($body['id'] ?? ''));
    $check = $pdo->prepare('SELECT COUNT(*) FROM economic_ads WHERE category_id = ?');
    $check->execute([$id]);
    if ((int)$check->fetchColumn() > 0) {
        ub_json(['ok' => false, 'error' => 'No puedes eliminar una categoría que todavía tiene avisos asociados.'], 400);
    }
    $pdo->prepare('DELETE FROM economic_categories WHERE id = ?')->execute([$id]);
    ub_json(['ok' => true]);
}

if ($action === 'admin_dismiss_report' && $method === 'POST') {
    if (!ub_is_econ_admin($pdo)) {
        ub_json(['ok' => false, 'error' => 'Acceso restringido.'], 401);
    }
    $body = ub_read_json_body();
    $id = trim((string)($body['id'] ?? ''));
    $pdo->prepare('DELETE FROM economic_ad_reports WHERE id = ?')->execute([$id]);
    ub_json(['ok' => true]);
}

ub_json(['ok' => false, 'error' => 'Acción no encontrada.'], 404);
