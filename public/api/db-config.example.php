<?php
/**
 * Opcional: copia este archivo a `api/db-config.php` en el servidor (ignorado por Git)
 * si deseas usar MySQL de cPanel en lugar de la base SQLite integrada.
 * Por defecto el servidor usa SQLite automático en `api/data/uniendobarrios.sqlite`.
 */
return [
    'driver' => 'mysql',
    'host' => '127.0.0.1',
    'port' => 3306,
    'database' => 'tu_base_mysql_cpanel',
    'username' => 'tu_usuario_mysql',
    'password' => 'tu_clave_mysql',
];
