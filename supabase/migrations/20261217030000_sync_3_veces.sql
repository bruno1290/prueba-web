-- Bruno prefiere que la sincronización automática corra 3 veces al día (9:00, 14:00 y 20:00 de Santiago, UTC-3).
SELECT cron.schedule('dms-sync', '0 12,17,23 * * *', 'SELECT public.ig_cron_sync()');
