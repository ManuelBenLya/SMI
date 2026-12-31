-- Historial sintético para las pruebas de carga: lecturas pasadas de los servidores «carga-…» que creó
-- preparar.py, para que las consultas y la evaluación de alertas trabajen sobre una base de datos con datos.
-- Solo para una réplica local o de pruebas: escribe directamente en la tabla de métricas.
--
-- Variables (todas opcionales):
--   servidores  cuántos servidores reciben historial (por defecto 100)
--   rapidos     cuántos de ellos tienen una lectura cada 5 s, como el agente real; el resto, una por minuto (5)
--   dias        días de historial (30)
--
-- Con Docker Compose, desde la raíz del repositorio:
--   docker compose exec -T db psql -U db_user -d app_db -v dias=30 -f - < backend/test/carga/historial.sql
--
-- Con los valores por defecto son unos 6,7 millones de lecturas, como en la campaña de diciembre de 2026.

\if :{?servidores} \else \set servidores 100 \endif
\if :{?rapidos} \else \set rapidos 5 \endif
\if :{?dias} \else \set dias 30 \endif
\set ON_ERROR_STOP on
\timing on

CREATE TEMP TABLE carga_servidores AS
  SELECT id, (row_number() OVER (ORDER BY nombre) - 1)::int AS n
  FROM servidores WHERE nombre LIKE 'carga-%' ORDER BY nombre LIMIT :servidores;

SELECT count(*) AS servidores_con_historial FROM carga_servidores;

-- CPU con un ciclo diario y ruido, RAM entre el 45 y el 55 %, disco fijo por servidor y latencia de 20 a 50 ms
INSERT INTO metricas_hardware (tiempo, servidor_id, cpu_usage_pct, ram_usage_mb, ram_total_mb, disk_usage_pct,
                               network_latency_ms, disk_os_gb, disk_db_gb, disk_logs_gb, disk_free_gb, discos_json)
SELECT t, s.id,
       round(greatest(0, least(100, 25 + 18 * sin(extract(epoch FROM t) / 86400 * 2 * pi()) + random() * 10))::numeric, 2),
       round((16384 * (0.45 + 0.1 * random()))::numeric, 2), 16384,
       40 + s.n % 30, round((20 + random() * 30)::numeric, 1), 12.3, 4.5, 1.2, 120.5,
       json_build_array(
         json_build_object('device', '/', 'usage_pct', 40 + s.n % 30, 'free_gb', 120.5, 'os_gb', 12.3, 'logs_gb', 1.2, 'db_gb', 4.5),
         json_build_object('device', '/boot', 'usage_pct', 23.0, 'free_gb', 0.7, 'os_gb', 0.0, 'logs_gb', 0.0, 'db_gb', 0.0))
FROM carga_servidores s CROSS JOIN LATERAL generate_series(
       date_trunc('minute', now() AT TIME ZONE 'utc') - interval '1 day' * :dias,
       date_trunc('minute', now() AT TIME ZONE 'utc') - interval '2 minutes',
       CASE WHEN s.n < :rapidos THEN interval '5 seconds' ELSE interval '60 seconds' END) AS t
ON CONFLICT DO NOTHING;

ANALYZE metricas_hardware;

-- Con TimescaleDB, las medias horarias son una agregación continua que hay que refrescar
SELECT EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'timescaledb') AS timescale \gset
\if :timescale
CALL refresh_continuous_aggregate('metricas_promedio_1h', NULL, NULL);
SELECT hypertable_size('metricas_hardware') AS bytes \gset
\else
SELECT pg_total_relation_size('metricas_hardware') AS bytes \gset
\endif

SELECT count(*) AS lecturas,
       pg_size_pretty(:bytes::bigint) AS tamano_con_indices,
       round(:bytes::numeric / greatest(1, count(*)), 1) AS bytes_por_lectura
FROM metricas_hardware;
