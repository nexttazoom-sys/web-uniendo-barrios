<?php
/**
 * Copia este archivo a `api/google-config.php` en el servidor (ignorado por Git)
 * para activar el inicio de sesión en 1 clic con Google (Gmail) en /economicos.
 *
 * URI de redireccionamiento autorizado en Google Cloud Console:
 *   https://uniendobarrios.cl/api/auth-google-callback.php
 */
return [
    'client_id' => 'TU_GOOGLE_CLIENT_ID.apps.googleusercontent.com',
    'client_secret' => 'TU_GOOGLE_CLIENT_SECRET',
    'redirect_uri' => 'https://uniendobarrios.cl/api/auth-google-callback.php',
];
