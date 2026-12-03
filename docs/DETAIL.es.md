# X (Twitter)

Lee cronología, menciones, perfiles, hilos y búsquedas recientes de X (Twitter) desde DeepSeek Harness y publica respuestas o entradas con hasta cuatro imágenes usando tu propia app OAuth 2.0 de X; la API de X factura por cada solicitud.

No es un complemento oficial de X ni DeepSeek.

## Cómo se usa

1. Crea una app en [console.x.com](https://console.x.com) (**Read and write**, **Native App**).
2. Activa **X (Twitter)** en DSH y copia la URL de callback (`http://127.0.0.1:8787/callback`) en Callback URI de tu app en X.
3. Guarda el **OAuth 2.0 Client ID**, pulsa **Conectar X** y fija un presupuesto mensual en **Coste**.
4. Publicar y eliminar muestran siempre vista previa y coste estimado antes de confirmar.

## Limitaciones

- **Cantidad y tamaño**: Hasta 280 caracteres ponderados (CJK/emoji cuentan 2, enlaces 23), 4 imágenes de 5 MB, sin citas; lecturas hasta 100 elementos.
- **Límites de llamadas**: Límites de X cada 15 minutos sin reintento automático; caché local breve (1–10 min).
- **Inicio de sesión y permisos**: Requiere cuenta de desarrollador X y Client ID propio. Callback exacto usando `127.0.0.1` (no `localhost`, sin `/` final).
- **Vigencia de datos**: Tiempo real con caché local; búsquedas e hilos limitados a los últimos 7 días.
- **Funciones no disponibles**: Citas, vídeo, archivo completo, notificaciones de me gusta/repost/seguidores, feed For You y DM.
- **Estado del servicio**: Tarifas y permisos sujetos a cambios de X.
- **Coste**: Pago por uso en X Developer Console (aprox. 0.005 USD lectura, 0.015 USD publicación o 0.200 USD con enlace, 0.010 USD eliminación).
- **Privacidad y almacenamiento**: Tokens en almacén DSH (`X_OAUTH_TOKENS`) o `tokens.json` (0600); historial de gasto en `~/.dsh/dsh-x` sin contenido ni tokens.
- **Región e idioma**: Disponible donde funcione X; interfaz en 9 idiomas.
- **Red**: Requiere internet y puerto local libre (predeterminado 8787) en el mismo equipo.
