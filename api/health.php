<?php
header('Content-Type: application/json; charset=utf-8');
require_once __DIR__ . '/db.php';
$pdo = ub_db();
echo json_encode([
    'ok' => true,
    'database' => $pdo->getAttribute(PDO::ATTR_DRIVER_NAME),
    'google_oauth_configured' => ub_google_config() !== null,
]);
