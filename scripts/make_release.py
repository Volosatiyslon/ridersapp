#!/usr/bin/env python3
"""Пересборка дистрибутива в режиме preview.

`zeus build` создаёт production-пакет, а Zepp App в Developer Mode принимает
по QR только preview-пакеты. Скрипт берёт свежий .zab из dist/, выставляет
packageInfo.mode=preview в ОБОИХ бандлах КАЖДОГО .zpk (v3-сборка содержит
несколько платформенных вариантов), пересчитывает md5 всех zpk и
перезаписывает release/ridersapp-<версия>.zab.

Запуск после сборки:  python3 scripts/make_release.py [путь_к_zab]
"""
import hashlib
import io
import json
import os
import sys
import time
import zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DIST = os.path.join(ROOT, 'dist')
RELEASE = os.path.join(ROOT, 'release')
TMP = '/tmp/riders_release_tmp'


def latest_zab():
    zabs = [os.path.join(DIST, f) for f in os.listdir(DIST) if f.endswith('.zab')]
    if not zabs:
        sys.exit('dist/ пуст: сначала выполни zeus build')
    return max(zabs, key=os.path.getmtime)


def read_zip_bytes(data):
    """Читает zip из байтов в словарь {имя: байты}."""
    with zipfile.ZipFile(io.BytesIO(data)) as z:
        return {i.filename: z.read(i.filename) for i in z.infolist()}


def patch_entries(entries):
    """Возвращает entries с mode=preview в app.json."""
    appjson = json.loads(entries['app.json'])
    pi = appjson.setdefault('packageInfo', {})
    pi['mode'] = 'preview'
    pi['timeStamp'] = int(time.time())
    entries['app.json'] = json.dumps(appjson, ensure_ascii=False, separators=(',', ':')).encode()
    return entries


def zip_bytes(entries):
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, 'w', zipfile.ZIP_DEFLATED) as z:
        for fn, data in entries.items():
            z.writestr(fn, data)
    return buf.getvalue()


def patch_zpk(zpk_bytes, index):
    """Пересобирает .zpk: mode=preview во всех app.json (вложенные бандлы или корень)."""
    entries = read_zip_bytes(zpk_bytes)
    if 'app.json' in entries:
        # одно-бандловый zpk (device-файлы в корне)
        entries = patch_entries(entries)
    else:
        for name in list(entries):
            if name.endswith('.zip'):
                sub = read_zip_bytes(entries[name])
                if 'app.json' in sub:
                    sub = patch_entries(sub)
                    entries[name] = zip_bytes(sub)
    out = os.path.join(TMP, f'zpk_{index}.zpk')
    with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED) as z:
        for fn, data in entries.items():
            z.writestr(fn, data)
    return open(out, 'rb').read()


def repack(src_path):
    os.makedirs(TMP, exist_ok=True)
    with zipfile.ZipFile(src_path) as zab:
        manifest = json.loads(zab.read('manifest.json'))
        version = manifest['zpks'][0]['version']['name']

        # патчим каждый zpk и пересчитываем md5
        new_zpks = []
        for i, entry in enumerate(manifest['zpks']):
            patched = patch_zpk(zab.read(entry['name']), i)
            md5 = hashlib.md5(patched).hexdigest()
            name = md5 + '.zpk'
            path = os.path.join(TMP, name)
            open(path, 'wb').write(patched)
            entry['name'] = name
            entry['md5'] = md5
            new_zpks.append((path, name, entry))

        manifest['bundleInfo']['timeStamp'] = int(time.time())
        mf = os.path.join(TMP, 'manifest.json')
        json.dump(manifest, open(mf, 'w'), ensure_ascii=False, separators=(',', ':'))

        out = os.path.join(RELEASE, f'ridersapp-{version}.zab')
        if os.path.exists(out):
            os.remove(out)
        # .zab: записи STORED (без сжатия), zpk-файлы первыми, manifest.json последним
        with zipfile.ZipFile(out, 'w', zipfile.ZIP_STORED) as z:
            for path, name, _ in new_zpks:
                z.write(path, name)
            z.write(mf, 'manifest.json')

    verify(out)
    print(f'готово: {out} ({os.path.getsize(out)} bytes), zpk: {len(new_zpks)}')


def verify(out_path):
    with zipfile.ZipFile(out_path) as zab:
        manifest = json.loads(zab.read('manifest.json'))
        for entry in manifest['zpks']:
            zpk_data = zab.read(entry['name'])
            assert entry['md5'] == hashlib.md5(zpk_data).hexdigest(), 'md5 mismatch: ' + entry['name']
            top = read_zip_bytes(zpk_data)
            bundles = [top] if 'app.json' in top else [read_zip_bytes(top[n]) for n in top if n.endswith('.zip')]
            for bundles_entry in bundles:
                if 'app.json' not in bundles_entry:
                    continue
                aj = json.loads(bundles_entry['app.json'])
                assert aj['packageInfo']['mode'] == 'preview', entry['name'] + ': mode'
    return manifest['zpks'][0]['version']['name']


if __name__ == '__main__':
    src = sys.argv[1] if len(sys.argv) > 1 else latest_zab()
    print('источник:', src)
    repack(src)
