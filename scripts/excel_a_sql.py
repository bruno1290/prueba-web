"""Convierte las planillas de Dropped a SQL para cargarlas en Supabase.

Uso:
  python3 scripts/excel_a_sql.py "Precios iPhone Marketplace - Oriente.xlsx" "Ofertas Instagram - Dropped.xlsx" > carga.sql

- Avisos (Marketplace) y Market19 -> market_listings (captured_at = fecha del título del Resumen).
- Ofertas -> offers (salta filas vacías y la fila de ejemplo).
Es idempotente para avisos (ON CONFLICT por source+url+captured_at).
"""
import datetime as dt
import re
import sys

import openpyxl


def q(v):
    if v is None or v == '':
        return 'NULL'
    if isinstance(v, bool):
        return 'true' if v else 'false'
    if isinstance(v, (int, float)):
        return str(int(v)) if float(v).is_integer() else str(v)
    if isinstance(v, (dt.date, dt.datetime)):
        return "'" + v.strftime('%Y-%m-%d') + "'"
    return "'" + str(v).replace("'", "''") + "'"


def gb(v):
    if v is None:
        return None
    s = str(v)
    m = re.search(r'(\d+)\s*(GB|TB)', s, re.I) or re.fullmatch(r'\s*(\d+)\s*()', s)
    if not m:
        return None
    n = int(m.group(1))
    return n * 1024 if m.group(2).upper() == 'TB' or n in (1, 2) else n


def pct(v):
    if v is None or v == '':
        return None
    v = float(v)
    return round(v * 100) if v <= 1 else round(v)


MODEL_RE = re.compile(r'iPhone\s*(\d{2}|SE|XR|XS|X)\s*(Pro Max|Pro|Plus|mini|Air|e)?', re.I)


def model_from(text):
    m = MODEL_RE.search(text or '')
    if not m:
        return None
    suf = (m.group(2) or '').strip()
    suf = {'pro max': 'Pro Max', 'pro': 'Pro', 'plus': 'Plus', 'mini': 'mini', 'air': 'Air', 'e': 'e'}.get(suf.lower(), '')
    base = 'iPhone ' + m.group(1).upper()
    return base + ('' if not suf else (suf if suf == 'e' else ' ' + suf))


def precios(path, out):
    wb = openpyxl.load_workbook(path, data_only=True)
    title = wb['Resumen']['A1'].value or ''
    m = re.search(r'(\d{4}-\d{2}-\d{2})', title)
    captured = m.group(1) if m else dt.date.today().isoformat()
    rows = []
    ws = wb['Avisos']
    for r in ws.iter_rows(min_row=2):
        model, cap, price, bat, comuna, titulo, link = (c.value for c in r[:7])
        if not model or not price:
            continue
        url = r[6].hyperlink.target if r[6].hyperlink else (link if str(link or '').startswith('http') else None)
        rows.append(('marketplace', model, gb(cap), price, pct(bat), comuna, titulo, None, url))
    if 'Market19' in wb.sheetnames:
        ws = wb['Market19']
        for r in ws.iter_rows(min_row=2):
            prod, price, bat, cond, estado, link = (c.value for c in r[:6])
            if not prod or not price or (estado and 'vend' in str(estado).lower()):
                continue
            url = r[5].hyperlink.target if r[5].hyperlink else None
            rows.append(('market19', model_from(prod) or prod, gb(prod), price, pct(bat), None, prod, cond, url))
    out.append(f"-- Avisos revisados el {captured}: {len(rows)}")
    out.append(f"UPDATE market_listings SET active = false WHERE captured_at < {q(captured)} AND active;")
    for s, mo, g, p, b, co, ti, cond, url in rows:
        url = url or f"sin-link:{s}:{mo}:{p}:{ti}"
        out.append(
            "INSERT INTO market_listings (source, model, storage_gb, price, battery, comuna, title, condition, url, captured_at) VALUES "
            f"({q(s)}, {q(mo)}, {q(g)}, {q(p)}, {q(b)}, {q(co)}, {q(ti)}, {q(cond)}, {q(url)}, {q(captured)}) "
            "ON CONFLICT (source, url, captured_at) DO UPDATE SET price = EXCLUDED.price, battery = EXCLUDED.battery, active = true;"
        )


def ofertas(path, out):
    wb = openpyxl.load_workbook(path, data_only=True)
    ws = wb['Ofertas']
    n = 0
    for r in ws.iter_rows(min_row=5, values_only=True):
        fecha, fuente, user, model, g, bat, lock, det, comuna, precio = r[:10]
        notas = r[15] if len(r) > 15 else None
        if not model or (notas and 'ejemplo' in str(notas).lower()):
            continue
        locked = str(lock or '').strip().lower() in ('sí', 'si', 'yes', 'true', '1')
        out.append(
            "INSERT INTO offers (received_at, source, ig_user, model, storage_gb, battery, icloud_locked, details, comuna, asking_price, notes) VALUES "
            f"({q(fecha) if fecha else 'current_date'}, {q(fuente or 'DM')}, {q(user)}, {q(model)}, {q(gb(g))}, {q(pct(bat))}, "
            f"{q(locked)}, {q(det)}, {q(comuna)}, {q(precio)}, {q(notas)});"
        )
        n += 1
    out.insert(0, f"-- Ofertas: {n}")


if __name__ == '__main__':
    out = ['BEGIN;']
    for path in sys.argv[1:]:
        (ofertas if 'oferta' in path.lower() else precios)(path, out)
    out.append('COMMIT;')
    print('\n'.join(out))
