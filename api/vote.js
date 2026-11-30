import {
  redis, KEYS, getConfig, send, parseBody, withErrorHandler,
} from './_lib.js';

export default withErrorHandler(async (req, res) => {
  // Solo aceptamos POST
  if (req.method !== 'POST') return send(res, 405, { error: 'Method not allowed' });

  // 1. Leer los datos que vienen del navegador
  const { token, songIds, name } = parseBody(req);
  
  if (!token || !Array.isArray(songIds)) {
    return send(res, 400, { error: 'Datos inválidos' });
  }
  if (songIds.length !== 50) {
    return send(res, 400, { error: 'Debes elegir exactamente 50 canciones' });
  }

  // 2. Revisar la configuración (fecha límite)
  const cfg = await getConfig();
  if (new Date() >= new Date(cfg.deadline)) {
    return send(res, 400, { error: 'La encuesta ha finalizado' });
  }

  // 3. Crear el paquete de datos
  const voteData = {
    at: new Date().toISOString(),
    songIds: songIds,
    name: name || 'Votante'
  };

  // 4. Guardar en Redis (si el token ya existe, devuelve 0)
  const created = await redis.hsetnx(KEYS.votes, token, voteData);
  
  if (!created) {
    return send(res, 409, { error: 'Ya has votado con este enlace' });
  }

  // 5. ¡Todo listo!
  send(res, 200, { ok: true });
});
