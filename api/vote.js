import {
  redis, KEYS, getConfig, getSongs, send,
  rateLimit, getClientIp, parseBody, withErrorHandler,
} from './_lib.js';

export default withErrorHandler(async (req, res) => {
  // Solo aceptamos POST
  if (req.method !== 'POST') return send(res, 405, { error: 'Method not allowed' });

  // 1. Seguridad básica (rate limit)
  const ip = getClientIp(req);
  if (!(await rateLimit(ip, 'vote', 10, 60))) {
    return send(res, 429, { error: 'Demasiadas solicitudes. Espera un minuto.' });
  }

  // 2. Leer los datos que vienen del navegador
  const { token, songIds, name } = parseBody(req);
  
  if (!token || !Array.isArray(songIds)) {
    return send(res, 400, { error: 'Datos inválidos' });
  }
  if (songIds.length !== 50) {
    return send(res, 400, { error: 'Debes elegir exactamente 50 canciones' });
  }

  // 3. Revisar la configuración (fecha límite)
  const cfg = await getConfig();
  if (new Date() >= new Date(cfg.deadline)) {
    return send(res, 400, { error: 'La encuesta ha finalizado' });
  }

  // 4. Crear el paquete de datos (Stringify para evitar errores de formato)
  const voteData = JSON.stringify({
    at: new Date().toISOString(),
    songIds: songIds,
    ip,
    name: name || 'Votante'
  });

  // 5. Guardar en Redis de forma atómica (HSETNX)
  // Si el token ya existe, devuelve 0 (ya votó). Si no, lo crea.
  const created = await redis.hsetnx(KEYS.votes, token, voteData);
  
  if (!created) {
    return send(res, 409, { error: 'Ya has votado con este enlace' });
  }

  // 6. ¡Todo listo!
  send(res, 200, { ok: true });
});
